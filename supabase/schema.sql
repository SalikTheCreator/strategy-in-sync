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
  values (coalesce(nullif(trim(workspace_name), ''), 'Northstar Ops'), public.make_invite_code(), auth.uid())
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
  for update using (public.workspace_role(workspace_id) in ('admin', 'super_user'))
  with check (
    public.workspace_role(workspace_id) = 'super_user'
    or (
      public.workspace_role(workspace_id) = 'admin'
      and role in ('employee', 'manager')
    )
  );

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
create policy state_insert on public.workspace_state
  for insert with check (public.is_workspace_member(workspace_id));

drop policy if exists state_update on public.workspace_state;
create policy state_update on public.workspace_state
  for update using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

grant execute on function public.create_workspace(text, text, text) to authenticated;
grant execute on function public.join_workspace(text, text, text) to authenticated;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.workspace_role(uuid) to authenticated;

alter publication supabase_realtime add table public.workspace_state;
alter publication supabase_realtime add table public.workspace_members;
