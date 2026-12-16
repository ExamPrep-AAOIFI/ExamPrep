# StudyHub content

Content for the app, one folder per standard. Written by the team (with AI help), checked before publishing.

## Folder layout

```
content/
  ss01-trading-in-currencies/
    standard.yaml        standard info, lesson order, status
    lesson-01.md … lesson-06.md
    key-points.md        one-screen revision summary
    terms.yaml           term cards (also used as flashcards)
    questions/
      lesson-01.yaml … lesson-06.yaml
      mock.yaml          optional: the standard's mock exam bank
```

## Contents (`contents:` in `standard.yaml`)

The standard page shows a Contents list in the order of the AAOIFI standard.
Labels are our own words; each entry points to the card that teaches it:

```yaml
contents:
  preface:
    - { label: "What the standard is for", clause: "Preface", lesson: 1, card: purpose-of-the-standard }
  statement:
    - section: 1
      title: Scope of the standard
      items:
        - { label: "...", clause: "Section 1", lesson: 1, card: scope-what-ss-1-covers }
    - section: 2
      title: Shari'ah rules
      items:
        - { label: "...", clause: "2/1/1", lesson: 1, card: condition-1-... }
  adoption: [...]
  appendix_a: [...]   # brief history of the standard
  appendix_b: [...]   # the Shari'ah basis
```

`card` is the card's key: the id of its first `##` heading (lower case,
hyphens, punctuation removed). The build fails if an entry of a published
standard names a lesson or card that doesn't exist. Rename the key here when
you rename a heading.

## Lesson files (`lesson-NN.md`)

Markdown with YAML front matter: `id`, `standard`, `order`, `title`, `covers` (clauses), `status`, `goals`.

**Exemplar.** `ss01-trading-in-currencies/lesson-01.md` and its question file, once rewritten with v5 in Stage 1 step 2, are the model. Until then, the rules below win over any published lesson that differs.

Special blocks use GitHub alert syntax. The app should render each as its own styled box:

| Block | Meaning | Suggested look |
| --- | --- | --- |
| `> [!example]` | Worked example | Neutral box |
| `> [!valid]` | Valid case | Green box with ✓ |
| `> [!invalid]` | Invalid case | Red box with ✗ |
| `> [!basis]` | Shari'ah basis | Box with a book icon |
| `> [!mistake]` | Common mistake or warning | Amber box with ⚠ |
| `> [!link]` | Link to another lesson | Small box with a link icon |

## Card format (lessons)

Lessons are split into cards. Each card starts with an HTML comment on its own line:

| Marker | Card |
| --- | --- |
| `<!-- card: overview -->` | Opening card: links back, exam focus (title and goals come from the front matter) |
| `<!-- card: case -->` | Case study that opens the lesson |
| `<!-- card: content -->` | One full section of the lesson, starting with `##` and the clause reference |
| `<!-- card: checkpoint -->` | A practice question in a fenced ```` ```checkpoint ```` YAML block |
| `<!-- card: summary -->` | Case study answer, common mistakes and summary; then the quiz |

The app shows one card at a time (swipe or Next/Back, progress dots) and also offers "Read as one page", which shows all cards in order.

Extra block types:

| Block | Meaning | Suggested look |
| --- | --- | --- |
| `> [!exam] Exam focus` | What the exam tests in this lesson | Gold or emerald box with a target icon |
| `> [!case] Title` | Case study (opening and answer) | Neutral box with a briefcase icon |
| `> [!deeper] Title` | Optional extra depth | Collapsed by default ("Go deeper"), opens on tap |

### Checkpoints

```yaml
question: "..."
options:
  - text: "..."
    correct: true
  - text: "..."
    correct: false
explanation: "..."
```

Add `type:` for other kinds (the default is multiple choice, as above):

| `type` | Fields |
| --- | --- |
| `scenario` | `scenario:` (a short case shown above), then `question` and `options` as above |
| `true_false` | `question` (a statement) and `answer: true` or `false` |
| `fill_blank` | `question` with `___` where the blank goes, and `options` (the words to choose from) |
| `matching` | `question` and 2–6 `pairs`, each with `left` and `right` |
| `short_answer` | `question` and `model_answer`: the student writes theirs, then compares; nothing is marked or saved |

Several checkpoints may sit in one checkpoint card. Add new ones to an existing checkpoint card rather than a new card, so card numbers (and the bookmarks on them) don't shift.

### Diagrams

A fenced ```` ```diagram ```` YAML block inside a content card, drawn in the app's own style (it follows the theme). Use them only where they explain better than text.

