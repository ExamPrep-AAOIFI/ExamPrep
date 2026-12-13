-- Badges, friends and the public profile.
--
-- user_badges: badges a student earned (checked and written only by the
-- server, secret key). Students read theirs and may set seen_at (the
-- "badge earned" toast).
--
-- friendships: one row per pair (requester → addressee), pending, accepted
-- or declined. blocks: who blocked whom. Students read rows they are in
-- (blocks: only their own); the server writes everything after its checks.
-- Triggers notify the addressee of a request and the requester when it is
-- accepted.
--
-- profiles: profile_visibility (everyone | friends | private, default
-- friends), show_certificate (default off) and country (ISO 3166-1
-- alpha-2, optional; chosen in Edit profile). public_profile(username) is
-- the only way to read another student's profile: it applies blocks and
-- visibility first.

-- ---- Profile settings ---------------------------------------------------------------

alter table public.profiles
  add column if not exists profile_visibility text not null default 'friends'
    check (profile_visibility in ('everyone', 'friends', 'private')),
  add column if not exists show_certificate boolean not null default false,
  add column if not exists country text check (country ~ '^[A-Z]{2}$');

grant update (profile_visibility, show_certificate, country) on public.profiles to authenticated;

-- ---- Badges ---------------------------------------------------------------------------

create table if not exists public.user_badges (
  user_id uuid not null references auth.users (id) on delete cascade,
  badge text not null check (badge ~ '^[a-z0-9_]{1,40}$'),
  earned_at timestamptz not null default now(),
  seen_at timestamptz,
  primary key (user_id, badge)
);

alter table public.user_badges enable row level security;
create policy "Students read their own badges"
  on public.user_badges for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Students mark their own badges seen"
  on public.user_badges for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on table public.user_badges from anon, authenticated;
grant select on table public.user_badges to authenticated;
grant update (seen_at) on table public.user_badges to authenticated;
grant all on table public.user_badges to service_role;

-- What the badge rules need, for one student, in one call (server only).
create or replace function public.badge_facts(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with played as (
    select mp.match_id, mp.team, mp.score, m.kind
      from public.match_players mp
      join public.matches m on m.id = mp.match_id
     where mp.user_id = p_user and m.status = 'finished' and mp.status in ('joined', 'left')
  )
  select jsonb_build_object(
    'lessons_passed',
      (select count(*) from public.lesson_progress where user_id = p_user and status = 'passed'),
    'perfect_scores',
      (select count(*) from public.quiz_attempts where user_id = p_user and score = 1)
      + (select count(*) from public.practice_attempts where user_id = p_user and score = 1)
      + (select count(*) from public.standard_test_attempts where user_id = p_user and score = 1),
    'standards_completed',
      (select count(*) from public.standard_completions where user_id = p_user),
    'review_answers',
      (select count(*) from public.review_answers where user_id = p_user),
    'duel_wins',
      (select count(*) from played p
        where p.kind = 'duel'
          and p.score > coalesce((
            select max(o.score) from public.match_players o
             where o.match_id = p.match_id and o.user_id <> p_user and o.status in ('joined', 'left')
          ), 0)),
    'team_matches',
      (select count(*) from played p where p.kind = 'team'),
    'reports_fixed',
      (select count(*) from public.reports where user_id = p_user and status = 'fixed')
  );
$$;
revoke execute on function public.badge_facts(uuid) from public, anon, authenticated;
grant execute on function public.badge_facts(uuid) to service_role;

-- ---- Friends and blocks ---------------------------------------------------------------

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);

-- One row per pair, whichever way round.
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_addressee_idx on public.friendships (addressee_id, status);
create index if not exists friendships_requester_idx on public.friendships (requester_id, status);

create table if not exists public.blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
create policy "Students read their own friendships"
  on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
create policy "Students read whom they blocked"
  on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
revoke all on table public.friendships, public.blocks from anon, authenticated;
grant select on table public.friendships, public.blocks to authenticated;
grant all on table public.friendships, public.blocks to service_role;

