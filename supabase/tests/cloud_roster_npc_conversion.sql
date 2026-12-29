-- Run after all migrations. Test fixtures roll back.
begin;
insert into auth.users (id) values
  ('70000000-0000-0000-0000-000000000001'), ('70000000-0000-0000-0000-000000000002');
insert into public.campaign_gms (user_id) values ('70000000-0000-0000-0000-000000000001');

set local role authenticated;
set local request.jwt.claims = '{"app_metadata":{"provider":"discord"}}';
set local request.jwt.claim.sub = '70000000-0000-0000-0000-000000000002';
insert into public.campaign_characters (id, sheet, review_status) values (
  '80000000-0000-0000-0000-000000000002',
  '{"storageVersion":"v1","name":"Player PC","attributes":[],"skills":[],"origins":[]}', 'submitted');
do $$ begin
  update public.campaign_characters set is_npc = true, review_status = 'draft' where character_name = 'Player PC';
  if found then raise exception 'Players cannot convert their own submitted PC'; end if;
end $$;

set local request.jwt.claim.sub = '70000000-0000-0000-0000-000000000001';
insert into public.campaign_characters (id, sheet, review_status) values (
  '80000000-0000-0000-0000-000000000001',
  '{"storageVersion":"v1","name":"NPC saved as PC","attributes":[],"skills":[],"origins":[]}', 'submitted');
insert into public.character_gm_sheets (owner_id, character_id, sheet_type, content) values
  (auth.uid(),'80000000-0000-0000-0000-000000000001','dossier','{"biography":"Visible once published"}'),
  (auth.uid(),'80000000-0000-0000-0000-000000000001','gm-notes','{"notes":"always private"}');
insert into public.campaign_characters (id, sheet, is_npc) values (
  '80000000-0000-0000-0000-000000000003',
  '{"storageVersion":"v1","name":"Linked NPC","attributes":[],"skills":[],"origins":[]}', true);
insert into public.campaign_npc_links (npc_id, pc_id) values (
  '80000000-0000-0000-0000-000000000003', '80000000-0000-0000-0000-000000000001');

do $$ begin
  begin
    update public.campaign_characters set is_npc = true, review_status = 'draft' where character_name = 'Player PC';
    raise exception 'GMs cannot convert a different owner’s PC';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.campaign_characters set is_npc = true, review_status = 'draft', player_facing = true where character_name = 'NPC saved as PC';
    raise exception 'Conversion cannot implicitly publish';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.campaign_characters set is_npc = true, review_status = 'draft' where character_name = 'NPC saved as PC';
    raise exception 'Conversion must preserve valid Associated Player Character links';
  exception when check_violation then null;
  end;
end $$;

delete from public.campaign_npc_links where npc_id = '80000000-0000-0000-0000-000000000003';
update public.campaign_characters set is_npc = true, review_status = 'draft'
where character_name = 'NPC saved as PC' and revision = 1;
do $$ begin
  if not exists (select 1 from public.campaign_characters where id = '80000000-0000-0000-0000-000000000001'
    and is_npc and not player_facing and revision = 2 and review_status = 'draft' and sheet->>'name' = 'NPC saved as PC') then
    raise exception 'Conversion preserves the same ID and sheet and defaults to GM-only';
  end if;
  if (select count(*) from public.character_gm_sheets where character_id = '80000000-0000-0000-0000-000000000001') <> 2 then
    raise exception 'Conversion preserves linked Dossier and GM Notes';
  end if;
end $$;

set local request.jwt.claim.sub = '70000000-0000-0000-0000-000000000002';
do $$ begin
  if exists (select 1 from public.campaign_player_npcs) then raise exception 'Converted NPC is private until explicitly published'; end if;
end $$;
set local request.jwt.claim.sub = '70000000-0000-0000-0000-000000000001';
update public.campaign_characters set player_facing = true where character_name = 'NPC saved as PC';

set local request.jwt.claim.sub = '70000000-0000-0000-0000-000000000002';
do $$ begin
  if not exists (select 1 from public.campaign_player_dossiers where dossier->>'biography' = 'Visible once published')
    or exists (select 1 from public.character_gm_sheets) then
    raise exception 'Publishing after conversion exposes the Dossier only through the approved projection';
  end if;
end $$;
rollback;
