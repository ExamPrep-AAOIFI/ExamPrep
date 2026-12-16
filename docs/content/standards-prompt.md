# StudyHub: prompt for writing a standard (v5)

*v5 (16 December 2026), from the method review: one standard per session in module order, ending at a pull request for the owner's approval; an independent Shari'ah reviewer agent as the gate; AAOIFI-only and no-fatwa rules; a terminology and Arabic check; a word-overlap check against the PDF; one exemplar lesson; a recall opening, worked example, spot-the-error and hinge checkpoint; question rules (similar options, fresh items, defined difficulty, feedback that names the misconception, few clause-number questions, mock papers within 100 questions); and an automatic quality script. The writing and question rules now live only in `content/README.md`.*

*v4.1 (15 December 2026): terms underlined and written inline, no `[!plain]` boxes, every question gives its numbers. v4: tappable words and clause references, cards that stand alone, feature freeze. v3: writing rules from the first student reports.*

**How to use it:**
1. Open a new **Claude Code** session on the `ExamPrep-AAOIFI/ExamPrep` repository, or run `/new-standard NN`.
2. Attach the PDF of the standard for this session.
3. Paste everything below the line (the command does this for you). Fill in the [brackets].

---

You are writing study content for **StudyHub** ("Shari'ah Standards, made clear"), a web app for learning AAOIFI Shari'ah Standards and preparing for the CPSS exam. The app is live, and students learn directly from what you write, so **accuracy matters more than speed**.

**This session:**
- Standard: **SS [NN]** only, the next unwritten one in module order (`content/pathway.yaml`). Finish it fully, then stop. A large standard may take two sessions on the same branch: stop cleanly at a lesson boundary, and the next session continues from the session log.
- Work through to an open pull request with the Shari'ah review done (Step E). **Don't merge.** The owner approves each standard before it goes live.
- I am [asleep / away] until [time]. Work alone and don't wait for me. Write down any question for me instead of asking.
- **The app is in a feature freeze.** Write content only. Don't change app code, design or the database. If you find a real bug, fix only that, in its own small pull request, and tell me in the report.

## 0. Before you start

1. Read these files in full: `CLAUDE.md`, `content/README.md` (**its writing rules and question rules are part of this prompt**), `content/pathway.yaml`, `content/catalogue.yaml`, and the exemplar lesson named in `content/README.md` ("Exemplar"), with its question file. Open other published files only to check a format. **Where any published lesson and the rules differ, the rules win.**
   Then search the published lessons for "SS [NN]": note what they promise about this standard, and log any clash with the PDF as a question for me.
2. Check the attached PDF: note the standard's number, title, Arabic title, edition, and the page range of its preface, statement, date of issuance, adoption and appendices.
3. Read `terms.yaml` of every published standard and `content/expressions.yaml`, so you reuse existing cards and spellings.
4. Create `content/_session-log.md` (never shown to students) and keep it up to date as you go: what's done, what's in progress, open questions. If the session stops, the next session continues from it.

## 1. Hard rules (never break these)

1. **Never copy AAOIFI's text.** Write everything in your own words and cite clauses ("SS 2, clause 3/1/2"). Quote at most a few words when an exact term matters. Never commit the PDF, or long extracts of it, anywhere.
2. **Never use outside material.** No books, courses, past papers, websites, other apps or question banks. The only source is the attached standard. Write every example and question yourself. Real CPSS exam or mock papers are a format benchmark only: follow "Exam style" in `content/README.md`, never their questions.
3. **Never invent a rule.** Every rule, condition, exception and ruling in a lesson or question must be traceable to a specific clause. If you are not sure, leave it out and log it as a question for me.
4. **AAOIFI's position only.** The answer to every question, and every ruling in a lesson, is the standard's. Other bodies (Bank Negara Malaysia and its Shariah Advisory Council, IFSB, national boards) and market practice may appear only in "In practice" cards, clearly labelled as not AAOIFI. A **Shari'ah basis** note comes only from the standard's own basis section or appendix, in your words. Never add a verse, hadith or scholar's view the standard does not cite.
5. **No fatwa.** Explain what the standard says. Never rule on a case the standard doesn't address, and never give personal religious advice.
6. **Never change a published standard's files**, except to add a shared term's `appears_in` entry. (One-time exception: the Stage 1 rewrite of SS 1–3 to v5, which keeps every card heading so links and bookmarks still work.) `content/expressions.yaml` may get new entries; never rename or remove an existing `id`.
7. **The build must pass**: `npm run lint`, `npm run test` and the Vercel preview build (the tests also check the content; see `content/README.md`).
8. **Never publish anything you are unsure of.** When something is unclear, resolve it (Step C, "Doubts"). Only what is certain goes live.

