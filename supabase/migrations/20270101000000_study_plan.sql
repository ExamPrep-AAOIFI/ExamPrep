-- Round 2, Step C: the CPSS study plan, exam reminders, fixed mock papers
-- and "never re-lock" for standards.
-- Run once in the Supabase SQL Editor, after 20261231000000_onboarding.sql.

-- 1. The student's weekly rest day (0 = Sunday … 6 = Saturday; Friday by default)
--    and a switch for registration and exam reminders.
alter table public.profiles
  add column if not exists rest_day smallint not null default 5 check (rest_day between 0 and 6),
  add column if not exists push_exam_reminders boolean not null default true;

grant update (rest_day, push_exam_reminders) on public.profiles to authenticated;

-- 2. Fixed mock papers: Mock 1 … Mock 10 (null = a mixed mock).
alter table public.mock_attempts
  add column if not exists paper smallint check (paper between 1 and 10);

-- 3. Standards a student has seen open. A standard stays open for good, even
--    when a new standard is published before it in the pathway. Written only
--    by the server (admin client); students read their own rows.
create table if not exists public.standard_unlocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  standard text not null check (standard ~ '^[a-z0-9]{1,20}$'),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, standard)
);

alter table public.standard_unlocks enable row level security;

drop policy if exists "Students read their own unlocks" on public.standard_unlocks;
create policy "Students read their own unlocks" on public.standard_unlocks
  for select to authenticated using ((select auth.uid()) = user_id);

revoke insert, update, delete on public.standard_unlocks from anon, authenticated;
grant select on public.standard_unlocks to authenticated;

-- 4. Reminder notifications: also the CPSS registration and exam reminders.
create or replace function public.add_reminder_notification(
  p_user uuid, p_type text, p_title text, p_body text, p_link text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if p_type not in ('daily_ready', 'streak_reminder', 'exam_reminder') then
    raise exception 'Unknown reminder type %', p_type;
  end if;
  insert into public.notifications (user_id, type, title, body, link)
  values (p_user, p_type, p_title, p_body, p_link)
  returning id into new_id;
  return new_id;
end;
$$;
revoke execute on function public.add_reminder_notification(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.add_reminder_notification(uuid, text, text, text, text) to service_role;
