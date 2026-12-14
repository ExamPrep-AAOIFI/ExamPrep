-- Study minutes made offline.
--
-- Lessons saved on the device can be read without internet. The app counts
-- those minutes on the device and sends them once it is back online
-- (lib/offline/activity-queue.ts → recordOfflineMinutes). They count towards
-- the day they were studied, within limits:
--   - only the last 7 days (in the user's own time zone; the server checks),
--   - at most 240 offline minutes per day, kept in offline_minutes,
--   - a day never goes above 1440 minutes.
-- Written only by the server (secret key), like record_activity_minute.

alter table public.daily_activity
  add column if not exists offline_minutes integer not null default 0
    check (offline_minutes between 0 and 1440);

create or replace function public.record_offline_minutes(p_user uuid, p_day date, p_minutes integer, p_goal smallint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  room integer;
  result integer;
begin
  if p_minutes is null or p_minutes <= 0 then
    return 0;
  end if;

  insert into public.daily_activity as a (user_id, day, minutes, goal_minutes, last_ping_at, offline_minutes)
  values (p_user, p_day, 0, p_goal, now() - interval '1 minute', 0)
  on conflict (user_id, day) do nothing;

  select greatest(0, 240 - a.offline_minutes) into room
  from public.daily_activity a
  where a.user_id = p_user and a.day = p_day
  for update;

  result := least(p_minutes, coalesce(room, 0));
  if result > 0 then
    update public.daily_activity a
       set minutes = least(a.minutes + result, 1440),
           offline_minutes = a.offline_minutes + result
     where a.user_id = p_user and a.day = p_day;
  end if;
  return result;
end;
$$;

revoke execute on function public.record_offline_minutes(uuid, date, integer, smallint) from public, anon, authenticated;
grant execute on function public.record_offline_minutes(uuid, date, integer, smallint) to service_role;
