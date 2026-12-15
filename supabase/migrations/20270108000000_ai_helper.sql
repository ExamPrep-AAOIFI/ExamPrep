-- The lesson study helper (AI): how many questions each student asked per
-- day, for the daily limit. Questions and answers are never stored.
-- Run once in the Supabase SQL Editor, after 20270107100000_understood_words.sql.

create table if not exists public.ai_helper_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  questions smallint not null default 0 check (questions >= 0),
  primary key (user_id, day)
);

alter table public.ai_helper_usage enable row level security;

-- Students may read their own counts; only the server writes them.
drop policy if exists "Users read their own helper usage" on public.ai_helper_usage;
create policy "Users read their own helper usage" on public.ai_helper_usage
  for select to authenticated
  using ((select auth.uid()) = user_id);

grant select on table public.ai_helper_usage to authenticated;
grant select, insert, update, delete on table public.ai_helper_usage to service_role;

-- Takes one question from today's allowance (p_delta = 1) or gives it back
-- after a failed answer (p_delta = -1). Returns the new count, or -1 when
-- the limit is already reached. Atomic, so two taps can't pass the limit.
create or replace function public.take_ai_question(p_user uuid, p_day date, p_limit integer, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if p_delta > 0 then
    insert into public.ai_helper_usage as u (user_id, day, questions)
    values (p_user, p_day, 1)
    on conflict (user_id, day) do update
      set questions = u.questions + 1
      where u.questions < p_limit
    returning questions into n;
    return coalesce(n, -1);
  end if;
  update public.ai_helper_usage
    set questions = greatest(questions - 1, 0)
    where user_id = p_user and day = p_day
    returning questions into n;
  return coalesce(n, 0);
end;
$$;

revoke execute on function public.take_ai_question(uuid, date, integer, integer) from public, anon, authenticated;
grant execute on function public.take_ai_question(uuid, date, integer, integer) to service_role;
