-- Strategy in Sync — free Cloud Sync schema
-- Paste this whole file into the Supabase SQL editor and run it once.

create extension if not exists "pgcrypto";

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null default 'Member',
  email text not null default '',
  role text not null check (role in ('employee', 'manager', 'admin', 'super_user')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.workspace_state (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  revision integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

create index if not exists workspace_members_user_idx on public.workspace_members (user_id);
create index if not exists workspaces_invite_idx on public.workspaces (invite_code);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_state enable row level security;

create or replace function public.is_workspace_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = ws and user_id = auth.uid()
  );
$$;

create or replace function public.workspace_role(ws uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.workspace_members
  where workspace_id = ws and user_id = auth.uid()
  limit 1;
$$;

create or replace function public.make_invite_code()
returns text
language plpgsql
as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := '';
  i integer;
begin
  for i in 1..8 loop
    code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return code;
end;
$$;

create or replace function public.create_workspace(workspace_name text, member_name text, member_email text)
returns public.workspaces
language plpgsql
security definer
set search_path = public
as $$
declare
  created public.workspaces;
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;
  insert into public.workspaces (name, invite_code, created_by)
  values (coalesce(nullif(trim(workspace_name), ''), 'Workspace'), public.make_invite_code(), auth.uid())
  returning * into created;

  insert into public.workspace_members (workspace_id, user_id, display_name, email, role)
  values (created.id, auth.uid(), coalesce(nullif(trim(member_name), ''), 'Owner'), coalesce(member_email, ''), 'super_user');

  insert into public.workspace_state (workspace_id, revision, payload, updated_by)
  values (created.id, 0, '{}'::jsonb, auth.uid());

  return created;
end;
$$;

create or replace function public.join_workspace(code text, member_name text, member_email text)
returns public.workspaces
language plpgsql
security definer
set search_path = public
as $$
declare
  found public.workspaces;
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;
  select * into found from public.workspaces where invite_code = upper(trim(code));
  if found.id is null then
    raise exception 'Invite code not found';
  end if;
  insert into public.workspace_members (workspace_id, user_id, display_name, email, role)
  values (found.id, auth.uid(), coalesce(nullif(trim(member_name), ''), 'Member'), coalesce(member_email, ''), 'employee')
  on conflict (workspace_id, user_id) do nothing;
  return found;
end;
$$;

drop policy if exists workspaces_select on public.workspaces;
create policy workspaces_select on public.workspaces
  for select using (public.is_workspace_member(id) or created_by = auth.uid());

drop policy if exists members_select on public.workspace_members;
create policy members_select on public.workspace_members
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists members_update on public.workspace_members;
create policy members_update on public.workspace_members
  for update using (
    public.workspace_role(workspace_id) = 'super_user'
    or (
      public.workspace_role(workspace_id) = 'admin'
      and role in ('employee', 'manager')
    )
  )
  with check (
    public.workspace_role(workspace_id) = 'super_user'
    or (
      public.workspace_role(workspace_id) = 'admin'
      and role in ('employee', 'manager')
    )
  );

create or replace function public.protect_member_identity()
returns trigger
language plpgsql
as $$
begin
  if new.workspace_id <> old.workspace_id or new.user_id <> old.user_id then
    raise exception 'Workspace membership identity cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists workspace_members_protect_identity on public.workspace_members;
create trigger workspace_members_protect_identity
before update on public.workspace_members
for each row execute function public.protect_member_identity();

drop policy if exists members_delete on public.workspace_members;
create policy members_delete on public.workspace_members
  for delete using (
    public.workspace_role(workspace_id) = 'super_user'
    or (
      public.workspace_role(workspace_id) = 'admin'
      and role in ('employee', 'manager')
    )
  );

drop policy if exists state_select on public.workspace_state;
create policy state_select on public.workspace_state
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists state_insert on public.workspace_state;
drop policy if exists state_update on public.workspace_state;

revoke insert, update, delete on public.workspace_state from anon, authenticated;
revoke select (invite_code) on public.workspaces from anon, authenticated;

create or replace function public.save_workspace_state(ws uuid, expected_revision integer, next_payload jsonb)
returns public.workspace_state
language plpgsql
security definer
set search_path = public
as $$
declare
  current_row public.workspace_state;
  saved public.workspace_state;
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;
  if not public.is_workspace_member(ws) then
    raise exception 'You are not a member of this workspace';
  end if;
  if next_payload is null or jsonb_typeof(next_payload) <> 'object' then
    raise exception 'Workspace payload must be an object';
  end if;
  select * into current_row from public.workspace_state where workspace_id = ws for update;
  if current_row.workspace_id is null then
    insert into public.workspace_state (workspace_id, revision, payload, updated_at, updated_by)
    values (ws, 1, next_payload, now(), auth.uid())
    returning * into saved;
    return saved;
  end if;
  if current_row.revision <> expected_revision then
    raise exception 'Workspace was updated by someone else. Refresh and try again.';
  end if;
  update public.workspace_state
  set revision = expected_revision + 1,
      payload = next_payload,
      updated_at = now(),
      updated_by = auth.uid()
  where workspace_id = ws
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.workspace_invite_code(ws uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  code text;
begin
  if public.workspace_role(ws) not in ('admin', 'super_user') then
    return null;
  end if;
  select invite_code into code from public.workspaces where id = ws;
  return code;
end;
$$;

create or replace function public.rename_workspace(ws uuid, workspace_name text)
returns public.workspaces
language plpgsql
security definer
set search_path = public
as $$
declare
  updated public.workspaces;
  next_name text := nullif(trim(workspace_name), '');
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;
  if public.workspace_role(ws) not in ('admin', 'super_user') then
    raise exception 'Only Admins and Super Users can rename the workspace';
  end if;
  if next_name is null then
    raise exception 'Enter a workspace name';
  end if;
  update public.workspaces
  set name = next_name
  where id = ws
  returning * into updated;
  if updated.id is null then
    raise exception 'Workspace not found';
  end if;
  return updated;
end;
$$;

create or replace function public.update_own_display_name(ws uuid, member_name text)
returns public.workspace_members
language plpgsql
security definer
set search_path = public
as $$
declare
  updated public.workspace_members;
  next_name text := nullif(trim(member_name), '');
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;
  if next_name is null then
    raise exception 'Enter a display name';
  end if;
  update public.workspace_members
  set display_name = next_name
  where workspace_id = ws and user_id = auth.uid()
  returning * into updated;
  if updated.user_id is null then
    raise exception 'Workspace membership not found';
  end if;
  return updated;
end;
$$;

grant execute on function public.create_workspace(text, text, text) to authenticated;
grant execute on function public.join_workspace(text, text, text) to authenticated;
grant execute on function public.rename_workspace(uuid, text) to authenticated;
grant execute on function public.update_own_display_name(uuid, text) to authenticated;
grant execute on function public.save_workspace_state(uuid, integer, jsonb) to authenticated;
grant execute on function public.workspace_invite_code(uuid) to authenticated;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.workspace_role(uuid) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.workspace_state;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.workspace_members;
exception
  when duplicate_object then null;
end $$;