```yaml
type: flow            # steps in order (2–7)
title: "One sitting, start to finish"
steps:
  - label: "Agree the rate"
    note: "e.g. RM 4.70 for USD 1"
caption: "... (SS 1, clause 2/1/1)"
```

`type: compare` takes 2–3 `columns`, each with `title`, `tone` (`valid`, `invalid`, `info` or `gold`) and `items`.

Checkpoints are ungraded practice inside the lesson: the student picks an option and sees the explanation. Because they are not graded, their answers may be sent to the browser. Quiz questions in `questions/` must never be.

Every lesson follows the AAOIFI standard's order: every section and clause, including sub-items, appears in sequence. `estimated_minutes` in the front matter is the suggested time.

## Question files (`questions/lesson-NN.yaml`)

Each file starts with a `sections:` map: every `section` key used by its questions, mapped to the lesson heading id (the heading text in lower case, with spaces as hyphens and punctuation removed, e.g. `condition-1-both-countervalues-received-before-parting`). The app links wrong answers back to that card. Update it when a heading is renamed.

Each question has: `id`, `type` (`true_false`, `mcq`, `which_clause`, `scenario`), `difficulty` (`easy`, `medium`, `hard`), `clause`, `section` (the lesson part to re-read), `prompt`, `explanation`.

- `true_false` has `answer: true|false`.
- All other types have exactly 4 `options`, each with `text`, `correct` and `why`. Exactly one is correct.

Rules for the app:

- Never send `answer`, `correct`, `why` or `explanation` to the browser before the student answers.
- A lesson quiz needs 80% to unlock the next lesson. Shuffle options (in the files the correct option is often written first). Show the difficulty only after answering.
- Pool: each lesson has 25–30 questions (SS 1: 27 each, 162 in total). Each attempt draws 15: 3 `true_false`, 7 `mcq`, 2 `which_clause`, 3 `scenario`, aiming for about 20% easy, 45% medium and 35% hard. A retry draws questions the student has not just seen, where possible.

### Fixed option order (`shuffle_options: false`)

Options are shuffled in every quiz. A question whose options point at each other ("All of the above", "None of the above", "Both A and B", "Options A and C") must keep its order: add `shuffle_options: false` and write the options in the order A–D. The editor and the build both refuse such a question without it (`lib/learning/option-order.ts`). Only true/false questions never need it.

## Question rules

Pass 3 of the prompt and `scripts/check-content-quality.mjs` check these.

Q1. **One defensible answer.** Exactly one option is correct under the standard, and the wrong ones are clearly wrong, not arguable.

Q2. **Wrong options come from real misconceptions**: a dropped condition, a rule from the wrong contract, an exception taken as the rule, a near-miss number. No filler.

Q3. **`why` names the misconception.** For a wrong option: what the learner probably thought, and why it fails, with the clause, in one sentence. For the correct option: the deciding reason.

Q4. **Similar options.** The four options have similar length, grammar and detail. In each bank, the correct option is the longest in at most about a third of the 4-option questions.

Q5. **Fresh surface.** A quiz question never re-asks a lesson checkpoint, and a mock question never re-asks a quiz question, with only names or numbers changed. Change the situation, the parties and which condition is in play.

Q6. **Difficulty by definition.**
   - `easy`: recall or recognise one rule, as taught.
   - `medium`: apply one rule to a plain, new case.
   - `hard`: two rules interact, an exception decides it, or the case holds a tempting fact that doesn't matter.
   Bank mix: about **30% easy, 40% medium, 30% hard**.

Q7. **True/false balance.** About half true, half false, with no "always" or "never" giveaways.

Q8. **Few clause-number questions.** At most 2 `which_clause` questions per lesson bank. Test the same knowledge as "Which rule decides this case?": a `scenario` or `mcq` whose options name the rules in words ("the possession condition", "the equality condition"), with the clause in each `why`.

Q9. **Exam wording.** Each lesson bank has about 3 `mcq` questions in the exam's "finish the rule" style (see "Exam style"): a short stem such as "Under SS 1, it is not permissible to:" and four rulings that differ in one condition or strength word, using the standard's own English terms.

## Mock exam bank (`questions/mock.yaml`)

Optional, one per standard: questions written only for the mock exam (Practice → Mock exam), never shown in lesson quizzes. Same fields as a lesson question file, plus on each question:

- `lesson`: the lesson the question tests (1..n). Required. The question is used only once that lesson is published, and wrong answers link to it.
- `shuffle_options: false` when needed, as above.

