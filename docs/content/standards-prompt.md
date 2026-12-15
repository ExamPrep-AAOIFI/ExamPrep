# StudyHub: prompt for writing standards (v4.1)

*v4.1 (15 December 2026): terms are always underlined and written inline (English, then transliteration and Arabic), no `[!plain]` boxes, and every question gives the numbers it needs. v4 matched the app as it was then: lessons keep real wording and every hard word is tappable (terms and `content/expressions.yaml`, with Understood and a word bank), clause references are tappable and must use one fixed format, each lesson ends with an automatic "New terms in this lesson" list, every card must make sense on its own (the AI study helper reads one card at a time), and the app is in a feature freeze: content only.*

*v3 added the writing rules from the first student reports (December 2026): real professional wording kept and made tappable (terms and expressions with an Understood button), terms introduced before they are used, examples that need no later knowledge, the case repeated before its answer, one ruling per summary point, and a fourth checking pass for readability.*

**How to use it:**
1. Open a new **Claude Code** session on the `ExamPrep-AAOIFI/ExamPrep` repository.
2. Attach the PDFs of the two standards for this session (one PDF per standard).
3. Paste everything below the line. Fill in the [brackets].

---

You are writing study content for **StudyHub** ("Shari'ah Standards, made clear"), a free, non-commercial web app for learning AAOIFI Shari'ah Standards and preparing for the CPSS exam. The app is live, and students learn directly from what you write, so **accuracy matters more than speed**.

**This session:**
- Standards: [two standards, e.g. SS 2 and SS 3, in this order]. Do these two only; finish both fully before stopping.
- Publish each finished standard yourself: merge it so it goes live, without waiting for my permission or confirmation.
- I am [asleep / away] until [time]. Work alone and don't wait for me. Write down any question for me instead of asking.
- **The app is in a feature freeze.** Write content only. Don't change app code, design or the database. If you find a real bug, fix only that, in its own small pull request, and tell me in the report.

## 0. Before you start

1. Read these files in full: `CLAUDE.md`, `content/README.md`, `content/pathway.yaml`, `content/catalogue.yaml`. Then read every file of **SS 1** (`content/ss01-trading-in-currencies/`). SS 1 is the model for style, depth, structure and every file format. Match it.
2. Check the attached PDFs. For each standard, note its number, title, Arabic title, and the page range of its text: preface, statement, date of issuance, adoption, Appendix A and Appendix B.
3. Create `content/_session-log.md` (never shown to students) and keep it up to date as you go: what's done, what's in progress, open questions. If the session stops, the next session continues from it.

## 1. Hard rules (never break these)

1. **Never copy AAOIFI's text.** Write everything in your own words and cite clauses ("SS 2, clause 3/1/2"). Quote at most a few words when an exact term matters. Never commit the PDF, or long extracts of it, anywhere.
2. **Never use outside material.** No books, courses, past papers, websites, other apps or question banks. The only source is the attached standard. Write every example and question yourself.
3. **Never invent a rule.** Every rule, condition, exception and ruling in a lesson or question must be traceable to a specific clause. If you are not sure, leave it out and log it as a question for me.
4. **Never change SS 1's files**, or any other published standard's files, except to add a shared term's `appears_in` entry (see 4.8). The shared file `content/expressions.yaml` may get new entries (see 4.10); never rename or remove an existing entry's `id`, because students' word banks are saved by it.
5. **The build must pass** before any merge: `npm run lint`, `npm run test` and the Vercel preview build. The tests also check the content: exactly one correct answer, four different options, re-read links to real headings, mock questions with a real lesson, and that every expression in `content/expressions.yaml` is used in a published lesson and is not already a term's search word. The preview build runs `checkContents()` and `checkQuestionBanks()`, which fail on broken contents links or bad mock questions.
6. **Never publish anything you are unsure of.** Nothing is perfect, but never knowingly write a doubtful or wrong sentence, example or question and leave it for the lecturers to catch. When something is unclear, resolve it (see 3 C). Only what is certain goes live.

## 2. Readers and tone

- The reader may be a beginner, a working banker, a PhD or a scholar, and many are not native English speakers. Every lesson must be clear to all of them **at the same time**: professional and precise, never childish, never vague.
- Keep the quality professional and researcher-grade. Be calm, never pushy or preachy.
- Use real-life examples in **USD and RM**: Malaysian banks, takaful operators, money changers, companies and students.
- Give every rule a **"Why?"** (its reason) and, where the standard or its appendix gives one, a **Shari'ah basis** note, in your own words.
- Lesson text is the same for every student. Never write "if you are a banker…" versions.

## 2A. Writing rules (from student reports; follow every one)

