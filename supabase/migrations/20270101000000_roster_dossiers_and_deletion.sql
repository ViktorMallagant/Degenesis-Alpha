begin;

alter table public.campaign_characters
  add column roster_dossier jsonb not null default '{}'::jsonb check (
    jsonb_typeof(roster_dossier) = 'object' and octet_length(roster_dossier::text) <= 262144
  ),
  add column pc_player_facing boolean not null default false check (
    not pc_player_facing or (not is_npc and review_status = 'approved')
  );

grant insert (roster_dossier) on public.campaign_characters to authenticated;
grant update (roster_dossier, pc_player_facing) on public.campaign_characters to authenticated;

-- A second trigger guards the new fields, including the old draft-submit path.
create function public.check_roster_dossier_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.is_npc and not old.is_npc then
    new.pc_player_facing := false;
  end if;
  if (new.roster_dossier is distinct from old.roster_dossier or new.pc_player_facing is distinct from old.pc_player_facing)
    and not exists (select 1 from public.campaign_gms) then
    raise exception 'Only a GM may change a cloud Dossier or its visibility' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger roster_dossier_update before update on public.campaign_characters
  for each row execute function public.check_roster_dossier_update();
revoke all on function public.check_roster_dossier_update() from public, anon, authenticated;

-- Restrict deletion to GMs and remove dangling roster associations atomically.
alter table public.campaign_npc_links
  drop constraint campaign_npc_links_npc_id_fkey, drop constraint campaign_npc_links_pc_id_fkey,
  add constraint campaign_npc_links_npc_id_fkey foreign key (npc_id) references public.campaign_characters(id) on delete cascade,
  add constraint campaign_npc_links_pc_id_fkey foreign key (pc_id) references public.campaign_characters(id) on delete cascade;
grant delete on public.campaign_characters to authenticated;
create policy delete_campaign_character on public.campaign_characters for delete to authenticated
  using (exists (select 1 from public.campaign_gms));

-- Remove all GM-side records linked to this cloud ID as part of the same delete.
-- Browser-local character and Dossier drafts are separate and are not affected.
create schema if not exists roster_private;
revoke all on schema roster_private from public, anon, authenticated;
create function roster_private.cleanup_cloud_character() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.character_gm_sheets where character_id = old.id;
  return old;
end;
$$;
revoke all on function roster_private.cleanup_cloud_character() from public, anon, authenticated;
create trigger cleanup_cloud_character after delete on public.campaign_characters
  for each row execute function roster_private.cleanup_cloud_character();

-- Keep the existing published-NPC API contract and add PC publication to the same
-- filtered feed. Optional fields are included only for NPCs with the matching switch.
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
  c.pc_player_facing
from public.campaign_characters c
where ((c.is_npc and c.player_facing) or (not c.is_npc and c.pc_player_facing and c.review_status = 'approved'
    and c.owner_id is distinct from (select auth.uid()))) and (select auth.uid()) is not null
  and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'discord';

-- Preserve the published NPC projection; a GM-owned PC converted into an NPC can
-- carry its roster Dossier forward, overridden by its dedicated NPC Dossier if present.
create or replace view public.campaign_player_dossiers with (security_barrier = true, security_invoker = false) as
select c.id,
  jsonb_build_object('physicalDescription', coalesce(d.content->>'physicalDescription', c.roster_dossier->>'physicalDescription', ''),
    'personality', coalesce(d.content->>'personality', c.roster_dossier->>'personality', ''),
    'biography', coalesce(d.content->>'biography', c.roster_dossier->>'biography', '')) as dossier
from public.campaign_characters c
left join public.character_gm_sheets d
  on c.is_npc and d.character_id = c.id and d.owner_id = c.owner_id and d.sheet_type = 'dossier'
where ((c.is_npc and c.player_facing) or (not c.is_npc and c.pc_player_facing and c.review_status = 'approved'
    and c.owner_id is distinct from (select auth.uid()))) and (select auth.uid()) is not null
  and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'discord';

commit;
