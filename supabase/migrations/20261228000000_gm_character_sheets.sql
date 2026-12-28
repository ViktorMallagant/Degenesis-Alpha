begin;

create table public.campaign_gms (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.campaign_gms enable row level security;
revoke all on table public.campaign_gms from public, anon, authenticated;
grant select on table public.campaign_gms to authenticated;

-- Signed-in accounts can only check their own membership. Only a database
-- administrator can grant or revoke GM access.
create policy read_own_gm_membership on public.campaign_gms
  for select to authenticated using (user_id = (select auth.uid()));

create table public.character_gm_sheets (
  owner_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null,
  sheet_type text not null check (sheet_type in ('dossier', 'gm-notes')),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  primary key (owner_id, character_id, sheet_type)
);
alter table public.character_gm_sheets enable row level security;
revoke all on table public.character_gm_sheets from public, anon, authenticated;
grant select, insert, update on table public.character_gm_sheets to authenticated;

create policy gm_select_own_sheets on public.character_gm_sheets
  for select to authenticated
  using (owner_id = (select auth.uid()) and owner_id in (select user_id from public.campaign_gms));

create policy gm_insert_own_sheets on public.character_gm_sheets
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and owner_id in (select user_id from public.campaign_gms));

create policy gm_update_own_sheets on public.character_gm_sheets
  for update to authenticated
  using (owner_id = (select auth.uid()) and owner_id in (select user_id from public.campaign_gms))
  with check (owner_id = (select auth.uid()) and owner_id in (select user_id from public.campaign_gms));

commit;
