-- Weekly league and push notifications.
--
-- League: points are worked out from what students already did (challenge
-- runs and matches), so nothing extra is written while playing.
-- league_week() returns the raw counts for a week; the server applies the
-- points (lib/league/settings.ts). league_winners keeps each week's top 3.
--
-- Push: push_subscriptions (one row per browser), notification switches on
-- profiles, and notifications.pushed_at so each notification is pushed at
-- most once. Every push is a row in notifications (the bell list) first.

-- ---- Profile settings ----------------------------------------------------------

alter table public.profiles
  add column if not exists league_hidden boolean not null default false,
  add column if not exists push_challenge_invites boolean not null default true,
  add column if not exists push_team_invites boolean not null default true,
  add column if not exists push_results boolean not null default true,
  add column if not exists push_daily_ready boolean not null default false,
  add column if not exists push_streak_reminder boolean not null default false;

grant update (
  league_hidden, push_challenge_invites, push_team_invites, push_results,
  push_daily_ready, push_streak_reminder
) on table public.profiles to authenticated;

-- ---- League ----------------------------------------------------------------------

-- Raw counts per student for [p_from, p_to). Students who chose "Hide me
-- from the league" are left out, except the caller's own row (so their own
-- rank is still shown to them). Only public profile fields are returned.
create or replace function public.league_week(p_from timestamptz, p_to timestamptz)
returns table (
  user_id uuid,
  display_name text,
  username text,
  avatar_url text,
  daily_correct integer,
  speed_best integer,
  duels integer,
  duel_wins integer,
  teams integer,
  team_wins integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with daily as (
    select r.user_id, sum(r.correct)::integer as correct
      from public.challenge_runs r
     where r.kind = 'daily' and r.submitted_at is not null
       and r.started_at >= p_from and r.started_at < p_to
     group by r.user_id
  ),
  speed as (
    select r.user_id, max(r.points)::integer as best
      from public.challenge_runs r
     where r.kind = 'speed' and r.submitted_at is not null
       and r.started_at >= p_from and r.started_at < p_to
     group by r.user_id
  ),
  played as (
    select mp.user_id, mp.team, mp.score, m.id as match_id, m.kind
      from public.match_players mp
      join public.matches m on m.id = mp.match_id
     where m.status = 'finished' and mp.status in ('joined', 'left')
       and m.finished_at >= p_from and m.finished_at < p_to
  ),
  team_avg as (
    select match_id, team, avg(score) as average from played where kind = 'team' group by match_id, team
  ),
  results as (
    select p.user_id,
           p.kind,
           case
             when p.kind = 'duel' then p.score > coalesce((
               select max(o.score) from played o where o.match_id = p.match_id and o.user_id <> p.user_id
             ), 0)
             else (select a.average from team_avg a where a.match_id = p.match_id and a.team = p.team)
                > coalesce((select a.average from team_avg a where a.match_id = p.match_id and a.team <> p.team), 0)
           end as won
      from played p
  ),
  live as (
    select r.user_id,
           count(*) filter (where r.kind = 'duel')::integer as duels,
           count(*) filter (where r.kind = 'duel' and r.won)::integer as duel_wins,
           count(*) filter (where r.kind = 'team')::integer as teams,
           count(*) filter (where r.kind = 'team' and r.won)::integer as team_wins
      from results r
     group by r.user_id
  ),
  everyone as (
    select d.user_id from daily d union select s.user_id from speed s union select l.user_id from live l
  )
  select e.user_id, p.display_name, p.username, p.avatar_url,
         coalesce(d.correct, 0), coalesce(s.best, 0),
         coalesce(l.duels, 0), coalesce(l.duel_wins, 0), coalesce(l.teams, 0), coalesce(l.team_wins, 0)
    from everyone e
    join public.profiles p on p.id = e.user_id
    left join daily d on d.user_id = e.user_id
    left join speed s on s.user_id = e.user_id
    left join live l on l.user_id = e.user_id
   where (auth.uid() is not null or auth.role() = 'service_role')
     and (not p.league_hidden or p.id = auth.uid())
     and p.suspended_at is null;
$$;
revoke execute on function public.league_week(timestamptz, timestamptz) from public, anon;
grant execute on function public.league_week(timestamptz, timestamptz) to authenticated, service_role;

create table if not exists public.league_winners (
  week_start date not null,
  place smallint not null check (place between 1 and 3),
  user_id uuid not null references auth.users (id) on delete cascade,
  points integer not null check (points >= 0),
  created_at timestamptz not null default now(),
  primary key (week_start, place)
);

alter table public.league_winners enable row level security;
-- Read through league_winners_for() (public profile fields only); written
-- only by the server.
revoke all on table public.league_winners from anon, authenticated;
grant all on table public.league_winners to service_role;

create or replace function public.league_winners_for(p_week date)
returns table (place smallint, user_id uuid, display_name text, username text, avatar_url text, points integer)
language sql
stable
security definer
set search_path = ''
as $$
  select w.place, w.user_id, p.display_name, p.username, p.avatar_url, w.points
    from public.league_winners w
    join public.profiles p on p.id = w.user_id
   where w.week_start = p_week and auth.uid() is not null
   order by w.place;
$$;
revoke execute on function public.league_winners_for(date) from public, anon;
grant execute on function public.league_winners_for(date) to authenticated;

-- ---- Push --------------------------------------------------------------------------

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) between 10 and 1000),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "Users read their own push subscriptions"
  on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on table public.push_subscriptions from anon, authenticated;
grant select on table public.push_subscriptions to authenticated;
grant all on table public.push_subscriptions to service_role;

-- Each notification is pushed at most once (the server claims it first).
alter table public.notifications add column if not exists pushed_at timestamptz;
create index if not exists notifications_unpushed_idx
  on public.notifications (created_at) where pushed_at is null;

-- Results ready: a notification for every player when a match finishes.
create or replace function public.matches_notify_results()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'finished' and old.status is distinct from 'finished' then
    insert into public.notifications (user_id, type, title, body, link)
    select mp.user_id, 'challenge_result',
           case new.kind
             when 'team' then coalesce(new.home_team_name, 'Team') || ' vs ' || coalesce(new.away_team_name, 'Team') || ': the results are in'
             else 'Your duel is over: see the results'
           end,
           null,
           '/challenge/match/' || new.id
      from public.match_players mp
     where mp.match_id = new.id and mp.status in ('joined', 'left');
  end if;
  return new;
end;
$$;

drop trigger if exists matches_notify_results on public.matches;
create trigger matches_notify_results after update of status on public.matches
  for each row execute function public.matches_notify_results();

-- Reminders sent by the daily cron jobs (daily challenge ready, evening
-- streak reminder). Only the server (service role) can call this, and only
-- for these two types, so every push still has its row in the bell list.
create or replace function public.add_reminder_notification(
  p_user uuid, p_type text, p_title text, p_body text, p_link text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if p_type not in ('daily_ready', 'streak_reminder') then
    raise exception 'Unknown reminder type %', p_type;
  end if;
  insert into public.notifications (user_id, type, title, body, link)
  values (p_user, p_type, p_title, p_body, p_link)
  returning id into new_id;
  return new_id;
end;
$$;
revoke execute on function public.add_reminder_notification(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.add_reminder_notification(uuid, text, text, text, text) to service_role;
