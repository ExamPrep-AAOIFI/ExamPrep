-- Round 2, Step D: keeping learners coming back.
-- Study partners, weekly recap and partner notifications, and their push switches.
-- Run once in the Supabase SQL Editor, after 20270101000000_study_plan.sql.

-- 1. Push switches (users may change them in Profile → Notifications).
alter table public.profiles
  add column if not exists push_partner boolean not null default true,
  add column if not exists push_weekly_recap boolean not null default true;

grant update (push_partner, push_weekly_recap) on public.profiles to authenticated;

-- 2. Study partners: one friend at a time. Written only by the server (admin
--    client, after checking the user, the friendship and blocks); each person
--    reads the rows they are part of.
create table if not exists public.study_partners (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  -- Last nudge each way (one a day).
  requester_nudged_at timestamptz,
  addressee_nudged_at timestamptz,
  check (requester_id <> addressee_id)
);

create unique index if not exists study_partners_pair_idx
  on public.study_partners (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists study_partners_addressee_idx on public.study_partners (addressee_id);

alter table public.study_partners enable row level security;

drop policy if exists "Partners read their own rows" on public.study_partners;
create policy "Partners read their own rows" on public.study_partners
  for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

revoke insert, update, delete on public.study_partners from anon, authenticated;
grant select on public.study_partners to authenticated;

-- 3. Server-added notifications: reminders, the weekly recap and study partners.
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
  if p_type not in (
    'daily_ready', 'streak_reminder', 'exam_reminder', 'weekly_recap',
    'partner_request', 'partner_accepted', 'partner_nudge'
  ) then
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
