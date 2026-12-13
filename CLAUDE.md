# CPSS Prep: project rules

An exam prep web app for the AAOIFI CPSS (Shari'ah Standards) exam.

@AGENTS.md

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui.
- Supabase (Postgres + Auth) via `@supabase/supabase-js` and `@supabase/ssr`.
- Hosted on Vercel.

## Supabase

Env vars (set in Vercel; copy `.env.example` to `.env.local` for local work):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

Helpers live in `lib/supabase/`:

- `client.ts`: `createClient()` for Client Components (browser).
- `server.ts`: `await createClient()` for Server Components, Server Functions
  and Route Handlers. Create a new client per request; never store it globally.
- `proxy.ts`: `updateSession()`, called from the root `proxy.ts` (Next.js's
  renamed middleware) to refresh login sessions on every request.
- `env.ts`: `getSupabaseEnv()` returns the settings, or `null` if missing.
- `check-connection.ts`: `checkSupabaseConnection()`, used by `/status`.

Rules:

- Import the server or browser helper, never `createClient` from
  `@supabase/supabase-js` directly.
- On the server, check who the user is with `supabase.auth.getClaims()` (or
  `getUser()`), never trust `getSession()`.
- If env vars are missing, the app must still build and show a helpful
  message: check `getSupabaseEnv()` before calling a helper, since the helpers
  throw when unconfigured.
- Pages that read Supabase data per request must be dynamic: with
  `cacheComponents` on, put the work in a component inside `<Suspense>` and
  call `await connection()` or `cookies()` first (see `app/status/page.tsx`).
- Never use the secret (service role) key in client code or give it a
  `NEXT_PUBLIC_` prefix.

## Auth and roles

Email + password login with Supabase Auth (no social login yet).

- Database changes live in `supabase/migrations/` as SQL files. They are run
  by hand in the Supabase SQL Editor, in filename order. Never edit a
  migration that has already been run: add a new one.
- `public.profiles` has one row per user: `id` (= `auth.users.id`),
  `display_name`, `role`, `time_zone`, `exam_date`, `created_at`. A trigger
  (`on_auth_user_created`) creates it on sign-up, copying `display_name` from
  the sign-up form.
- Roles: `student` (default), `reviewer`, `admin`. Every new user is a
  student; the trigger never reads the role from sign-up data.
- Row-level security: users can read and update only their own profile.
  Column grants let them update only `display_name`, `time_zone` and
  `exam_date`, so they can never change their own role.
- To change a role, run in the SQL Editor:
  `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'person@example.com');`
- Always read the role from `profiles` (via `getCurrentUser()`), never from
  `user_metadata`: users can edit their own metadata.

Code:

- `app/auth/actions.ts`: Server Functions `signUp`, `logIn`, `logOut`. They
  validate input and return friendly messages from `lib/auth/errors.ts`.
- `app/auth/callback/route.ts`: handles the email confirmation link (both the
  `?code=` and the `?token_hash=&type=` styles).
- `lib/auth/profile.ts`: `getCurrentUser()` returns
  `{ id, email, displayName, role, hasProfile }` or `null`. Call it from a
  component inside `<Suspense>`.
- `lib/supabase/proxy.ts`: sends signed-out visitors from protected pages
  (`PROTECTED_PATHS`, currently `/profile`) to `/login`, and signed-in users
  from `/login` and `/signup` to `/profile`. Pages still check
  `getCurrentUser()` themselves; the proxy is not the only guard.
- Pages: `/signup`, `/login`, `/profile`. Add new protected pages to
  `PROTECTED_PATHS` and check the user in the page.

Supabase dashboard settings (Authentication → URL Configuration): Site URL is
the production URL; Redirect URLs must include `<site>/auth/callback` for
production, `http://localhost:3000/auth/callback`, and Vercel previews.

## Design

- The app must work well on phones (iPhone and Android), tablets and
  laptops/desktops.
- Design mobile-first, then adapt layouts for tablet (`md:`, around 768px) and
  laptop (`lg:`, 1024px and up) using Tailwind responsive classes.
- Content must not stretch too wide on large screens: give it a max width
  (for example `max-w-md`, `max-w-2xl`).
- Tap targets must be large enough for touch: at least 44px tall.
- Test every new screen at 375px, 768px and 1280px widths.
- Support Safari (iOS), Chrome (Android) and current desktop browsers.
- Use shadcn/ui components from `components/ui` where they fit.

## Exam rules

- Never hard-code exam facts (question count, duration, pass mark). They will
  come from settings.
- Never send correct answers to the browser before the student has answered.
  Grade on the server.

## Security

- Secret keys stay on the server only, never in client code. Only variables
  prefixed `NEXT_PUBLIC_` reach the browser, so never give a secret that prefix.
- Never commit `.env` files.

## Content

- Never copy AAOIFI standard text. Write all content in our own words, with
  clause references (for example "SS 8, clause 3/1").

## How we work

- Make small changes.
- After each change, explain what was built and how to test it.
- `npm run build` and `npm run lint` must pass before committing.
