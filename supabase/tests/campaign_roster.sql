-- Historical regression test: run after the first two migrations, before the
-- player visibility upgrade. For the current policies see campaign_player_visibility.sql.
begin;

insert into auth.users (id) values
  ('30000000-0000-0000-0000-000000000001'), -- GM
  ('30000000-0000-0000-0000-000000000002'), -- campaign player
  ('30000000-0000-0000-0000-000000000003'), -- signed-in outsider
  ('30000000-0000-0000-0000-000000000004'); -- second player
insert into public.campaign_gms (user_id) values ('30000000-0000-0000-0000-000000000001');

set local role anon;
do $$ begin
  if has_table_privilege(current_user, 'public.campaign_characters', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege(current_user, 'public.campaign_players', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege(current_user, 'public.campaign_npc_links', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Signed-out users must not have access';
  end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000001';
insert into public.campaign_players (user_id) values
  ('30000000-0000-0000-0000-000000000002'), ('30000000-0000-0000-0000-000000000004');
insert into public.campaign_characters (id, sheet, is_npc) values
  ('40000000-0000-0000-0000-000000000001', '{"storageVersion":"v1","name":"Hidden NPC","attributes":[],"skills":[],"origins":[]}', true),
  ('40000000-0000-0000-0000-000000000002', '{"storageVersion":"v1","name":"Published NPC","attributes":[],"skills":[],"origins":[]}', true);
update public.campaign_characters set player_facing = true where id = '40000000-0000-0000-0000-000000000002';
insert into public.character_gm_sheets (owner_id, character_id, sheet_type, content) values
  (auth.uid(), '40000000-0000-0000-0000-000000000002', 'gm-notes', '{"notes":"Keep private"}');

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000002';
insert into public.campaign_characters (id, owner_id, sheet, is_npc) values
  ('40000000-0000-0000-0000-000000000003', auth.uid(), '{"storageVersion":"v1","name":"Player PC","attributes":[],"skills":[],"origins":[]}', false);
do $$ begin
  if (select count(*) from public.campaign_characters) <> 2 or not exists (
    select 1 from public.campaign_characters where character_name = 'Published NPC'
  ) or exists (select 1 from public.character_gm_sheets) then
    raise exception 'A player should see their PC and the published NPC, but not GM notes';
  end if;
  update public.campaign_characters set player_facing = false where character_name = 'Published NPC';
  if found then raise exception 'A player must not update a published NPC'; end if;
  begin
    update public.campaign_characters set review_status = 'approved' where owner_id = auth.uid();
    raise exception 'A player must not approve their own sheet';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.campaign_characters (id, sheet, is_npc)
      values ('40000000-0000-0000-0000-000000000004', '{"storageVersion":"v1","name":"Fake NPC","attributes":[],"skills":[],"origins":[]}', true);
    raise exception 'A player must not create NPCs';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.campaign_characters (id, owner_id, sheet) values (
      '40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000001',
      '{"storageVersion":"v1","name":"Forged Owner","attributes":[],"skills":[],"origins":[]}'
    );
    raise exception 'A player must not impersonate a different owner';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000001';
do $$ begin
  if exists (select 1 from public.campaign_characters where character_name = 'Player PC') then
    raise exception 'The GM must not see an unsubmitted player draft';
  end if;
end $$;

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000002';
update public.campaign_characters set review_status = 'submitted' where character_name = 'Player PC' and revision = 1;

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000001';
do $$ begin
  if not exists (select 1 from public.campaign_characters where character_name = 'Player PC' and review_status = 'submitted' and revision = 2) then
    raise exception 'Submitted sheet should appear in GM review';
  end if;
  begin
    update public.campaign_characters set sheet = jsonb_set(sheet,'{name}','"Changed"') where character_name = 'Player PC';
    raise exception 'GM review must not rewrite the player’s sheet';
  exception when insufficient_privilege then null;
  end;
end $$;
update public.campaign_characters set review_status = 'changes_requested' where character_name = 'Player PC';
insert into public.campaign_npc_links (npc_id, pc_id) values
  ('40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003');

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000002';
do $$ begin
  update public.campaign_characters set review_status = 'submitted' where character_name = 'Player PC' and revision = 2;
  if found then raise exception 'A stale revision must not overwrite the GM’s review'; end if;
  if exists (select 1 from public.campaign_npc_links) then raise exception 'NPC links must remain GM only'; end if;
end $$;
update public.campaign_characters set review_status = 'submitted' where character_name = 'Player PC' and revision = 3;

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000004';
do $$ begin
  if (select count(*) from public.campaign_characters) <> 1 then
    raise exception 'Other players must not see submitted PCs';
  end if;
end $$;

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000003';
do $$ begin
  if exists (select 1 from public.campaign_characters) then raise exception 'Outsiders must not see NPCs or PCs'; end if;
  begin
    insert into public.campaign_players (user_id) values (auth.uid());
    raise exception 'Outsiders must not admit themselves';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000001';
update public.campaign_characters set review_status = 'approved' where character_name = 'Player PC';
update public.campaign_characters set player_facing = false where character_name = 'Published NPC';

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000002';
do $$ begin
  if (select count(*) from public.campaign_characters) <> 1 or not exists (
    select 1 from public.campaign_characters where character_name = 'Player PC' and review_status = 'approved'
  ) then raise exception 'The owner should see approval, but no longer see the now-private NPC'; end if;
  begin
    update public.campaign_characters set sheet = jsonb_set(sheet,'{name}','"Edited PC"') where character_name = 'Player PC';
    raise exception 'Editing must not carry over the prior approval';
  exception when insufficient_privilege then null;
  end;
end $$;
update public.campaign_characters set sheet = jsonb_set(sheet,'{name}','"Edited PC"'), review_status = 'draft' where character_name = 'Player PC';

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000001';
delete from public.campaign_players where user_id = '30000000-0000-0000-0000-000000000002';
update public.campaign_characters set player_facing = true where character_name = 'Published NPC';

set local request.jwt.claim.sub = '30000000-0000-0000-0000-000000000002';
do $$ begin
  if (select count(*) from public.campaign_characters) <> 1 then raise exception 'Revoked players can only see their own sheet'; end if;
  begin
    update public.campaign_characters set review_status = 'submitted' where owner_id = auth.uid();
    raise exception 'A revoked player must not submit';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
