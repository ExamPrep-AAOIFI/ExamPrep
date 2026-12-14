-- Country and language.
--
-- profiles.country was added in 20261227000000_badges_friends.sql (chosen
-- in Edit profile from this PR on). Here the weekly league functions also
-- return it, so the leaderboard can show each student's flag; their return
-- type changes, so they are dropped and created again (same rules as in
-- 20261225000000_league_push.sql, plus the country).
--
-- profiles.language: the interface language (Profile → Settings →
-- Language). English is the only one for now; see "Translations" in
-- CLAUDE.md for adding another.

alter table public.profiles
  add column if not exists language text not null default 'en'
    check (language ~ '^[a-z]{2}(-[A-Z]{2})?$');

grant update (language) on public.profiles to authenticated;

drop function if exists public.league_week(timestamptz, timestamptz);
drop function if exists public.league_winners_for(date);

create or replace function public.league_week(p_from timestamptz, p_to timestamptz)
returns table (
  user_id uuid,
  display_name text,
  username text,
  avatar_url text,
  country text,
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
  select e.user_id, p.display_name, p.username, p.avatar_url, p.country,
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

create or replace function public.league_winners_for(p_week date)
returns table (place smallint, user_id uuid, display_name text, username text, avatar_url text, country text, points integer)
language sql
stable
security definer
set search_path = ''
as $$
  select w.place, w.user_id, p.display_name, p.username, p.avatar_url, p.country, w.points
    from public.league_winners w
    join public.profiles p on p.id = w.user_id
   where w.week_start = p_week and auth.uid() is not null
   order by w.place;
$$;
revoke execute on function public.league_winners_for(date) from public, anon;
grant execute on function public.league_winners_for(date) to authenticated;
