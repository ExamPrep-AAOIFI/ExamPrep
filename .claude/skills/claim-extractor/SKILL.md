---
name: claim-extractor
description: Lists every checkable claim in StudyHub study content - rulings, conditions, exceptions, strength words, numbers, dates, example verdicts and question answers - each with its location and the AAOIFI clause it cites. Use as the first step of a Shari'ah review (with cross-reference-claim and shariah-content-reviewer), after writing or editing a lesson, key points, term cards or questions, or when a student reports a possible error.
---

# Claim extractor (StudyHub)

A review is only as good as its list. If a claim isn't on the list, nobody
checks it, and a wrong "may" reaches every learner. This skill turns a
lesson, key points, term cards or a question bank into a numbered list of
claims that can each be checked against the standard.

*Rewritten for StudyHub from lyndonkl/claude (MIT); the original was for essay drafts.*

## What counts as a claim

Anything a learner could learn as a fact about the standard:

1. **Ruling**: permitted, prohibited, valid, void, voidable, disliked, binding, not binding.
2. **Condition or limit**: "only if…", "provided that…", "as long as…".
3. **Exception**: "except…", "unless…", "even when…".
4. **Strength word**: must, should, may, may not, never, always, only.
5. **Scope**: what the standard covers or leaves out; who it applies to.
6. **Number, date or period**: amounts, percentages, time limits, issue dates.
7. **Reason or basis**: a "Why?" or "Shari'ah basis" statement, and what source it names.
8. **Example verdict**: a `[!valid]`, `[!invalid]` or worked example's conclusion.
9. **Question answer**: the correct option, true/false answer, each option's `why`, the explanation.
10. **Term meaning**: a term card's `meaning`, `example` and `non_example`.
11. **Cross-reference**: anything said about another standard ("covered by SS 7").

Skip: navigation ("Lesson 3 explains…"), exam focus lists, encouragement, and
practice notes clearly labelled as not AAOIFI (check those only for the label).

## How to extract

1. Go card by card (lessons), section by section (`key-points.md`), card by card (`terms.yaml`) and question by question (`questions/*.yaml`).
2. Split compound sentences: "Possession may be actual or constructive, but it must happen before parting" is two claims.
3. Keep each claim's own wording short; never paste AAOIFI text into the list.
4. Record the clause the content cites. If it cites none, write **"no clause"**: that is already a finding.
5. Note any strength word in the claim, so the reviewer can compare it word for word.

## Output

A table, numbered in reading order:

| # | Location (file · card heading or question id) | Claim (short) | Kind (1–11) | Strength word | Clause cited |
|---|---|---|---|---|---|

End with counts: claims by kind, and how many have no clause. Hand the table to
`cross-reference-claim`.

## Rules

- The source is the content under review. Don't judge claims here; just list them completely.
- Never add claims the content doesn't make.
- Never use outside sources.
