-- Profile (first version): username, photo, goals, daily activity,
-- bookmarks and notes.
--
-- Run after 20261214000000_create_learning_progress.sql.

-- 1. New profile columns ---------------------------------------------------------

alter table public.profiles
  add column username text
    check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  add column avatar_url text
    check (char_length(avatar_url) <= 500),
  add column goal text not null default 'learn'
    check (goal in ('learn', 'cpss')),
  add column daily_goal_minutes smallint not null default 10
    check (daily_goal_minutes in (5, 10, 15, 20));

-- Usernames are unique whatever the letter case ("Amina" = "amina").
create unique index profiles_username_lower_idx
  on public.profiles (lower(username));

comment on column public.profiles.username is '3-20 letters, numbers or _. Unique, case-insensitive. Null until chosen.';
comment on column public.profiles.goal is 'learn (Learn Islamic finance) or cpss (Prepare for CPSS).';

-- Users may update only these columns (never role, id or created_at).
revoke update on table public.profiles from authenticated;
grant update (display_name, time_zone, exam_date, username, avatar_url, goal, daily_goal_minutes)
  on table public.profiles to authenticated;

-- 2. Username checks --------------------------------------------------------------

-- Names nobody may take.
create function public.is_reserved_username(name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(name) in (
    'admin', 'administrator', 'root', 'support', 'help', 'studyhub', 'study_hub',
    'aaoifi', 'moderator', 'reviewer', 'staff', 'system', 'official', 'null', 'undefined'
  );
$$;

-- Whether a username can be chosen. Profiles are private (row-level
-- security), so the sign-up form asks this function instead of the table.
create function public.username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select name ~ '^[A-Za-z0-9_]{3,20}$'
    and not public.is_reserved_username(name)
    and not exists (
      select 1 from public.profiles p where lower(p.username) = lower(name)
    );
$$;

revoke execute on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Stops a signed-in user from saving a reserved name directly.
alter table public.profiles
  add constraint profiles_username_not_reserved
  check (username is null or not public.is_reserved_username(username));

-- 3. Sign-up trigger: also copy the username ------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := nullif(trim(new.raw_user_meta_data ->> 'username'), '');
  chosen text := null;
  display text := nullif(left(trim(new.raw_user_meta_data ->> 'display_name'), 80), '');
begin
  -- The role is never taken from sign-up data (users control that data), so
  -- every new user starts as a student. The username is kept only when it is
  -- valid and free; otherwise it stays null and the app asks for one.
  if wanted is not null and public.username_available(wanted) then
    chosen := wanted;
  end if;

  begin
    insert into public.profiles (id, display_name, username)
    values (new.id, display, chosen);
  exception when unique_violation then
    -- Someone took the name a moment ago: never fail the sign-up.
    insert into public.profiles (id, display_name, username)
    values (new.id, display, null);
  end;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 4. Daily activity (minutes on lesson and quiz pages) -------------------------
-- Written only by the server (secret key) through record_activity_minute.

create table public.daily_activity (
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The day in the user's own time zone.
  day date not null,
  minutes integer not null default 0 check (minutes between 0 and 1440),
  -- The daily goal on that day, so changing the goal later doesn't rewrite history.
  goal_minutes smallint not null default 10,
  last_ping_at timestamptz not null default now(),
  primary key (user_id, day)
);

comment on table public.daily_activity is 'Active minutes per user per day. Written only by the server (record_activity_minute).';

alter table public.daily_activity enable row level security;

create policy "Users can read their own activity"
  on public.daily_activity
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.daily_activity from anon, authenticated;
grant select on table public.daily_activity to authenticated;
grant select, insert, update, delete on table public.daily_activity to service_role;

-- Adds one active minute, at most once every 55 seconds per user, so the
-- count can never run faster than real time. Returns today's minutes.
create function public.record_activity_minute(p_user uuid, p_day date, p_goal smallint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  result integer;
begin
  insert into public.daily_activity as a (user_id, day, minutes, goal_minutes, last_ping_at)
  values (p_user, p_day, 1, p_goal, now())
  on conflict (user_id, day) do update
    set minutes = least(a.minutes + 1, 1440),
        goal_minutes = excluded.goal_minutes,
        last_ping_at = now()
    where a.last_ping_at < now() - interval '55 seconds'
  returning minutes into result;

  if result is null then
    select minutes into result from public.daily_activity
    where user_id = p_user and day = p_day;
  end if;
  return result;
end;
$$;

revoke execute on function public.record_activity_minute(uuid, date, smallint) from public, anon, authenticated;
grant execute on function public.record_activity_minute(uuid, date, smallint) to service_role;

-- 5. Bookmarks and notes on lesson cards -------------------------------------------

create table public.lesson_bookmarks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  standard text not null check (char_length(standard) <= 20),
  lesson smallint not null check (lesson between 1 and 99),
  -- The card: its first heading id, or card-N.
  card_key text not null check (char_length(card_key) <= 120),
  card_title text not null default '' check (char_length(card_title) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, standard, lesson, card_key)
);

create table public.lesson_notes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  standard text not null check (char_length(standard) <= 20),
  lesson smallint not null check (lesson between 1 and 99),
  card_key text not null check (char_length(card_key) <= 120),
  card_title text not null default '' check (char_length(card_title) <= 200),
  body text not null check (char_length(body) between 1 and 2000),
  updated_at timestamptz not null default now(),
  -- One note per card.
  primary key (user_id, standard, lesson, card_key)
);

alter table public.lesson_bookmarks enable row level security;
alter table public.lesson_notes enable row level security;

create policy "Users manage their own bookmarks"
  on public.lesson_bookmarks
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own notes"
  on public.lesson_notes
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.lesson_bookmarks from anon, authenticated;
revoke all on table public.lesson_notes from anon, authenticated;
grant select, insert, update, delete on table public.lesson_bookmarks to authenticated;
grant select, insert, update, delete on table public.lesson_notes to authenticated;
grant select, insert, update, delete on table public.lesson_bookmarks to service_role;
grant select, insert, update, delete on table public.lesson_notes to service_role;

-- 6. Profile photos: Storage bucket "avatars" -------------------------------------
-- Public to read (photos are shown with a plain URL). Each user may write
-- only inside their own folder: avatars/<user id>/...

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Users can upload their own avatar"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update their own avatar"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own avatar"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Listing your own folder (to remove old photos) needs select on your files.
create policy "Users can list their own avatar files"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
