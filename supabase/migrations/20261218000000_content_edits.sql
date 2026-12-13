-- Content editor: edits submitted from the admin area as GitHub pull
-- requests, and their review.
-- Run after 20261217000000_admin.sql.
--
-- Reviewers and admins can read every edit. Nobody writes this table with
-- their own session: the server writes it with the secret key after
-- checking the role and the approval rules (lib/admin/settings.ts).

create table public.content_edits (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users (id) on delete set null,
  -- 'content' (editor) or 'publish' (status change in the front matter).
  kind text not null default 'content' check (kind in ('content', 'publish')),
  title text not null check (char_length(title) between 1 and 200),
  -- Where the edit is: { kind, standard, lesson, key, ... } for links back.
  location jsonb not null default '{}'::jsonb,
  -- [{ path, before, after }] for the before/after view.
  files jsonb not null,
  summary text check (char_length(summary) <= 1000),
  report_ids uuid[] not null default '{}',
  branch text not null check (char_length(branch) <= 120),
  base_sha text check (char_length(base_sha) <= 64),
  head_sha text check (char_length(head_sha) <= 64),
  pr_number integer,
  pr_url text check (char_length(pr_url) <= 300),
  preview_url text check (char_length(preview_url) <= 300),
  -- Last known state of the GitHub checks: pending, passed or failed.
  checks text check (checks in ('pending', 'passed', 'failed')),
  status text not null default 'waiting'
    check (status in ('waiting', 'approved', 'merged', 'rejected', 'conflict')),
  approved_by uuid references auth.users (id) on delete set null,
  self_approved boolean not null default false,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz,
  merged_at timestamptz
);

comment on table public.content_edits is
  'Content edits made in the admin area, each a GitHub pull request. Written only by the server (secret key).';

create index content_edits_status_idx on public.content_edits (status, created_at desc);
create index content_edits_author_idx on public.content_edits (author_id, created_at desc);

alter table public.content_edits enable row level security;

create policy "Staff read content edits"
  on public.content_edits for select to authenticated
  using ((select public.is_staff()));

revoke all on table public.content_edits from anon, authenticated;
grant select on table public.content_edits to authenticated;
grant select, insert, update, delete on table public.content_edits to service_role;

create or replace function public.content_edits_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.content_edits_touch() from public, anon, authenticated;

create trigger content_edits_touch
  before update on public.content_edits
  for each row execute function public.content_edits_touch();

-- Tell the author when their edit is approved, merged, rejected or has a
-- conflict (not when they approved it themselves).
create or replace function public.notify_content_edit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.author_id is null or new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'approved' and new.approved_by = new.author_id then
    return new;
  end if;
  if new.status in ('approved', 'merged', 'rejected', 'conflict') then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.author_id,
      'edit_' || new.status,
      case new.status
        when 'approved' then 'Your edit was approved: ' || new.title
        when 'merged' then 'Your edit is live: ' || new.title
        when 'rejected' then 'Your edit was not accepted: ' || new.title
        else 'Your edit has a conflict and needs redoing: ' || new.title
      end,
      case
        when new.status = 'conflict' then
          'The file changed on GitHub since you made this edit. Open the editor again and redo it.'
        else nullif(btrim(new.notes), '')
      end,
      '/admin/edits/' || new.id::text
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_content_edit() from public, anon, authenticated;

create trigger content_edits_notify
  after update of status on public.content_edits
  for each row execute function public.notify_content_edit();
