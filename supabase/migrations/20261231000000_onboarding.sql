-- First launch (round 2, Step B) and the CPSS exam windows (used from Step C).
--
-- profiles:
--   learner_role  what brings the student to StudyHub: studying | working |
--                 teaching | curious (null until chosen). Shapes the path and
--                 the examples shown first; lesson text is the same for all.
--   study_time    when they plan to study: fajr | morning | lunch | evening |
--                 night (null = not set). Reminders follow it (Step D).
--   onboarded_at  when they finished the welcome steps ("Hold to begin").
--                 Signed-in users without it are sent to /onboarding
--                 (lib/supabase/proxy.ts). Everyone who already has an
--                 account is marked as onboarded, so nobody is interrupted.
-- Users may update learner_role and study_time; onboarded_at is set only by
-- the server (completeOnboarding).
--
-- exam_windows: the CPSS exam sittings students pick from. Read by everyone
-- (it is public information); written only by admins (Step C adds the admin
-- page). Seeded with the 2027 dates from a provider's registration flyer:
-- check them against AAOIFI's own website.

alter table public.profiles
  add column if not exists learner_role text
    check (learner_role in ('studying', 'working', 'teaching', 'curious')),
  add column if not exists study_time text
    check (study_time in ('fajr', 'morning', 'lunch', 'evening', 'night')),
  add column if not exists onboarded_at timestamptz;

update public.profiles set onboarded_at = coalesce(onboarded_at, now()) where onboarded_at is null;

grant update (learner_role, study_time) on public.profiles to authenticated;

create table if not exists public.exam_windows (
  id uuid primary key default gen_random_uuid(),
  exam text not null default 'cpss' check (exam in ('cpss')),
  label text not null check (char_length(label) between 1 and 60),
  exam_date date not null,
  registration_deadline date,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (exam, exam_date)
);

alter table public.exam_windows enable row level security;

drop policy if exists "Exam windows are public" on public.exam_windows;
create policy "Exam windows are public" on public.exam_windows
  for select to anon, authenticated using (true);

drop policy if exists "Admins manage exam windows" on public.exam_windows;
create policy "Admins manage exam windows" on public.exam_windows
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.exam_windows to anon, authenticated;
grant insert, update, delete on public.exam_windows to authenticated;

insert into public.exam_windows (exam, label, exam_date, registration_deadline, note) values
  ('cpss', 'Window 1, 2027', '2027-03-31', '2027-02-27', 'Check against AAOIFI''s website'),
  ('cpss', 'Window 2, 2027', '2027-06-30', '2027-05-29', 'Check against AAOIFI''s website'),
  ('cpss', 'Window 3, 2027', '2027-12-08', '2027-11-06', 'Check against AAOIFI''s website')
on conflict (exam, exam_date) do nothing;
