-- Run in the SQL Editor of a test project after applying the migration.
-- Every fixture is rolled back, and no Discord account is required.
begin;

insert into auth.users (id) values
  ('10000000-0000-0000-0000-000000000001'), -- owner GM
  ('10000000-0000-0000-0000-000000000002'), -- player
  ('10000000-0000-0000-0000-000000000003'); -- other GM
insert into public.campaign_gms (user_id) values
  ('10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000003');

set local role anon;
do $$ begin
  if has_table_privilege(current_user, 'public.character_gm_sheets', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege(current_user, 'public.campaign_gms', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Anonymous users must have no table access';
  end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';

insert into public.character_gm_sheets (owner_id, character_id, sheet_type, content) values
  (auth.uid(), '20000000-0000-0000-0000-000000000001', 'dossier', '{"biography":"private"}'),
  (auth.uid(), '20000000-0000-0000-0000-000000000001', 'gm-notes', '{"notes":"private"}');
insert into public.character_gm_sheets (owner_id, character_id, sheet_type, content) values
  (auth.uid(), '20000000-0000-0000-0000-000000000001', 'dossier', '{"biography":"updated"}')
on conflict (owner_id, character_id, sheet_type) do update set content = excluded.content;
do $$ begin
  if (select count(*) from public.character_gm_sheets) <> 2 or not exists (
    select 1 from public.character_gm_sheets where content = '{"biography":"updated"}'
  ) then
    raise exception 'The owner must be able to create, update, and read both sheets';
  end if;
end $$;

set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
do $$ begin
  if exists (select 1 from public.campaign_gms) or exists (select 1 from public.character_gm_sheets) then
    raise exception 'A player must not read GM records';
  end if;
  update public.character_gm_sheets set content = '{}'::jsonb;
  if found then raise exception 'A player must not update GM sheets'; end if;
  begin
    insert into public.campaign_gms (user_id) values (auth.uid());
    raise exception 'A player must not grant themselves access';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.character_gm_sheets values
      (auth.uid(), '20000000-0000-0000-0000-000000000001', 'dossier', '{}'::jsonb);
    raise exception 'A player must not create GM sheets';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000003';
do $$ begin
  if (select count(*) from public.campaign_gms) <> 1 or exists (select 1 from public.character_gm_sheets) then
    raise exception 'Other GMs must not see the owner’s records';
  end if;
  begin
    insert into public.character_gm_sheets values
      ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'dossier', '{}'::jsonb);
    raise exception 'A GM must not write sheets on behalf of another GM';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
delete from public.campaign_gms where user_id = '10000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
do $$ begin
  if exists (select 1 from public.character_gm_sheets) then
    raise exception 'Revoking GM access must hide previously owned sheets';
  end if;
end $$;

rollback;
