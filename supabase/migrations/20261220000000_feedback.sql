-- Contact us / Request a feature: messages to the team, replies, the
-- "feedback" screenshot bucket, the admin inbox count and What's new.
-- Run after 20261219000000_insights.sql.

-- ---------------------------------------------------------------------------
-- 1. Messages
-- ---------------------------------------------------------------------------

create table public.feedback_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  topic text not null
    check (topic in ('general', 'feature', 'problem', 'partnership', 'other')),
  subject text not null check (char_length(btrim(subject)) between 3 and 120),
  message text not null check (char_length(btrim(message)) between 10 and 2000),
  -- A file in the private "feedback" bucket, inside the sender's own folder.
  screenshot_path text check (
    screenshot_path is null
    or (char_length(screenshot_path) <= 200 and screenshot_path like user_id::text || '/%')
  ),
  build_id text check (char_length(build_id) <= 100),
  page_path text check (char_length(page_path) <= 300),
  status text not null default 'new' check (status in ('new', 'replied', 'closed')),
  reply text check (char_length(reply) <= 4000),
  replied_by uuid references auth.users (id) on delete set null,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.feedback_messages is
  'Contact us messages. Users send and read their own; staff read all and change only status and reply.';

create index feedback_user_created_idx on public.feedback_messages (user_id, created_at desc);
create index feedback_status_created_idx on public.feedback_messages (status, created_at desc);

alter table public.feedback_messages enable row level security;

create policy "Users send messages as themselves"
  on public.feedback_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'new' and reply is null);

create policy "Users read their own messages; staff read all"
  on public.feedback_messages for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));

create policy "Staff reply to messages"
  on public.feedback_messages for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- Users write only what they say; staff change only status and reply.
-- Nobody deletes (accounts cascade).
revoke all on table public.feedback_messages from anon, authenticated;
grant select on table public.feedback_messages to authenticated;
grant insert (topic, subject, message, screenshot_path, build_id, page_path)
  on table public.feedback_messages to authenticated;
grant update (status, reply) on table public.feedback_messages to authenticated;
grant select, insert, update, delete on table public.feedback_messages to service_role;

-- At most 5 messages per user in any 24 hours (holds for direct API calls too).
create or replace function public.feedback_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('feedback:' || new.user_id::text));
  if (
    select count(*) from public.feedback_messages
    where user_id = new.user_id and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'feedback_limit' using errcode = 'P0001',
      hint = 'At most 5 messages per day.';
  end if;
  return new;
end;
$$;

revoke execute on function public.feedback_limit() from public, anon, authenticated;

create trigger feedback_limit
  before insert on public.feedback_messages
  for each row execute function public.feedback_limit();

-- Who replied and when are set here, never by the client.
create or replace function public.feedback_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.reply is distinct from old.reply then
    new.reply := nullif(btrim(new.reply), '');
    if new.reply is not null then
      new.replied_by := (select auth.uid());
      new.replied_at := now();
      if new.status = 'new' then
        new.status := 'replied';
      end if;
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.feedback_before_update() from public, anon, authenticated;

create trigger feedback_before_update
  before update on public.feedback_messages
  for each row execute function public.feedback_before_update();

-- A new reply notifies the sender; replies and status changes are logged.
create or replace function public.feedback_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reply is not null and new.reply is distinct from old.reply then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.user_id,
      'message_reply',
      'We replied to your message',
      left(new.subject, 300),
      '/profile/messages#m-' || new.id::text
    );
    perform public.log_admin_activity(
      'message_reply', 'message', new.id::text, new.subject,
      jsonb_build_object('status', new.status, 'reply', left(new.reply, 300))
    );
  elsif new.status is distinct from old.status then
    perform public.log_admin_activity(
      'message_status', 'message', new.id::text, new.subject,
      jsonb_build_object('from', old.status, 'to', new.status)
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.feedback_after_update() from public, anon, authenticated;

create trigger feedback_after_update
  after update on public.feedback_messages
  for each row execute function public.feedback_after_update();

-- ---------------------------------------------------------------------------
-- 2. Screenshots: private bucket "feedback" (2 MB, images only)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback', 'feedback', false, 2097152,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Users upload screenshots to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'feedback'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users read their own screenshots; staff read all"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'feedback'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_staff())
    )
  );

create policy "Users delete their own screenshots"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'feedback'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- 3. Admin home: count new messages
-- ---------------------------------------------------------------------------

drop function if exists public.admin_overview();

create function public.admin_overview()
returns table (
  new_reports bigint,
  assigned_to_me bigint,
  users bigint,
  live_announcements bigint,
  new_messages bigint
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
       where starts_at <= now() and (ends_at is null or ends_at > now())),
    (select count(*) from public.feedback_messages where status = 'new');
end;
$$;

revoke execute on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. What's new: live and past announcements for the user's audience
-- ---------------------------------------------------------------------------

-- Students can read only live announcements (policy above), so past ones
-- come from here. Never returns scheduled (future) announcements.
create or replace function public.my_announcements(p_limit integer default 30)
returns table (
  id uuid,
  title text,
  message text,
  link text,
  starts_at timestamptz,
  ends_at timestamptz,
  live boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.title, a.message, a.link, a.starts_at, a.ends_at,
         (a.ends_at is null or a.ends_at > now()) as live
    from public.announcements a
   where (select auth.uid()) is not null
     and a.starts_at <= now()
     and (
       a.audience = 'everyone'
       or (a.audience = 'reviewers' and public.is_staff())
       or (
         a.audience in ('cpss', 'learn')
         and exists (
           select 1 from public.profiles p
           where p.id = (select auth.uid()) and p.goal = a.audience
         )
       )
     )
   order by a.starts_at desc
   limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

revoke execute on function public.my_announcements(integer) from public, anon;
grant execute on function public.my_announcements(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Report notifications now link to Profile → My reports
-- ---------------------------------------------------------------------------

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
      '/profile/reports'
    );
  end if;
  return new;
end;
$$;
