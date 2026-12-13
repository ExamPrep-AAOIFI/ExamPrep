-- Challenges: the daily challenge and speed round (solo runs), teams, and
-- live duels and team-vs-team challenges (matches).
--
-- Students read only rows they take part in; only the server writes these
-- tables (with the secret key), after checking the user, the question and
-- the clock. Answers go through Server Functions, never straight to the
-- database.
--
-- Realtime: matches use private channels "match:<id>" (presence for the
-- lobby, broadcast for round events) and each user has "user:<id>" for
-- invites. The policies on realtime.messages below let only the match's
-- players (or that user) join. Broadcasts are sent by the triggers here and
-- carry no answers: clients re-read the state through a Server Function.

-- ---- Solo runs ---------------------------------------------------------------

create table if not exists public.challenge_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('daily', 'speed')),
  -- The Malaysia-time day of a daily challenge (null for a speed round).
  day date,
  -- [{standard, lesson, id, order}] in the order shown.
  questions jsonb not null,
  started_at timestamptz not null default now(),
  deadline_at timestamptz,
  submitted_at timestamptz,
  answered integer not null default 0,
  correct integer not null default 0,
  points integer not null default 0,
  check ((kind = 'daily') = (day is not null))
);

create unique index if not exists challenge_runs_one_daily_idx
  on public.challenge_runs (user_id, day) where kind = 'daily';
create index if not exists challenge_runs_user_idx on public.challenge_runs (user_id, started_at desc);

create table if not exists public.challenge_answers (
  run_id uuid not null references public.challenge_runs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  position integer not null check (position >= 0),
  answer jsonb,
  correct boolean not null,
  points integer not null default 0,
  answered_at timestamptz not null default now(),
  primary key (run_id, position)
);

alter table public.challenge_runs enable row level security;
alter table public.challenge_answers enable row level security;

create policy "Users read their own challenge runs"
  on public.challenge_runs for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users read their own challenge answers"
  on public.challenge_answers for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.challenge_runs, public.challenge_answers from anon, authenticated;
grant select on table public.challenge_runs, public.challenge_answers to authenticated;
grant all on table public.challenge_runs, public.challenge_answers to service_role;

-- How many people took today's daily challenge (a count only).
create or replace function public.daily_challenge_count(p_day date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.challenge_runs
   where kind = 'daily' and day = p_day and submitted_at is not null;
$$;
revoke execute on function public.daily_challenge_count(date) from public, anon;
grant execute on function public.daily_challenge_count(date) to authenticated;

-- ---- Live matches ------------------------------------------------------------

-- ---- Teams --------------------------------------------------------------------

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 3 and 30),
  creator_id uuid not null references auth.users (id) on delete cascade,
  -- The secret part of the invite link.
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create unique index if not exists teams_name_idx on public.teams (lower(btrim(name)));

create table if not exists public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null check (status in ('invited', 'member', 'declined', 'left', 'removed')),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  joined_at timestamptz,
  primary key (team_id, user_id)
);

create index if not exists team_members_user_idx on public.team_members (user_id);

-- True when the signed-in user is a member of (or invited to) the team.
create or replace function public.is_team_member(p_team uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
     where team_id = p_team and user_id = auth.uid() and status in ('invited', 'member')
  );
$$;
revoke execute on function public.is_team_member(uuid) from public, anon;
grant execute on function public.is_team_member(uuid) to authenticated;

alter table public.teams enable row level security;
alter table public.team_members enable row level security;

create policy "Members read their teams"
  on public.teams for select to authenticated
  using (public.is_team_member(id));
create policy "Members read their team's members"
  on public.team_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_team_member(team_id));

revoke all on table public.teams, public.team_members from anon, authenticated;
grant select on table public.teams, public.team_members to authenticated;
grant all on table public.teams, public.team_members to service_role;

create or replace function public.team_members_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inviter text;
  team_name text;
begin
  if new.status = 'invited' and (tg_op = 'INSERT' or old.status is distinct from 'invited') then
    select coalesce(nullif(btrim(p.display_name), ''), '@' || p.username, 'Someone') into inviter
      from public.profiles p where p.id = new.invited_by;
    select t.name into team_name from public.teams t where t.id = new.team_id;
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.user_id, 'team_invite',
      coalesce(inviter, 'Someone') || ' invited you to join ' || coalesce(team_name, 'a team'),
      null,
      '/challenge/teams/' || new.team_id
    );
    perform public.challenge_broadcast('user:' || new.user_id, 'invite', jsonb_build_object('team', new.team_id));
  end if;
  return new;
end;
$$;

-- ---- Live matches ------------------------------------------------------------

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('duel', 'team')),
  host_id uuid not null references auth.users (id) on delete cascade,
  -- What is played: one standard, the lessons chosen (duel) or the lessons
  -- every joined player passed (team, fixed at the start), and how many.
  standard text not null,
  lessons integer[],
  question_count integer not null check (question_count between 1 and 50),
  -- Team challenges: the challenging team ('a') and the challenged ('b').
  -- The names are kept too, so the history still reads well once a team
  -- has closed (its id becomes null).
  home_team_id uuid references public.teams (id) on delete set null,
  away_team_id uuid references public.teams (id) on delete set null,
  home_team_name text,
  away_team_name text,
  rematch_of uuid references public.matches (id) on delete set null,
  status text not null default 'lobby' check (status in ('lobby', 'live', 'finished', 'cancelled', 'expired')),
  -- Drawn when the match is created (duel) or started (team).
  questions jsonb not null default '[]'::jsonb,
  question_seconds integer not null check (question_seconds between 5 and 120),
  current_index integer not null default 0,
  -- When the current question opens (after the countdown or the pause).
  question_started_at timestamptz,
  lobby_expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  check (kind = 'duel' or (home_team_name is not null and away_team_name is not null))
);

