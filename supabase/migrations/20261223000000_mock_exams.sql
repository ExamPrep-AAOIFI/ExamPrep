-- Mock exams (CPSS style).
--
-- exam_settings: one row, the mock exam's rules. Signed-in users read it
-- (the start screen shows it); admins change it only through
-- admin_set_exam_settings(), which logs the change.
--
-- mock_attempts / mock_answers: students read their own rows; only the
-- server writes them (with the secret key), after checking the user and
-- the time limit. Mock attempts never touch lesson_progress.

create table if not exists public.exam_settings (
  id boolean primary key default true check (id),
  question_count integer not null default 100 check (question_count between 1 and 300),
  -- Null until set: no time limit / no pass mark.
  duration_minutes integer check (duration_minutes between 1 and 600),
  pass_mark integer check (pass_mark between 1 and 100),
  true_false_share integer not null default 25 check (true_false_share between 0 and 100),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.exam_settings (id) values (true) on conflict (id) do nothing;

alter table public.exam_settings enable row level security;

create policy "Signed-in users read the exam settings"
  on public.exam_settings for select to authenticated
  using (true);

revoke all on table public.exam_settings from anon, authenticated;
grant select on table public.exam_settings to authenticated;
grant select on table public.exam_settings to service_role;

create or replace function public.admin_set_exam_settings(
  p_question_count integer,
  p_duration_minutes integer,
  p_pass_mark integer,
  p_true_false_share integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row public.exam_settings;
  new_row public.exam_settings;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into old_row from public.exam_settings where id;
  update public.exam_settings
     set question_count = p_question_count,
         duration_minutes = p_duration_minutes,
         pass_mark = p_pass_mark,
         true_false_share = p_true_false_share,
         updated_by = (select auth.uid()),
         updated_at = now()
   where id
  returning * into new_row;
  perform public.log_admin_activity(
    'exam_settings',
    'exam_settings',
    'mock',
    'Mock exam settings',
    jsonb_build_object(
      'before', jsonb_build_object(
        'question_count', old_row.question_count, 'duration_minutes', old_row.duration_minutes,
        'pass_mark', old_row.pass_mark, 'true_false_share', old_row.true_false_share),
      'after', jsonb_build_object(
        'question_count', new_row.question_count, 'duration_minutes', new_row.duration_minutes,
        'pass_mark', new_row.pass_mark, 'true_false_share', new_row.true_false_share)
    )
  );
end;
$$;

revoke execute on function public.admin_set_exam_settings(integer, integer, integer, integer) from public, anon;
grant execute on function public.admin_set_exam_settings(integer, integer, integer, integer) to authenticated;

create table if not exists public.mock_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- [{ "standard": "ss01", "id": "q-…", "order": [2,0,3,1] }, …] in the order shown.
  questions jsonb not null,
  -- The settings when it started (later changes don't affect it).
  question_count integer not null,
  mini boolean not null default false,
  duration_minutes integer,
  pass_mark integer,
  true_false_share integer not null,
  started_at timestamptz not null default now(),
  -- Null without a time limit.
  deadline_at timestamptz,
  submitted_at timestamptz,
  auto_submitted boolean not null default false,
  correct integer,
  total integer,
  score numeric(5,4) check (score between 0 and 1),
  -- Null when no pass mark was set.
  passed boolean
);

create index if not exists mock_attempts_user_idx on public.mock_attempts (user_id, started_at desc);

create table if not exists public.mock_answers (
  attempt_id uuid not null references public.mock_attempts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  position smallint not null check (position >= 0 and position < 300),
  -- The original option index (number) or true/false; null when cleared.
  answer jsonb,
  flagged boolean not null default false,
  answered_at timestamptz not null default now(),
  primary key (attempt_id, position)
);

create index if not exists mock_answers_user_idx on public.mock_answers (user_id);

alter table public.mock_attempts enable row level security;
alter table public.mock_answers enable row level security;

create policy "Students read their own mock attempts"
  on public.mock_attempts for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Students read their own mock answers"
  on public.mock_answers for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.mock_attempts from anon, authenticated;
revoke all on table public.mock_answers from anon, authenticated;
grant select on table public.mock_attempts to authenticated;
grant select on table public.mock_answers to authenticated;
grant all on table public.mock_attempts to service_role;
grant all on table public.mock_answers to service_role;

-- How often each answer was chosen for each mock question of a standard,
-- from submitted mock attempts (staff; counts only, no user ids). The
-- answer is the original option index or true/false, as text.
create or replace function public.mock_answer_stats(p_standard text)
returns table (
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
  select item.q ->> 'id', coalesce(a.answer, 'null'::jsonb) #>> '{}', count(*)
    from public.mock_attempts m
    cross join lateral jsonb_array_elements(m.questions) with ordinality as item(q, n)
    left join public.mock_answers a on a.attempt_id = m.id and a.position = item.n - 1
   where m.submitted_at is not null and item.q ->> 'standard' = p_standard
   group by 1, 2
   order by 1, 2;
end;
$$;

revoke execute on function public.mock_answer_stats(text) from public, anon;
grant execute on function public.mock_answer_stats(text) to authenticated;
