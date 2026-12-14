-- Standard tests and the completion certificate.
--
-- standard_test_attempts: one row per attempt at a standard's test (drawn
-- from all its lessons' quiz files). standard_completions: a standard is
-- Completed once its test is passed. Students read their own rows; only
-- the server writes them (secret key), after grading.
--
-- certificates: one per student, issued by the server when every standard
-- test is passed and certificates are enabled (certificate_settings,
-- admins, off by default). verify_certificate() is the public check
-- (valid, name, date only). Admins list and revoke certificates through
-- definer functions that log the change.

-- ---- Standard tests ---------------------------------------------------------------

create table if not exists public.standard_test_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  standard text not null,
  -- [{ "lesson": 2, "id": "q7" }, …] in the order shown.
  questions jsonb not null,
  option_order jsonb not null,
  answers jsonb,
  score numeric(5,4) check (score between 0 and 1),
  passed boolean,
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);

create index if not exists standard_test_attempts_user_idx
  on public.standard_test_attempts (user_id, standard, started_at desc);

create table if not exists public.standard_completions (
  user_id uuid not null references auth.users (id) on delete cascade,
  standard text not null,
  best_score numeric(5,4) not null check (best_score between 0 and 1),
  completed_at timestamptz not null default now(),
  primary key (user_id, standard)
);

alter table public.standard_test_attempts enable row level security;
alter table public.standard_completions enable row level security;

create policy "Students read their own standard tests"
  on public.standard_test_attempts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Students read their own completions"
  on public.standard_completions for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.standard_test_attempts, public.standard_completions from anon, authenticated;
grant select on table public.standard_test_attempts, public.standard_completions to authenticated;
grant all on table public.standard_test_attempts, public.standard_completions to service_role;

-- ---- Certificates -----------------------------------------------------------------

create table if not exists public.certificate_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.certificate_settings (id) values (true) on conflict (id) do nothing;

alter table public.certificate_settings enable row level security;
create policy "Signed-in users read the certificate setting"
  on public.certificate_settings for select to authenticated
  using (true);
revoke all on table public.certificate_settings from anon, authenticated;
grant select on table public.certificate_settings to authenticated;
grant select on table public.certificate_settings to service_role;

create table if not exists public.certificates (
  -- The public id, e.g. SH-7F3K-9Q2M (also in the verification link).
  id text primary key check (id ~ '^SH-[0-9A-Z]{4}-[0-9A-Z]{4}$'),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  -- As printed on the certificate when it was issued.
  name text not null check (char_length(name) between 1 and 120),
  course text not null check (char_length(course) between 1 and 200),
  standards text[] not null,
  completed_on date not null,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_reason text check (char_length(revoked_reason) <= 300),
  revoked_by uuid references auth.users (id) on delete set null
);

alter table public.certificates enable row level security;
create policy "Students read their own certificate"
  on public.certificates for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on table public.certificates from anon, authenticated;
grant select on table public.certificates to authenticated;
grant all on table public.certificates to service_role;

-- The public check: valid or not, the name and the date. Nothing else.
create or replace function public.verify_certificate(p_id text)
returns table (valid boolean, name text, completed_on date)
language sql
stable
security definer
set search_path = ''
as $$
  select c.revoked_at is null, c.name, c.completed_on
    from public.certificates c
   where c.id = upper(btrim(p_id));
$$;
revoke execute on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

create or replace function public.admin_set_certificates_enabled(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  before boolean;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select enabled into before from public.certificate_settings where id;
  update public.certificate_settings
     set enabled = p_enabled, updated_by = (select auth.uid()), updated_at = now()
   where id;
  if before is distinct from p_enabled then
    perform public.log_admin_activity(
      'certificates_enabled', 'certificate_settings', 'certificates', 'Certificates',
      jsonb_build_object('from', before, 'to', p_enabled)
    );
  end if;
end;
$$;
revoke execute on function public.admin_set_certificates_enabled(boolean) from public, anon;
grant execute on function public.admin_set_certificates_enabled(boolean) to authenticated;

create or replace function public.admin_certificates()
returns table (
  id text, user_id uuid, name text, username text, completed_on date, issued_at timestamptz,
  revoked_at timestamptz, revoked_reason text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return query
    select c.id, c.user_id, c.name, p.username, c.completed_on, c.issued_at, c.revoked_at, c.revoked_reason
      from public.certificates c
      left join public.profiles p on p.id = c.user_id
     order by c.issued_at desc;
end;
$$;
revoke execute on function public.admin_certificates() from public, anon;
grant execute on function public.admin_certificates() to authenticated;

create or replace function public.admin_revoke_certificate(p_id text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cert public.certificates;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.certificates
     set revoked_at = now(), revoked_reason = nullif(btrim(p_reason), ''), revoked_by = (select auth.uid())
   where id = p_id and revoked_at is null
  returning * into cert;
  if cert.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform public.log_admin_activity(
    'certificate_revoke', 'certificate', cert.id, cert.name,
    jsonb_build_object('reason', cert.revoked_reason)
  );
end;
$$;
revoke execute on function public.admin_revoke_certificate(text, text) from public, anon;
grant execute on function public.admin_revoke_certificate(text, text) to authenticated;
