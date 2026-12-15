-- Admin → Users: helping people who can't log in. Admins make a reset or
-- login link (copied and sent by hand: the app sends no email), confirm an
-- email, or disable / enable an account. Every action is a row here: which
-- admin, which user, what, when. The links themselves are NEVER stored.
--
-- Only the server writes this table (admin client, after getAdmin());
-- only admins read it (RLS). Also adds admin_auth_status(), which tells an
-- admin whether each listed account's email is confirmed and whether it is
-- banned in Supabase Auth.
-- Run once in the Supabase SQL Editor, after 20270108000000_*.sql.

create table if not exists public.account_help_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  -- Snapshots, so the log still reads well after an account is deleted.
  admin_label text not null default '' check (char_length(admin_label) <= 300),
  user_id uuid references auth.users (id) on delete set null,
  user_email text not null default '' check (char_length(user_email) <= 300),
  action text not null check (action in (
    'reset_link', 'login_link', 'confirm_email', 'disable', 'enable', 'request_done'
  )),
  created_at timestamptz not null default now()
);

create index if not exists account_help_log_created_idx on public.account_help_log (created_at desc);
create index if not exists account_help_log_user_idx on public.account_help_log (user_id, created_at desc);

alter table public.account_help_log enable row level security;

drop policy if exists "Admins read the account help log" on public.account_help_log;
create policy "Admins read the account help log"
  on public.account_help_log
  for select
  to authenticated
  using ((select public.is_admin()));

revoke all on public.account_help_log from anon, authenticated;
grant select on public.account_help_log to authenticated;
grant select, insert on public.account_help_log to service_role;

-- Email confirmed and Auth ban, for the given accounts. Admins only.
create or replace function public.admin_auth_status(p_ids uuid[])
returns table (id uuid, email_confirmed_at timestamptz, banned_until timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return query
    select u.id, u.email_confirmed_at, u.banned_until
    from auth.users u
    where u.id = any(p_ids[1:200]);
end;
$$;

revoke execute on function public.admin_auth_status(uuid[]) from public, anon;
grant execute on function public.admin_auth_status(uuid[]) to authenticated, service_role;
