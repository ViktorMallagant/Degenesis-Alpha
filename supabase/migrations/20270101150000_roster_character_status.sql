begin;

alter table public.campaign_characters
  add column if not exists is_inactive boolean not null default false,
  add column if not exists is_deceased boolean not null default false;

grant update (is_inactive, is_deceased) on public.campaign_characters to authenticated;

-- Guard the status flags even when an owner is allowed to submit a saved draft.
create or replace function public.check_roster_dossier_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.is_npc and not old.is_npc then
    new.pc_player_facing := false;
  end if;
  if (
    new.roster_dossier is distinct from old.roster_dossier
    or new.pc_player_facing is distinct from old.pc_player_facing
    or new.is_inactive is distinct from old.is_inactive
    or new.is_deceased is distinct from old.is_deceased
  ) and not exists (select 1 from public.campaign_gms) then
    raise exception 'Only a GM may change a cloud Dossier, PC visibility, or character status' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- These flags control roster filtering. Existing sheet and Dossier visibility
-- rules still decide which characters a player can see.
create or replace view public.campaign_player_npcs with (security_barrier = true, security_invoker = false) as
select c.id, null::uuid as owner_id, c.character_name, c.cult, c.is_npc, c.player_facing,
  c.review_status, c.revision, c.updated_at, c.show_inventory, c.show_cult_relationships, c.show_other,
  (select coalesce(jsonb_object_agg(f.key, f.value), '{}'::jsonb) from jsonb_each(c.sheet) as f
   where f.key in ('storageVersion','name','culture','concept','cult','rank','attributes','skills','origins',
     'potentials','legacies','age','gender','height','weight','editorMode','clan','experience','portrait','portraitFiche',
     'legacyChoices','sidewinderOldCultName','mentalPowerChoice','mentalResistanceChoice','giftedBonuses',
     'imposteurCultName','renegadeCultNames','statusSoftSelections','statusPermanentSporeInfestations')
     or (c.is_npc and c.show_inventory and f.key in ('inventory','resourceMode','manualLC'))
     or (c.is_npc and c.show_cult_relationships and f.key = 'cultRelationships')
     or (c.is_npc and c.show_other and f.key = 'other')) as sheet,
  c.pc_player_facing, c.is_inactive, c.is_deceased
from public.campaign_characters c
where ((c.is_npc and c.player_facing) or (not c.is_npc and c.pc_player_facing and c.review_status = 'approved'
    and c.owner_id is distinct from (select auth.uid()))) and (select auth.uid()) is not null
  and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'discord';

notify pgrst, 'reload schema';

commit;