Its `sections:` map may be left out: a question's `section` is then looked up in its lesson's file. The build fails if a mock question has no valid `lesson`. The mock exam draws across every standard with a bank, spread evenly (at least one from each), with the true/false share from Admin → Exam settings. If the banks hold fewer questions than the setting, students get a "mini mock" of everything available.

Fixed papers: add `paper: N` (1 to 10) to put a question in Mock N. Each paper always has the same questions (shuffled each time) and students may take it as often as they like. Give each standard about 16 questions, 1–2 per paper across papers 1–10, so every paper covers every module and no paper passes the exam's 100 questions once all 61 standards are live; a question without `paper` is used only by the mixed mock. A paper with no questions shows as "Being written".

## Exam style (benchmark for mock questions)

What the real CPSS exam looks like, from the format of an official AAOIFI mock paper. Describe and imitate the **format** only: never copy, paraphrase or base a question on a real exam or mock question (see Copyright).

- **100 questions, one mark each**: about 80 four-option multiple choice and 20 true/false. A paper covers many standards, so each standard gets only 1–2 questions per paper.
- **Clause numbers are never asked.** The exam tests what the standard rules, not where it says it.
- **Four stem styles:**
  1. *Finish the rule*: "It is impermissible to:", "In an Ijarah contract, the lessor may:", followed by four rulings.
  2. *Name the concept*: a definition with a blank ("……… is the replacement of one creditor with another"), with four terms as options.
  3. *Short applied case*: a few sentences about an institution and a customer, then "This transaction is:" or "The ruling is:". Fewer than one in ten questions.
  4. *True/false statement*: a precise rule, often with one detail changed; some are written from a Shari'ah reviewer's or auditor's view ("The Shari'ah reviewer should ensure that…").
- **Combined options are common**: "All of the above are true", "(a) and (b)", "None of the above is true". When offered, the combined option is right a little more often than not, so learners must check every part.
- **Exact rulings decide it**: options differ in one condition, exception or strength word ("absolutely impermissible", "permissible provided that…"). Most questions test a precise ruling, condition or definition; few test long reasoning.
- **AAOIFI's own English terms** are used ("set-off on demand", "procrastinating debtor", "uncommissioned agent", "cooling-off option"). The exam is also offered with Arabic beside the English.

### Mock bank rules (`questions/mock.yaml`)

- About **80% `mcq` and 20% `true_false`**. Short cases are `scenario` questions, at most about 2 per standard. No `which_clause`.
- Use all four stem styles. Most mock questions test a precise ruling, condition or definition, as the exam does.
- About **2–3 combined-option questions per standard**, written in order A–D with `shuffle_options: false`. The combined option is correct in some of them but **not all**, so guessing "All of the above" doesn't pay.
- At least one `true_false` per standard is written from the Shari'ah reviewer's view. True/false answers are mixed: neither true nor false more than about two-thirds of the time.
- Use the standard's own English terms in stems and options, so learners meet the exam's wording.

## Terms (`terms.yaml`)

One card per term: `term` ("English (transliteration)" for Islamic finance terms, e.g. "Custom ('urf)"), `search` (the only words underlined in lessons: the English names and the transliteration), `arabic`, `category`, `meaning`, `example`, `non_example`, `opposite`, `appears_in`, `related`. Every term is also a flashcard (front: term and Arabic; back: meaning, example, clause).

## Transliteration