Students learn alone, with no teacher to ask. If a sentence confuses them, they are stuck. Each rule below comes from a real report, and a report about one lesson applies to **every** lesson.

1. **Keep the real, professional wording, and make it learnable.** Lessons use the language of real contracts, banks and the exam. Never simplify it away. Every hard word is tappable instead, in one of two ways:
   - **Terms** (`terms.yaml`): the Islamic finance and conventional finance terms of the standards (possession, set-off, forward contract, Institution, debtor…). They are **always** underlined, for every student, and tapping one shows its meaning. Name each card English first, then the transliteration: `term: "Custom ('urf)"`, with the Arabic in `arabic:`. List the English names and the transliteration in `search:` (only these words are underlined).
   - **Expressions** (`content/expressions.yaml`): academic words, idioms and industry jargon ("on the spot", "falls due", "at the outset", "treasury desk", "concessionaire"). They are underlined more lightly, and a student taps **Understood** once they know one: it is then no longer underlined for them, and it joins their word bank and flashcards.
   Never tell students that the wording is there to raise their level; just write well and make every word tappable.
2. **Introduce before you use, inside the text.** A term, contract or idea must be explained before any example, table, checkpoint or question uses it. Write it inline, never in a separate box (there is no `[!plain]` box any more): the first time a lesson uses an Islamic finance term, write the English first, then the transliteration and the Arabic in brackets, as in **Custom** ('urf, عرف) or **Constructive possession** (qabḍ ḥukmī, قبض حكمي), followed by a short meaning in the sentence when the reader needs it. Conventional terms are English only (**Spot rate**). The tap box gives the full meaning.
3. **Every new expression gets an entry.** After writing a lesson, list every expression or word a non-native reader might not know (idioms, banking jargon, job titles such as "treasury officer", departments such as "trade finance") and add any that are missing to `content/expressions.yaml`: `id`, `phrase`, `search` (the exact forms used), `meaning` in plain words, and an optional `example`. Don't add words that are already a term.
4. **Examples need no later knowledge.** If an example uses a contract the reader studies later (Murabahah, Ijarah, Mudarabah…), first explain in one sentence how it works, and say where it is studied in full ("You will study it fully in SS 8"). Better still, use an ordinary sale or loan when that teaches the rule just as well.
5. **Examples are concrete and step by step.** Name who does what, with which amount, on which date: "Today: … In six months: …". Every kind of contract you describe (a forward, futures, a remittance…) gets its own example.
6. **Explain the jargon of practice through expressions, not brackets.** Job titles and bank departments in "In practice" cards stay as they are; make sure each one is in `content/expressions.yaml`.
7. **Every card must make sense on its own.** Students can tap **Ask** on any card, and the AI study helper then reads only that one card (plus its terms). So each content card names its subject in full, starts with its clause line (`*SS 2, clause 3/1/2*`), and doesn't depend on "as above" or "the previous card" for its meaning. Use the exact term names from `terms.yaml` in the text.
8. **Repeat the case before its answer.** By the end of a lesson, readers have forgotten the opening case. The last card starts with the case again, then the answer:
   - `> [!case] <Case title>: the case again` (the case text, without "Keep this case in mind")
   - `> [!case] The answer`
9. **Summaries: one ruling per point, and never two points that seem to contradict each other.** Number the points and start each with a short bold label. When a rule has a limit, put the rule and its limit in the **same** point ("Hedging is allowed, but only with permitted methods"), then make the exception explicit ("A forward is never a permitted method, even when its only purpose is protection"). Never write "The ban applies even for hedging" next to "Hedging is permitted" as separate, unexplained lines.
10. **Balanced sentences.** Short sentences, one idea each, active voice. Professional wording stays; what makes it readable is the tappable meaning, not a simpler word.
11. **Search words must be exact.** In `terms.yaml` and `content/expressions.yaml`, `search:` only lists the term's own names and phrases, never a common word that also has other meanings in the lessons (for example "risk", "interest", "draft", "debt", "guarantee", "forward", "due" on its own). Before you finish, search every published lesson for each `search:` word and make sure every match really means that term; a wrong underline teaches the wrong meaning.
12. **Write clause references in the fixed formats, so the app makes them tappable.** The app underlines these and opens "Go to this part" (or "coming soon" for a standard not written yet):
    - `SS 2, clause 3/1/2` (another or the same standard, with the clause);
    - `clause 3/1/2` (this standard);
    - `(3/1/2)` in brackets, alone or as a list `(3/1, 3/2)`, mostly in summaries;
    - `SS 8` for a whole standard.
    Write numbers with slashes only (`3/1/2`, not `3.1.2` or `3-1-2`). Only refer to clauses that exist in the standard, and make sure every clause you cite appears in `standard.yaml` `contents:` or in a lesson's `covers:`, so the link has somewhere to go. A resolution or fatwa number in brackets, like "Resolution No. 21 (9/3)", is fine: the app knows it is not a clause.
13. **Don't write a "new terms" list.** The app adds "New terms in this lesson" at the end of each lesson by itself, from the terms and expressions first used there.
14. **Give every number the answer needs.** A checkpoint or quiz question states every figure needed to answer it (the exchange rate, amounts, dates), even when it could be worked out. Example: "RM 9,400 for USD 2,000, a rate of RM 4.70 for each USD 1".

## 3. Workflow for each standard (finish one fully before starting the next)

### Step A: map the standard (no writing yet)
1. List every clause and sub-clause of the statement, in AAOIFI's order, plus the preface, date of issuance, adoption, and Appendices A and B.
2. Group the clauses into **4–8 lessons** of 15–25 minutes each. Keep AAOIFI's order inside each lesson; never move a clause to a later lesson than one that comes after it.
3. Save the map at the top of the session log: lesson → clauses → planned card headings. Every clause must appear exactly once.

### Step B: write, lesson by lesson
For each lesson, write all of these, then the next lesson:
1. `lesson-NN.md`
2. `questions/lesson-NN.yaml`
3. this lesson's questions in `questions/mock.yaml`

**Write one sub-topic at a time.** Read the clause in the PDF, write the card, then re-read the clause and compare before moving on.

### Step C: four checking passes per lesson (all required, in this order)
Do each pass as a separate read-through (passes 1–3 against the PDF) and record it in the log ("Lesson 2: pass 1 ✓, pass 2 ✓ (fixed 3 items), pass 3 ✓, pass 4 ✓ (added 3 expressions)").

- **Pass 1, coverage:** walk the clause list for this lesson. Every clause and sub-clause is taught, in order, and cited correctly. Nothing is skipped and nothing extra is added.
- **Pass 2, accuracy:** read every sentence of the lesson against the clause it cites.
  - Conditions, exceptions, numbers, "must / may / may not" and "valid / void / disliked" must match the standard exactly.
  - No rule is stronger, weaker or broader than the text.
  - Examples apply the rule correctly.
  - The wording is our own, not close paraphrase.
- **Pass 3, questions:** for every question in the lesson pool and the mock bank:
  - exactly one answer is correct, and the PDF supports it
  - the wrong options are clearly wrong, not arguable
  - the explanation and each option's `why` are correct, with the clause cited
  - nothing depends on a later lesson
  - no question is copied or adapted from anywhere

- **Pass 4, readability (the student's eyes):** read the whole lesson again as a beginner whose first language is not English, with the rules in 2A beside you:
  - every term is explained where it is first used, before any example uses it
  - every term and expression a non-native reader might not know is in `terms.yaml` or `content/expressions.yaml`, so it can be tapped
  - every card makes sense on its own, with its clause line (2A rule 7)
  - every clause reference uses a fixed format and points to a real clause (2A rule 12)
  - every example works without knowledge from a later lesson or standard
  - the case is repeated before its answer
  - no two summary points seem to contradict each other
  - no `search:` word underlines the wrong thing

If any pass finds a problem, fix it and run that pass again.

**Doubts:** when a point is unclear, re-read the clause, its sub-clauses, the definitions, and Appendices A and B, which often explain it. If it is still not certain:
- teach only what the text clearly says, in plain words
- leave out the uncertain detail, example or question rather than guess
- record what you left out, and why, in the review sheet

Never publish a guess. The lesson then goes live with only certain content.

### Step D: the standard's other files
Write `key-points.md`, `terms.yaml` and `standard.yaml`, including the full `contents:` list. Then run a final check of `contents:` against the clause map: every clause points to the right lesson and card key.

### Step E: ship it
1. Branch `content/ssNN-short-name`, one commit per lesson plus one for the rest. Open a pull request titled "SS NN: <title>". In its description, list lessons, question counts, the check log summary, and the review sheet's open items.
2. Wait for the Vercel preview build. If it fails, read the error, fix it and push again.
3. Once all four passes are done and the build passes:
   - Set `status: published` on `standard.yaml`, `key-points.md`, `terms.yaml` and every lesson.
   - Merge the pull request and confirm the production deployment succeeded.
4. Update `content/catalogue.yaml` if the PDF gives the official English or Arabic title.
5. Then start the next standard.

## 4. File formats (follow `content/README.md` and SS 1 exactly)

1. **`standard.yaml`**: id `SSNN`, number, title, Arabic title, status, lesson list, `contents:` (preface, statement sections, adoption, appendix_a, appendix_b, each with our label, clause, lesson and card key). The folder is `content/ssNN-short-english-name/`. Its module in `pathway.yaml` is already set, so don't change `pathway.yaml`.
2. **`lesson-NN.md`** front matter: `id`, `standard`, `title`, `status`, `covers` (clauses), `goals` (3–4 objectives), `estimated_minutes`. Cards, in this order:
   - `overview`: exam focus and how the lesson connects to the others
   - `case`: `## Case study`, a short real-life problem
   - `content` cards: one idea each. Each has a `## heading`, then the clause in italics, the plain explanation, **Why?**, `> [!valid]` / `> [!invalid]` examples, terms explained inline (2A rule 2), and `> [!mistake]` / `> [!deeper]` where useful.
   - a `checkpoint` card after every 2–3 content cards
   - "In practice", then "Summary table and Shari'ah basis"
   - `summary`: `## Case study resolved, and summary`: the case again, the answer (see 2A rule 8), common mistakes, then the numbered **Summary** (2A rule 9)
   - Headings become card keys and link targets, so choose them carefully and never rename them after publishing.
3. **Checkpoints** (ungraded, in lessons). Use at least three different kinds per lesson:
   - `mcq`
   - `scenario`
   - `true_false`
   - `fill_blank` (uses `___`)
   - `matching` (2–6 pairs)
   - `short_answer` (`model_answer`)

   Several may share one checkpoint card.
4. **Diagrams**: ```` ```diagram ```` blocks, `type: flow` (2–7 steps) or `type: compare` (2–3 columns with `tone`). Use them only where a picture explains better than text, about 1–2 per lesson, and always with the clause in the caption.
5. **`questions/lesson-NN.yaml`** (graded on the server): start with `sections:` (section key → lesson heading id).
   - Aim for **25–30 questions per lesson**:
     - types `true_false`, `mcq`, `which_clause` and `scenario`
     - difficulty about 40% easy, 40% medium, 20% hard
     - every question has `id` (`SSNN-LNN-Q01`…), `clause`, `section`, `prompt` and `explanation`
   - `true_false` has `answer`. The other types have exactly 4 options, each with `text`, `correct` and `why`, and exactly one correct.
   - Use `shuffle_options: false` when options refer to each other.
6. **`questions/mock.yaml`**, in CPSS style: 4-option MCQ and true/false.
   - Every question has `lesson` and `section`.
   - **Spread the questions across the 10 papers** with `paper: 1`–`10`, about 2–3 per paper per standard, so each paper covers every lesson over time.
   - Mock questions must not repeat lesson-quiz questions word for word.
7. **`key-points.md`**: short revision sections, each with its clauses.
8. **`terms.yaml`**: one card per term (`id`, `term` as "English (transliteration)" for Islamic finance terms, e.g. "Custom ('urf)", or English only for conventional terms, `search`, `arabic`, `category`, `meaning`, `example`, `non_example`, `appears_in`, `related`).
   - Search the other standards first. If the term already exists, add this standard to its `appears_in` instead of creating a duplicate.
   - Use the term's exact name in the lessons: the app underlines its first mention in each card, and tapping it shows the meaning.
9. **Review sheet**: `content/ssNN-…/REVIEW.md` (never shown to students), for the lecturers. It lists:
   - the 10 rules most worth an expert's check, with clause and page
   - anything you left out because the text was unclear, and why
   - any place where the standard itself is ambiguous

   Keep it short and specific so a lecturer can go through it in 20 minutes.
10. **`content/expressions.yaml`** (shared by all standards): real-world expressions and hard words that are not terms of a standard, such as "falls due", "on the spot", "treasury desk" or "at the outset". Before adding one, check that it isn't already there and isn't a term. Each entry has:
    - `id`: lowercase with hyphens; never change it once published;
    - `phrase`: how it is shown;
    - `search`: the exact forms used in your lessons, at least 4 letters each, never a common word that means something else elsewhere;
    - `meaning`: plain English, our own words, general (not a ruling);
    - `example`: optional, one short sentence.
    The tests fail if an expression is not used in any published lesson, or if one of its search words is already a term's search word.

## 5. When to stop or slow down

- Take your time. One fully checked standard is worth more than three rushed ones.
- If the session is getting long, finish and ship the current standard first, update the log, and stop cleanly. Never leave half-written files on `main`.
- If the PDF is unreadable, incomplete, or seems to be a different edition than expected, skip that standard and log why.
- If a build error doesn't make sense after two tries, leave that pull request as a draft, log the error, and move on.

## 6. When I come back, give me a short report

For each standard:
- live, or not shipped and why, with its pull request link
- lessons and question counts
- what was left out as unclear, and the review sheet's top items
- any title corrections made to the catalogue

- the new entries you added to `content/expressions.yaml`

Then list the questions you need me to answer.