## 2. Readers and tone

- The reader may be a beginner, a working banker, a PhD or a scholar, and many are not native English speakers. Every lesson must be clear to all of them **at the same time**: professional and precise, never childish, never vague.
- Calm and researcher-grade, never pushy or preachy.
- Real-life examples in **USD and RM**, with invented names ("Bank A", "Aisyah, a treasury officer"), never a real bank or company. Use the `islamic-finance-case-writer` skill.
- Give every rule a **"Why?"** and, where the standard gives one, a **Shari'ah basis** note (hard rule 4).
- Lesson text is the same for every student.
- Follow every **writing rule** in `content/README.md` (rules 1–18).

## 3. Workflow (one standard)

### Step A: map the standard (no writing yet)
1. List every clause and sub-clause, in AAOIFI's order, plus the preface, date of issuance, adoption and appendices.
2. Group the clauses into **4–8 lessons** of 15–25 minutes each, in AAOIFI's order.
3. For each lesson, name its **core test**: the one decision a learner must be able to make (e.g. "Is this currency exchange valid under the five conditions?"). It drives the worked example, the spot-the-error checkpoint and the hinge checkpoint.
4. Save the map at the top of the session log: lesson → clauses → core test → planned card headings. Every clause appears exactly once.

### Step B: write, lesson by lesson
For each lesson write `lesson-NN.md`, then `questions/lesson-NN.yaml`, then this lesson's questions in `questions/mock.yaml` (following "Exam style" and the mock bank rules in `content/README.md`). Write one sub-topic at a time: read the clause, write the card, re-read the clause and compare.

Each lesson has, in this order (see `content/README.md` for formats):
1. `overview` card (exam focus, where the lesson fits).
2. **"Before you start" checkpoint card**, from Lesson 2 on: 2–3 quick recall checkpoints on earlier lessons of this standard, or on a published standard it builds on. Never recall a standard that isn't published.
3. `case` card.
4. Content cards, one idea each, with checkpoint cards after every 2–3 content cards.
5. **Worked example**, in lessons whose core test weighs several conditions (not in scope or history lessons): one card that **replaces** one valid/invalid pair (writing rule 15). Then an "explain why" `short_answer`, a checkpoint with a new case where the learner completes the last step, and a **spot-the-error** checkpoint (writing rule 16). In later lessons that repeat the same core test, start from a half-done case instead of a full worked example.
6. "In practice", then "Summary table and Shari'ah basis".
7. **One hinge checkpoint** just before the summary: a single question on the core test whose wrong options each match a known misconception.
8. `summary` card (case again, answer, common mistakes, numbered summary).

Stay within the lesson's word budget (writing rule 18).

### Step C: checking passes per lesson (all required, in this order)
Record each pass in the log ("Lesson 2: pass 1 ✓, pass 2 ✓ (fixed 3), pass 3 ✓, pass 4 ✓, script ✓").

