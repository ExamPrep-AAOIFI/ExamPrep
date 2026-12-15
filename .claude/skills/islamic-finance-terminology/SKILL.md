---
name: islamic-finance-terminology
description: Keeps Islamic finance and conventional finance terms consistent across all StudyHub standards - one card per term, the same English name, transliteration and Arabic everywhere. Use when writing or editing terms.yaml or content/expressions.yaml, introducing a term in a lesson, deciding whether a word is a term or an expression, spelling a transliteration (qabd, 'urf, riba, gharar...), or checking terminology across standards.
---

# Islamic finance terminology

Learners meet the same idea in many standards. If "possession" is qabḍ in one
standard and "taking delivery" with a different card in another, they think
these are two concepts. One concept, one card, one spelling.

## The sources

- Term cards: `content/ss*/terms.yaml` (all standards, published or not).
  Each card: `id`, `term`, `search`, `arabic`, `category`, `meaning`,
  `example`, `non_example`, `appears_in`, `related`.
- Expressions (jargon and academic words, not terms): `content/expressions.yaml`.
- The rules: `content/README.md` → "Terms" and "Writing rules" (rules 1, 2, 3,
  11), and `docs/content/standards-prompt.md` §4.8 and §4.10. Follow them; this
  skill adds the checks below.

## Before creating a term card

1. Search every `terms.yaml` for the concept: by `id`, by English name, by
   transliteration (with and without diacritics), and by Arabic.
2. If it exists anywhere, **don't create a second card**: add the new standard
   and clause to the existing card's `appears_in`.
3. If a close term exists (qabḍ vs qabḍ ḥukmī), create the new card and link
   both through `related`.

## Naming and spelling

- `term:` is English first, then the transliteration in brackets for Islamic
  finance terms: `"Possession (qabḍ)"`. Conventional terms are English only.
- Reuse the transliteration already in the repo, diacritics included (ṣ ḍ ḥ ṭ ẓ,
  ā ī ū, ' for ʿayn and hamzah as SS 1 does). Never introduce a second spelling
  of the same word.
- Contract names follow `content/catalogue.yaml` titles (Murabahah, Mudarabah,
  Musharakah, Istisna'a, Ijarah, Salam, Tawarruq).
- `arabic:` in Arabic script, the standard's own wording where it gives one.
- `meaning:` in our own words, one or two sentences, general, never a ruling
  beyond what the standard says. `example:` and `non_example:` concrete, in USD
  or RM.

## Term or expression?

- **Term**: a concept of Islamic or conventional finance that the standards
  use (possession, set-off, forward contract, Institution). Always underlined.
- **Expression**: everyday professional or academic wording a non-native
  reader may not know ("falls due", "treasury desk"). Has the Understood button.
- Never both. The tests fail if an expression's search word is a term's.

## Consistency check (run after every new standard)

1. List all term ids and names across `content/ss*/terms.yaml`; flag duplicate
   or near-duplicate concepts.
2. Flag one word spelt two ways (riba / ribā, Istisna / Istisna'a).
3. Flag `search:` words that are common words with other meanings (risk,
   interest, debt, due…), per writing rule 11.
4. In lessons, flag a term used before it is introduced, or introduced without
   its transliteration and Arabic on first use.
Report the findings as a table (term, files, problem, suggested fix). Never
rename or remove a published `id`: students' progress is saved by it.
