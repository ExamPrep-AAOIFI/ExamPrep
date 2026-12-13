-- App status: small facts the server records about itself, such as when
-- the keep-awake job last ran and when the content editor's GitHub token
-- expires. Only the server reads and writes it (with the secret key), so
-- row-level security is on with no policies: students and staff have no
-- direct access.

create table if not exists public.app_status (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_status enable row level security;

revoke all on public.app_status from anon, authenticated;
