# Skills for Claude Code

Claude Code loads these automatically in this repo. They are instructions only
(Markdown, plus small helper scripts in webapp-testing, systematic-debugging and ui-ux-pro-max, which run only when Claude Code chooses to and were read before adding). Copied as they were from their GitHub sources, with
their licences kept.

| Skill | Use it for | Source (commit) | Licence |
|---|---|---|---|
| memory-retrieval-learning | Checking review, quizzes and mocks against learning science | lyndonkl/claude (c30b331) | MIT |
| spaced-practice-scheduler | Review spacing across a study plan | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| individual-spacing-algorithm-explainer | Personal review timing from each student's results | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| onboarding | First-session experience and activation | coreyhaines31/marketingskills (913b902) | MIT |
| product-marketing | Shared product context the other marketing skills read | coreyhaines31/marketingskills (913b902) | MIT |
| pricing | What to charge, free vs paid split | coreyhaines31/marketingskills (913b902) | MIT |
| offers | Designing the paid CPSS offer | coreyhaines31/marketingskills (913b902) | MIT |
| paywalls | The in-app upgrade screen | coreyhaines31/marketingskills (913b902) | MIT |
| stripe-payments | Checkout, subscriptions, webhooks | jezweb/claude-skills (1260fa7) | MIT |
| programmatic-seo | Public pages from term cards and standards | coreyhaines31/marketingskills (913b902) | MIT |
| schema | Structured data for search results | coreyhaines31/marketingskills (913b902) | MIT |
| referrals | Referral and partner programmes | coreyhaines31/marketingskills (913b902) | MIT |
| sales-enablement | Decks and one-pagers for universities and centres | coreyhaines31/marketingskills (913b902) | MIT |
| cold-email | Outreach to partners | coreyhaines31/marketingskills (913b902) | MIT |
| frontend-design | Thoughtful, polished UI work | anthropics/skills (c82f95b) | Apache-2.0 |
| ui-ux-pro-max | Design system ideas: palettes, font pairs, styles, UX rules (local search scripts, test files removed) | nextlevelbuilder/ui-ux-pro-max-skill (2fb3173) | MIT |
| web-design-guidelines | Reviewing UI for accessibility and UX rules | vercel-labs/agent-skills (18e8440) | MIT |
| react-best-practices | React and Next.js performance | vercel-labs/agent-skills (18e8440) | MIT |
| supabase | Working with Supabase (auth, RLS, storage) | supabase/agent-skills (c9be0e9) | MIT |
| supabase-postgres-best-practices | Postgres queries, indexes, RLS performance | supabase/agent-skills (c9be0e9) | MIT |
| webapp-testing | Testing pages in a real browser with Playwright | anthropics/skills (c82f95b) | Apache-2.0 |
| test-driven-development | Writing the test before the fix | obra/superpowers (522986d) | MIT |
| systematic-debugging | Finding the real cause of a bug | obra/superpowers (522986d) | MIT |
| verification-before-completion | Proving work is done before saying so | obra/superpowers (522986d) | MIT |

Our own rules in CLAUDE.md always come first (content in our own words, no
AAOIFI text, licences, security). Skill advice never overrides them. In
particular: design skills may propose real improvements to the look (colours,
type, spacing, layouts, components), including changes to the design system.
Show the proposal (before/after for the key screens) and wait for the owner's
approval before building. Once approved, change it through the tokens in
`app/globals.css` and update CLAUDE.md and `public/brand/BRAND.md` in the same
PR, keeping WCAG AA in every theme. Tests use our `node:test` setup, with no
new test packages unless agreed.

Credit: the two GarethManning skills are by Gareth Manning, licensed
CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). If we change
them, the changed versions stay under the same licence.
