-- Run after all roster migrations. Test fixtures roll back.
begin;
insert into auth.users (id) values
  ('90000000-0000-0000-0000-000000000001'), ('90000000-0000-0000-0000-000000000002'), ('90000000-0000-0000-0000-000000000003');
insert into public.campaign_gms (user_id) values ('90000000-0000-0000-0000-000000000001');
insert into public.campaign_characters (id, owner_id, sheet) values (
  '91000000-0000-0000-0000-000000000003', '90000000-0000-0000-0000-000000000002',
  '{"storageVersion":"v1","name":"Old draft","attributes":[],"skills":[],"origins":[]}'
);

set local role authenticated;
set local request.jwt.claims = '{"app_metadata":{"provider":"discord"}}';
set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000002';
insert into public.campaign_characters (id, sheet, review_status, roster_dossier) values (
  '91000000-0000-0000-0000-000000000001',
  '{"storageVersion":"v1","name":"New PC","attributes":[],"skills":[],"origins":[],"inventory":["secret gear"],"other":{"notes":["private note"]},"cultRelationships":{"judges":4}}',
  'submitted', '{"biography":"Player submitted bio","extra":"not public"}'
);
do $$ begin
  if not exists (select 1 from public.campaign_characters where character_name = 'New PC' and sheet ? 'inventory'
                  and roster_dossier->>'biography' = 'Player submitted bio') then raise exception 'An owner can read the full sheet and Dossier'; end if;
  update public.campaign_characters set roster_dossier = '{}' where character_name = 'New PC';
  if found then raise exception 'An owner cannot edit a submitted Dossier'; end if;
  delete from public.campaign_characters where character_name = 'New PC';
  if found then raise exception 'An owner cannot delete their entry'; end if;
  begin
    update public.campaign_characters set review_status = 'submitted', roster_dossier = '{"biography":"changed"}'
      where character_name = 'Old draft';
    raise exception 'A pre-upgrade draft cannot rewrite the cloud Dossier at submission';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000003';
do $$ begin
  if exists (select 1 from public.campaign_characters) or exists (select 1 from public.campaign_player_npcs) then
    raise exception 'Other players cannot read a submission before approval and sharing'; end if;
end $$;

set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000001';
update public.campaign_characters set review_status = 'approved' where character_name = 'New PC';
set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000003';
do $$ begin
  if exists (select 1 from public.campaign_player_npcs) then raise exception 'Private approval must not publish'; end if;
end $$;

set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000001';
update public.campaign_characters set pc_player_facing = true where character_name = 'New PC';
insert into public.character_gm_sheets (owner_id, character_id, sheet_type, content) values
  (auth.uid(), '91000000-0000-0000-0000-000000000001', 'gm-notes', '{"notes":"not public"}');
insert into public.campaign_characters (id, sheet, is_npc) values (
  '91000000-0000-0000-0000-000000000002','{"storageVersion":"v1","name":"Linked NPC","attributes":[],"skills":[],"origins":[]}',true
);
insert into public.campaign_npc_links (npc_id, pc_id) values
  ('91000000-0000-0000-0000-000000000002', '91000000-0000-0000-0000-000000000001');

set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000003';
do $$ begin
  if exists (select 1 from public.campaign_characters) or exists (select 1 from public.character_gm_sheets)
    or exists (select 1 from public.campaign_npc_links) then raise exception 'Other players cannot read private tables'; end if;
  if not exists (select 1 from public.campaign_player_npcs where owner_id is null and sheet->>'name' = 'New PC' and not is_npc
    and not (sheet ?| array['inventory','other','cultRelationships'])) then raise exception 'Only the PC main sheet is shared'; end if;
  if not exists (select 1 from public.campaign_player_dossiers where dossier->>'biography' = 'Player submitted bio'
    and not (dossier ?| array['extra','notes'])) then raise exception 'Only the three Dossier fields are shared'; end if;
end $$;

set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000002';
do $$ begin
  if exists (select 1 from public.campaign_player_npcs where not is_npc) then raise exception 'The owner gets the full sheet, not a duplicate slim card'; end if;
  if exists (select 1 from public.character_gm_sheets) then raise exception 'The owner cannot see GM Notes'; end if;
end $$;

set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000001';
delete from public.campaign_characters where character_name = 'New PC';
do $$ begin
  if exists (select 1 from public.campaign_characters where character_name = 'New PC')
    or exists (select 1 from public.character_gm_sheets where character_id = '91000000-0000-0000-0000-000000000001')
    or exists (select 1 from public.campaign_npc_links) then raise exception 'Deleting the cloud PC removes the sheet, private records, and associations'; end if;
  if not exists (select 1 from public.campaign_characters where character_name = 'Linked NPC') then raise exception 'Deleting a PC must not delete its associated NPC'; end if;
end $$;

set local request.jwt.claim.sub = '90000000-0000-0000-0000-000000000003';
do $$ begin
  if exists (select 1 from public.campaign_player_npcs) or exists (select 1 from public.campaign_player_dossiers) then
    raise exception 'A deleted PC vanishes from both published feeds'; end if;
end $$;
rollback;
