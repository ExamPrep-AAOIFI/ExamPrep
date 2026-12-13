-- Learning path: lesson progress and lesson quiz attempts.
--
-- Students can READ only their own rows. They cannot insert, update or
-- delete anything here, so no one can fake a pass: the app writes these rows
-- from server code with the secret key (lib/supabase/admin.ts), after
-- grading the quiz on the server.

-- 1. Lesson progress ------------------------------------------------------------
-- One row per student and lesson once they start its quiz. "Locked" and
-- "Ready" are worked out by the app from these rows and are never stored.

create table public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  standard text not null check (char_length(standard) <= 20),
  lesson smallint not null check (lesson between 1 and 99),
  status text not null default 'in_progress'
    check (status in ('in_progress', 'passed')),
  best_score numeric(5, 4) check (best_score between 0 and 1),
  passed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, standard, lesson)
);

comment on table public.lesson_progress is 'Each student''s progress per lesson. Written only by the server (secret key).';
comment on column public.lesson_progress.best_score is 'Best quiz score so far, 0 to 1.';

-- 2. Quiz attempts --------------------------------------------------------------

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  standard text not null check (char_length(standard) <= 20),
  lesson smallint not null check (lesson between 1 and 99),
  -- Drawn question ids, in the order shown.
  question_ids text[] not null,
  -- For each shown question, the original option indexes in display order.
  option_order jsonb not null,
  -- For each shown question, the chosen option (original index) or true/false.
  answers jsonb,
  score numeric(5, 4) check (score between 0 and 1),
  passed boolean,
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);

comment on table public.quiz_attempts is 'Lesson quiz attempts. Drawn, graded and written only by the server (secret key).';

create index quiz_attempts_user_lesson_idx
  on public.quiz_attempts (user_id, standard, lesson, started_at desc);

-- 3. Row-level security: read your own rows, write nothing -------------------

alter table public.lesson_progress enable row level security;
alter table public.quiz_attempts enable row level security;

create policy "Users can read their own lesson progress"
  on public.lesson_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own quiz attempts"
  on public.quiz_attempts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- No insert, update or delete policies, and no such grants: only the secret
-- key (which bypasses row-level security) can write.

revoke all on table public.lesson_progress from anon, authenticated;
revoke all on table public.quiz_attempts from anon, authenticated;
grant select on table public.lesson_progress to authenticated;
grant select on table public.quiz_attempts to authenticated;

-- The server's secret key acts as service_role. Supabase grants it access to
-- new tables by default; this makes it explicit.
grant select, insert, update, delete on table public.lesson_progress to service_role;
grant select, insert, update, delete on table public.quiz_attempts to service_role;
