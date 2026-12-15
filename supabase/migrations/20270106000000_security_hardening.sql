-- Security and speed hardening from the full test (docs/testing/test-log.md).
-- Run once in the SQL Editor, after 20270105000000_login_help.sql.
-- Changes no data. Safe to run again.

-- 1. Trigger functions are never called through the API --------------------
-- They are SECURITY DEFINER and were executable by anon and signed-in users
-- through /rest/v1/rpc (Postgres refuses to run them outside a trigger, but
-- they should not be offered at all).
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;

-- New functions: no EXECUTE for everyone by default. Every migration
-- grants it explicitly to the roles that need it (as they already do).
alter default privileges for role postgres in schema public
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

-- 2. Table rights the browser never needs ----------------------------------
-- TRUNCATE skips row-level security, so anon and signed-in users must never
-- hold it, even though the API offers no way to send it today.
do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, references, trigger on table public.%I from anon, authenticated', t);
    begin
      execute format('revoke maintain on table public.%I from anon, authenticated', t);
    exception when others then null; -- MAINTAIN exists from Postgres 17
    end;
  end loop;
end $$;

alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;
do $$
begin
  execute 'alter default privileges for role postgres in schema public revoke maintain on tables from anon, authenticated';
exception when others then null;
end $$;

-- 3. Profile photos only from our own avatars bucket ------------------------
-- Students may write avatar_url directly; without this, any web address
-- (a tracking image) would show to everyone who sees their profile.
alter table public.profiles drop constraint if exists profiles_avatar_url_own_bucket;
alter table public.profiles add constraint profiles_avatar_url_own_bucket check (
  avatar_url is null
  or avatar_url ~ (
    '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/avatars/'
    || id::text
    || '/[A-Za-z0-9._-]{1,80}(\?[A-Za-z0-9=&._-]*)?$'
  )
);

-- 4. Exam windows: one SELECT policy, cached admin check ---------------------
drop policy if exists "Admins manage exam windows" on public.exam_windows;
drop policy if exists "Admins add exam windows" on public.exam_windows;
drop policy if exists "Admins change exam windows" on public.exam_windows;
drop policy if exists "Admins delete exam windows" on public.exam_windows;
create policy "Admins add exam windows" on public.exam_windows
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins change exam windows" on public.exam_windows
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete exam windows" on public.exam_windows
  for delete to authenticated using ((select public.is_admin()));

-- 5. Indexes for foreign keys (fast joins, and fast deletes when an account
--    is removed and every table cascades) -------------------------------------
create index if not exists announcement_reads_announcement_idx on public.announcement_reads (announcement_id);
create index if not exists announcements_created_by_idx on public.announcements (created_by);
create index if not exists blocks_blocked_idx on public.blocks (blocked_id);
create index if not exists certificate_settings_updated_by_idx on public.certificate_settings (updated_by);
create index if not exists certificates_revoked_by_idx on public.certificates (revoked_by);
create index if not exists challenge_answers_user_idx on public.challenge_answers (user_id);
create index if not exists content_edits_approved_by_idx on public.content_edits (approved_by);
create index if not exists exam_settings_updated_by_idx on public.exam_settings (updated_by);
create index if not exists feedback_messages_replied_by_idx on public.feedback_messages (replied_by);
create index if not exists league_winners_user_idx on public.league_winners (user_id);
create index if not exists login_help_requests_handled_by_idx on public.login_help_requests (handled_by);
create index if not exists match_answers_user_idx on public.match_answers (user_id);
create index if not exists matches_away_team_idx on public.matches (away_team_id);
create index if not exists matches_home_team_idx on public.matches (home_team_id);
create index if not exists matches_rematch_of_idx on public.matches (rematch_of);
create index if not exists study_partners_requester_idx on public.study_partners (requester_id);
create index if not exists team_members_invited_by_idx on public.team_members (invited_by);
create index if not exists teams_creator_idx on public.teams (creator_id);
