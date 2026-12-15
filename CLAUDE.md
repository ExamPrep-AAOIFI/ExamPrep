# StudyHub: project rules

An exam prep web app for the AAOIFI CPSS (Shari'ah Standards) exam.

@AGENTS.md

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui.
- Supabase (Postgres + Auth) via `@supabase/supabase-js` and `@supabase/ssr`.
- Hosted on Vercel.

## Supabase

Env vars (set in Vercel; copy `.env.example` to `.env.local` for local work):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the
server-only `SUPABASE_SECRET_KEY` (never with a `NEXT_PUBLIC_` prefix). The content
editor also needs the server-only `GITHUB_CONTENT_TOKEN` (see Content editor), and
the keep-awake job the server-only `CRON_SECRET` (see Keep-awake).

Helpers live in `lib/supabase/`:

- `client.ts`: `createClient()` for Client Components (browser).
- `server.ts`: `await createClient()` for Server Components, Server Functions
  and Route Handlers. Create a new client per request; never store it globally.
- `proxy.ts`: `updateSession()`, called from the root `proxy.ts` (Next.js's
  renamed middleware) to refresh login sessions on every request.
- `env.ts`: `getSupabaseEnv()` returns the settings, or `null` if missing.
- `check-connection.ts`: `checkSupabaseConnection()`, used by `/status`.
- `admin.ts` (`import "server-only"`): `createAdminClient()` with the secret
  key, or `null` when `SUPABASE_SECRET_KEY` is missing (show
  `MISSING_SECRET_MESSAGE`). It bypasses row-level security: use it only for
  rows students may not write themselves (quiz attempts, lesson progress),
  only after `getCurrentUser()`, and scope every query to that user's id.

Rules:

- Import the server or browser helper, never `createClient` from
  `@supabase/supabase-js` directly (the one exception is `admin.ts`).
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

## Keep-awake and app status

- `vercel.json` runs a Vercel Cron job once a day: `GET /api/cron/keepalive`
  (`app/api/cron/keepalive/route.ts`) runs one tiny read on Supabase so the
  project never pauses for inactivity. Vercel sends `CRON_SECRET` as
  `Authorization: Bearer …`; `isCronRequest()` (`lib/cron/auth.ts`) checks
  it, and the route answers 401 without it (or when `CRON_SECRET` is unset).
  Put every new cron route behind `isCronRequest()`.
- Migration `20261222000000_app_status.sql`: `app_status` (key, value
  jsonb), RLS on with no policies; read and written only by the server
  through `lib/app-status.ts` (`readAppStatus`, `writeAppStatus`). Keys:
  `keepalive` (last run, shown on `/admin` to admins) and `github_token`.

## Auth and roles

Email + password login with Supabase Auth (no social login yet).

- Database changes live in `supabase/migrations/` as SQL files. They are run
  by hand in the Supabase SQL Editor, in filename order. Never edit a
  migration that has already been run: add a new one.
- `public.profiles` has one row per user: `id` (= `auth.users.id`),
  `display_name`, `role`, `time_zone`, `exam_date`, `created_at`, and (from
  migration `20261215000000`) `username`, `avatar_url`, `goal` (`learn` |
  `cpss`) and `daily_goal_minutes` (5, 10, 15, 20). A trigger
  (`on_auth_user_created`) creates it on sign-up, copying `display_name` and
  `username` from the sign-up form (a missing or taken username becomes null;
  sign-up never fails over it).
- Roles: `student` (default), `reviewer`, `admin`. Every new user is a
  student; the trigger never reads the role from sign-up data.
- Row-level security: users can read and update only their own profile.
  Column grants let them update only `display_name`, `time_zone`,
  `exam_date`, `username`, `avatar_url`, `goal` and `daily_goal_minutes`, so
  they can never change their own role.
- Usernames: 3–20 letters, numbers or `_`, unique ignoring case, not a
  reserved name. `lib/auth/username.ts` holds the pattern (client and
  server); `public.username_available(name)` checks it in the database.
  `app/auth/username-actions.ts` has `checkUsername` (the live check),
  `saveUsername` and `updateUsername`.
- To change a role, run in the SQL Editor:
  `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'person@example.com');`
- Always read the role from `profiles` (via `getCurrentUser()`), never from
  `user_metadata`: users can edit their own metadata.

Code:

- `app/auth/actions.ts`: Server Functions `signUp`, `logIn`, `logOut`. They
  validate input and return friendly messages from `lib/auth/errors.ts`.
- `app/auth/callback/route.ts`: handles the email confirmation link (both the
  `?code=` and the `?token_hash=&type=` styles).
- `lib/auth/profile.ts`: `getCurrentUser()` returns `{ id, email,
  displayName, username, avatarUrl, role, goal, dailyGoalMinutes, examDate,
  timeZone, learnerRole, studyTime, onboarded, hasProfile, … }` or `null`. Call it from a component inside
  `<Suspense>`. A failed profile read is tried once more, then thrown
  (`readProfile`, `lib/auth/read-profile.ts`), never treated as "no
  profile": that made an admin a student for one page, so admin pages
  answered 404. Client Components import the role/goal types and lists from
  `lib/auth/profile-types.ts` (profile.ts is server-only).
- `lib/supabase/proxy.ts`: sends signed-out visitors from protected pages
  (`PROTECTED_PATHS`: `/profile`, `/notifications`, `/admin`, and a pattern for lesson quizzes and their
  results) to `/login`, and signed-in users
  from `/login` and `/signup` to `/profile`. Pages still check
  `getCurrentUser()` themselves; the proxy is not the only guard.
  It also sends signed-in users without a username to `/choose-username`
  (except `USERNAME_EXEMPT_PATHS` in `lib/auth/username-gate.ts`); once they
  have one, the `sh-un` cookie skips the check.
- Can't log in: `/forgot-password` (`requestPasswordReset`; the callback
  follows `?next=/reset-password`), `/reset-password` (`setNewPassword`),
  "Send the confirmation link again" on log in (`resendConfirmation`), and
  `/login-help` (signed out: `requestLoginHelp` stores a request in
  `login_help_requests`, migration `20270105000000_login_help.sql`, server
  only, 3 per email a day; a trigger notifies every admin). Admins handle
  them in Admin → Can't log in (`/admin/login-help`: confirm the email or
  send a reset link, then mark done; logged `login_help`). Never set or ask
  for anyone's password.
- Account help (Admin → Users, admins only; migration
  `20270109000000_account_help_log.sql`): open "Can't log in" requests sit
  at the top of `/admin/users` (a request opens its user,
  `adminRoutes.user(id, request)`, where it can be marked done); each user
  shows email (Copy email), role, email confirmed and disabled
  (`admin_auth_status(ids)`, definer, admins). On a user page:
  "Copy reset link" / "Copy login link" (`makeAccountLink` in
  `app/admin/users/account-actions.ts`: `auth.admin.generateLink`, then our
  own `/auth/callback?token_hash=…` link on the production domain,
  `linkOrigin()` from `VERCEL_PROJECT_PRODUCTION_URL`; never for admin or
  disabled accounts) with `LINK_WARNING` and "Copy ready message"
  (`readyMessage()`, `lib/admin/account-help-labels.ts`), "Confirm email"
  (`confirmUserEmail`), and Disable / Enable account (the suspension
  above). The app sends no email for these: the admin sends the link from
  `SUPPORT_EMAIL`. Every action is a row in `account_help_log` (admin,
  user, action, time; never the link; admins read it through RLS, the
  server writes it with `logAccountHelp()`), listed as "Recent account
  help".
- The server's admin client (service_role) needs table rights: migration
  `20270104000000_service_role_grants.sql` grants them and sets default
  privileges for new tables. Grant them in every new migration too.
- Pages: `/signup`, `/login`, `/choose-username`, `/profile`,
  `/profile/edit` (photo, name, username). Add new protected pages to
  `PROTECTED_PATHS` and check the user in the page.

## Profile

