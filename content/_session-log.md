# Content session log (never shown to students)

Session started 14 Dec 2026. Task: write SS 2, then SS 3, publish each.
Sources: the attached PDFs only (AAOIFI Shari'ah Standards, English, 2015 edition;
the same edition as SS 1). SS 2: book pp. 71–82. SS 3 (revised 2014): pp. 85–101.

## SS 2: Debit Card, Charge Card and Credit Card

Folder `content/ss02-debit-charge-and-credit-cards/`, branch `content/ss02-cards`.

PDF pages (book numbering): Preface p.71; Statement pp.72–76 (Scope 72; 2/1 72–73;
2/2 73–74; 2/3 74; 3 74–75; 4 75–76; 5 Date 76); Adoption p.77; Appendix A pp.78–79;
Appendix B pp.80–82. No Appendix C. No Arabic title in the PDF.

### Clause map (every clause once, AAOIFI order)

| Lesson | Clauses | Planned card headings |
| --- | --- | --- |
| 1 Debit cards and the standard | Preface, Section 1, Section 2 (intro), 2/1/1–2/1/5, Section 5, Adoption, App. A | Purpose of the standard; Scope: the three cards; How the standard is prepared and dated (deeper); Debit card: who gets one; Debit card: spending your own money; Debit card: charges to the cardholder; Debit card: issuing fee and merchant commission; In practice; Summary table and Shari'ah basis |
| 2 Charge cards and credit cards | 2/2/1–2/2/7, 2/3/1–2/3/4 | Charge card: credit for a set period; Charge card: no revolving credit; Charge card: late payment; Charge card: who pays the commission; Charge card: the issuer's two direct relationships; Credit card: revolving credit; Credit card: the free period and interest; Credit card: features shared with the charge card; Comparing the three cards; In practice; Summary table and Shari'ah basis |
| 3 Shari'ah rulings on the three cards | 3/1, 3/2/1–3/2/3, 3/3; App. B 1–3, 9 | Ruling on the debit card; Ruling on the charge card; Charge card condition 1: no interest on late payment; Charge card condition 2: a security deposit must be invested; Charge card condition 3: no prohibited use; Ruling on the credit card; In practice; Summary table and Shari'ah basis |
| 4 General provisions | 4/1/1–4/1/2, 4/2, 4/3, 4/4, 4/5/1–4/5/2, 4/6/1–4/6/2; App. B 4–8 | Joining international card organisations; Fees paid to card organisations; Commission from merchants; Fees charged to the cardholder; Buying gold, silver and currency with a card; Cash withdrawal; Cash withdrawal fees; Privileges that are not allowed; Privileges that are allowed; In practice; Summary table and Shari'ah basis |

### Progress

- [ ] Lesson 1 – [ ] Lesson 2 – [ ] Lesson 3 – [ ] Lesson 4
- [ ] key-points, terms, standard.yaml + contents, REVIEW.md
- [ ] PR, preview build, publish, merge

### Check log

(filled in as each pass is done)

## SS 3: Procrastinating Debtor

Not started. Map to be added before writing.

## Open questions for the owner

1. Terms are read per standard (`getAllTerms` only reads the standard's own
   terms.yaml), so a shared term such as Qarḍ that lives in SS 1's file does not
   show in SS 2's Terms tab or get underlined in SS 2 lessons, even with SS02 in
   its `appears_in`. Following the rule (no duplicates), SS 2's file has only new
   terms and SS 1's shared cards got an `appears_in` entry. Should the loader also
   pick up other standards' cards whose `appears_in` names this standard?
