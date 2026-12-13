-- Admin area: suspension, report assignment, the activity log and the
-- functions behind the admin pages.
-- Run after 20261216000000_reports_notifications.sql.
--
-- Every function that returns other people's data is security definer and
-- checks the caller's role (is_staff() / is_admin(), which read
-- profiles.role) before doing anything, so direct API calls get no more
-- than the admin pages show. Call them with the signed-in user's client.

-- ---------------------------------------------------------------------------
-- 1. Profiles: suspension
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column suspended_at timestamptz,
  add column suspended_reason text check (char_length(suspended_reason) <= 500);

comment on column public.profiles.suspended_at is
  'Set by admins (admin_set_suspension) together with a Supabase Auth ban. Users cannot change it.';

-- (No grant: the user's own update grants stay as they were, so nobody can
-- clear their own suspension.)

-- ---------------------------------------------------------------------------
-- 2. The activity log
-- ---------------------------------------------------------------------------

create table public.admin_activity (
  id uuid primary key default gen_random_uuid(),
  -- Null when the change was made in the SQL Editor or by the server itself.
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) between 1 and 60),
  target_type text check (char_length(target_type) <= 40),
  target_id text check (char_length(target_id) <= 120),
  target_label text check (char_length(target_label) <= 300),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.admin_activity is
  'Every admin and reviewer action. Written by triggers, definer functions and the server; read by admins only.';

create index admin_activity_created_idx on public.admin_activity (created_at desc);
create index admin_activity_action_idx on public.admin_activity (action, created_at desc);
create index admin_activity_actor_idx on public.admin_activity (actor_id, created_at desc);

alter table public.admin_activity enable row level security;

create policy "Admins read the activity log"
  on public.admin_activity for select to authenticated
  using ((select public.is_admin()));

-- Nobody writes it with their own session: rows come from the definer
-- functions and triggers below, and from the server (secret key).
revoke all on table public.admin_activity from anon, authenticated;
grant select on table public.admin_activity to authenticated;
grant select, insert on table public.admin_activity to service_role;

