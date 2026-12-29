begin;

alter table public.campaign_characters
  add column show_inventory boolean not null default false,
  add column show_cult_relationships boolean not null default false,
  add column show_other boolean not null default false,
  add constraint campaign_npc_tabs_only check (is_npc or not (show_inventory or show_cult_relationships or show_other));

-- The old switch never published Dossiers. Require a deliberate new opt-in.
alter table public.campaign_characters disable trigger campaign_character_update;
update public.campaign_characters set player_facing = false, revision = revision + 1, updated_at = now()
where player_facing;
alter table public.campaign_characters enable trigger campaign_character_update;

grant insert (review_status) on public.campaign_characters to authenticated;
grant update (show_inventory, show_cult_relationships, show_other) on public.campaign_characters to authenticated;

-- Raw sheets never cross the GM/owner boundary. Published NPCs use the projection below.
alter policy read_campaign_characters on public.campaign_characters
  using ((owner_id = (select auth.uid()) and not is_npc)
    or (exists (select 1 from public.campaign_gms) and (is_npc or review_status <> 'draft')));

alter policy create_campaign_character on public.campaign_characters
  with check (owner_id = (select auth.uid()) and (
    (exists (select 1 from public.campaign_gms) and review_status in ('draft', 'submitted')
      and (not is_npc or review_status = 'draft'))
    or (not is_npc and review_status = 'submitted'
      and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'discord')
  ));

-- Players cannot update content, even on their own records. For pre-upgrade drafts,
-- allow only the one-time transition to submitted, with the saved contents unchanged.
alter policy update_campaign_character on public.campaign_characters
  using ((exists (select 1 from public.campaign_gms) and (is_npc or review_status <> 'draft' or owner_id = (select auth.uid())))
    or (not is_npc and owner_id = (select auth.uid()) and review_status = 'draft'
      and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'discord'))
  with check ((exists (select 1 from public.campaign_gms) and (is_npc or review_status <> 'draft' or owner_id = (select auth.uid())))
    or (not is_npc and owner_id = (select auth.uid()) and review_status = 'submitted'
      and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'discord'));

create or replace function public.check_campaign_character_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  gm boolean := exists (select 1 from public.campaign_gms);
begin
  if not gm and not (
    not old.is_npc and old.owner_id = (select auth.uid()) and old.review_status = 'draft'
    and (select auth.jwt() -> 'app_metadata' ->> 'provider') is not distinct from 'discord'
    and new.review_status = 'submitted'
    and new.sheet is not distinct from old.sheet
    and new.player_facing = old.player_facing
    and new.show_inventory = old.show_inventory
    and new.show_cult_relationships = old.show_cult_relationships
    and new.show_other = old.show_other
  ) then
    raise exception 'Cloud sheets are read-only for players' using errcode = '42501';
  end if;
  if gm and new.review_status is distinct from old.review_status and not (
    not old.is_npc and (
      (old.review_status = 'draft' and new.review_status = 'submitted' and old.owner_id = (select auth.uid()))
      or (old.review_status = 'submitted' and new.review_status in ('approved', 'changes_requested'))
    )
  ) then
    raise exception 'This review status change is not allowed' using errcode = '42501';
  end if;
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

-- This security-barrier view intentionally uses the migration owner's table access.
-- Every row is authorized below and every returned field is explicitly projected.
-- It never returns GM Notes, campaign associations, or hidden tab payloads.
create view public.campaign_player_npcs with (security_barrier = true, security_invoker = false) as
select c.id, null::uuid as owner_id, c.character_name, c.cult, c.is_npc, c.player_facing,
  c.review_status, c.revision, c.updated_at, c.show_inventory, c.show_cult_relationships, c.show_other,
  (select coalesce(jsonb_object_agg(f.key, f.value), '{}'::jsonb)
   from jsonb_each(c.sheet) as f
   where f.key in ('storageVersion','name','culture','concept','cult','rank','attributes','skills','origins',
     'potentials','legacies','age','gender','height','weight','editorMode','clan','experience','portrait','portraitFiche',
     'legacyChoices','sidewinderOldCultName','mentalPowerChoice','mentalResistanceChoice','giftedBonuses',
     'imposteurCultName','renegadeCultNames','statusSoftSelections','statusPermanentSporeInfestations')
     or (c.show_inventory and f.key in ('inventory','resourceMode','manualLC'))
     or (c.show_cult_relationships and f.key = 'cultRelationships')
     or (c.show_other and f.key = 'other')) as sheet
from public.campaign_characters c
where c.is_npc and c.player_facing and (select auth.uid()) is not null
  and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'discord';

create view public.campaign_player_dossiers with (security_barrier = true, security_invoker = false) as
select c.id,
  jsonb_build_object('physicalDescription', coalesce(d.content->>'physicalDescription', ''),
    'personality', coalesce(d.content->>'personality', ''), 'biography', coalesce(d.content->>'biography', '')) as dossier
from public.campaign_characters c
left join public.character_gm_sheets d
  on d.character_id = c.id and d.owner_id = c.owner_id and d.sheet_type = 'dossier'
where c.is_npc and c.player_facing and (select auth.uid()) is not null
  and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'discord';

revoke all on public.campaign_player_npcs from public, anon, authenticated;
revoke all on public.campaign_player_dossiers from public, anon, authenticated;
grant select on public.campaign_player_npcs, public.campaign_player_dossiers to authenticated;

commit;
