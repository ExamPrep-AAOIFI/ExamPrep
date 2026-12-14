-- Round 2, Step E: highlights in lessons (three colours), saved to the
-- account so they appear on every device.
-- Run once in the Supabase SQL Editor, after 20270102000000_retention.sql.

create table if not exists public.lesson_highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  standard text not null check (char_length(standard) <= 20),
  lesson smallint not null check (lesson between 1 and 99),
  card_key text not null check (char_length(card_key) <= 120),
  -- The highlighted words, and a few words before them to find the right spot again.
  quote text not null check (char_length(quote) between 1 and 600),
  prefix text not null default '' check (char_length(prefix) <= 60),
  color text not null check (color in ('gold', 'green', 'blue')),
  created_at timestamptz not null default now()
);

create index if not exists lesson_highlights_user_lesson_idx
  on public.lesson_highlights (user_id, standard, lesson);

alter table public.lesson_highlights enable row level security;

drop policy if exists "Users manage their own highlights" on public.lesson_highlights;
create policy "Users manage their own highlights" on public.lesson_highlights
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.lesson_highlights to authenticated;
grant select, insert, update, delete on table public.lesson_highlights to service_role;

-- At most 300 highlights per lesson per student.
create or replace function public.limit_lesson_highlights()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.lesson_highlights
    where user_id = new.user_id and standard = new.standard and lesson = new.lesson
  ) >= 300 then
    raise exception 'Too many highlights in this lesson' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists lesson_highlights_limit on public.lesson_highlights;
create trigger lesson_highlights_limit
  before insert on public.lesson_highlights
  for each row execute function public.limit_lesson_highlights();