-- Internal helper for triggers and definer functions.
create or replace function public.log_admin_activity(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_target_label text,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_activity (actor_id, action, target_type, target_id, target_label, details)
  values (
    (select auth.uid()),
    p_action,
    p_target_type,
    p_target_id,
    left(p_target_label, 300),
    coalesce(p_details, '{}'::jsonb)
  );
$$;

revoke execute on function public.log_admin_activity(text, text, text, text, jsonb)
  from public, anon, authenticated;

-- A short name for a user in the log: @username, else their name, else their id.
create or replace function public.user_label(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce('@' || p.username, nullif(btrim(p.display_name), ''), p_user::text)
  from (select 1) one
  left join public.profiles p on p.id = p_user;
$$;

revoke execute on function public.user_label(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Reports: assignment, notifications and logging
-- ---------------------------------------------------------------------------

alter table public.reports
  add column assigned_to uuid references auth.users (id) on delete set null,
  add column assigned_at timestamptz;

create index reports_assigned_idx on public.reports (assigned_to, created_at desc)
  where assigned_to is not null;

-- Staff may change status and note (policy from the previous migration);
-- the trigger below lets only admins change the assignee.
grant update (assigned_to) on table public.reports to authenticated;

create or replace function public.reports_check_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_to is distinct from old.assigned_to then
    -- The SQL Editor and the server (no auth.uid()) may always assign.
    if (select auth.uid()) is not null and not public.is_admin() then
      raise exception 'only_admins_assign' using errcode = '42501',
        hint = 'Only admins can assign reports.';
    end if;
    if new.assigned_to is not null and not exists (
      select 1 from public.profiles
      where id = new.assigned_to and role in ('reviewer', 'admin')
    ) then
      raise exception 'assignee_not_staff' using errcode = 'P0001',
        hint = 'Reports can only be assigned to reviewers and admins.';
    end if;
    new.assigned_at := case when new.assigned_to is null then null else now() end;
  end if;
  return new;
end;
$$;

revoke execute on function public.reports_check_assignment() from public, anon, authenticated;

create trigger reports_check_assignment
  before update of assigned_to on public.reports
  for each row execute function public.reports_check_assignment();

create or replace function public.reports_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform public.log_admin_activity(
      'report_status', 'report', new.id::text, new.location_label,
      jsonb_build_object('from', old.status, 'to', new.status, 'note', new.admin_note)
    );
  elsif new.admin_note is distinct from old.admin_note then
    perform public.log_admin_activity(
      'report_note', 'report', new.id::text, new.location_label,
      jsonb_build_object('note', new.admin_note)
    );
  end if;

  if new.assigned_to is distinct from old.assigned_to then
    perform public.log_admin_activity(
      'report_assign', 'report', new.id::text, new.location_label,
      jsonb_build_object(
        'to', case when new.assigned_to is null then null else public.user_label(new.assigned_to) end,
        'from', case when old.assigned_to is null then null else public.user_label(old.assigned_to) end
      )
    );
    -- Tell the new assignee (unless they assigned it to themselves).
    if new.assigned_to is not null and new.assigned_to is distinct from (select auth.uid()) then
      insert into public.notifications (user_id, type, title, body, link)
      values (
        new.assigned_to,
        'report_assigned',
        'A report was assigned to you: ' || new.location_label,
        left(new.message, 300),
        '/admin/reports/' || new.id::text
      );
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.reports_after_update() from public, anon, authenticated;

create trigger reports_after_update
  after update on public.reports
  for each row execute function public.reports_after_update();

-- ---------------------------------------------------------------------------
-- 4. Announcements: logging
-- ---------------------------------------------------------------------------

create or replace function public.announcements_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_admin_activity(
      'announcement_create', 'announcement', new.id::text, new.title,
      jsonb_build_object('audience', new.audience, 'starts_at', new.starts_at, 'ends_at', new.ends_at)
    );
    return new;
  elsif tg_op = 'UPDATE' then
    perform public.log_admin_activity(
      'announcement_update', 'announcement', new.id::text, new.title,
      jsonb_build_object('audience', new.audience, 'starts_at', new.starts_at, 'ends_at', new.ends_at)
    );
    return new;
  else
    perform public.log_admin_activity(
      'announcement_delete', 'announcement', old.id::text, old.title, '{}'::jsonb
    );
    return old;
  end if;
end;
$$;

revoke execute on function public.announcements_log() from public, anon, authenticated;

create trigger announcements_log
  after insert or update or delete on public.announcements
  for each row execute function public.announcements_log();

-- ---------------------------------------------------------------------------
-- 5. Profiles: log role and suspension changes (also from the SQL Editor)
-- ---------------------------------------------------------------------------

create or replace function public.profiles_log_admin_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    perform public.log_admin_activity(
      'role_change', 'user', new.id::text, public.user_label(new.id),
      jsonb_build_object('from', old.role, 'to', new.role)
    );
  end if;
  if new.suspended_at is distinct from old.suspended_at then
    if new.suspended_at is null then
      perform public.log_admin_activity(
        'unsuspend', 'user', new.id::text, public.user_label(new.id), '{}'::jsonb
      );
    elsif old.suspended_at is null then
      perform public.log_admin_activity(
        'suspend', 'user', new.id::text, public.user_label(new.id),
        jsonb_build_object('reason', new.suspended_reason)
      );
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.profiles_log_admin_changes() from public, anon, authenticated;

create trigger profiles_log_admin_changes
  after update of role, suspended_at on public.profiles
  for each row execute function public.profiles_log_admin_changes();

-- ---------------------------------------------------------------------------
-- 6. Functions for the admin pages
-- ---------------------------------------------------------------------------

-- Counts for the admin home. Users are counted for admins only.
create or replace function public.admin_overview()
returns table (
  new_reports bigint,
  assigned_to_me bigint,
  users bigint,
  live_announcements bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = '42501';
  end if;
  return query select
    (select count(*) from public.reports where status = 'new'),
    (select count(*) from public.reports
       where assigned_to = (select auth.uid()) and status in ('new', 'checking')),
    case when public.is_admin() then (select count(*) from public.profiles) else null end,
    (select count(*) from public.announcements
       where starts_at <= now() and (ends_at is null or ends_at > now()));
end;
$$;

-- Users with their email, role, status and activity. Admins only.
-- p_search matches the email or the username (case ignored).
create or replace function public.admin_users(
  p_search text default null,
  p_limit integer default 50,
  p_offset integer default 0,
  p_id uuid default null
)
returns table (
  id uuid,
  email text,
  username text,
  display_name text,
  role text,
  suspended_at timestamptz,
  suspended_reason text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  last_active timestamptz,
  lessons_passed bigint,
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  pattern text := '%' || replace(replace(replace(coalesce(btrim(p_search), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return query
  with matched as (
    select u.id, u.email::text as email, p.username, p.display_name, p.role,
           p.suspended_at, p.suspended_reason, u.created_at, u.last_sign_in_at
    from auth.users u
    join public.profiles p on p.id = u.id
    where (p_id is null or u.id = p_id)
      and (
        coalesce(btrim(p_search), '') = ''
        or u.email ilike pattern
        or p.username ilike pattern
        or p.display_name ilike pattern
      )
  )
  select m.id, m.email, m.username, m.display_name, m.role,
         m.suspended_at, m.suspended_reason, m.created_at, m.last_sign_in_at,
         greatest(
           (select max(a.last_ping_at) from public.daily_activity a where a.user_id = m.id),
           (select max(q.started_at) from public.quiz_attempts q where q.user_id = m.id)
         ) as last_active,
         (select count(*) from public.lesson_progress lp
            where lp.user_id = m.id and lp.status = 'passed') as lessons_passed,
         count(*) over () as total
  from matched m
  order by m.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 5000)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- Changes a user's role. Admins only; an admin cannot remove their own
-- admin role (so there is always someone who can undo a mistake).
create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_role not in ('student', 'reviewer', 'admin') then
    raise exception 'bad_role' using errcode = '22023';
  end if;
  if p_user = (select auth.uid()) and p_role <> 'admin' then
    raise exception 'own_admin_role' using errcode = 'P0001',
      hint = 'You cannot remove your own admin role.';
  end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then
    raise exception 'no_user' using errcode = 'P0002';
  end if;
end;
$$;

-- Suspends (reason given) or unsuspends (reason null) a user. Admins only;
-- never yourself or another admin. The server also bans or unbans the
-- account in Supabase Auth (that part needs the secret key).
create or replace function public.admin_set_suspension(p_user uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_role text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'own_account' using errcode = 'P0001',
      hint = 'You cannot suspend yourself.';
  end if;
  select role into target_role from public.profiles where id = p_user;
  if target_role is null then
    raise exception 'no_user' using errcode = 'P0002';
  end if;
  if p_reason is not null then
    if target_role = 'admin' then
      raise exception 'target_admin' using errcode = 'P0001',
        hint = 'Admins cannot be suspended.';
    end if;
    if char_length(btrim(p_reason)) not between 3 and 500 then
      raise exception 'bad_reason' using errcode = '22023';
    end if;
    update public.profiles
      set suspended_at = coalesce(suspended_at, now()), suspended_reason = btrim(p_reason)
      where id = p_user;
  else
    update public.profiles set suspended_at = null, suspended_reason = null where id = p_user;
  end if;
end;
$$;

-- Usernames for a list of users (report senders, assignees). Staff only.
create or replace function public.staff_profiles(p_ids uuid[])
returns table (id uuid, username text, display_name text, role text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = '42501';
  end if;
  return query
    select p.id, p.username, p.display_name, p.role
    from public.profiles p
    where p.id = any(p_ids);
end;
$$;

-- Reviewers and admins, for the "Assign to" picker. Staff only.
create or replace function public.staff_members()
returns table (id uuid, username text, display_name text, role text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = '42501';
  end if;
  return query
    select p.id, p.username, p.display_name, p.role
    from public.profiles p
    where p.role in ('reviewer', 'admin') and p.suspended_at is null
    order by p.role, lower(coalesce(p.username, p.display_name, ''));
end;
$$;

-- How many users have seen each announcement. Admins only.
create or replace function public.announcement_read_counts()
returns table (announcement_id uuid, seen bigint)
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
    select r.announcement_id, count(*)
    from public.announcement_reads r
    group by r.announcement_id;
end;
$$;

-- Actors in the activity log, for its filter. Admins only.
create or replace function public.admin_activity_actors()
returns table (id uuid, username text, display_name text)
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
    select p.id, p.username, p.display_name
    from public.profiles p
    where p.id in (select distinct a.actor_id from public.admin_activity a where a.actor_id is not null)
    order by lower(coalesce(p.username, p.display_name, ''));
end;
$$;

revoke execute on function public.admin_overview() from public, anon;
revoke execute on function public.admin_users(text, integer, integer, uuid) from public, anon;
revoke execute on function public.admin_set_role(uuid, text) from public, anon;
revoke execute on function public.admin_set_suspension(uuid, text) from public, anon;
revoke execute on function public.staff_profiles(uuid[]) from public, anon;
revoke execute on function public.staff_members() from public, anon;
revoke execute on function public.announcement_read_counts() from public, anon;
revoke execute on function public.admin_activity_actors() from public, anon;

grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_users(text, integer, integer, uuid) to authenticated;
grant execute on function public.admin_set_role(uuid, text) to authenticated;
grant execute on function public.admin_set_suspension(uuid, text) to authenticated;
grant execute on function public.staff_profiles(uuid[]) to authenticated;
grant execute on function public.staff_members() to authenticated;
grant execute on function public.announcement_read_counts() to authenticated;
grant execute on function public.admin_activity_actors() to authenticated;
