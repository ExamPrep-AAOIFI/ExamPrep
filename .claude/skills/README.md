# Skills for Claude Code

Claude Code loads these automatically in this repo. They are instructions only
(Markdown, plus small helper scripts in webapp-testing, systematic-debugging, ui-ux-pro-max and skill-creator, which run only when Claude Code chooses to and were read before adding). Copied as they were from their GitHub sources, with
their licences kept. Exception: `claim-extractor`, `cross-reference-claim` and
`glossary-alignment-check` were written for another project's essay drafts and
looked up outside sources, so they were rewritten for StudyHub (the AAOIFI
standard is the only source); the original MIT licence applies.

| Skill | Use it for | Source (commit) | Licence |
|---|---|---|---|
| memory-retrieval-learning | Checking review, quizzes and mocks against learning science | lyndonkl/claude (c30b331) | MIT |
| spaced-practice-scheduler | Review spacing across a study plan | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| individual-spacing-algorithm-explainer | Personal review timing from each student's results | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| **Islamic finance (our own, written for StudyHub)** | | | |
| aaoifi-standards-map | Correct standard numbers, titles, modules and status, from our catalogue | StudyHub | Ours |
| islamic-finance-terminology | One card, one spelling per term across all standards | StudyHub | Ours |
| shariah-content-reviewer | Shari'ah accuracy check before anything is published | StudyHub | Ours |
| islamic-finance-case-writer | Realistic cases in USD and RM, for lessons and the case bank | StudyHub | Ours |
| **Building and improving skills** | | | |
| skill-creator | Building and testing our own skills | anthropics/skills (c82f95b) | Apache-2.0 |
| **Measuring and security** | | | |
| analytics | Measuring what learners actually do | coreyhaines31/marketingskills (913b902) | MIT |
| ab-testing | Comparing two versions fairly | coreyhaines31/marketingskills (913b902) | MIT |
| security-threat-model | What could be attacked once people pay | lyndonkl/claude (c30b331) | MIT |
| **Teaching and lesson writing** | | | |
| explicit-instruction-sequence-builder | Lesson order: explain, model, guided practice, check | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| lesson-opening-designer | Strong lesson openings that link to prior lessons | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| cognitive-load-analyser | Cards that don't overload the learner | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| dual-coding-designer | Diagrams that carry the idea alongside the words | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| worked-example-fading-designer | Worked examples that hand over to the learner step by step | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| erroneous-example-designer | "Spot the Shari'ah error" examples | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| abstraction-concrete-examples | Concrete examples for abstract rulings | lyndonkl/claude (c30b331) | MIT |
| language-demand-analyser | Lessons readable by non-native English speakers | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| vocabulary-tiering-tool | Which words get terms, expressions or Understood | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| **Questions and assessment** | | | |
| retrieval-practice-generator | Recall questions and checkpoints | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| hinge-question-designer | One question that shows whether a lesson landed | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| assessment-validity-checker | Questions test what they claim to test | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| mastery-assessment | Deciding when a learner has mastered a topic | lyndonkl/claude (c30b331) | MIT |
| confidence-calibration-check | Learners rate confidence before answering | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| formative-assessment-loop-designer | Quiz, feedback, re-read, retry loops | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| feedback-quality-analyser | Better wrong-answer explanations | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| criterion-referenced-rubric-generator | Rubrics for case studies and short answers | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| interleaving-unit-planner | Mixed practice across standards | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| **Curriculum and case studies** | | | |
| coverage-audit | Every clause of a standard covered by a lesson and questions | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| discipline-specific-critical-thinking-task-designer | Case studies that need real judgement | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| socratic-questioning-sequence-generator | Guiding questions for the Ask helper and group judges | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| **Learner habits** | | | |
| metacognitive-prompt-library | "How sure are you? Why?" prompts | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| error-analysis-protocol | Learning from My mistakes | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| implementation-intention-designer | Study plans people actually keep | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| ai-feedback-design-principles | How the Ask helper gives feedback | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| progressive-hint-ladder | Hints before answers | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| **Accuracy and research** | | | |
| ai-hallucination-fact-check-protocol | Checking AI-written content against the standard | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| claim-extractor | Listing every claim a lesson makes | StudyHub, rewritten from lyndonkl/claude (c30b331) | MIT |
| cross-reference-claim | Checking each claim against its clause in the attached standard only | StudyHub, rewritten from lyndonkl/claude (c30b331) | MIT |
| glossary-alignment-check | Terms used the same way across all standards | StudyHub, rewritten from lyndonkl/claude (c30b331) | MIT |
| learning-analytics-interpretation-guide | Reading Admin stats and question quality | GarethManning/education-agent-skills (17b648e) | CC BY-SA 4.0 |
| discovery-interviews-surveys | Interviewing learners and the study group | lyndonkl/claude (c30b331) | MIT |
| **Law** (setup: `.claude/legal/`, see CLAUDE.md "Legal skills") | | | |
| infringement-triage | Copyright questions, including our use of the AAOIFI standards | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| marketing-claims-review | Checking claims like "pass the CPSS" before they go public | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| launch-review | Legal review before a feature or the paid mode ships | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| feature-risk-assessment | A deeper look at one risky feature | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| is-this-a-problem | Quick "can we do this?" answers | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| pia-generation | Privacy impact assessment for learner data | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| reg-gap-analysis | Our privacy practice against a law such as Malaysia's PDPA | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| use-case-triage | Rules for AI features such as the Ask helper | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| oss-review | Licences of the packages the app uses | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| vendor-agreement-review | Reading Stripe, Vercel and Supabase terms | anthropics/claude-for-legal (4a6c651) | Apache-2.0 |
| compliance-check | Rules that apply to a planned feature or launch | anthropics/knowledge-work-plugins (f25a35d) | Apache-2.0 |
| legal-risk-assessment | Ranking legal risks by severity and likelihood | anthropics/knowledge-work-plugins (f25a35d) | Apache-2.0 |
| review-contract | Contracts with universities and training centres | anthropics/knowledge-work-plugins (f25a35d) | Apache-2.0 |
| **Product and growth** | | | |
| copywriting | Button labels, onboarding text, landing page | coreyhaines31/marketingskills (913b902) | MIT |
| copy-editing | Tightening existing app and page text | coreyhaines31/marketingskills (913b902) | MIT |
| churn-prevention | Keeping subscribers (Phase 6) | coreyhaines31/marketingskills (913b902) | MIT |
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

Teaching skills were written for school classrooms. Apply them to adult
professionals preparing for the CPSS: keep the content level high and the
exam-style wording, as content/README.md says. The source of truth for every
ruling is always the AAOIFI standard itself, never a skill.

`individual-spacing-algorithm-explainer` runs only when asked for by name.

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