-- Either of the two blocked the other.
create or replace function public.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
     where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a)
  );
$$;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;
grant execute on function public.is_blocked_between(uuid, uuid) to service_role;

create or replace function public.friendships_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who text;
  handle text;
begin
  if new.status = 'pending'
     and (tg_op = 'INSERT' or old.status is distinct from 'pending' or old.requester_id <> new.requester_id) then
    select coalesce(nullif(btrim(p.display_name), ''), '@' || p.username, 'Someone') into who
      from public.profiles p where p.id = new.requester_id;
    insert into public.notifications (user_id, type, title, body, link)
    values (new.addressee_id, 'friend_request', coalesce(who, 'Someone') || ' sent you a friend request',
            'Accept or decline it in Profile → Friends.', '/profile/friends');
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status = 'pending' then
    select coalesce(nullif(btrim(p.display_name), ''), '@' || p.username, 'Someone'), p.username
      into who, handle
      from public.profiles p where p.id = new.addressee_id;
    insert into public.notifications (user_id, type, title, body, link)
    values (new.requester_id, 'friend_accepted', coalesce(who, 'Someone') || ' accepted your friend request',
            null, case when handle is null then '/profile/friends' else '/u/' || handle end);
  end if;
  return new;
end;
$$;

drop trigger if exists friendships_notify on public.friendships;
create trigger friendships_notify
  after insert or update on public.friendships
  for each row execute function public.friendships_notify();

-- ---- Public profile ------------------------------------------------------------------

-- Another student's profile, as the caller may see it. Null when there is
-- no such username. {"visible": false} when the profile is private to the
-- caller (blocked either way, Only me, or Friends only and not friends);
-- "blocked_by_me" tells the caller they can unblock. Otherwise the public
-- fields, badges, lessons passed and, if they chose to show it, their
-- valid certificate.
create or replace function public.public_profile(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  viewer uuid := (select auth.uid());
  target public.profiles;
  relation text := 'none';
  f public.friendships;
begin
  select * into target from public.profiles where lower(username) = lower(btrim(p_username));
  if target.id is null or target.suspended_at is not null then
    return null;
  end if;

  if viewer is not null and viewer <> target.id then
    if exists (select 1 from public.blocks where blocker_id = viewer and blocked_id = target.id) then
      return jsonb_build_object('visible', false, 'blocked_by_me', true);
    end if;
    if exists (select 1 from public.blocks where blocker_id = target.id and blocked_id = viewer) then
      return jsonb_build_object('visible', false, 'blocked_by_me', false);
    end if;
    select * into f from public.friendships
     where least(requester_id, addressee_id) = least(viewer, target.id)
       and greatest(requester_id, addressee_id) = greatest(viewer, target.id);
    relation := case
      when f.id is null or f.status = 'declined' then 'none'
      when f.status = 'accepted' then 'friends'
      when f.requester_id = viewer then 'request_sent'
      else 'request_received'
    end;
  elsif viewer = target.id then
    relation := 'self';
  end if;

  if relation <> 'self' and (
       target.profile_visibility = 'private'
    or (target.profile_visibility = 'friends' and relation <> 'friends')
  ) then
    return jsonb_build_object('visible', false, 'blocked_by_me', false, 'relation', relation);
  end if;

  return jsonb_build_object(
    'visible', true,
    'relation', relation,
    'display_name', target.display_name,
    'username', target.username,
    'avatar_url', target.avatar_url,
    'country', target.country,
    'lessons_passed', (select count(*) from public.lesson_progress
                        where user_id = target.id and status = 'passed'),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('badge', b.badge, 'earned_at', b.earned_at)
                                         order by b.earned_at)
                          from public.user_badges b where b.user_id = target.id), '[]'::jsonb),
    'certificate', case when target.show_certificate then (
      select jsonb_build_object('id', c.id, 'completed_on', c.completed_on)
        from public.certificates c where c.user_id = target.id and c.revoked_at is null
    ) end
  );
end;
$$;
revoke execute on function public.public_profile(text) from public;
grant execute on function public.public_profile(text) to anon, authenticated;
