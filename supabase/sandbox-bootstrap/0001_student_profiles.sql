-- SANDBOX BOOTSTRAP ONLY. Not a migration: it lives outside supabase/migrations on purpose, so
-- `supabase db push` never sends it to production, where public.student_profiles already exists
-- (it was created outside this repository's migration files).
--
-- Why: the browser sign-up and dashboard (auth.js) read and write public.student_profiles with the
-- publishable key, but no file in supabase/migrations creates it. A fresh Sandbox database needs it.
-- The shape below is derived from what auth.js reads and writes (id, full_name, created_at).
-- Before relying on it, compare it with the production table definition, policies and grants, and
-- adjust this file to match. Apply it to the Sandbox project only, AFTER all supabase/migrations files.

create table if not exists public.student_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;

revoke all on table public.student_profiles from public, anon, authenticated;
grant select, insert, update on table public.student_profiles to authenticated;
grant select, insert, update, delete on table public.student_profiles to service_role;

-- A signed-in student can read, create and update only their own profile row.
drop policy if exists student_profiles_select_own on public.student_profiles;
create policy student_profiles_select_own on public.student_profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists student_profiles_insert_own on public.student_profiles;
create policy student_profiles_insert_own on public.student_profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists student_profiles_update_own on public.student_profiles;
create policy student_profiles_update_own on public.student_profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
