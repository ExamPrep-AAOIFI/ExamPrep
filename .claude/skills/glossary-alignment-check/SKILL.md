---
name: glossary-alignment-check
description: Checks that StudyHub uses every term the same way across all standards - lessons, key points, questions and term cards agree with the term's card, its spelling and its meaning. Use after writing a standard, before the step 2 rewrite of SS 1-3, when terms.yaml or content/expressions.yaml changes, or when a learner says two lessons seem to define a word differently. Complements islamic-finance-terminology, which governs how cards are created.
---

# Glossary alignment check (StudyHub)

`islamic-finance-terminology` decides how a term card is made. This skill
checks that the **content uses it the way the card says**, everywhere. If a
lesson in SS 18 uses "possession" more loosely than the card from SS 1, the
learner gets two meanings for one word.

*Rewritten for StudyHub from lyndonkl/claude (MIT); the original was for essay drafts.*

## Sources

- Term cards: `content/ss*/terms.yaml`. Expressions: `content/expressions.yaml`.
- Lessons, `key-points.md` and `questions/*.yaml` of every standard.
- The transliteration convention in `content/README.md`.
- Nothing outside the repository.

## Checks

1. **One concept, one card.** No two cards (in any standard) for the same concept under different names or spellings (qabḍ / qabd; Istisna / Istisna'a). Near pairs (qabḍ and qabḍ ḥukmī) are linked in `related`.
2. **Same name in the text.** Lessons use the card's exact English name, so the app underlines it. Flag synonyms that dodge the underline ("taking delivery" where the card is "Possession (qabḍ)").
3. **Same meaning in use.** Read every sentence that uses the term: does it fit the card's `meaning`? Flag a use that is broader, narrower or different (e.g. "Institution" used for any bank when the card limits it). Never change the card's meaning beyond what the standard says to make it fit; flag it instead.
4. **First use introduced.** In each lesson, the first use of an Islamic finance term gives the English, then transliteration and Arabic in brackets (writing rule 2), before any example or question uses it.
5. **Spelling.** Transliterations follow the convention (ʿ for ʿayn, ' for hamzah, ā ī ū, ṣ ḍ ṭ ẓ ḥ). Arabic is written one way per term. List new Arabic forms for a human check, because the PDFs have no Arabic.
6. **Search words.** No `search:` word is a common word with other meanings (risk, interest, debt, due); no word is both a term's and an expression's search word.
7. **`appears_in` is complete.** Every standard that uses the term in a lesson is listed in its card's `appears_in`.

## Output

| Term (card id) | File · location | Check (1–7) | Problem | Suggested fix |
|---|---|---|---|---|

Then counts by check. Never rename or remove a published `id`: students' word
banks and progress are saved by it. Changes to a published standard's files
wait for the owner's approval.