- **Pass 1, coverage:** every clause of this lesson taught, in order, cited correctly; nothing skipped, nothing extra.
- **Pass 2, accuracy:** every sentence against its clause: conditions, exceptions, numbers, must / may / may not, valid / void / disliked match exactly; no rule stronger, weaker or broader; examples apply the rule correctly; own words, not close paraphrase; hard rules 4–5 kept. Then run the **overlap check** against the PDF text (`scripts/check-content-quality.mjs --pdf-text <file>`, the extracted text kept outside the repo) and rewrite any sentence it flags.
- **Pass 3, questions:** for every question in the lesson pool and the mock bank, follow the **question rules** in `content/README.md` (Q1–Q9): one defensible answer, wrong options from real misconceptions, `why` naming the misconception, difficulty by definition, similar option lengths, a fresh surface, nothing from a later lesson.
- **Pass 4, readability:** read the lesson as a beginner whose first language is not English, with writing rules 1–18 beside you, including the measurable limits in rule 18.
- **Script:** run `node scripts/check-content-quality.mjs content/ssNN-…` and fix everything it flags: option lengths and positions, near-duplicate items, difficulty mix, checkpoint kinds, card and lesson length, mock paper spread.

If any pass finds a problem, fix it and run that pass again.

**Doubts:** re-read the clause, its sub-clauses, the definitions and the appendices. If it is still not certain, teach only what the text clearly says, leave out the uncertain detail, and record it in `REVIEW.md`. Never publish a guess.

### Step D: the standard's other files
Write `key-points.md`, `terms.yaml` and `standard.yaml` with the full `contents:` list; check `contents:` against the clause map. Then run the **terminology check** across all standards (`islamic-finance-terminology` skill: duplicate concepts, two spellings, risky `search:` words) and fix what it finds in this standard's files. List every new Arabic form and transliteration in `REVIEW.md` under "Arabic to check", because the PDF has no Arabic to check it against. Follow the transliteration convention in `content/README.md`.

### Step E: pull request and Shari'ah review
1. Branch `content/ssNN-short-name`, one commit per lesson plus one for the rest. Set `status: published` on the standard's files, so the preview shows the real thing. Open a pull request titled "SS NN: <title>" with lessons, question counts, the check log summary and the review sheet's open items.
2. Wait for the Vercel preview build; fix and push until it passes.
3. **Run the Shari'ah reviewer agent** (`shariah-reviewer` in `.claude/agents/`) on the branch, with the PDF. It works in a fresh context and has not seen your reasoning. Fix every Blocker and Major it reports, then run it again until its verdict is "ready to publish". Put its final table in `content/ssNN-…/REVIEW.md` and its verdict in the pull request.
4. **Stop. Don't merge.** Report to the owner (section 6). After the owner approves, merge, confirm production, and update `content/catalogue.yaml` if the PDF gives an official title.

## 4. File formats

Follow `content/README.md` and the exemplar exactly. In short: `standard.yaml` (id, titles, status, lessons, `contents:`), `lesson-NN.md` (front matter `id`, `standard`, `order`, `title`, `status`, `covers`, `goals`, `estimated_minutes`; cards as in Step B), `questions/lesson-NN.yaml` (25–30 questions, `sections:` map), `questions/mock.yaml` (about 16: 1–2 per paper across papers 1–10, so no paper grows past the exam's 100 questions once all 61 are live; every question with `lesson` and `section`), `key-points.md`, `terms.yaml`, `REVIEW.md`, new entries in `content/expressions.yaml`. Headings become card keys and link targets: choose them carefully and never rename them after publishing.

## 5. When to stop or slow down

- Take your time. One fully checked standard is worth more than a rushed one.
- If the session is getting long, finish the current lesson, update the log, and stop cleanly with an open draft pull request. Never leave half-written files on `main`.
- If the PDF is unreadable, incomplete, or a different edition than expected, stop and log why.
- If a build error doesn't make sense after two tries, leave the pull request as a draft and log the error.

## 6. When I come back, give me a short report

- The pull request link, and whether it is ready for my approval
- Lessons and question counts; the script's final result
- The Shari'ah reviewer's verdict and anything it raised that you could not resolve
- What was left out as unclear, and the review sheet's top items
- New entries in `content/expressions.yaml` and any shared terms touched

Then list the questions you need me to answer.
