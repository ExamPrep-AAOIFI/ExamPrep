-- Speed rounds of 60, 90 or 120 seconds.
--
-- The student now picks the length of a speed round (SPEED_ROUND_LENGTHS in
-- lib/challenge/settings.ts); the length is deadline_at - started_at. The
-- weekly league scores a round per 60 seconds, so a longer round is not
-- worth more points there. Same return type, so create or replace is
-- enough; everything else is as in 20261228000000_country_language.sql.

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
    -- Per 60 seconds, so a 90- or 120-second round is not worth more.
    select r.user_id,
           max(round(r.points * 60.0 / greatest(extract(epoch from (r.deadline_at - r.started_at)), 60)))::integer as best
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
