-- Words a student has marked "Understood": lesson terms and real-world
-- expressions (content/expressions.yaml). Once understood, a word is no
-- longer underlined for that student, and it joins their word bank and
-- flashcards. Run once in the Supabase SQL Editor, after
-- 20270106000000_security_hardening.sql.

create table if not exists public.understood_words (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('term', 'expression')),
  -- The slug of the standard whose terms.yaml holds the term, or 'words'
  -- for an expression.
  standard text not null check (char_length(standard) between 1 and 20),
  item_id text not null check (char_length(item_id) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, standard, item_id)
);

alter table public.understood_words enable row level security;

drop policy if exists "Users manage their own understood words" on public.understood_words;
create policy "Users manage their own understood words" on public.understood_words
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, delete on table public.understood_words to authenticated;
grant select, insert, update, delete on table public.understood_words to service_role;

-- At most 3000 words per student.
create or replace function public.limit_understood_words()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.understood_words where user_id = new.user_id) >= 3000 then
    raise exception 'Too many understood words' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.limit_understood_words() from public, anon, authenticated;

drop trigger if exists understood_words_limit on public.understood_words;
create trigger understood_words_limit
  before insert on public.understood_words
  for each row execute function public.limit_understood_words();