create index if not exists matches_host_idx on public.matches (host_id, created_at desc);

create table if not exists public.match_players (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  team text check (team in ('a', 'b')),
  status text not null check (status in ('invited', 'joined', 'declined', 'left')),
  score integer not null default 0,
  correct integer not null default 0,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

create index if not exists match_players_user_idx on public.match_players (user_id, created_at desc);

create table if not exists public.match_answers (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  position integer not null check (position >= 0),
  answer jsonb,
  correct boolean not null,
  points integer not null default 0,
  answered_at timestamptz not null default now(),
  primary key (match_id, user_id, position)
);

-- True when the signed-in user is invited to or playing in the match.
create or replace function public.is_match_player(p_match uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.match_players
     where match_id = p_match and user_id = auth.uid() and status in ('invited', 'joined')
  );
$$;
revoke execute on function public.is_match_player(uuid) from public, anon;
grant execute on function public.is_match_player(uuid) to authenticated;

alter table public.matches enable row level security;
alter table public.match_players enable row level security;
alter table public.match_answers enable row level security;

create policy "Players read their matches"
  on public.matches for select to authenticated
  using (public.is_match_player(id) or host_id = (select auth.uid()));
create policy "Players read who is in their matches"
  on public.match_players for select to authenticated
  using (user_id = (select auth.uid()) or public.is_match_player(match_id));
create policy "Players read their own live answers"
  on public.match_answers for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.matches, public.match_players, public.match_answers from anon, authenticated;
grant select on table public.matches, public.match_players, public.match_answers to authenticated;
grant all on table public.matches, public.match_players, public.match_answers to service_role;

-- ---- Realtime: private channels ------------------------------------------------

-- "match:<uuid>" for the match's players, "user:<uuid>" for that user only.
create or replace function public.can_use_channel(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  id_text text;
begin
  if p_topic is null then
    return false;
  end if;
  if p_topic = 'user:' || auth.uid()::text then
    return true;
  end if;
  if p_topic like 'match:%' then
    id_text := substring(p_topic from 7);
    if id_text !~ '^[0-9a-f-]{36}$' then
      return false;
    end if;
    return public.is_match_player(id_text::uuid);
  end if;
  return false;
end;
$$;
revoke execute on function public.can_use_channel(text) from public, anon;
grant execute on function public.can_use_channel(text) to authenticated;

drop policy if exists "Players receive their channels" on realtime.messages;
create policy "Players receive their channels"
  on realtime.messages for select to authenticated
  using (public.can_use_channel(realtime.topic()));

-- Presence (who is in the lobby) is sent by the clients themselves.
drop policy if exists "Players share presence on their match" on realtime.messages;
create policy "Players share presence on their match"
  on realtime.messages for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and realtime.topic() like 'match:%'
    and public.can_use_channel(realtime.topic())
  );

-- A broadcast that never blocks the write it follows.
create or replace function public.challenge_broadcast(p_topic text, p_event text, p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send(p_payload, p_event, p_topic, true);
exception when others then
  null;
end;
$$;
revoke execute on function public.challenge_broadcast(text, text, jsonb) from public, anon, authenticated;

create or replace function public.matches_broadcast()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     or new.current_index is distinct from old.current_index
     or new.question_started_at is distinct from old.question_started_at then
    perform public.challenge_broadcast(
      'match:' || new.id, 'state',
      jsonb_build_object('status', new.status, 'index', new.current_index)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists matches_broadcast on public.matches;
create trigger matches_broadcast after update on public.matches
  for each row execute function public.matches_broadcast();

create or replace function public.match_players_broadcast()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  match_kind text;
  host_name text;
  home_name text;
  away_name text;
begin
  perform public.challenge_broadcast('match:' || new.match_id, 'players', '{}'::jsonb);
  -- An invite: tell the invited player (live and in notifications).
  if tg_op = 'INSERT' and new.status = 'invited' then
    select m.kind,
           coalesce(nullif(btrim(p.display_name), ''), '@' || p.username, 'Someone'),
           m.home_team_name, m.away_team_name
      into match_kind, host_name, home_name, away_name
      from public.matches m
      join public.profiles p on p.id = m.host_id
     where m.id = new.match_id;
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.user_id,
      case match_kind when 'team' then 'team_challenge' else 'duel_invite' end,
      case match_kind
        when 'team' then coalesce(home_name, 'A team') || ' challenged ' || coalesce(away_name, 'your team') || ': join the lobby'
        else coalesce(host_name, 'Someone') || ' challenged you to a duel'
      end,
      case match_kind when 'team' then null else 'Open it to accept before the invite expires.' end,
      '/challenge/match/' || new.match_id
    );
    perform public.challenge_broadcast('user:' || new.user_id, 'invite', jsonb_build_object('match', new.match_id));
  end if;
  return new;
end;
$$;

drop trigger if exists match_players_broadcast on public.match_players;
create trigger match_players_broadcast after insert or update on public.match_players
  for each row execute function public.match_players_broadcast();

create or replace function public.match_answers_broadcast()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Who answered, never what.
  perform public.challenge_broadcast(
    'match:' || new.match_id, 'answered',
    jsonb_build_object('position', new.position)
  );
  return new;
end;
$$;

drop trigger if exists match_answers_broadcast on public.match_answers;
create trigger match_answers_broadcast after insert on public.match_answers
  for each row execute function public.match_answers_broadcast();

drop trigger if exists team_members_notify on public.team_members;
create trigger team_members_notify after insert or update on public.team_members
  for each row execute function public.team_members_notify();
