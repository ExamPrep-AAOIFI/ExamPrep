-- Profiles: one row per user, created automatically on sign-up.
--
-- Roles: student (default), reviewer, admin.
-- Users can read and update only their own profile, and can never change
-- their own role. Roles are changed by an admin in the Supabase SQL Editor
-- (see CLAUDE.md).

-- 1. Table ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  role text not null default 'student'
    check (role in ('student', 'reviewer', 'admin')),
  time_zone text check (char_length(time_zone) <= 64),
  exam_date date,
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'One profile per user. Created by the on_auth_user_created trigger.';
comment on column public.profiles.role is 'student, reviewer or admin. Users cannot change their own role.';

-- 2. Row-level security ------------------------------------------------------

alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No insert or delete policies: profiles are created by the trigger below and
-- removed when the auth user is deleted (on delete cascade).

-- 3. Column privileges: users may update only these columns ------------------
-- Row-level security decides WHICH rows a user can touch; these grants decide
-- WHICH columns. Because "role" (and "id", "created_at") are not granted, any
-- attempt by a signed-in user to change them fails with "permission denied".

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, time_zone, exam_date) on table public.profiles to authenticated;

-- 4. Create a profile automatically when a user signs up ---------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The role is never taken from sign-up data (users control that data), so
  -- every new user starts as a student.
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(trim(new.raw_user_meta_data ->> 'display_name'), 80), '')
  );
  return new;
end;
$$;

-- Only the trigger should run this function.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
