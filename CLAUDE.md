# CPSS Prep: project rules

An exam prep web app for the AAOIFI CPSS (Shari'ah Standards) exam.

@AGENTS.md

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui.
- Supabase (Postgres + Auth) will be added later.
- Hosted on Vercel.

## Design

- Mobile-first. The app must work well on phones; design for small screens
  first, then scale up with `sm:` / `md:` / `lg:` breakpoints.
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
