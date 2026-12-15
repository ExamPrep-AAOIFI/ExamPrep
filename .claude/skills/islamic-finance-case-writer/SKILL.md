---
name: islamic-finance-case-writer
description: Writes realistic Islamic finance scenarios for StudyHub - lesson case studies, examples, checkpoint and scenario questions, mock questions, and the big multi-standard cases for the case-study bank and the study group's meetings. Use whenever a lesson, question or session needs a real-world situation with banks, takaful operators, money changers, companies or students, in USD and RM.
---

# Islamic finance case writer

A good case makes a ruling stick because the learner can see it happen at a
bank counter or in a contract. A bad case teaches the wrong ruling or needs
knowledge the learner doesn't have yet.

## Rules for every case

1. **One clause, one point.** Each lesson case or example tests a rule from a
   named clause (`*SS 1, clause 2/1/1*`). A case-bank case may combine several
   standards, but every issue in it maps to a specific clause of a
   **published** standard.
2. **Concrete and step by step.** Who does what, with which amount, on which
   date: "Today: … In three months: …". State every figure the answer needs,
   including exchange rates ("RM 4.70 for each USD 1"). Never use live rates.
3. **USD and RM.** Malaysian settings first (money changers, Islamic banks,
   takaful operators, corporates, students), with some international ones for
   international learners.
4. **Invented names only.** Fictional people and institutions, named so
   they read as fictional ("Bank A", "Aisyah, a treasury officer at Bank A");
   if you invent a brand-like name, search first that no real institution
   uses it. Never place a real bank,
   company or person in a case, above all one where something goes wrong.
   Real regulators (Bank Negara Malaysia) may be named only for their real,
   factual role.
5. **No later knowledge.** If a case uses a contract from a later standard,
   explain it in one sentence and say where it is studied fully
   (`aaoifi-standards-map`), or use an ordinary sale or loan instead.
6. **Balanced outcomes.** Across a lesson, mix cases that are permissible,
   impermissible, and permissible only with a condition, so learners judge
   instead of guessing "not allowed".
7. **Realistic, not sensational.** Ordinary transactions and honest mistakes,
   the kind a junior banker or a student really meets.
8. **The answer is the standard's.** Give the ruling, the reasoning and the
   clause. Then run `shariah-content-reviewer` on the case and its answer.

## Formats

- **Lesson case:** `## Case study` card at the start; repeated with its answer
  in the summary card (writing rule 8 in content/README.md).
- **Scenario question:** the case in two to four sentences, four options, one
  correct, each option's `why` citing the clause.
- **Big case (case bank, study group):**
  1. The facts, half a page to a page, with a timeline and figures.
  2. Three to five questions that need judgement, not recall.
  3. A model answer with the clause for each point.
  4. A rubric (use `criterion-referenced-rubric-generator`): issues spotted,
     correct ruling, clause cited, reasoning, own words.
  5. A judge's note: common wrong answers and how to guide the group
     (use `socratic-questioning-sequence-generator`).
