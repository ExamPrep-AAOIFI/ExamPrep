-- Report a problem, notifications and announcements.
-- Run after 20261215000000_profile_activity_marks.sql.

-- ---------------------------------------------------------------------------
-- Role helpers. They read profiles.role (never user metadata) for the user
-- making the request. Security definer so policies can call them without
-- needing to read other people's profiles.
-- ---------------------------------------------------------------------------

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('reviewer', 'admin')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_staff() to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Where the problem is. The server fills these in, not the student.
  standard text not null check (char_length(standard) between 1 and 40),
  lesson smallint check (lesson between 1 and 999),
  card_key text check (char_length(card_key) <= 120),
  card_title text check (char_length(card_title) <= 200),
  term_id text check (char_length(term_id) <= 120),
  question_id text check (char_length(question_id) <= 120),
  key_point text check (char_length(key_point) <= 200),
  location_label text not null check (char_length(location_label) between 1 and 300),
  page_path text not null check (char_length(page_path) between 1 and 300),
  build_id text check (char_length(build_id) <= 100),
  -- What the student says.
  type text not null check (type in ('wrong_info', 'unclear', 'typo', 'other')),
  message text not null check (char_length(message) between 10 and 1000),
  -- What the team does with it.
  status text not null default 'new'
    check (status in ('new', 'checking', 'fixed', 'rejected')),
  admin_note text check (char_length(admin_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reports_user_created_idx on public.reports (user_id, created_at desc);
create index reports_status_created_idx on public.reports (status, created_at desc);

alter table public.reports enable row level security;

create policy "Users can send reports as themselves"
  on public.reports for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'new' and admin_note is null);

create policy "Users read their own reports; staff read all"
  on public.reports for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));

create policy "Staff can change a report's status"
  on public.reports for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- Students may only write the location, type and message; staff may only
-- change the status and note. Nobody deletes (accounts cascade).
revoke all on table public.reports from anon, authenticated;
grant select on table public.reports to authenticated;
grant insert (standard, lesson, card_key, card_title, term_id, question_id, key_point,
              location_label, page_path, build_id, type, message)
  on table public.reports to authenticated;
grant update (status, admin_note) on table public.reports to authenticated;
grant select, insert, update, delete on table public.reports to service_role;

-- At most 10 reports per user in any 24 hours, enforced here so it also
-- holds for direct API calls.
create or replace function public.reports_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- One report at a time per user, so parallel requests can't slip past.
  perform pg_advisory_xact_lock(hashtext('reports:' || new.user_id::text));
  if (
    select count(*) from public.reports
    where user_id = new.user_id and created_at > now() - interval '1 day'
  ) >= 10 then
    raise exception 'report_limit' using errcode = 'P0001',
      hint = 'At most 10 reports per day.';
  end if;
  return new;
end;
$$;

revoke execute on function public.reports_limit() from public, anon, authenticated;

create trigger reports_limit
  before insert on public.reports
  for each row execute function public.reports_limit();

create or replace function public.reports_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.reports_touch() from public, anon, authenticated;

create trigger reports_touch
  before update on public.reports
  for each row execute function public.reports_touch();

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (char_length(type) between 1 and 40),
  title text not null check (char_length(title) between 1 and 300),
  body text check (char_length(body) <= 2000),
  link text check (char_length(link) <= 300),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users mark their own notifications read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Only read_at can change; rows are added by the trigger below.
revoke all on table public.notifications from anon, authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;
grant select, insert, update, delete on table public.notifications to service_role;

-- When the team marks a report fixed or rejected, tell the person who sent it.
create or replace function public.notify_report_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and new.status in ('fixed', 'rejected') then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.user_id,
      'report_' || new.status,
      case new.status
        when 'fixed' then 'Your report on ' || new.location_label || ' was fixed. Thank you!'
        else 'Your report on ' || new.location_label
          || ' was checked. We are keeping it as it is. Thank you for telling us.'
      end,
      nullif(btrim(new.admin_note), ''),
      '/profile#my-reports'
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_report_status() from public, anon, authenticated;

create trigger reports_notify
  after update of status on public.reports
  for each row execute function public.notify_report_status();

-- ---------------------------------------------------------------------------
-- Announcements
-- ---------------------------------------------------------------------------

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  message text not null check (char_length(message) between 1 and 1000),
  -- An app path (/learn) or an https:// address.
  link text check (link is null or (char_length(link) <= 300 and link ~ '^(/[^/]|/$|https://)')),
  audience text not null default 'everyone'
    check (audience in ('everyone', 'cpss', 'learn', 'reviewers')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create index announcements_live_idx on public.announcements (starts_at, ends_at);

alter table public.announcements enable row level security;

-- Signed-in users see live announcements meant for them; admins see all.
create policy "Users read live announcements for them"
  on public.announcements for select to authenticated
  using (
    (select public.is_admin())
    or (
      starts_at <= now()
      and (ends_at is null or ends_at > now())
      and (
        audience = 'everyone'
        or (audience = 'reviewers' and (select public.is_staff()))
        or (
          audience in ('cpss', 'learn')
          and exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.goal = audience
          )
        )
      )
    )
  );

create policy "Admins create announcements"
  on public.announcements for insert to authenticated
  with check ((select public.is_admin()));

create policy "Admins change announcements"
  on public.announcements for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Admins delete announcements"
  on public.announcements for delete to authenticated
  using ((select public.is_admin()));

revoke all on table public.announcements from anon, authenticated;
grant select, insert, update, delete on table public.announcements to authenticated;
grant select, insert, update, delete on table public.announcements to service_role;

create table public.announcement_reads (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, announcement_id)
);

alter table public.announcement_reads enable row level security;

create policy "Users read their own announcement reads"
  on public.announcement_reads for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users record their own announcement reads"
  on public.announcement_reads for insert to authenticated
  with check (user_id = (select auth.uid()));

revoke all on table public.announcement_reads from anon, authenticated;
grant select on table public.announcement_reads to authenticated;
grant insert (announcement_id) on table public.announcement_reads to authenticated;
grant select, insert, update, delete on table public.announcement_reads to service_role;
