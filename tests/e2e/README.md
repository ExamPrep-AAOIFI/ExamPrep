# Browser checks (Playwright)

Plain Node scripts that drive the preinstalled Playwright Chromium. Nothing to
install; they are not part of `npm run test` because they need a running app
and test accounts.

Use test accounts only (emails `qa+…@example.com`, usernames `qa_…`), and
delete them afterwards. Never put a password in a file: pass it in the
environment.

| Script | What it checks |
| --- | --- |
| `pages.mjs` | Every page for one persona (`anon`, `student`, `learn`, `admin`) at 375, 768 and 1280 px and in each theme at 375 px: console errors, failed requests, sideways scrolling, controls without a name, images without alt. `ONLY=<regex>` limits the pages, `SHOTS=<dir>` saves screenshots. |
| `mock-journey.mjs` | A mock paper (`PAPER=2` or `mixed`): no answers before "Finish exam", results, no answering a finished attempt; `LEAVE_OPEN=1` for the time-limit check. |
| `session-journey.mjs` | One question at a time (`FLOW=mistakes`, `review`, `practice`, `daily`, `speed`): before each answer, the question's answer isn't in the page or responses. |
| `duel-journey.mjs` | A live duel between two test students (`QA_EMAIL_B`, `QA_USERNAME_B`): no answer before each player answers. |
| `a11y.mjs` | Sideways scroll at Extra large text, 44px tap targets, visible focus, Escape closes sheets. |
| `quiz-journey.mjs` | Takes lesson quizzes (or the standard test with `MODE=test`) for real (`STANDARD=ss01 LESSONS=1-6`, `FAIL_FIRST=1` to fail once first): no correct answer or explanation reaches the browser before submitting (HTML, RSC payloads and Server Function responses), results page, a submitted attempt can't be answered again, a locked lesson has no quiz. |

```bash
BASE_URL=http://localhost:3000 PERSONA=anon node tests/e2e/pages.mjs

BASE_URL=https://<preview> PERSONA=student QA_EMAIL=qa+x@example.com QA_PASSWORD=… \
  node tests/e2e/pages.mjs

BASE_URL=… QA_EMAIL=… QA_PASSWORD=… STANDARD=ss01 LESSONS=1-3 \
  node --conditions=react-server --import ./scripts/test-loader.mjs tests/e2e/quiz-journey.mjs
```

Behind a proxy, `HTTPS_PROXY` is used automatically. `SW_BLOCK=1` turns the
service worker off; `VERCEL_SHARE=<token>` opens a protected preview first.
