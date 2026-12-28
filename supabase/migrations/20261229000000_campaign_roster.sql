begin;

create table public.campaign_players (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.campaign_players enable row level security;
revoke all on public.campaign_players from public, anon, authenticated;
grant select, insert, delete on public.campaign_players to authenticated;
create policy read_campaign_players on public.campaign_players for select to authenticated
  using (user_id = (select auth.uid()) or exists (select 1 from public.campaign_gms));
create policy admit_campaign_player on public.campaign_players for insert to authenticated
  with check (exists (select 1 from public.campaign_gms));
create policy remove_campaign_player on public.campaign_players for delete to authenticated
  using (exists (select 1 from public.campaign_gms));

create table public.campaign_characters (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id),
  sheet jsonb not null check (
    octet_length(sheet::text) <= 2097152 and
    (jsonb_typeof(sheet) = 'object' and sheet->>'storageVersion' = 'v1' and
     jsonb_typeof(sheet->'name') = 'string' and char_length(trim(sheet->>'name')) between 1 and 200 and
     jsonb_typeof(sheet->'attributes') = 'array' and jsonb_typeof(sheet->'skills') = 'array' and
     jsonb_typeof(sheet->'origins') = 'array') is true
  ),
  character_name text generated always as (sheet->>'name') stored,
  cult text generated always as (sheet->>'cult') stored,
  is_npc boolean not null default false,
  player_facing boolean not null default false check (not player_facing or is_npc),
  review_status text not null default 'draft' check (review_status in ('draft','submitted','approved','changes_requested')),
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);
create index campaign_characters_owner_idx on public.campaign_characters (owner_id);
alter table public.campaign_characters enable row level security;
revoke all on public.campaign_characters from public, anon, authenticated;
grant select on public.campaign_characters to authenticated;
grant insert (id, owner_id, sheet, is_npc) on public.campaign_characters to authenticated;
grant update (sheet, player_facing, review_status) on public.campaign_characters to authenticated;

create policy read_campaign_characters on public.campaign_characters for select to authenticated
  using ((owner_id = (select auth.uid()) and not is_npc)
    or (exists (select 1 from public.campaign_gms) and (is_npc or review_status <> 'draft'))
    or (is_npc and player_facing and exists (
      select 1 from public.campaign_players where user_id = (select auth.uid())
    )));
create policy create_campaign_character on public.campaign_characters for insert to authenticated
  with check (owner_id = (select auth.uid()) and (exists (select 1 from public.campaign_gms)
    or (not is_npc and exists (select 1 from public.campaign_players where user_id = (select auth.uid())))));
create policy update_campaign_character on public.campaign_characters for update to authenticated
  using (owner_id = (select auth.uid()) or (
    exists (select 1 from public.campaign_gms) and (is_npc or review_status <> 'draft')
  ))
  with check (owner_id = (select auth.uid()) or (
    exists (select 1 from public.campaign_gms) and (is_npc or review_status <> 'draft')
  ));

-- Field and transition checks run as the authenticated caller, never as a privileged definer.
create function public.check_campaign_character_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  gm boolean := exists (select 1 from public.campaign_gms);
  owner boolean := old.owner_id = (select auth.uid());
  player boolean := exists (select 1 from public.campaign_players where user_id = (select auth.uid()));
begin
  if new.sheet is distinct from old.sheet and (not owner or not (gm or (player and not old.is_npc))) then
    raise exception 'Only the owner may edit this sheet' using errcode = '42501';
  end if;
  if new.player_facing is distinct from old.player_facing and not gm then
    raise exception 'Only a GM may change visibility' using errcode = '42501';
  end if;
  if new.review_status is distinct from old.review_status or
      (not old.is_npc and new.sheet is distinct from old.sheet) then
    if not old.is_npc and owner and new.review_status = 'draft' then
      null;
    elsif not old.is_npc and owner and new.review_status = 'submitted' and (gm or player) then
      null;
    elsif not old.is_npc and gm and new.sheet is not distinct from old.sheet and
        old.review_status = 'submitted' and new.review_status in ('approved','changes_requested') then
      null;
    else
      raise exception 'This review status change is not allowed' using errcode = '42501';
    end if;
  end if;
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;
create trigger campaign_character_update before update on public.campaign_characters
  for each row execute function public.check_campaign_character_update();
revoke all on function public.check_campaign_character_update() from public, anon, authenticated;

-- Associations are campaign-management data, not part of a visible NPC sheet.
create table public.campaign_npc_links (
  npc_id uuid primary key references public.campaign_characters(id),
  pc_id uuid not null references public.campaign_characters(id),
  check (npc_id <> pc_id)
);
alter table public.campaign_npc_links enable row level security;
revoke all on public.campaign_npc_links from public, anon, authenticated;
grant select, insert, update, delete on public.campaign_npc_links to authenticated;
create policy read_campaign_npc_links on public.campaign_npc_links for select to authenticated
  using (exists (select 1 from public.campaign_gms));
create policy add_campaign_npc_links on public.campaign_npc_links for insert to authenticated
  with check (exists (select 1 from public.campaign_gms)
    and exists (select 1 from public.campaign_characters c where c.id = npc_id and c.is_npc)
    and exists (select 1 from public.campaign_characters c where c.id = pc_id and not c.is_npc));
create policy edit_campaign_npc_links on public.campaign_npc_links for update to authenticated
  using (exists (select 1 from public.campaign_gms))
  with check (exists (select 1 from public.campaign_gms)
    and exists (select 1 from public.campaign_characters c where c.id = npc_id and c.is_npc)
    and exists (select 1 from public.campaign_characters c where c.id = pc_id and not c.is_npc));
create policy remove_campaign_npc_links on public.campaign_npc_links for delete to authenticated
  using (exists (select 1 from public.campaign_gms));

commit;
