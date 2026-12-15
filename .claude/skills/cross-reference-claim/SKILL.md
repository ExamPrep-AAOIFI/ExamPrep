---
name: cross-reference-claim
description: Checks each claim in StudyHub content against the clause of the attached AAOIFI standard it cites - and only that standard. Use after claim-extractor, as part of a Shari'ah review, when a student reports a possible error, or when asked "does the standard really say this?". Never uses outside sources.
---

# Cross-reference claim (StudyHub)

StudyHub has one source of truth: the AAOIFI standard the owner attaches as a
PDF. Not memory, not other apps, books, websites, other bodies' rules or
general fiqh knowledge. This skill checks each claim from `claim-extractor`
against that PDF.

*Rewritten for StudyHub from lyndonkl/claude (MIT); the original searched outside sources, which StudyHub forbids.*

## Before you start

- The PDF of the standard must be attached. **If it isn't, stop and say so.** Never check rulings from memory.
- For a claim about another standard, use that standard's PDF if attached; otherwise mark it "not checked: PDF not attached".

## For each claim

1. **Find the clause** it cites in the PDF. Note the page. If the content cites no clause, or the wrong one, search the standard for where it is really addressed.
2. **Compare**, and record one verdict:
   - **Supported**: the clause says this, with the same strength and conditions.
   - **Stronger / weaker / broader / narrower**: the claim changes the rule (e.g. "must" for "should", a dropped condition, an exception made the rule).
   - **Wrong clause**: the claim is right but cites the wrong clause.
   - **Not in the standard**: nothing in the standard (statement, appendices, definitions) supports it.
   - **Unclear in the standard**: the text itself is ambiguous. This is a Doubt: recommend leaving it out and logging it in `REVIEW.md`.
3. **Basis notes**: a verse, hadith, resolution or scholar named in a "Shari'ah basis" note must be cited in the standard's own basis section or appendix. If it isn't, the verdict is "Not in the standard".
4. **Wording**: if the claim follows the PDF's wording closely (a long run of the same words, or the same sentence shape), flag "close paraphrase". Report the location; never copy the AAOIFI text into the report beyond a few words.

## Output

| # | Claim (short) | Clause cited | Clause found (page) | Verdict | Note |
|---|---|---|---|---|---|

End with counts by verdict. Hand anything other than "Supported" to
`shariah-content-reviewer` for a severity and a fix.

## Rules

- Read only; don't edit content.
- AAOIFI's position only. Another body's view (Bank Negara Malaysia, its Shariah Advisory Council, IFSB, a national board) never supports or refutes a claim; at most it belongs in a labelled "In practice" card.
- Don't fill gaps with your own reasoning. If the standard doesn't say it, it isn't supported.
