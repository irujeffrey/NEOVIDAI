-- NEOVIDAI personal-first, multi-creator-ready data foundation.
-- Run this in the Supabase SQL Editor for your project.

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  format text not null check (format in ('short', 'landscape', 'square')),
  status text not null default 'script_ready'
    check (status in ('script_ready', 'rendered', 'published', 'archived')),
  plan jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_user_updated_idx
  on public.projects (user_id, updated_at desc);

alter table public.projects enable row level security;

drop policy if exists "Creators can read their own projects" on public.projects;
create policy "Creators can read their own projects"
  on public.projects for select
  using (auth.uid() = user_id);

drop policy if exists "Creators can create their own projects" on public.projects;
create policy "Creators can create their own projects"
  on public.projects for insert
  with check (auth.uid() = user_id);

drop policy if exists "Creators can update their own projects" on public.projects;
create policy "Creators can update their own projects"
  on public.projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Creators can delete their own projects" on public.projects;
create policy "Creators can delete their own projects"
  on public.projects for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.projects to authenticated;

-- Render asset metadata is stored separately from the editable scene plan.
alter table public.projects add column if not exists render_url text;
alter table public.projects add column if not exists render_public_id text;
alter table public.projects add column if not exists render_format text;
alter table public.projects add column if not exists render_duration numeric;

-- Render progress is persisted so interrupted renders can be recovered clearly.
alter table public.projects drop constraint if exists projects_status_check;
alter table public.projects add constraint projects_status_check
  check (status in ('script_ready', 'rendering', 'render_failed', 'rendered', 'published', 'archived'));
