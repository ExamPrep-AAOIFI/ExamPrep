-- Insights: stats for admins, question quality for reviewers and admins,
-- and quiz results for the CSV export.
-- Run after 20261218000000_content_edits.sql.
--
-- Every function is security definer (it reads other users' rows) and
-- checks the caller's role first, so students get an error, never data.
-- Days are UTC days.

-- Per day over the last p_days days (7 to 365): sign-ups, daily active
-- users, weekly active users (active in the 7 days ending that day),
-- lessons passed, quizzes submitted and their average score.
-- "Active" = study minutes recorded that day, or a quiz submitted.
create or replace function public.admin_stats(p_days integer)
returns table (
  day date,
  signups bigint,
  active_users bigint,
  weekly_active_users bigint,
  lessons_passed bigint,
  quizzes_taken bigint,
  average_score numeric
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
  ),
  active as (
    -- One row per user per day they were active (from 6 days before the
    -- window, for the weekly count).
    select a.user_id, a.day
      from public.daily_activity a
     where a.minutes > 0 and a.day >= v_first - 6
    union
    select q.user_id, (q.submitted_at at time zone 'utc')::date
      from public.quiz_attempts q
     where q.submitted_at is not null
       and q.submitted_at >= (v_first - 6)::timestamp at time zone 'utc'
  )
  select
    d.day,
    (select count(*) from public.profiles p
      where (p.created_at at time zone 'utc')::date = d.day),
    (select count(distinct x.user_id) from active x where x.day = d.day),
    (select count(distinct x.user_id) from active x where x.day between d.day - 6 and d.day),
    (select count(*) from public.lesson_progress lp
      where lp.status = 'passed' and (lp.passed_at at time zone 'utc')::date = d.day),
    (select count(*) from public.quiz_attempts q
      where q.submitted_at is not null and (q.submitted_at at time zone 'utc')::date = d.day),
    (select round(avg(q.score), 4) from public.quiz_attempts q
      where q.submitted_at is not null and (q.submitted_at at time zone 'utc')::date = d.day)
  from days d
  order by d.day;
end;
$$;

-- Totals for the same window: distinct active users over the whole period,
-- average score over all quizzes in it.
create or replace function public.admin_stats_totals(p_days integer)
returns table (
  signups bigint,
  active_users bigint,
  lessons_passed bigint,
  quizzes_taken bigint,
  average_score numeric,
  pass_rate numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 7), 365);
  v_since timestamptz := ((now() at time zone 'utc')::date - (v_days - 1))::timestamp at time zone 'utc';
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  return query select
    (select count(*) from public.profiles p where p.created_at >= v_since),
    (select count(distinct u.user_id) from (
       select a.user_id from public.daily_activity a
        where a.minutes > 0 and a.day >= (v_since at time zone 'utc')::date
       union
       select q.user_id from public.quiz_attempts q
        where q.submitted_at >= v_since
     ) u),
    (select count(*) from public.lesson_progress lp
      where lp.status = 'passed' and lp.passed_at >= v_since),
    (select count(*) from public.quiz_attempts q where q.submitted_at >= v_since),
    (select round(avg(q.score), 4) from public.quiz_attempts q where q.submitted_at >= v_since),
    (select round(avg(case when q.passed then 1 else 0 end), 4)
       from public.quiz_attempts q where q.submitted_at >= v_since);
end;
$$;

-- Per lesson of a standard: submitted attempts, how many passed, average
-- score. Reviewers and admins.
create or replace function public.lesson_quiz_stats(p_standard text)
returns table (
  lesson smallint,
  attempts bigint,
  passed bigint,
  average_score numeric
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
  select q.lesson, count(*), count(*) filter (where q.passed), round(avg(q.score), 4)
    from public.quiz_attempts q
   where q.standard = p_standard and q.submitted_at is not null
   group by q.lesson
   order by q.lesson;
end;
$$;

-- How often each answer was chosen, per question: the answer is the
-- original option index ('0'..'3') or 'true'/'false' (as stored in
-- quiz_attempts.answers). The server knows which answer is correct (from
-- the question files) and works out % correct and the most chosen wrong
-- option. Reviewers and admins; no user ids are returned.
create or replace function public.question_answer_stats(p_standard text)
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
  select q.lesson, item.question_id, coalesce(q.answers -> (item.n::integer - 1), 'null'::jsonb) #>> '{}', count(*)
    from public.quiz_attempts q
    cross join lateral unnest(q.question_ids) with ordinality as item(question_id, n)
   where q.standard = p_standard and q.submitted_at is not null and q.answers is not null
   group by 1, 2, 3
   order by 1, 2, 3;
end;
$$;

-- Submitted quiz attempts for the CSV export (admins), newest first.
create or replace function public.admin_quiz_results(p_days integer default 365, p_limit integer default 50000)
returns table (
  attempt_id uuid,
  user_id uuid,
  email text,
  username text,
  standard text,
  lesson smallint,
  score numeric,
  passed boolean,
  submitted_at timestamptz
)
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
  select q.id, q.user_id, u.email::text, p.username, q.standard, q.lesson, q.score, q.passed, q.submitted_at
    from public.quiz_attempts q
    left join auth.users u on u.id = q.user_id
    left join public.profiles p on p.id = q.user_id
   where q.submitted_at is not null
     and q.submitted_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 365), 1), 3650))
   order by q.submitted_at desc
   limit least(greatest(coalesce(p_limit, 50000), 1), 100000);
end;
$$;

revoke execute on function public.admin_stats(integer) from public, anon;
revoke execute on function public.admin_stats_totals(integer) from public, anon;
revoke execute on function public.lesson_quiz_stats(text) from public, anon;
revoke execute on function public.question_answer_stats(text) from public, anon;
revoke execute on function public.admin_quiz_results(integer, integer) from public, anon;
grant execute on function public.admin_stats(integer) to authenticated;
grant execute on function public.admin_stats_totals(integer) to authenticated;
grant execute on function public.lesson_quiz_stats(text) to authenticated;
grant execute on function public.question_answer_stats(text) to authenticated;
grant execute on function public.admin_quiz_results(integer, integer) to authenticated;
