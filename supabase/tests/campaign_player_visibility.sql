-- Run after all three migrations. Test fixtures roll back.
begin;

insert into auth.users (id) values
  ('50000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000002'),
  ('50000000-0000-0000-0000-000000000003');
insert into public.campaign_gms (user_id) values ('50000000-0000-0000-0000-000000000001');

-- Seed an old PC draft belonging to the Discord player, without needing enrollment.
insert into public.campaign_characters (id, owner_id, sheet) values (
  '60000000-0000-0000-0000-000000000003','50000000-0000-0000-0000-000000000002',
  '{"storageVersion":"v1","name":"Old draft","attributes":[],"skills":[],"origins":[]}'
);

set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"app_metadata":{"provider":"discord"}}';
insert into public.campaign_characters (id, sheet, is_npc) values (
  '60000000-0000-0000-0000-000000000001',
  '{"storageVersion":"v1","name":"NPC","attributes":[],"skills":[],"origins":[],"inventory":[{"itemId":"secret-gear"}],"manualLC":99,"cultRelationships":{"judges":4},"other":{"notes":["secret note"]},"gmNotes":"secret unknown field"}', true
);
insert into public.character_gm_sheets (owner_id, character_id, sheet_type, content) values
  (auth.uid(),'60000000-0000-0000-0000-000000000001','dossier','{"biography":"Visible bio","hiddenField":"secret"}'),
  (auth.uid(),'60000000-0000-0000-0000-000000000001','gm-notes','{"notes":"secret GM notes"}');

set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000002';
do $$ begin
  if exists (select 1 from public.campaign_player_npcs) or exists (select 1 from public.campaign_player_dossiers) then
    raise exception 'Unpublished NPCs must not be available';
  end if;
end $$;
insert into public.campaign_characters (id, sheet, review_status) values (
  '60000000-0000-0000-0000-000000000002',
  '{"storageVersion":"v1","name":"Submitted PC","attributes":[],"skills":[],"origins":[]}', 'submitted'
);
do $$ begin
  update public.campaign_characters set sheet = jsonb_set(sheet, '{name}', '"Bad update"') where character_name = 'Submitted PC';
  if found then raise exception 'A player cannot edit their submission'; end if;
  update public.campaign_characters set review_status = 'approved' where character_name = 'Submitted PC';
  if found then raise exception 'A player cannot approve their submission'; end if;
  begin
    update public.campaign_characters set review_status = 'submitted', sheet = jsonb_set(sheet, '{name}', '"Bad update"')
      where character_name = 'Old draft';
    raise exception 'Legacy draft submission may not rewrite the saved content';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.campaign_characters (id, sheet, review_status, is_npc) values (
      '60000000-0000-0000-0000-000000000006',
      '{"storageVersion":"v1","name":"Unauthorized NPC","attributes":[],"skills":[],"origins":[]}', 'submitted', true
    );
    raise exception 'Players cannot create NPCs';
  exception when insufficient_privilege then null;
  end;
end $$;
update public.campaign_characters set review_status = 'submitted' where character_name = 'Old draft';

set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000001';
update public.campaign_characters set player_facing = true, show_cult_relationships = true where character_name = 'NPC';
update public.campaign_characters set sheet = jsonb_set(sheet, '{name}', '"GM edited PC"'), review_status = 'approved'
  where character_name = 'Submitted PC';

set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000002';
do $$ begin
  if not exists (select 1 from public.campaign_characters where character_name = 'GM edited PC' and review_status = 'approved')
    or not exists (select 1 from public.campaign_characters where character_name = 'Old draft' and review_status = 'submitted') then
    raise exception 'Players can see their locked roster PCs and GM updates';
  end if;
  if exists (select 1 from public.campaign_characters where is_npc)
    or exists (select 1 from public.character_gm_sheets) or exists (select 1 from public.campaign_npc_links) then
    raise exception 'Raw NPC sheets, private sheets and links must never be available';
  end if;
  if not exists (select 1 from public.campaign_player_npcs where owner_id is null and sheet->>'name' = 'NPC'
    and sheet ? 'cultRelationships' and not (sheet ?| array['other','inventory','manualLC','gmNotes'])) then
    raise exception 'A Discord user without enrollment sees only the permitted NPC fields';
  end if;
  if not exists (select 1 from public.campaign_player_dossiers where dossier->>'biography' = 'Visible bio'
    and not (dossier ?| array['notes','hiddenField'])) then
    raise exception 'Published Dossiers must include only the three player-facing fields';
  end if;
  if has_table_privilege(current_user, 'public.campaign_player_npcs', 'UPDATE,INSERT,DELETE') then
    raise exception 'The published NPC projection must be read-only';
  end if;
end $$;

set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000003';
set local request.jwt.claims = '{"app_metadata":{"provider":"email"},"user_metadata":{"provider":"discord"}}';
do $$ begin
  if exists (select 1 from public.campaign_player_npcs) or exists (select 1 from public.campaign_player_dossiers) then
    raise exception 'Other providers cannot read published NPCs';
  end if;
  begin
    insert into public.campaign_characters (id, sheet, review_status) values (
      '60000000-0000-0000-0000-000000000004','{"storageVersion":"v1","name":"Email submit","attributes":[],"skills":[],"origins":[]}', 'submitted'
    );
    raise exception 'Other providers cannot submit';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claims = '{"app_metadata":{"provider":"discord"}}';
do $$ begin
  if exists (select 1 from public.campaign_characters) then raise exception 'Other Discord players cannot read private PCs'; end if;
  if (select count(*) from public.campaign_player_npcs) <> 1 then raise exception 'Discord automatically grants published access'; end if;
end $$;

set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000001';
update public.campaign_characters set show_inventory = true, show_cult_relationships = false, show_other = true where character_name = 'NPC';
set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000002';
do $$ begin
  if not exists (select 1 from public.campaign_player_npcs where sheet ?& array['inventory','manualLC','other']
    and not (sheet ? 'cultRelationships')) then raise exception 'Each switch controls its own tab payload'; end if;
end $$;

set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000001';
update public.campaign_characters set player_facing = false where character_name = 'NPC';
set local request.jwt.claim.sub = '50000000-0000-0000-0000-000000000002';
do $$ begin
  if exists (select 1 from public.campaign_player_npcs) or exists (select 1 from public.campaign_player_dossiers) then
    raise exception 'Unpublishing must immediately block future sheet and Dossier access';
  end if;
end $$;

set local role anon;
do $$ begin
  if has_table_privilege(current_user, 'public.campaign_player_npcs', 'SELECT')
    or has_table_privilege(current_user, 'public.campaign_player_dossiers', 'SELECT') then
    raise exception 'Signed-out visitors cannot read either published view';
  end if;
end $$;
rollback;
