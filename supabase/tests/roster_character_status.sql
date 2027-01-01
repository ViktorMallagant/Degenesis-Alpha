-- Run after the roster character status migration. Fixtures roll back.
begin;
insert into auth.users (id) values
  ('92000000-0000-0000-0000-000000000001'),
  ('92000000-0000-0000-0000-000000000002'),
  ('92000000-0000-0000-0000-000000000003');
insert into public.campaign_gms (user_id) values ('92000000-0000-0000-0000-000000000001');
insert into public.campaign_characters (id, owner_id, sheet, review_status, pc_player_facing) values
  ('93000000-0000-0000-0000-000000000001', '92000000-0000-0000-0000-000000000002',
    '{"storageVersion":"v1","name":"Status public PC","attributes":[],"skills":[],"origins":[]}', 'approved', true),
  ('93000000-0000-0000-0000-000000000002', '92000000-0000-0000-0000-000000000002',
    '{"storageVersion":"v1","name":"Status draft PC","attributes":[],"skills":[],"origins":[]}', 'draft', false);
insert into public.campaign_characters (id, owner_id, sheet, is_npc) values
  ('93000000-0000-0000-0000-000000000003', '92000000-0000-0000-0000-000000000001',
    '{"storageVersion":"v1","name":"Status hidden NPC","attributes":[],"skills":[],"origins":[]}', true);

set local role authenticated;
set local request.jwt.claims = '{"app_metadata":{"provider":"discord"}}';
set local request.jwt.claim.sub = '92000000-0000-0000-0000-000000000001';
do $$ begin
  if not exists (select 1 from public.campaign_characters where character_name = 'Status public PC'
    and not is_inactive and not is_deceased) then raise exception 'New characters default to active'; end if;
  update public.campaign_characters set is_inactive = true where character_name = 'Status public PC';
  if not exists (select 1 from public.campaign_characters where character_name = 'Status public PC'
    and is_inactive and not is_deceased and revision = 2) then
    raise exception 'GM status changes are independent and advance the revision'; end if;
  update public.campaign_characters set is_deceased = true where character_name in ('Status public PC', 'Status hidden NPC');
end $$;

set local request.jwt.claim.sub = '92000000-0000-0000-0000-000000000003';
do $$ begin
  if not exists (select 1 from public.campaign_player_npcs where character_name = 'Status public PC'
    and is_inactive and is_deceased and owner_id is null) then
    raise exception 'A player can find a shared character under both statuses'; end if;
  if exists (select 1 from public.campaign_player_npcs where character_name = 'Status hidden NPC') then
    raise exception 'Archived filters cannot expose GM-only NPCs'; end if;
  if not exists (select 1 from public.campaign_player_dossiers where id = '93000000-0000-0000-0000-000000000001') then
    raise exception 'An archived, published PC keeps its shared Dossier'; end if;
end $$;

set local request.jwt.claim.sub = '92000000-0000-0000-0000-000000000002';
do $$ begin
  if not exists (select 1 from public.campaign_characters where character_name = 'Status public PC'
    and is_inactive and is_deceased) then raise exception 'An owner sees their own statuses'; end if;
  begin
    update public.campaign_characters set review_status = 'submitted', is_deceased = true
      where character_name = 'Status draft PC';
    raise exception 'Players cannot modify status when submitting a saved draft';
  exception when insufficient_privilege then null;
  end;
  update public.campaign_characters set review_status = 'submitted' where character_name = 'Status draft PC';
  if not found then raise exception 'Players retain the saved draft submit path'; end if;
end $$;

set local request.jwt.claim.sub = '92000000-0000-0000-0000-000000000001';
update public.campaign_characters set is_inactive = false, is_deceased = false where character_name = 'Status public PC';
do $$ begin
  if not exists (select 1 from public.campaign_characters where character_name = 'Status public PC'
    and not is_inactive and not is_deceased and review_status = 'approved' and pc_player_facing) then
    raise exception 'Restoring an active character must preserve approval and visibility'; end if;
end $$;
rollback;