- `/profile` is a short hub (`ProfileView` in `components/profile/profile-hub.tsx`):
  header (photo, name, @username, role badge, Edit profile; no email, no
  stats row: progress lives on Home and /progress), three group rows (My
  learning `/profile/learning`, Settings `/profile/settings`, Help and
  support `/profile/support`), Badges and friends, Admin (staff only),
  About, Sign out, and the version line. Each group page renders
  `ProfileView group=…`: My learning (Goal and exam date, Daily goal, Daily
  review, Certificate, Bookmarks and notes, My reports), Settings
  (Appearance, Notifications, Weekly league, Privacy, Language, Account),
  Help and support (Help and FAQ, Contact us, Request a feature, My
  messages, What's new, Share StudyHub, then Privacy and Terms).
- One inbox: `/notifications`, My messages and What's new share the
  `InboxTabs` strip (`components/notifications/inbox-tabs.tsx`).
- Settings that shape the plan are confirmed with a button: the goal and
  exam sitting ("Save my goal", `saveGoalAndDate`; the real sittings come
  from `exam_windows`, plus "Another date" and "Not sure yet"), role, study
  time and rest day ("Save my study plan", `saveAboutYou`), the daily goal
  ("Set my goal") and the daily review size ("Save"). Other settings still
  save themselves.
- Each row opens its own sub-page (URLs in `lib/profile/routes.ts`), built
  with `ProfileSubPage` (`components/profile/sub-page.tsx`: back to Profile,
  title, grey line, content in `<Suspense>`). Components are in
  `components/profile/`; data in `lib/profile/data.ts` (`getProfileSummary`
  for the hub's counts, one reader per sub-page); Server Functions in
  `app/profile/actions.ts`.
- Version: `package.json` `version` (inlined as `NEXT_PUBLIC_APP_VERSION`)
  and the build date (`NEXT_PUBLIC_BUILD_DATE`); `versionLine()` in
  `lib/legal.ts`. Students never see the raw build id (`BUILD_ID`); it is
  shown on `/admin` and with each report and message.
- Saving: Server Functions write the profile through `updateOwnProfile()`
  (`lib/profile/save.ts`), which treats "0 rows updated" as an error and
  logs `[profile] update failed` with the real Postgres error, then
  `revalidateProfilePages()` (`/profile` as a layout, so every sub-page, and
  `/`). With `cacheComponents`, every mutation must `revalidatePath` the
  pages that show it (and `refresh()` when staying on the page) before any
  `redirect`. Most settings save themselves (daily goal and exam date have a button): `useSavedValue()`
  (`components/profile/use-saved-value.tsx`): the chosen value stays,
  reverts only on an error, and shows "Saving…"/"Saved".
- Account: email, change password (`changePassword`: checks the current
  password with `signInWithPassword`, then `auth.updateUser`), download my
  data, delete account.
- Photos: public Storage bucket `avatars` (created by the migration; 2 MB,
  JPEG/PNG/WebP). Users write only `avatars/<their id>/…`. The browser
  resizes to 256px (`avatar-upload.tsx`), then `saveAvatar` stores the URL.
  No photo: initials in a coloured circle (`avatar.tsx`).
- Activity and streaks: `components/learning/activity-tracker.tsx` (lesson
  and quiz pages) counts seconds while the tab is visible and calls
  `recordActivity` every 60. It writes `daily_activity` with the admin client
  through `record_activity_minute`, which adds at most 1 minute per 55
  seconds. The day is in the user's `time_zone`. Kinder streaks: any study
  (`STREAK_MIN_MINUTES`) keeps the streak; the daily goal is a separate
  target (`goalMetToday`). Date and streak helpers are
  in `lib/profile/dates.ts`.
- Bookmarks and notes: `lesson_bookmarks` and `lesson_notes` (one note per
  card), keyed by standard, lesson and the card's `key` (see Study content).
  RLS: own rows only; written from the browser by `LessonMarksProvider` and
  `CardTools` in `components/study/lesson-marks.tsx`.
- `/api/my-data` downloads everything we store as JSON. `deleteAccount`
  (type DELETE) uses the admin client: it removes the user's files in
  `avatars` and `feedback`, then the auth user; every table cascades.

## Contact us and the inbox

- Migration `20261220000000_feedback.sql`: `feedback_messages` (topic,
  subject, message 10–2000, optional `screenshot_path`, build id, status
  `new`/`replied`/`closed`, `reply`). Users insert and read their own
  (insert grant only on what they say); staff read all and may change only
  `status` and `reply`. Triggers: at most 5 messages per user per 24 hours;
  a new reply sets `replied_by`/`replied_at` and Replied, notifies the
  sender ("We replied to your message") and is logged (`message_reply`,
  `message_status`). Private bucket `feedback` (2 MB, images): users write
  and read only `feedback/<their id>/…`; staff read all.
- Shared values in `lib/help/feedback.ts`. `/profile/contact` (`?topic=feature`
  for Request a feature) uses `ContactForm` (`components/help/`): the
  browser uploads the screenshot, then `sendMessage` (`app/help/actions.ts`)
  checks everything again. Content mistakes go to the Report button.
- `/profile/messages` (My messages), `/profile/whats-new` (live and past
  announcements from the definer function `my_announcements()`),
  `/profile/help` (FAQ).
- Admin → Inbox (`/admin/inbox`, staff): filters in the query string (status,
  topic), detail with the screenshot (signed URL), sender, date and build
  id; `replyToMessage` (`app/admin/inbox/actions.ts`). `admin_overview()`
  counts `new_messages` for the admin home.

## Reports, notifications and announcements

- Migration `20261216000000_reports_notifications.sql`. `is_staff()` and
  `is_admin()` read `profiles.role` for policies.
- Report a problem: `ReportButton` (`components/report/report-button.tsx`)
  on lesson cards (in `CardTools`), key points, terms and quiz results. It
  sends a `ReportLocation` (`lib/reports.ts`) and the build id; the Server
  Function `submitReport` (`app/reports/actions.ts`) checks it against our
  content, builds the label ("SS 1, Lesson 2") and inserts with the user's
  client. `reports`: students insert and read their own (only location, type
  and message columns); staff read all and change only `status` and
  `admin_note`. A trigger allows 10 reports per user per 24 hours.
  Profile → My reports (`/profile/reports`) lists them.
- Notifications: `notifications` rows are added only by database triggers
  (a report becoming `fixed` or `rejected`, challenge invites and results)
  and, for reminders, the weekly recap and study partners, by `add_reminder_notification()`
  (service role only). Users read theirs and may set
  only `read_at`. `components/notification-bell.tsx` in the header (the header row is full width, so the bell sits at the right edge);
  `/notifications` (protected) marks them read when opened and fires
  `NOTIFICATIONS_EVENT`.
- Announcements: `announcements` (admins write; users read live ones for
  their audience: everyone, cpss/learn by `goal`, reviewers) and
  `announcement_reads`. `components/announcements/announcement-sheet.tsx`
  shows each one once, never while `isHeld()` (`lib/focus-routes.ts`: quiz
  routes or `[data-hold-updates]`). Admins manage them in
  `/admin/announcements`.

## Admin area

- Migration `20261217000000_admin.sql`. `/admin` is for reviewers and admins
  (in `PROTECTED_PATHS`); Profile shows an "Admin" row for them only.
- Role checks: `lib/admin/auth.ts`. Pages call `requireStaff()` /
  `requireAdmin()` from a component inside `<Suspense>` (students get a 404);
  Server Functions and route handlers call `getStaff()` / `getAdmin()` and
  refuse on null. The database checks again: admin data comes from security
  definer functions (`admin_overview`, `admin_users`, `admin_set_role`,
  `admin_set_suspension`, `staff_profiles`, `staff_members`,
  `announcement_read_counts`, `admin_activity_actors`) that check
  `is_staff()`/`is_admin()` first. Call them with the user's own client
  (`lib/admin/data.ts`), not the admin client.
- Pages: home (counts), Reports (`/admin/reports`, filters in the query
  string; detail with status + note and, for admins, Assign), Users,
  Announcements (create/edit/schedule, live preview), Activity log, and a
  read-only quiz question view (`/admin/questions/[standard]/[lesson]#q-<id>`).
  URLs in `lib/admin/routes.ts`. Shared UI in `components/admin/`
  (`AdminHeader`, `Pill`, `StatTile`, `Field`, `FilterForm`, `ConfirmDialog`).
- Reports: `assigned_to` (only admins change it, to a reviewer or admin;
  enforced by a trigger, which also notifies the assignee).
- Roles: `admin_set_role`; an admin can't remove their own admin role.
- Suspension (admins, never yourself or another admin): Supabase Auth ban
  with the admin client (`ban_duration`), plus `profiles.suspended_at` /
  `suspended_reason` via `admin_set_suspension`. `getCurrentUser()` redirects
  a suspended user to `/auth/suspended` (signs out) → `/suspended`;
  `logIn` sends `user_banned` there too.
- Activity log: `admin_activity` (admins read; nobody writes with their own
  session). Triggers log report status/note/assignment, announcement
  changes, role and suspension changes (actor = `auth.uid()`, null from the
  SQL Editor). Labels in `lib/admin/activity.ts`. Log every new admin action.
  Server-side actions without a trigger use `logActivity()` (`lib/admin/log.ts`).

## Content editor

- Migration `20261218000000_content_edits.sql`: `content_edits` (staff read;
  only the server writes it with the admin client, after the role checks).
  A trigger notifies the author when an edit is approved (not by
  themselves), merged, rejected or in conflict.
- Every edit is a GitHub pull request on `ExamPrep-AAOIFI/ExamPrep`, made
  as the "StudyHub Content Editor" GitHub App when `GITHUB_APP_ID` and
  `GITHUB_APP_PRIVATE_KEY` are set (`lib/admin/github-app.ts`: an RS256 JWT
  signed with node:crypto, exchanged for a one-hour installation token that
  is cached and renewed; it never expires), else with the server-only
  `GITHUB_CONTENT_TOKEN` (`lib/admin/github.ts`;
  `hasGithubToken()` / `MISSING_TOKEN_MESSAGE`). Without it the editor is
  read-only and the build still passes. Repo, branch, merge method,
  `ALLOW_ADMIN_SELF_APPROVAL` and the copyright reminder live in
  `lib/admin/settings.ts`.
- Token expiry (personal token only; with the GitHub App there is no warning): every GitHub response carries
  `github-authentication-token-expiration`; `noteTokenResponse()`
  (`lib/admin/github-token.ts`) saves it in `app_status` (`github_token`,
  with a fingerprint of the token, never the token). The admin home re-checks
  it when stale (`TOKEN_CHECK_HOURS`) and warns admins calmly within
  `TOKEN_WARNING_DAYS`, or shows an error once it has expired or GitHub
  refuses it.
- Pages: `/admin/content` → standard → lesson (details, cards, questions),
  key-point sections, terms; each part has its own editor page
  (`app/admin/content/editor-page.tsx`, URLs in `lib/admin/routes.ts`).
  Editors (`components/admin/editor/`) show a live preview with the student
  components (`LessonMarkdown`, `TermCard`, `KeyPointSectionCard`, each with
  a `preview` prop). "Fix this" on a report opens the editor at that place
  with the report linked (`reportEditHref`).
- Files are read from GitHub `main` (`lib/admin/content-source.ts`), edited
  with minimal diffs (`lib/admin/content-files.ts`: only the edited card,
  section or YAML list item changes) and checked by `lib/admin/validate.ts`
  in the browser and again on the server. Submit refuses if the file changed
  on `main` since the editor opened it. Question data stays on staff pages.
- Review (`/admin/edits`, `app/admin/edits/actions.ts`): only admins approve
  or reject (checked on the server); an admin's own edit needs another admin
  unless `ALLOW_ADMIN_SELF_APPROVAL` ("Self-approved" in the history).
  `syncEdit()` (`lib/admin/edits.ts`) runs when an edit page opens and on
  "Check again": it reads checks, the Vercel preview link and conflicts, and
  merges an approved edit once the checks pass; then it marks the linked
  reports Fixed. Logged: `edit_submit`, `edit_approve`, `edit_reject`,
  `edit_merge`.

## Insights, exports and publishing

- Migration `20261219000000_insights.sql`: definer functions
  `admin_stats(days)`, `admin_stats_totals(days)`, `admin_quiz_results`
  (admins) and `lesson_quiz_stats(standard)`, `question_answer_stats(standard)`
  (staff; counts only, no user ids). Data and helpers in
  `lib/admin/insights.ts`; thresholds and periods in `lib/admin/settings.ts`.
- `/admin/stats` (admins, 7/30/90 days, UTC): stat tiles and `BarChart`
  (`components/admin/bar-chart.tsx`: one series in `primary`, hover labels,
  "Show as table" for screen readers).
- `/admin/quality` (staff): per lesson pass rate and average, per question
  % correct (worked out on the server from the question files), flags
  "Check this question" / "Very easy", the most chosen wrong answer, links
  to the editor.
- Exports (admins): `/admin/exports` page, files from
  `app/admin/export/[kind]/route.ts` (`users`, `reports`, `quiz-results`).
  `toCsv()` (`lib/admin/csv.ts`) prefixes cells starting with `= + - @`,
  tab or CR with `'`. Every export is logged (`export`); it needs the
  secret key for that.
- `/admin/publish` (admins): each standard, lesson, key points and terms
  file with its status and whether students see it. A change is a
  `content_edits` row with kind `publish` (`requestStatusChange`, which edits
  only the `status:` line with `setStatus()`), reviewed and merged like an
  edit, logged as `publish_change`. Staff previews of any status:
  `/admin/preview/[standard]` (+ `/lessons/[n]`, `/key-points`, `/terms`),
  dynamic and role-checked, with a Draft / In review label.
- `openEditPullRequest()` (`lib/admin/pull-request.ts`) is the shared
  branch → commit → PR → row → log step for edits and publish changes.

## Legal

- `lib/legal.ts` holds the disclaimer (exact wording), the short line, the
  contact email and the version helpers (`APP_VERSION`, `BUILD_ID`, `versionLine()`). Pages `/disclaimer`, `/privacy`,
  `/terms` (`components/legal-page.tsx`). The disclaimer is in Profile →
  About StudyHub (`/profile/about`, once), as one line on sign-up, and in `components/site-footer.tsx` (from
  `lg`, not on lesson or quiz pages). Update Privacy when we store something
  new.

- Open-source licences: `scripts/generate-licences.mjs` (run by `predev` and
  `prebuild`) lists every production dependency with
  `license-checker-rseidelsohn` into `lib/licences/generated.json` (not
  committed). `lib/licences/load.ts` reads it; Profile → About →
  Open-source licences (`/profile/about/licences`, one page per package
  with its licence text) shows it grouped by licence.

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

### Design system

- All colours, radius, shadow and motion tokens live in `app/globals.css`
  (`:root` for light, `.dark` for dark). Change the look there, not in
  components. Colours are OKLCH.
- Palette: from `public/brand/BRAND.md` (ivory / deep green-black
  backgrounds, emerald `primary`, `gold` highlight, deep-green `heading`
  text). If the brand changes, update BRAND.md and the tokens together.
  Brand gold is too light for text on ivory: use `gold` for bars, borders and
  icons, `gold-strong` for gold text.
- Content-box families, each with
  `x` (border/icon), `x-soft` (background) and `x-strong` (text): `info`
  (plain meaning), `valid`, `invalid`, `warning` (mistake), `gold` (Shari'ah
  basis), `note` (example). Use them as Tailwind classes, e.g.
  `bg-valid-soft text-valid-strong border-valid`.
- Brand: the app is called StudyHub. `components/brand-mark.tsx` draws the
  logo with theme colours; app icons are in `public/icons/` and listed in
  `app/manifest.ts`.
- Fonts (`app/layout.tsx`): Fraunces for headings (`font-serif`, applied to
  h1–h4 by default), Inter for body (`font-sans`), Noto Naskh Arabic
  (`font-arabic`). Show Arabic with `<Arabic>` or `<WithArabic>` from
  `components/study/arabic.tsx` (RTL, slightly larger).
- Themes: Ivory (brand light, `:root`), White (`.theme-white`: pure white
  surfaces, same brand colours), Dark (`.dark`), Night (`.dark.theme-night`:
  warm brown-black, cream text, bronze glow; a dark theme, so `dark:`
  styles apply) and System (Ivory or Dark, following the device).
  `lib/theme.ts` holds the inline `<head>` script that sets the classes
  before first paint, and `setTheme()`. The choice is saved in
  `localStorage` (`theme`). Any new colour token needs a value in every
  block (`:root`, `.theme-white`, `.dark`, `.theme-night`) that passes WCAG
  AA: run `node scripts/check-contrast.mjs` (our own OKLCH → sRGB checker;
  every theme × accent; exits 1 on a failure).
- Look tokens (every theme): `--surface-raised`, `--hairline`, `--pill` /
  `--pill-foreground` (filled pill button: the accent, cream in Night),
  `--glow`, `--glow-strength`, `--glow-top`. The `ambient-glow` utility,
  drawn by `AmbientGlow` (`components/appearance/ambient-glow.tsx`, root
  layout), shows only on `/`, `/learn`, `/practice`, `/challenge`,
  `/profile`: never behind lesson text, checkpoints, quizzes or exams.
- Accents (`lib/accent.ts`, `AccentPicker`): StudyHub (default), Daily (one
  per weekday: Dawn, Sea, Olive, Sky, Jumu'ah, Date palm, Mint) or one
  accent always; with Daily, optional special days (Ramadan through the
  month, Eid on 1 Shawwal and 10 Dhul Hijjah, from
  `Intl` `islamic-umalqura`, moved by the Hijri adjustment −2…+2). The
  inline `accentScript` sets `data-accent` on `<html>` before first paint
  (device time zone) and again when the tab returns. Accent blocks
  (`html[data-accent]`, `html.dark[data-accent]`) change only `--primary`,
  `--primary-foreground`, `--ring`, `--secondary(-foreground)` and `--glow`;
  content-box colours never change. Saved in `localStorage`
  (`studyhub:accent`, `studyhub:special-days`, `studyhub:hijri-offset`).
- Text size: two settings in `lib/text-size.ts`, both set on `<html>`
  before first paint. App text size (`data-text-size`, `studyhub:text-size`):
  Extra small, Small, Default, Large, Extra large; `app/globals.css` scales
  the root font size, and Extra small / Small go smaller only on phones
  (below 768px). Lesson text size (`data-lesson-size`,
  `studyhub:lesson-size`): sets `--lesson-scale`, used by `LessonMarkdown`'s
  text and headings, on phones and tablets only (below 1024px). So use
  rem-based sizes (Tailwind's defaults or `text-[1.0625rem]`), not px, for
  any text that should scale.
- Appearance settings (`components/appearance/`): `AppearanceSettings`
  (text size + theme + accent and Hijri adjustment) is shown in Profile → Appearance and in the lesson top
  bar's "Aa" menu (`AppearanceMenu`).
- Lesson text: 17px on mobile, 18px from `md`, line height 1.7, about 65–70
  characters per line.
- Motion: `animate-fade-in` for page entry, `animate-grow-x` for bars,
  `animate-ring` for progress rings. A
  global `prefers-reduced-motion` rule turns animation off.
- Icons: lucide-react only. Contrast: WCAG AA in both themes.
- Reusable study components are in `components/study/` (page header,
  callout, clause chip, term chip, lesson row, etc.).
- One card style: the `surface` utility (`app/globals.css`: 24px radius
  `--radius-card`, a light border with a faint top highlight
  `--surface-highlight`, `bg-card`, `shadow-soft`); add `surface-raised`
  for the one hero card of a screen (28px, `--surface-raised`). `glass`
  is the see-through raised surface (blur, solid fallback) for secondary
  buttons and floating bars. Don't invent other card looks.
- Buttons (`components/ui/button.tsx`) are pills: `default` is filled with
  `--pill` (the accent; cream in Night), `outline` is glass; `lg` (56px) is
  a screen's main action; `icon` is round. Inputs are 48px rounded fields.
- Titles: `PageTitle` (`components/ui/page.tsx`: small tracked eyebrow, big
  light Fraunces title, one grey line, optional actions) on Learn,
  Practice, Challenge and every `ProfileSubPage` (`size="md"`). Study pages
  keep `PageHeader` (same light style, with badges).
- One segmented control: `SegmentedControl`
  (`components/ui/segmented-control.tsx`: rounded track, the chosen option
  raised, arrow keys, tab roles), used by the standard page's tabs.
- One spacing scale: pages use `PageShell` (`components/ui/page.tsx`:
  `px-4 sm:px-6`, `pt-6 md:pt-10`, `pb-24`, `max-w-2xl` or `max-w-3xl`);
  sections `PageSection` (`mt-10`, a small title above); inside a card
  `p-4 md:p-5`; list rows `px-4 py-3`.
- One list pattern: `ListGroup` + `ListRow` (`components/ui/list-row.tsx`):
  an `IconTile` (44px, rounded), a title, one grey details line ("6 lessons · 162
  questions"), an optional trailing slot and a chevron; at least 64px tall,
  divided by `hairline`. Explanations are never always on screen: a
  section's "what this is for" text sits behind `InfoButton`
  (`components/ui/info-button.tsx`: a small "i" in the `PageSection`
  action slot that opens a sheet; `InfoLine` for "When" / "Why"), as on
  Practice and Challenge. Keep detail lines short enough not to cut off.
  Used on Learn, the standard page, Home and Profile.
- Reading: lesson text is at most `65ch` wide. Callouts are a thin coloured
  left border with a small label; only Case study and Checkpoint get a soft
  tint. Clause chips are small and grey.

### Navigation and notices

- Main nav: Home · Learn · Practice · Challenge · Profile, from
  `getMainNav()` in `lib/navigation.ts`. Learn (`/learn`) is the full
  catalogue (`content/catalogue.yaml`, `getCatalogue()` in
  `lib/content/catalogue.ts`; `CatalogueBrowser` in `components/learn/`):
  available standards open their page ("6 lessons · In progress", statuses
  from `getLearningOverview()` in `lib/learning/overview.ts`, inside
  `<Suspense>`); the rest are greyed "Coming soon" rows that open a small
  sheet and never a lesson. Search by number or title, and filter chips.
  One layout per mode, no switch. CPSS mode (titled "Pathway", as in the
  nav): "Study now" first (the standard to continue as a card with its
  progress bar and Continue, then the other open standards), then "The full
  pathway": the 11 modules as short closed rows ("Money and debts", "Module
  3 · 8 standards", a gold "n ready" tag) that open to their standards in
  pathway order. Normal mode: "Available now", then "Coming soon" by
  number. Standards not written yet are one quiet line ("SS 57 · title",
  lock) everywhere; numbers always carry "SS". Searching or a filter chip
  shows one plain list. A small "Why modules?" button shows the
  explanation only when tapped (explanations are never always on screen).
  Each standard's page holds its lessons, Contents, key points and terms,
  in tabs (`StandardTabs`, `components/learn/standard-tabs.tsx`: Lessons
  with the path, test and offline download · Contents · Key points and
  terms; the open tab is kept in the hash).
- Home (`app/page.tsx`): signed-in students see `DateEyebrow` (weekday ·
  Hijri date on the device's clock with the Hijri adjustment; `lib/hijri.ts`
  has our own month names), a big "Assalamu alaikum, <first name>"
  (`PageTitle`), and the hero `ContinueCard` (`surface-raised`, "Continue"
  pill). CPSS mode: `TodayCard` (three `Ring`s with written numbers and
  links: minutes vs goal, reviews done/due today, lessons passed; the
  streak on top) and `WeekGrid` (This week, Monday–Sunday in the student's
  time zone, a real table: study from `daily_activity`, review from
  `review_answers`, quizzes from submitted `quiz_attempts` and
  `practice_attempts`; `getWeekActivity()` in `lib/home/week.ts`). Normal
  mode: `ReadingWeekCard` (one ring: days read this week). Plan, partner,
  journey, welcome back and Overall progress stay. The big banner is only
  for signed-out visitors. No standards list on Home.
  Practice and Challenge are described in their own sections below.
  `components/main-nav.tsx` shows them below `lg` as a floating glass pill
  (`BottomNav`: the current item in a raised `--pill` circle, labels kept
  and capped at 12px, `shadow-lift`, kept above the iPhone home bar with
  `--bottom-nav-gap`) and from `lg` as a glass pill in the header
  (`HeaderNav`). Each mode keeps its own items. The bottom bar is hidden on lesson and
  quiz pages (`lib/focus-routes.ts`).
- Bottom bars: the main nav carries `data-bottom-nav`, which pads `<body>`
  by the pill (`--bottom-nav-pill`), the gap under it and a little room, so
  nothing hides under it.
  Any other bar stuck to the bottom carries `data-bottom-bar`. Notices sit
  `var(--bottom-bar-height)` above the bottom edge (see `app/globals.css`).
- "New version" notice: `next.config.ts` inlines `NEXT_PUBLIC_BUILD_ID`
  (Vercel deployment id, else commit, else build time); `/api/version`
  returns the server's. `components/update-notice.tsx` compares them on focus
  and every 10 minutes and shows the bar once per version. It waits while a
  quiz route is open or any element has `data-hold-updates` (an open
  checkpoint card, the report form); see `isHeld()` in `lib/focus-routes.ts`.

## First launch (welcome, onboarding)

- Migration `20261231000000_onboarding.sql`: `profiles.learner_role`
  (`studying` | `working` | `teaching` | `curious`), `study_time` (`fajr` |
  `morning` | `lunch` | `evening` | `night`; users may update both) and
  `onboarded_at` (set only by `completeOnboarding`; everyone who had an
  account before is marked onboarded); `exam_windows` (CPSS sittings:
  label, exam date, registration deadline, note; public read, admins
  write), read with `getExamWindows()` (`lib/exam/windows.ts`). Labels in
  `lib/auth/profile-types.ts`.
- Signed out, first visit to `/`: the proxy sends them to `/welcome`
  (cookie `sh-welcomed`): `WelcomeFlow` (`components/welcome/`): the
  splash (BrandMark in a raised tile, our headline, the rising
  `welcome-arc` glow, "Swipe up to begin" plus a Begin button), then
  the guide (`GUIDE_SLIDES`, also at `/guide` and Help and support), "What
  brings you to StudyHub?", the goal, then sign up. Answers wait in
  localStorage (`lib/welcome.ts`).
- Signed in without `onboarded_at`: the proxy sends them to `/onboarding`
  (after choosing a username; `ONBOARDING_EXEMPT_PATHS`): `OnboardingFlow`
  (role, goal, exam window for CPSS, daily goal, study time) and
  `HoldToBegin`, then `completeOnboarding` and the `Celebration`. Every
  question step of both flows starts with `StepHeader`
  (`components/welcome/step-header.tsx`: round back button, "n / N", gold
  segments, "Skip for now" only on steps that could already be skipped:
  the exam date and the study time).
- Celebrations (`components/celebrate/`) only for big moments: finishing
  setup, a passed standard test and the certificate (`CelebrateOnce`, once
  per device). Profile → Goal also edits role and study time
  (`AboutYouSection`).

## Offline, install and updates

- `public/sw.js` (registered as `/sw.js?v=<build id>` by `registerServiceWorker()`
  in `lib/offline/sw-client.ts`, from `OfflineSupport` in the root layout):
  push, plus offline reading. Study pages (`/`, `/learn`, a standard's pages,
  lessons and their tabs; `STUDY_PAGE`) and the main screens (`APP_PAGE`:
  Practice, Challenge, Profile and its groups, Progress, Plan) are network
  first with a 4 s timeout, then the saved copy; `/_next/static` files are
  device first. Everything else (quizzes, exams, challenges, admin, APIs,
  RSC requests) is network only; other navigations offline get
  `public/offline.html` (lists saved lessons). Offline, `OfflineSupport`
  keeps the student in the app: a tap on a link to a saved page opens it
  (`isPageSaved`), any other link or a form shows the small "This needs an
  internet connection" note and stays on the page. A new build refreshes saved pages and prunes unused files.
- "Download for offline" (`OfflineDownload` on the standard page) asks the
  worker to save every page of the standard; status and remove the same way.
  Saved pages are cleared on sign-out (`SignOutForm`) and on /login, /signup.
- Offline minutes: `ActivityTracker` queues minutes in localStorage
  (`lib/offline/activity-queue.ts`) and `recordOfflineMinutes` sends them
  (`record_offline_minutes`, migration `20261230000000_offline_minutes.sql`:
  last 7 days, at most 240 offline minutes a day).
- `InstallInvite`: first visit, and once more after the first lesson
  (`studyhub:lesson-finished` from `CardDeck`); Android prompt, iPhone steps.
- Updates are quiet (`components/update-notice.tsx`): a new build is taken
  at the next page change that is not `isHeld()`, with a short note after.
  `app/not-found.tsx` (our 404 page) first checks `/api/version` and, when a
  newer build is live, reloads into it once (`NotFoundRecovery`), since a
  tab from the old build can land there during a deploy.
  A stale Server Function (`unstable_isUnrecognizedActionError`) reloads:
  `recoverFromStaleBuild()` in the players, an `unhandledrejection` guard,
  and `app/error.tsx`.

## Study content

- `lib/content/load.ts` (server-only) reads `content/` at build time:
  `getStandards()`, `getStandard(slug)`, `getLessons()`, `getLesson()`,
  `getKeyPoints()`, `getTerms()`. The URL slug is the folder name's first
  part (`ss01-trading-in-currencies` → `ss01`).
- Shared terms: each term card lives in one `terms.yaml` only. `getTerms(slug)`
  returns the standard's own terms plus other published standards' cards whose
  `appears_in` names it (with `home`, the slug of the file that holds them), so
  they show in its Terms tabs, underlines and flashcards. Reports and
  flashcards file a shared term under its `home`; `getAllTerms()` (staff) is
  the standard's own file only.
- It never reads `questions/`. Don't pass question data to Client Components.
- Publishing: `isVisibleToStudents(status)` is `status === "published"`.
  The plain loaders return only what students may see; staff pages use
  `getAllStandards()`, `getAnyStandard()`, `getAllLessons()`,
  `getAnyKeyPoints()`, `getAllTerms()` and `getTermsStatus()`. Lessons are
  published in order (students see lessons 1..n while each is published),
  so positions, question files and progress never shift. Student routes
  prerender only published content; use `atLeastOne()`
  (`lib/content/lesson-page.ts`) in any `generateStaticParams` that can be
  empty (Cache Components refuses an empty list).
- Contents: `contents:` in `standard.yaml` (preface, statement sections,
  adoption, appendix_a, appendix_b; each entry has our own label, clause,
  lesson and card key). `lib/content/contents.ts` reads it; the standard page
  shows it (`components/learn/standard-contents.tsx`) with a check once the
  lesson is passed. `checkContents()` runs when the standard pages
  prerender and fails the build if an entry of a published standard points
  to a missing lesson or card.
- Lesson Markdown is rendered on the server by `LessonMarkdown`; the remark
  plugin `lib/content/remark-lesson.ts` turns `> [!type]` blocks into
  callouts, adds heading ids and wraps Arabic text.
- Lessons are split into cards (`<!-- card: type -->`, see content/README.md).
  `remark-lesson.ts` groups the Markdown into `<section data-card>` elements
  and turns ```` ```checkpoint ```` blocks into `<Checkpoint>`; `lib/content/cards.ts`
  holds the shared parsing. Each card has a stable `key` (its first heading
  id, or `card-N`), used in links (`lesson#key`) and for bookmarks and notes. `components/study/card-deck.tsx` has two
  reading modes (`ViewSwitch` in the top bar's "Aa" menu; saved in
  `localStorage` as `studyhub:lesson-view`): Slides (`cards`, default: one
  card at a time, progress line along the top of the Back/Next bar, swipe, arrow keys) and
  Scroll (`page`: the whole lesson, reading progress line along the top of
  the lesson bar); see "Continue where you left off" below.
  `isPaged(mode)` is true for Slides. (A Book mode existed and was removed;
  a saved `book` choice opens as Slides.) Each card section carries
  `data-key`; its tools and the quiz sit in `[data-no-annotate]`.
  Checkpoints are ungraded and checked in the browser (kinds: multiple
  choice, scenario, true/false, fill in the blank, matching, short answer
  with a model answer; see content/README.md); quizzes never are.
  ```` ```diagram ```` blocks (`lib/content/diagram.ts`, `Diagram`) draw flow
  and compare diagrams in the theme's colours.
- Highlights and terms (`components/study/annotations.tsx`,
  `LessonAnnotations`, migration `20270103000000_highlights.sql`):
  `lesson_highlights` (own rows, RLS; at most 300 per lesson) store the
  card key, the quote, a short prefix and the colour (gold, green, blue);
  selecting words in one card shows the colour bar. The first mention of
  each of the standard's terms in each card is underlined; tapping it shows
  the meaning, example and clauses. Both are painted with the CSS Custom
  Highlight API (`::highlight(sh-…)` in `app/globals.css`), so the lesson
  DOM is never changed. `ReadingTip` explains the modes once per device.
- Expressions and "Understood" (migration `20270107100000_understood_words.sql`):
  lessons keep real, exam-style wording; `content/expressions.yaml`
  (`getExpressions()`, filed under `WORDS_SLUG` = `words`) lists real-world
  expressions and jargon, underlined more lightly than terms (`sh-word`;
  the standard's terms first, then expressions; first mention per card).
  Terms are **always** underlined (`sh-term`) and their box has no
  Understood button; only words in `terms.yaml` `search:` are matched (the
  term's name is not added). The tap box (rendered on
  `<body>`, placed right below or above the word, following it on scroll)
  of an expression has an **Understood** button: it writes `understood_words` (own rows, RLS,
  written from the browser; at most 3000) and the expression is no longer
  underlined for that student (older rows for terms are ignored, and the
  word bank lists expressions only). Lessons never use `[!plain]` boxes:
  terms are written inline, English first ("**Custom** ('urf, عرف)"). Understood words join the flashcards
  (`getDeck`) and Profile → My learning → Word bank (`/profile/words`,
  "Underline it again" = `forgetWord`). Writing rules for content are in
  `content/README.md` ("Writing rules"); the standards prompt is
  `docs/content/standards-prompt.md`.
- Clause references (`lib/content/clause-refs.ts`, `getClauseRefData()`):
  "SS 1, clause 2/3", "clause 2/3", "(2/4/1)" and "SS 8" in lesson text get
  a thin dashed underline (`::highlight(sh-ref)`); tapping one opens a box
  with our label for that part, its lesson and "Go to this part" (the
  clause, else its first sub-clause, else the clause above it, else the
  lesson that covers it), or "being written, coming soon" for a standard
  not published. "(9/3)" after "Resolution No." or a fatwa number is not a
  clause.
- "New terms in this lesson" (`NewTermsList`, `components/study/new-terms.tsx`,
  passed to `CardDeck` as `endOfLesson`): terms and expressions used in this
  lesson and in no earlier lesson of the standard, at the end of the
  summary card; a tap opens the same box (`OPEN_TERM_EVENT`).
- Continue where you left off: `CardDeck` saves the place in every mode
  (`studyhub:resume:<path>`: card, scroll position, mode) and, when the
  lesson reopens without a link to a part, asks "Continue where you left
  off?" (`ResumePrompt`: Continue / Start over). Moving to another card
  first counts as starting from there.
- Routes (see `lib/content/routes.ts`): `/standards/[standard]`,
  `/standards/[standard]/lessons/[n]`, `/standards/[standard]/key-points`,
  `/standards/[standard]/terms`, and the lesson tabs
  `/standards/[standard]/lessons/[n]/key-points` and `.../terms`. All
  prerendered via `generateStaticParams` (`lib/content/lesson-page.ts` for
  lesson routes).
- Lesson pages share `LessonTabBar` (`components/study/lesson-tab-bar.tsx`):
  back arrow, lesson title, a grey line ("SS 1 · Lesson 2 of 6"), the "Aa"
  menu, and the tabs Learn · Key points · Terms · Quiz (no progress line
  under them: it would stack on the tab underline) (Quiz only when the
  lesson is unlocked: `LessonQuizTab`, inside `<Suspense>`). The lesson's
  Key points and Terms tabs show the parts whose clauses overlap the
  lesson's `covers` (`lib/content/lesson-scope.ts`). These routes are in
  `lib/focus-routes.ts` (no bottom nav).

## Study helper (AI)

- "Ask" on every lesson card (`AskHelper`, `components/study/ask-helper.tsx`,
  inside `CardTools`): signed-in students ask about that card;
  `askHelper` (`app/ai/actions.ts`) answers from the card's own Markdown
  and the standard's terms used in it (`cardContext()`, `lib/ai/helper.ts`)
  with the rules in `lib/ai/prompt.ts` (`HELPER_RULES`: only the lesson, no
  fatwa or new rulings, plain English, cite the clause, never pick a quiz
  answer, 150 words). Numbers in `lib/ai/settings.ts` (`AI_DAILY_LIMIT` = 10
  a day in the student's time zone, question length, timeout).
- Never during assessment: the helper is only on lesson cards, and
  `askHelper` refuses while a quiz, practice quiz, standard test, mock exam,
  challenge run or live match was started in the last
  `AI_PAUSE_DURING_ATTEMPT_HOURS` and not submitted.
- Privacy: only the question and the card text are sent; nothing personal;
  questions and answers are not stored. Migration
  `20270108000000_ai_helper.sql`: `ai_helper_usage` (user, day, count;
  students read their own) and `take_ai_question()` (service role: atomic
  take or give back one question). A failed answer is given back.
- Providers, tried in order until one answers (`helperProviders()`): Vercel
  AI Gateway, signed in with the deployment's own OIDC token (the
  `x-vercel-oidc-token` header, read in `askHelper`; no key to manage),
  else `AI_GATEWAY_API_KEY` / `VERCEL_OIDC_TOKEN`: `GATEWAY_MODEL` (the free
  NVIDIA model; `AI_HELPER_MODEL` overrides it, e.g.
  `anthropic/claude-haiku-5.5` once there is paid credit), then
  `GATEWAY_BACKUP_MODELS`; then, with `GEMINI_API_KEY`, Google's Gemini
  endpoint. The free model reasons first, so `AI_MAX_OUTPUT_TOKENS` is large
  and `AI_TIMEOUT_MS` is 45 s; the panel shows "Thinking…" meanwhile.

## Learning path and lesson quizzes

- Two ways to use StudyHub: **off the pathway** (goal `learn`, and signed-out
  visitors) every lesson is open to read, with no quizzes, standard tests or
  locking; **the CPSS exam pathway** (goal `cpss`, `isOnPathway()` in
  `lib/learning/progress.ts`) has the themed modules, locked lessons, quizzes,
  standard tests and the study plan. `getPathProgress` and
  `getLearningOverview` open everything off the pathway; the quiz page and
  `startQuiz` refuse it with "Join the CPSS pathway" (Profile → Goal). Learn
  lists the standards by number off the pathway and by module on it.

- Each standard's page (inside Learn) is its learning path: lessons in order,
  each Locked, Ready, In progress or Passed. Lesson 1 starts Ready; passing a
  lesson's quiz (at least the pass mark) makes the next one Ready. Locked
  lessons are closed: `LessonGate` (`components/learning/lesson-access.tsx`,
  inside `<Suspense>`) shows only the title, objectives and how to unlock,
  on the Learn, Key points and Terms tabs. Signed-out visitors may read
  Lesson 1 only. "Next lesson" links show locked (`data-next-locked` on the
  quiz panel, read by `useQuizPanelAttr`) until the next lesson opens.
- Rules (pass mark, question mix, difficulty target) live only in
  `lib/learning/settings.ts`.
- `lib/learning/` (server only, except `types.ts`):
  - `questions.ts` reads `content/<std>/questions/` (the only code that
    does). Each file's `sections:` map links a question's `section` to the
    lesson heading id, for the "re-read" links.
  - `draw.ts` draws an attempt (type mix, difficulty target, avoiding the
    previous attempt's questions) and shuffles options.
  - `attempts.ts` creates, shows (`toQuestionViews`: prompt and option texts
    only), grades and saves attempts; `buildResults` for the results screen.
  - `progress.ts`: `getPathProgress(slug)` (cached per request) and
    `computeStatuses()`. Call it inside `<Suspense>`.
- Tables (migration `20261214000000_create_learning_progress.sql`):
  `lesson_progress` and `quiz_attempts`. Students can only read their own
  rows; the server writes them with the admin client after grading.
- Routes: `/standards/[s]/lessons/[n]/quiz` (Server Functions `startQuiz`,
  `submitQuiz` in `actions.ts`) and `.../quiz/results/[attempt]`. Both
  check `getCurrentUser()`; the quiz refuses locked lessons. `startQuiz`
  redirects to `routes.quiz(slug, n, attemptId)` (`…/quiz?attempt=<id>`), a
  URL that was never cached, after revalidating the lesson pages; the
  attempt is still read from the database for the signed-in user.
  "Start the quiz" and "Try again" use `StartQuizButton` (pending state,
  no double taps).
- Per-student parts of static pages (path statuses, quiz panel, Quiz tab,
  Home's "Continue learning") are server components in `<Suspense>`,
  in `components/learning/`.

## Practice

- Migration `20261221000000_practice.sql`: `profiles.daily_review_size`
  (5, 10, 20, 30; default 10), `review_items` (user, kind `question` |
  `term`, standard, item id, lesson, box 1–5, `due_on`, `last_result`,
  `pending_order`), `practice_attempts` (kept apart from `quiz_attempts`)
  and `review_answers` (one row per graded review answer or card rating).
  Students only read their own rows; the server writes with the admin
  client after `getCurrentUser()`.
- Rules in `lib/practice/settings.ts` (box intervals 1/3/7/14/30 days, review
  sizes, practice sizes and difficulties, flashcard session size);
  `lib/practice/schedule.ts` moves boxes (right +1, Easy +2, wrong/Again → 1;
  a new card is box 0).
- `lib/practice/review.ts`: `addToReview` (called by `gradeAndSave` for every
  wrong lesson-quiz answer, and by practice quizzes), `startDailyReview`
  (due items, questions and cards alternated, each question's option order
  saved as `pending_order`), `gradeReviewQuestion` (graded on the server,
  then returns the explanation, why notes, clause and the lesson card link),
  `rateTerm`. `lib/practice/flashcards.ts`: terms of started lessons (via
  `termsForLesson`). `lib/practice/quiz.ts`: practice quizzes drawn with
  `drawPractice` and graded with the lesson quiz helpers; they never write
  `lesson_progress`.
- Pages (`lib/practice/routes.ts`): `/practice` ("Your next step" as the
  hero `ContinueCard`, then three steps; each section's When / Why opens
  from its "i" (`Guide` → `InfoButton`): 1 Today's review (one session:
  due questions, due mistakes and due flashcards, topped up with new
  flashcards: `withNewCards()` in `lib/practice/today.ts`; rows
  "Practise my mistakes" and "Browse all flashcards" in the same list, and
  links on the review's end screen; the size is in the "i" and Profile), 2 practice
  quiz, 3 mock exam),
  `/practice/review`, `/practice/flashcards` (`?mode=browse`: no scheduling),
  `/practice/quiz` (setup; `?standard=&lessons=1,2` preselects),
  `/practice/quiz/[attempt]` and `.../results`. Server Functions in
  `app/practice/actions.ts`; components in `components/practice/`. Practice
  sessions are focus routes and protected; each has an `ActivityTracker`.
- Profile → My learning → Daily review (`/profile/daily-review`) sets the size.
- Admin: `/admin/stats` and `/admin/quality` take `?practice=1` ("Include
  practice") and add `admin_practice_stats` / `practice_answer_stats`.

## Mock exam

- Migration `20261223000000_mock_exams.sql`: `exam_settings` (one row;
  signed-in users read it; written only by `admin_set_exam_settings`, admins,
  logged as `exam_settings`), `mock_attempts` (the drawn questions with their
  option order, the settings used, `deadline_at`, score) and `mock_answers`
  (one row per position: answer, flag). Students read their own rows; the
  server writes with the admin client. `mock_answer_stats(standard)` (staff)
  feeds Question quality.
- Banks: `content/<std>/questions/mock.yaml` (each question has `lesson`;
  see content/README.md), read by `getMockQuestions()` in
  `lib/learning/questions.ts`. `checkQuestionBanks()` (run when the standard
  pages prerender) fails the build on a mock question without a valid lesson
  or on options that refer to each other without `shuffle_options: false`
  (`lib/learning/option-order.ts`; the editor checks the same). Every quiz
  keeps the written order for such questions.
- Settings: Admin → Exam settings (`/admin/exam`, admins): question count,
  time limit, pass mark (both may be empty), true/false share. Defaults,
  limits, the grace period and the other mock numbers are in
  `lib/exam/settings.ts`; `readExamSettings()` in `lib/exam/config.ts`.
- `lib/exam/draw.ts` `planMock()`: round robin across standards (at least one
  each), true/false share as close as the banks allow; fewer questions than
  the setting = "mini mock". `lib/exam/attempts.ts`: start (reuses the open
  attempt), `saveMockAnswer` (refused after `deadline + MOCK_GRACE_SECONDS`,
  which submits the exam), `gradeMockAttempt`, results and the per-standard
  breakdown. Mock exams never write `lesson_progress`; the exam page has an
  `ActivityTracker`, so minutes and streaks count.
- Pages: `/practice/mock` (start, standards included, history),
  `/practice/mock/[attempt]` (focus route: `MockExamPlayer`, one question at a
  time, A–D, timer from the server's clock, navigator, flags, each answer saved
  at once, no feedback) and `.../results` (score, pass/fail when set, time,
  by standard with re-read links, full review). Server Functions in
  `app/practice/mock/actions.ts`.
- Admin: Content → standard → Mock exam edits `mock.yaml` (lesson 0 in
  `editQuestion` and report locations); Question quality lists mock questions
  tagged "mock".

## Challenges

- Migration `20261224000000_challenges.sql`: `challenge_runs` +
  `challenge_answers` (solo: `daily`, one per user per Malaysia-time day, and
  `speed`), `teams` + `team_members` (status invited | member | declined |
  left | removed), `matches` + `match_players` + `match_answers` (live:
  `duel`, `team`: home team vs away team). Students read only rows they take
  part in (`is_match_player()`, `is_team_member()`); the server writes
  everything with the admin client. Triggers notify invited players
  (`duel_invite`, `team_challenge`, `team_invite`).
- Rules and numbers: `lib/challenge/settings.ts` only (points, speed bonus,
  question counts 5/10/15, seconds per question, invite expiry, team sizes,
  time zone). Questions come only from lessons every player passed
  (`lib/challenge/pool.ts`: `passedLessonKeys`, `commonLessons`; references
  with the option order; the daily draw is ranked by the day, so everyone
  with the same lessons gets the same questions). No passed lesson: "Pass
  Lesson 1 first". Challenges never write `lesson_progress`.
- Solo (`lib/challenge/solo.ts`): one question at a time, each graded by
  `answerRunQuestion` (the next question only after the answer); the speed
  round's deadline is enforced on the server (`LIVE_GRACE_MS`). The student
  picks its length (`SPEED_ROUND_LENGTHS`: 60/90/120 s; `runSeconds()`);
  bests are per length, and the league scores speed per 60 seconds
  (migration `20261229000000_speed_round_lengths.sql`).
- Teams (`lib/challenge/teams.ts`): create (unique name), invite by
  username or the invite link (`/challenge/teams/join/<code>`), accept or
  decline, leave (the creator's role passes to the earliest member), the
  creator removes members.
- Live (`lib/challenge/live.ts`): there is no game server. A duel is created
  with a standard, lessons both passed and a count (`duelOptions` lists
  them); a team match by the home team's creator with the away team's name,
  a standard and a count; its lessons are those every player in the lobby
  passed, drawn at `startTeamMatch` (at least `TEAM_MIN_PLAYERS_PER_SIDE`
  per side). `settleMatch()` moves a match on (lobby expiry, next question
  when everyone answered or the time is up, finish) with conditional
  updates on `current_index`, so it is safe when several clients ask at
  once; `getMatchState` (every client, on each Realtime event and on a
  timer) calls it. `answerLive` grades with the server's clock:
  `livePoints()` = 10 + up to 5 for speed. Team score: the average per
  player who joined. `matchView()` sends only the current question, never
  an answer before the player has answered; between rounds `previous`
  holds the answer, explanation, clause and every player's result; at the
  end `review` holds the player's own answers. `rematch()` repeats a match.
  A player who closes the page can reopen it (missed rounds score 0).
- Realtime: private channels `match:<id>` (presence in the lobby, broadcasts
  from the triggers: `state`, `players`, `answered`, with no answers in them)
  and `user:<id>` (`invite`). Policies on `realtime.messages` use
  `can_use_channel()`. `useLiveChannel()` (`components/challenge/`) joins
  them; the match screen also polls (`LIVE_POLL_MS`), so it works without
  Realtime. Answers always go through Server Functions.
- Pages (`lib/challenge/routes.ts`): `/challenge` (hub: invites waiting,
  then Daily challenge, Challenge a friend, Weekly league and a "More
  challenges" row to `/challenge/more`: Speed round, Team challenge and My
  challenges),
  `/challenge/daily`, `/challenge/speed`, `/challenge/duel` (`?username=`
  prefills), `/challenge/teams` (+ `/[team]`, `/join/[code]`),
  `/challenge/run/[run]` (+ `/results`), `/challenge/match/[match]` (lobby,
  live, final), `/challenge/mine`. Runs and matches are focus routes with an
  `ActivityTracker`; Server Functions in `app/challenge/actions.ts`.

## Weekly league and push notifications

- Migration `20261225000000_league_push.sql`: `profiles.league_hidden` and
  the five `push_*` switches (users may update them), `league_week(from,
  to)` (definer: raw counts per student for a week, public profile fields
  only, hidden students left out except the caller), `league_winners` (each
  week's top 3, written only by the server; read through
  `league_winners_for(week)`), `push_subscriptions` (server writes),
  `notifications.pushed_at`, the `challenge_result` trigger and
  `add_reminder_notification()`.
- League: points and the week (Monday 00:00 Malaysia time) in
  `lib/league/settings.ts` and `lib/league/week.ts`; `leaguePoints()` turns
  the counts into points; `getLeague()` / `saveWinners()` in
  `lib/league/data.ts`. Page `/challenge/league` (own rank always shown,
  last week's winners); Profile → Weekly league (`/profile/league`) has
  "Hide me from the league".
- Push: every push is first a row in `notifications` (the bell list).
  `deliverPush()` (`lib/push/deliver.ts`) claims unpushed rows of the types
  in `PUSH_TYPE_SWITCH` (`lib/push/settings.ts`), checks the student's
  switches and sends to each device; gone subscriptions are deleted. Call
  it with `after()` after anything that adds such notifications (challenge
  actions do). Encryption and VAPID are our own (`lib/push/webpush.ts`,
  RFC 8291/8292, node:crypto; the npm package is MPL-2.0).
- Keys: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (public) and `VAPID_PRIVATE_KEY`
  (server only), from `node scripts/generate-vapid-keys.mjs`; optional
  `VAPID_SUBJECT`. Without them push is off and everything else works.
- Browser: `public/sw.js` (push, notification click and offline reading,
  see "Offline, install and updates"; never redirected by the proxy, served
  no-cache). Profile →
  Notifications (`/profile/notification-settings`, `PushSettings`) asks
  for permission only after "Turn on notifications"; on iPhone/iPad it
  first explains adding StudyHub to the home screen.
- Cron (vercel.json, behind `isCronRequest()`): `/api/cron/daily-ready`
  (00:02 Malaysia time: saves last week's winners, "daily challenge ready",
  CPSS registration reminders and, on Mondays, the weekly recap) and
  `/api/cron/study-reminder?utc=H` (24 daily jobs, one per UTC hour, since
  Hobby allows only daily jobs: `runStudyReminder` reminds students at
  their study time, `STUDY_TIME_HOURS` in `lib/push/settings.ts`, in their
  own time zone, when today's goal isn't met). All in `lib/push/reminders.ts`.

## Standard tests and the certificate

- Migration `20261226000000_standard_tests.sql`: `standard_test_attempts`
  (questions `[{lesson,id}]` with their option order, answers, score),
  `standard_completions` (one row per standard passed: best score, first
  completion), `certificate_settings` (one row, `enabled` off by default;
  written only by `admin_set_certificates_enabled`, logged
  `certificates_enabled`), `certificates` (`SH-XXXX-XXXX` id, one per
  student, name snapshot, `completed_on`, `revoked_*`). Students read their
  own rows; the server writes with the admin client. `verify_certificate(id)`
  (anon too) returns only valid, name and date; `admin_certificates()` and
  `admin_revoke_certificate(id, reason)` (admins, logged
  `certificate_revoke`).
- Standard order and locking: `lib/learning/standard-access.ts`. The first
  published standard is open; each later one opens when the previous one is
  Completed, or once the student has progress in it. A closed standard's
  lessons are Locked (Preview reading only): `computeStatuses(total, rows,
  open)`, used by `getPathProgress`, `isLessonUnlocked`, the quiz page,
  `getLearningOverview` and `/progress`. Without the table nothing is gated.
- The test (`lib/learning/standard-test.ts`): opens when every published
  lesson is passed; drawn from all the lesson pools with `drawMixed` and
  `scaledMix(STANDARD_TEST_QUESTIONS)` (the lesson mix scaled, the same
  difficulty target, topped up when a type runs short); pass mark
  `STANDARD_TEST_PASS_MARK` (`lib/learning/settings.ts`). Graded like a
  lesson quiz; wrong answers join the daily review. A standard is Completed
  only by its test (`standardStatus`). Routes `/standards/[s]/test`
  (`?attempt=`, focus route, protected) and `.../test/results/[attempt]`;
  Server Functions in `app/standards/[standard]/test/actions.ts`; the card
  on the standard page is `StandardTestSection`.
- Certificate (`lib/certificates/`): only for completing every published
  standard, only while enabled (`issueCertificateIfEligible`, after a passed
  test, or "Get my certificate" for those who finished earlier). Wording,
  course name and id format in `settings.ts`. Profile → My learning →
  Certificate (`/profile/certificate`): the certificate, "Download PDF"
  (`/profile/certificate/pdf`, our own one-page PDF writer in `pdf.ts`:
  standard fonts, Latin-1 only, so other scripts fall back to @username) and
  "Share" (the public link). Public check `/certificates/[id]`. Admin →
  Certificates (`/admin/certificates`): the switch, the list, Revoke with a
  reason (a revoked certificate is never reissued).

## Badges, friends and the public profile

- Migration `20261227000000_badges_friends.sql`: `user_badges` (server
  writes; students read theirs and set `seen_at`), `badge_facts(user)`
  (service role only: the counts the rules need), `friendships` (one row
  per pair: pending, accepted, declined), `blocks`, `is_blocked_between()`
  (service role), triggers that notify `friend_request` and
  `friend_accepted`, `profiles.profile_visibility` (everyone | friends |
  private, default friends), `show_certificate` (default off), `country`,
  and `public_profile(username)` (anon and signed in).
- Badges: every rule in `lib/badges/settings.ts` (id, name, description,
  lucide icon, fact, minimum; never rename an id). `checkBadges()`
  (`lib/badges/check.ts`) checks them on the server; the streak uses
  `summariseStreaks`. `BadgeToast` (in the root layout) calls
  `checkMyBadges()` between pages (throttled, never while `isHeld()`), and
  shows a calm toast for each new badge (one summary toast for several).
  Profile → Badges (`/profile/badges`) shows all of them.
- Friends (`lib/friends/`; limits in `settings.ts`): add by username
  (accepts theirs if they already asked), accept or decline, cancel,
  remove, block (ends any friendship or request), unblock. Server Functions
  in `app/profile/friends/actions.ts`, admin client after
  `getCurrentUser()`. Blocked people can't send requests, challenge or
  invite to a team (`duelOptions`, `inviteToTeam`). Profile → Friends
  (`/profile/friends`): requests, friends with Challenge (opens the duel
  with `?username=`), sent requests, blocked.
- Public profile `/u/[username]` (not protected): only through
  `public_profile()`, which applies blocks and "Who can see my profile"
  first (Only me / Friends only / Everyone); otherwise "This profile is
  private". The server reads the streak with the admin client only once the
  profile is visible. Profile → Settings → Privacy (`/profile/privacy`).

## Country and language

- Migration `20261228000000_country_language.sql`: `profiles.language`
  (interface language, default `en`, users may update it) and the league
  functions `league_week` / `league_winners_for` now also return
  `country` (dropped and created again; same rules).
- Country (`profiles.country`, ISO 3166-1 alpha-2, optional): chosen in
  Edit profile with `CountryPicker` (`components/profile/country-picker.tsx`:
  a searchable list, saves at once through `setCountry`). Codes, names and
  flags in `lib/profile/country.ts` (names come from `Intl.DisplayNames`, so
  no data package). Show a flag with `CountryFlag`
  (`components/profile/country-flag.tsx`: named for screen readers): on the
  public profile and in the weekly league (table and last week's winners).
- Language: Profile → Settings → Language (`/profile/language`,
  `LanguageSettings`, `setLanguage`). English is the only language for now;
  lessons, questions and terms always stay English.

### Translations

- Interface text lives in `lib/i18n/messages/<locale>.ts`; `en.ts` is the
  source. Components call `t("profile.rows.badges")`, `t(key, { name })`
  for placeholders and `tn(key, count)` for counts (plural forms from
  `Intl.PluralRules`), from `lib/i18n` (server and browser). Keys are
  type-checked. Already moved there: the main nav, footer, update notice,
  badge toast, the Profile hub, privacy labels, Language and Country. Put
  new shared interface text there too.
- To add a language: add its code to `LOCALES` and `LOCALE_INFO`
  (`lib/i18n/config.ts`, with `dir: "rtl"` for Arabic), add
  `messages/<code>.ts` typed as `Messages` (every key), register it in
  `CATALOGUES` (`lib/i18n/index.ts`), then pass the user's
  `getCurrentUser().language` as the locale to `t()` and set `<html lang
  dir>` from it. Never translate lesson content or standard text.

## Progress

- `/progress` (protected; linked from Home's "Your progress" row and the
  Profile stats tiles): Summary (lessons passed of all published lessons,
  and the CPSS countdown), This week (`WeekChart`: minutes for the last 7
  days against the goal line, `animate-grow-y`, a screen-reader table),
  Streak (`StreakCard`: current, best, freezes, a 4-week calendar), Lessons
  (status, best score, attempts) and Weak areas. Components in
  `components/progress/`; data in `lib/progress/data.ts` (`getProgress`).
- Weak areas: every graded answer (lesson quizzes, practice quizzes, daily
  review) is graded again on the server and grouped by lesson part
  (`sectionHeading`); the parts with the highest share wrong, with their
  clauses, a re-read link and "Practise this" (a practice quiz of that part:
  `/practice/quiz?standard=&lessons=n&section=<id>`; passed lessons only,
  else "Retake the quiz").
- Streak freezes: worked out in `summariseStreaks()` (`lib/profile/dates.ts`)
  from `daily_activity`, so nothing extra is stored: every
  `FREEZE_EVERY_DAYS` active days in a row earn one (at most `MAX_FREEZES`,
  both in `lib/progress/settings.ts`); a missed day inside a streak uses one
  and the streak goes on (frozen days are not counted). Today is never a
  missed day. Every streak in the app uses this.

## Pathway and the CPSS study plan

- `content/pathway.yaml`: the 61 standards in 11 themed modules, foundations
  first (`getPathway()`, `pathwayRank()`, `moduleOf()`, `inPathwayOrder()` in
  `lib/content/pathway.ts`; the build fails unless 1–61 each appear once).
  Content is still written in number order; each published standard drops
  into its module. Standards open in pathway order (`standardOrder()`); Learn
  groups the catalogue by module (no grouping while searching).
- Never re-lock: migration `20270101000000_study_plan.sql` adds
  `standard_unlocks` (server writes, students read their own).
  `getLearningOverview` remembers every open standard with `rememberOpen()`
  (`after()`), and `isStandardOpen` treats a remembered one as open, so a
  standard published earlier in the pathway never closes one already open.
- The plan (`lib/plan/`): every number in `settings.ts`; `build.ts` is pure
  (`buildPlan`: phases Learn → Revise (about 15%) → Mock (2–3 weeks) → Final
  days, built back from the exam date; remaining lessons + standard tests in
  pathway order; status ahead / on track / slightly behind / behind from
  time available ÷ time needed; a suggested daily goal, or a later window
  when even 20 minutes a day isn't enough; this week's tasks up to the rest
  day; mock paper dates). `data.ts` (`getPlanPage`) reads the real progress
  each time, so the plan recalculates itself; labels in `labels.ts`. No
  readiness percentage.
- Pages: `/plan` (protected; Home shows a "My CPSS plan" row for CPSS
  students). The weekly rest day (`profiles.rest_day`, 0 = Sunday, default
  Friday) is set in Profile → Goal.
- Exam windows: Admin → Exam windows (`/admin/exam-windows`, admins; logged
  `exam_window`). The daily cron (`runRegistrationReminders` inside
  `runDailyReady`) adds an `exam_reminder` notification
  `REGISTRATION_REMINDER_DAYS` (7 and 1) before a window's registration
  deadline to CPSS students whose exam date is that window; it is pushed when
  "CPSS reminders" (`push_exam_reminders`, on by default) is on.

## Mock papers and My mistakes

- Ten fixed papers (`MOCK_PAPERS` in `lib/exam/settings.ts`): a mock
  question joins Mock N with `paper: N` in mock.yaml (see content/README.md).
  `planPaper()` (`lib/exam/draw.ts`) uses exactly that paper's questions,
  shuffled; `mock_attempts.paper` records it (null = a mixed mock from
  `planMock`). Papers can be taken any number of times; `/practice/mock`
  shows them with `MockPaperPicker` (best score, "Being written").
- Wrong mock answers join the review (`addToReview` in `gradeMockAttempt`);
  `findQuestion` in `lib/practice/review.ts` also finds mock questions.
- My mistakes (`/practice/mistakes`, focus route): questions in
  `review_items` with box 1 to `MISTAKES_MAX_BOX` (2), due or not
  (`startDailyReview(…, "mistakes")`, graded by the daily review code). A
  wrong answer puts a question in box 1, so two right answers in a row take
  it out. Only study and exam questions: challenges never add to it.

## Keeping learners coming back (Step D)

- Migration `20270102000000_retention.sql`: `push_partner` and
  `push_weekly_recap` switches, `study_partners` (server writes; each person
  reads their rows) and more types for `add_reminder_notification()`
  (`weekly_recap`, `partner_request`, `partner_accepted`, `partner_nudge`).
- Kinder streaks and "30 Days with the Standards": `summariseStreaks`
  counts any day with study; `journeyOf()` / `gapBeforeToday()`
  (`lib/retention/journey.ts`, numbers in `lib/progress/settings.ts`) give
  the 30-day journey (study days, so a missed day only adds a day;
  milestones 7, 14, 30) and the gap for "Welcome back". Home shows
  `JourneyCard` and, after `WELCOME_BACK_AFTER_DAYS` away,
  `WelcomeBackCard` (the last lesson's key points as a 3-minute refresher).
- Study partner (`lib/partners/`, `/profile/partner`, Server Functions in
  `app/profile/partner/actions.ts`): one friend at a time; each sees the
  other's last 7 days and streak, and may nudge once every
  `NUDGE_EVERY_HOURS`. A partnership ends by itself when the friendship
  ends or either blocks the other. Home shows a row when there is one.
- Weekly recap (`/recap`, `lib/recap/data.ts`): last Monday–Sunday in the
  student's time zone (minutes, days, quizzes, lessons passed, mistakes
  mastered = questions that reached box 3 that week) and what's next from
  the plan or the path. The Monday notification links there.
- Nothing is ever locked for being inactive.

## Exam rules

- Never hard-code exam facts (question count, duration, pass mark). They will
  come from settings.
- Never send correct answers to the browser before the student has answered.
  Grade on the server.

## Security

- Secret keys stay on the server only, never in client code. Only variables
  prefixed `NEXT_PUBLIC_` reach the browser, so never give a secret that prefix.
- Never commit `.env` files.
- Redirects to a path taken from the request (`?next=`, a form field, a
  notification link) go through `safeNextPath()` (`lib/safe-path.ts`):
  checking only "starts with `/`, not `//`" lets `/\evil.com` through.
- Paths written by users (a report's or message's `page_path`, a
  notification or announcement link) are shown as links only through
  `safeNextPath()`; the database also refuses a `page_path` that is not an
  in-app path (migration `20270107000000_in_app_page_paths.sql`).
- Names people type (display names, team names) go through `cleanName()`
  (`lib/clean-name.ts`: no control characters or Unicode direction
  overrides); the database refuses overrides too (migration
  `20270108000000_no_direction_overrides_in_names.sql`).
- The Supabase auth cookies are `Secure` on https (`cookieOptions` in
  `lib/supabase/client.ts`, `server.ts`, `proxy.ts`).
- Push subscriptions must point at a browser push service
  (`isPushServiceEndpoint()`, `PUSH_SERVICE_HOSTS` in `lib/push/settings.ts`).
- Every response carries the security headers in `next.config.ts`
  (`nosniff`, `Referrer-Policy`, no framing, `Permissions-Policy`); there is
  no full CSP because the theme scripts are inline.
- Profile photos: `avatar_url` must point at our own `avatars` bucket and
  the user's own folder (database check `profiles_avatar_url_own_bucket`);
  `Avatar` shows initials for anything else (`isOwnAvatarUrl`).
- Migration `20270106000000_security_hardening.sql`: anon and signed-in
  users hold no `TRUNCATE`/`REFERENCES`/`TRIGGER` on tables, trigger
  functions are not executable through the API, and new functions get no
  `EXECUTE` by default: grant it in the migration to the roles that need it.

## Dependencies

- Before adding any package, check:
  - its licence: prefer MIT, Apache-2.0, BSD or ISC; never GPL or AGPL
    (and ask before any other copyleft licence, such as LGPL or MPL);
  - that it is well maintained (recent releases, open issues answered);
  - that it is really needed: prefer the platform, a few lines of our own
    code, or a package we already have.
- The licences page updates itself at build time; mention new packages and
  their licences in the PR description.

## Content

- Lesson and question content must never come from copyrighted sources or
  other people's question banks (books, courses, past papers, other apps).
  Always write it ourselves, in our own words.
- Never copy AAOIFI standard text. Write all content in our own words, with
  clause references (for example "SS 8, clause 3/1").

## How we work

- Make small changes.
- After each change, explain what was built and how to test it.
- `npm run build`, `npm run lint` and `npm run test` must pass before
  committing.

## Tests

- `npm run test` runs the unit tests in `tests/unit/` with `node:test`:
  Node strips the TypeScript itself, `scripts/test-loader.mjs` resolves the
  `@/` alias and extensionless imports, and `--conditions=react-server`
  lets `server-only` modules load. No test packages to install.
- Test pure logic (plan, streaks, boxes, draws, CSV, league, points, ids)
  and the real content (`tests/unit/content.test.ts`: one correct answer,
  4 distinct options, re-read links to real headings, mock lessons). Add a
  test with every fix when one is possible.
- `docs/testing/test-log.md` is the log of the full test (what was tested,
  what was found and fixed).