- ʿayn is written `ʿ` (ʿurf, ʿiwaḍ). Hamzah is written `'` (ta'jīl, istiṣnā'). Long vowels are ā ī ū; emphatics are ṣ ḍ ṭ ẓ ḥ.
- Contract names in running text follow `catalogue.yaml` (Murabahah, Istisna'a); the transliteration in brackets on first use follows this convention.
- One Arabic spelling per term, decided once in its card (with or without shaddah).
- The PDFs have no Arabic, so every new Arabic form is listed in the standard's `REVIEW.md` under "Arabic to check".

*(Existing spellings in SS 1–3, such as 'urf → ʿurf, change in the step 2 rewrite. Term `id`s never change.)*

## Status

`draft` → `in_review` → `published` (`approved` is still read, and treated like `in_review`). Only `published` content is shown to students; reviewers and admins can open the rest from the admin area, labelled "Draft" or "In review".

- `standard.yaml`, each lesson, `key-points.md` and `terms.yaml` (a top-level `status:` line) each have a status. A standard that isn't published hides everything in it.
- Lessons are published in order: students see lessons 1 to n while each is published, and nothing after the first unpublished lesson, so lesson numbers and saved progress never shift.
- Change a status in the admin area (Admin → Publishing). It goes through the same pull request and approval as an edit; the change is live after the merge and the next deployment.

## Copyright

Never copy AAOIFI text. Write in our own words and cite clauses. Never add the standards PDF to this repository. Real CPSS exam or mock papers are a **format benchmark only** ("Exam style" above): never copy, paraphrase or adapt their questions, and never add them to this repository.

## Standards catalogue

`content/catalogue.yaml` lists all 61 AAOIFI Shari'ah Standards (number, English
title, Arabic title where known, title source, edition, and notes on possible
revisions). It holds titles only, never standard text. The Learn tab shows every
entry: standards with a published folder in `content/` open normally; the rest
show as "Coming soon". Titles marked `title_source: our_translation` should be
replaced with AAOIFI's official English titles when available.

## Writing rules (from student reports)

Students learn alone, with no teacher to ask. If a sentence confuses them, they are stuck. Each rule below comes from a real report, and a report about one lesson applies to **every** lesson.

1. **Keep the real, professional wording, and make it learnable.** Lessons use the language of real contracts, banks and the exam. Never simplify it away. Every hard word is tappable instead, in one of two ways:
   - **Terms** (`terms.yaml`): the Islamic finance and conventional finance terms of the standards (possession, set-off, forward contract, Institution, debtor…). They are **always** underlined, for every student, and tapping one shows its meaning. Name each card English first, then the transliteration: `term: "Custom ('urf)"`, with the Arabic in `arabic:`. List the English names and the transliteration in `search:` (only these words are underlined). Always include the English term the standard itself uses (for example "set-off on demand", "procrastinating debtor"), because the exam uses that exact wording.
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

15. **A worked example where the core test weighs several conditions.** It is one content card headed `## Worked example: <subject>`, and it **replaces** one valid/invalid pair, so the lesson doesn't grow. It takes one realistic case and reasons through it, one short step per condition, each step with its clause: "Possession (clause 2/1/1): the RM left on 1 March and the USD arrives on 8 March, so this condition is **not met**." It ends with the ruling and the step that decided it. The card names its subject in full, because Ask reads one card at a time. Next comes a checkpoint with a new case (other people, amounts and condition) where the steps are given and the learner picks the last step and the ruling. Write the given steps briefly, in words, without clause numbers ("Possession, no option and the last two conditions are met."): the checkpoint shows the case as one paragraph, so a list of steps with clause numbers is hard to read. Never re-solve the opening case, which is answered in the summary. Scope, history and definition lessons don't need one.
    - **Explain why.** Straight after the worked example (before the new case), add one `short_answer` checkpoint that asks the learner to explain the deciding step in one sentence, for example "Why did the option clause decide the ruling, even though possession took place?". The `model_answer` gives the reason with its clause.
    - **Fade later in the standard.** When a later lesson of the same standard applies the same core test again, don't repeat a full worked example: start straight from a half-done case (the first steps given, the rest for the learner), then the spot-the-error checkpoint. Learners who already know the steps don't need them walked through twice.

16. **Spot the error, right after the worked example.** A `scenario` checkpoint shows a short piece of flawed reasoning, such as a junior reviewer's note, with exactly one realistic error (a dropped condition, a rule applied too broadly, an exception taken as the rule). The options name possible errors, and the explanation gives the corrected reasoning with the clause.

17. **Open with recall, close with a hinge.**
    - From Lesson 2 on, the first checkpoint card after the overview is headed **Before you start**: 2–3 quick recall checkpoints (`true_false`, `fill_blank` or `short_answer`) on earlier lessons of this standard, or on a published standard it builds on. Never one that isn't published.
    - The last checkpoint before the summary is the **hinge**: one `mcq` or `scenario` on the core test. Each wrong option matches a real misconception, and the explanation says what each wrong pick shows.
    - In checkpoints, place the correct option in varied positions by hand: the app does not shuffle checkpoints.

18. **Length limits (pass 4 and the script check them).**
    - A lesson has about **2,200 words or fewer** of prose (the script counts text outside checkpoints, tables and diagrams; SS 1–3 lessons run 1,400–2,100), so it fits its `estimated_minutes`.
    - A content card has about **250 words or fewer**, tables and diagrams excluded. The script flags anything over 300. Split a longer card into two ideas.
    - At most **3 new terms** are introduced in one card.
    - At least **3 kinds of checkpoint** per lesson.

The full prompt for writing a new standard is in `docs/content/standards-prompt.md` (run it with `/new-standard NN` in Claude Code). Check a standard with `node scripts/check-content-quality.mjs content/ssNN-…`.
