begin;

grant update (is_npc) on public.campaign_characters to authenticated;

create or replace function public.check_campaign_character_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  gm boolean := exists (select 1 from public.campaign_gms);
begin
  if new.is_npc is distinct from old.is_npc then
    -- Preserve the same roster ID and private-sheet links. Only a GM's own PC
    -- can be converted, and conversion never publishes the record.
    if not gm or old.owner_id is distinct from (select auth.uid()) or old.is_npc or not new.is_npc
      or new.review_status <> 'draft' or new.player_facing
      or new.show_inventory or new.show_cult_relationships or new.show_other
      or new.sheet is distinct from old.sheet then
      raise exception 'Only a GM may convert their own sheet to a GM-only NPC' using errcode = '42501';
    end if;
    if exists (select 1 from public.campaign_npc_links where pc_id = old.id) then
      raise exception 'Remove existing Associated Player Character links before converting this sheet' using errcode = '23514';
    end if;
  else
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
  end if;
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

commit;
