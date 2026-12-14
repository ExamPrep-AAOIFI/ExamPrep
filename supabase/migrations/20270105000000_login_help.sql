-- "Can't log in?": people who can't get into their account at all ask an
-- admin for help, without logging in. Only the server writes this table
-- (after checking the form and the limits); admins read it through the
-- admin client after getAdmin(). Each new request notifies every admin.
-- Run once in the Supabase SQL Editor, after 20270104000000_service_role_grants.sql.

create table if not exists public.login_help_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 254),
  name text not null default '' check (char_length(name) <= 80),
  message text not null check (char_length(message) between 5 and 1000),
  -- Whether an account with this email exists, and is confirmed (filled by the server).
  account_found boolean not null default false,
  email_confirmed boolean not null default false,
  status text not null default 'new' check (status in ('new', 'done')),
  handled_by uuid references auth.users (id) on delete set null,
  handled_at timestamptz,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists login_help_requests_status_idx on public.login_help_requests (status, created_at desc);
create index if not exists login_help_requests_email_idx on public.login_help_requests (lower(email), created_at desc);

alter table public.login_help_requests enable row level security;
-- No policies: students and visitors never read or write it directly.
revoke all on public.login_help_requests from anon, authenticated;
grant select, insert, update, delete on public.login_help_requests to service_role;

-- Tell every admin about a new request (bell, and push if they turned it on).
create or replace function public.notify_login_help()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, title, body, link)
  select p.id, 'login_help', 'Someone can''t log in',
         left(new.email || ': ' || new.message, 200), '/admin/login-help'
  from public.profiles p
  where p.role = 'admin';
  return new;
end;
$$;

drop trigger if exists login_help_notify on public.login_help_requests;
create trigger login_help_notify
  after insert on public.login_help_requests
  for each row execute function public.notify_login_help();
