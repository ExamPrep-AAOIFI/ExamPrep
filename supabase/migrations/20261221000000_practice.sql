-- Practice: the review schedule (simple spaced repetition), practice
-- quizzes, review answers, the daily review size, and practice numbers for
-- the admin Stats and Question quality pages.
-- Run after 20261220000000_feedback.sql.
--
-- Students can READ only their own rows here. Every write comes from the
-- server with the secret key (lib/supabase/admin.ts), after grading, so no
-- one can move their own cards or fake a result.

-- ---------------------------------------------------------------------------
-- 1. Profile: how many items the daily review holds
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column daily_review_size smallint not null default 10
    check (daily_review_size in (5, 10, 20, 30));

grant update (daily_review_size) on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 2. The review schedule
-- ---------------------------------------------------------------------------

-- One row per student and item (a quiz question or a term). Box 1 to 5;
-- the app works out the next due date from the box (lib/practice/settings.ts).
create table public.review_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('question', 'term')),
  standard text not null check (char_length(standard) <= 20),
  item_id text not null check (char_length(item_id) <= 120),
  -- The question's lesson (null for terms).
  lesson smallint check (lesson between 1 and 99),
  box smallint not null default 1 check (box between 1 and 5),
  due_on date not null,
  last_result text check (last_result in ('correct', 'wrong', 'again', 'good', 'easy')),
  last_reviewed_at timestamptz,
  -- While a question is on screen in the daily review: its option order,
  -- so the server can grade the answer without sending the answer first.
  pending_order jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, standard, item_id)
);

comment on table public.review_items is
  'Spaced-repetition schedule per student. Written only by the server (secret key).';

create index review_items_due_idx on public.review_items (user_id, due_on);

-- ---------------------------------------------------------------------------
-- 3. Practice quizzes (kept apart from lesson quizzes: they never change
--    lesson progress, and stats can include or leave them out)
-- ---------------------------------------------------------------------------

create table public.practice_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  standard text not null check (char_length(standard) <= 20),
  -- The lessons the student chose, and each drawn question's lesson.
  lessons smallint[] not null,
  question_lessons smallint[] not null,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard', 'mixed')),
  -- Drawn question ids in the order shown, and the option order (as quiz_attempts).
  question_ids text[] not null,
  option_order jsonb not null,
  answers jsonb,
  score numeric(5, 4) check (score between 0 and 1),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  check (cardinality(question_lessons) = cardinality(question_ids))
);

comment on table public.practice_attempts is
  'Practice quizzes. Drawn, graded and written only by the server (secret key). Never change lesson progress.';

create index practice_attempts_user_idx on public.practice_attempts (user_id, started_at desc);
create index practice_attempts_submitted_idx on public.practice_attempts (submitted_at) where submitted_at is not null;

-- ---------------------------------------------------------------------------
-- 4. Review answers: one row per item answered in the daily review or a
--    flashcard rating (feeds weak areas and question quality)
-- ---------------------------------------------------------------------------

create table public.review_answers (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('question', 'term')),
  standard text not null check (char_length(standard) <= 20),
  lesson smallint check (lesson between 1 and 99),
  item_id text not null check (char_length(item_id) <= 120),
  -- Questions: the original option index ('0'..'3') or 'true'/'false', as
  -- in quiz_attempts.answers. Terms: the rating.
  answer text check (char_length(answer) <= 10),
  correct boolean not null,
  answered_at timestamptz not null default now()
);

comment on table public.review_answers is
  'Answers given in the daily review and flashcard ratings. Written only by the server (secret key).';

create index review_answers_user_idx on public.review_answers (user_id, answered_at desc);
create index review_answers_item_idx on public.review_answers (standard, kind, item_id);

-- ---------------------------------------------------------------------------
-- 5. Row-level security: read your own rows, write nothing
-- ---------------------------------------------------------------------------

alter table public.review_items enable row level security;
alter table public.practice_attempts enable row level security;
alter table public.review_answers enable row level security;

create policy "Users read their own review items"
  on public.review_items for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own practice attempts"
  on public.practice_attempts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own review answers"
  on public.review_answers for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.review_items from anon, authenticated;
revoke all on table public.practice_attempts from anon, authenticated;
revoke all on table public.review_answers from anon, authenticated;
grant select on table public.review_items to authenticated;
grant select on table public.practice_attempts to authenticated;
grant select on table public.review_answers to authenticated;
grant select, insert, update, delete on table public.review_items to service_role;
grant select, insert, update, delete on table public.practice_attempts to service_role;
grant select, insert, update, delete on table public.review_answers to service_role;

-- ---------------------------------------------------------------------------
-- 6. Practice numbers for the admin pages
-- ---------------------------------------------------------------------------

-- Per UTC day over the last p_days days (7 to 365): practice quizzes
-- submitted, their average score, and daily-review questions answered.
-- Admins only. /admin/stats adds these when "Include practice" is on.
create or replace function public.admin_practice_stats(p_days integer)
returns table (
  day date,
  practice_quizzes bigint,
  practice_average numeric,
  review_answers bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 7), 365);
  v_first date := (now() at time zone 'utc')::date - (v_days - 1);
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  return query
  with days as (
    select generate_series(v_first, (now() at time zone 'utc')::date, interval '1 day')::date as day
  )
  select
    d.day,
    (select count(*) from public.practice_attempts p
      where p.submitted_at is not null and (p.submitted_at at time zone 'utc')::date = d.day),
    (select round(avg(p.score), 4) from public.practice_attempts p
      where p.submitted_at is not null and (p.submitted_at at time zone 'utc')::date = d.day),
    (select count(*) from public.review_answers r
      where r.kind = 'question' and (r.answered_at at time zone 'utc')::date = d.day)
  from days d
  order by d.day;
end;
$$;

-- How often each answer was chosen per question in practice quizzes and the
-- daily review: the same shape as question_answer_stats, so /admin/quality
-- can add them when "Include practice" is on. Staff; no user ids.
create or replace function public.practice_answer_stats(p_standard text)
returns table (
  lesson smallint,
  question_id text,
  answer text,
  times bigint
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

  return query
  select x.lesson, x.question_id, x.answer, count(*)
    from (
      select p.question_lessons[item.n::integer] as lesson,
             item.question_id,
             coalesce(p.answers -> (item.n::integer - 1), 'null'::jsonb) #>> '{}' as answer
        from public.practice_attempts p
        cross join lateral unnest(p.question_ids) with ordinality as item(question_id, n)
       where p.standard = p_standard and p.submitted_at is not null and p.answers is not null
      union all
      select r.lesson, r.item_id, coalesce(r.answer, 'null')
        from public.review_answers r
       where r.standard = p_standard and r.kind = 'question' and r.lesson is not null
    ) x
   group by 1, 2, 3
   order by 1, 2, 3;
end;
$$;

revoke execute on function public.admin_practice_stats(integer) from public, anon;
revoke execute on function public.practice_answer_stats(text) from public, anon;
grant execute on function public.admin_practice_stats(integer) to authenticated;
grant execute on function public.practice_answer_stats(text) to authenticated;
