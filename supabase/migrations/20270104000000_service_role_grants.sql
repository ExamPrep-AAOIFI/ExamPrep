-- Fix: the server's admin client (service_role) had no table rights on some
-- tables, so onboarding ("Hold to begin"), finding friends, keep-awake, the
-- admin home and "never re-lock" failed with "permission denied".
-- The server checks the user first and scopes every query; RLS still
-- protects students' own sessions.
-- Run once in the Supabase SQL Editor, after 20270103000000_highlights.sql.

grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update, delete on table public.app_status to service_role;
grant select, insert, update, delete on table public.standard_unlocks to service_role;
grant select, insert, update, delete on table public.study_partners to service_role;
grant select, insert, update, delete on table public.exam_windows to service_role;

-- New tables from now on: the server may use them too.
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
