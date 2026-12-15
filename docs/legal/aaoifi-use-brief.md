# How StudyHub uses the AAOIFI Shari'ah Standards: brief for a Malaysian lawyer

> **First view, not legal advice.**
> RESEARCH NOTES. NOT LEGAL ADVICE. REVIEW WITH A LICENSED ADVOCATE AND SOLICITOR IN MALAYSIA BEFORE ACTING.
>
> Prepared from the StudyHub repository for the owner, to take to a qualified Malaysian lawyer for an early review. It is a triage of the questions, not a finding that StudyHub does or does not infringe anyone's rights. The decision belongs to the owner, on a lawyer's advice.

> **⚠️ Reviewer note**
> - **Sources:** no legal research tool was connected. Statutory references below come from general knowledge and are tagged `[verify]`. Please check each against the current text of the Copyright Act 1987 and its amendments.
> - **Read:** the StudyHub content method (`docs/content/standards-prompt.md`, `content/README.md`), the new SS 1 content, the app's disclaimer (`lib/legal.ts`) and the owner's description of AAOIFI's stated terms. **We have not read AAOIFI's licence terms themselves**, only the owner's summary of the standards site.
> - **Flagged for your judgment:** items marked `[review]`.
> - **Before relying:** read AAOIFI's current terms of use for the standards (website and the PDF's own copyright page). Then answer the questions in section 7.

---

## 1. What StudyHub is

- StudyHub is a free study web app for the AAOIFI Shari'ah Standards, built for people preparing for AAOIFI's CPSS exam and for anyone learning Islamic finance.
- It is built and run by a small team of university students in Malaysia. It is independent and says so on every relevant page: "not affiliated with, endorsed by, or approved by AAOIFI", and "the official AAOIFI text prevails" (`lib/legal.ts`).
- Today a small study group uses it. The plan is to cover all 61 standards and to open the app to the public.
- Lessons, quizzes and flashcards are delivered as web pages. Learners do not get, and the app does not host, the standards themselves.

## 2. How our method uses each standard

Our written method for every standard (`docs/content/standards-prompt.md`, `content/README.md`) sets these rules:

| What we do | How |
| --- | --- |
| **Own words only** | Every lesson, question, key point and term card is written by us. AAOIFI's sentences are never copied. Writers explain each rule in plain English with our own examples, cases and worked examples (Malaysian names, ringgit amounts, bank products). |
| **Clause references** | Each rule we teach carries its clause number (for example "SS 1, clause 2/9/1"), so a learner can find the source in AAOIFI's own text. |
| **Lessons follow the standard's order** | Lessons go through a standard in its own order (scope, rules, date, adoption, appendices), so learners can read them side by side with the standard. `[review]` See section 5: following the order and grouping closely is a question in its own right. |
| **A contents list per standard** | Each standard's page has a "Contents" tab that lists its parts **with our own short labels** (for example "Both amounts received before the parties part"), the clause number and a link to our lesson. AAOIFI's headings are not reproduced. |
| **Key points** | A one-page summary per standard, in our own short sentences, with clause numbers. |
| **Term cards** | Short definitions of Islamic finance terms in our own words, with our own examples. |
| **Arabic terms** | Technical terms are given in English first, then transliteration and Arabic (for example "Custom ('urf, عرف)"). These are standard fiqh vocabulary, not AAOIFI's own creations. |
| **Short quotes only for exact terms** | A quote of a few words is allowed only where the exact term matters (for example a defined phrase). Hadith and other sources that AAOIFI quotes in its appendices are paraphrased, not copied from AAOIFI's translation. |
| **No PDF in the repository** | The standards' PDF is used only on the writer's machine for checking. It is never committed, uploaded to the app or stored with the content. Text extracted for checking is kept outside the repository and deleted after use. |
| **Automatic overlap check** | Before a standard is published, a script compares our content with the standard's text and fails if any sentence shares 8 or more words in a row with it (`scripts/check-content-quality.mjs --pdf-text`). |
| **Independent accuracy review** | A separate reviewer checks each standard against the PDF before it goes live; the review sheet and every lesson cite clause numbers, not AAOIFI text. |

## 3. Evidence from the new SS 1

SS 1 (Trading in Currencies) was rewritten in December 2026 under this method. Its English text is about 4,600 words (book pp. 47–66). StudyHub's SS 1 content is about 53,000 words: 6 lessons, 162 quiz questions, 16 mock-exam questions, key points, term cards and a contents list.

**Overlap check results (counts only):**

| Check | Before the rewrite | After the rewrite |
| --- | --- | --- |
| The method's own check (lesson prose and key points; 8 or more words in a row shared with the standard) | 4 sentences | **0** |
| A wider check we ran for this brief (every SS 1 file, including questions, answer explanations, term cards and the contents list; 8 or more words in a row) | 38 lines | **11 lines** |
| Of those, lines where the shared run is only the **name of a cited source** (for example the full title of a numbered International Islamic Fiqh Academy resolution) | 10 | **11** |
| Lines sharing 8+ words of AAOIFI's **own wording** (not a source name) | 28 | **0** |

The remaining matches are bibliographic: we name the resolution or seminar that AAOIFI cites, with its number, so a learner can look it up. `[review]` Please confirm that naming cited sources this way raises no concern.

Shorter runs (around 6 words) still match in places. They are mostly technical names for things the standard rules on, such as "back-to-back interest-free loans" or "the rate on the day of payment". We keep these because they are the field's ordinary vocabulary and learners must recognise them in the exam.

**A sample, beside a description of what the clause covers (not a copy of it):**

| What the clause covers (our description) | Our lesson wording (SS 1, Lesson 5) |
| --- | --- |
| Clause 2/9/1 gives, in one sentence each, the ruling on a binding promise to buy and sell currencies made by both parties, and on one made by a single party. It notes that the first is not allowed even when its purpose is hedging. Appendix B gives two short reasons for the first ruling. | "**Both bound:** neither can walk away. The rate, the amount and the date are fixed for both. … **Only one bound:** the other party is still free. No exchange exists yet. If they choose to go ahead, the real exchange is made later, on the spot, hand to hand." The same lesson then works through our own case ("Bank V's 'FX Shield'") step by step, and asks the learner to apply the rule to new cases. |

## 4. The licence question

- The owner reports that AAOIFI's standards site says the standards are **free for non-commercial use**, and that **any other use needs a licence** from AAOIFI. We have not yet read the exact wording, scope or governing law of those terms. `[review]`
- The owner has written to AAOIFI to ask about StudyHub. **AAOIFI has not replied.**
- StudyHub is free today. We would like to know, in general terms, **what would change if StudyHub were ever used commercially**: which acts would then need AAOIFI's permission, if any, given that we do not copy or distribute the standards' text.

## 5. Questions a lawyer should look at (triage, not a finding)

The right at issue is **copyright** in the AAOIFI standards (AAOIFI is based in Bahrain; StudyHub and its team are in Malaysia; learners are in several countries). StudyHub is the party whose use is being looked at. A short note on **AAOIFI's name** is at the end.

| Factor | What we see | Which way it may cut |
| --- | --- | --- |
| **Ideas and rulings vs expression** | Malaysian copyright protects the expression of a work, not ideas, procedures or methods (Copyright Act 1987, s. 7(2A) `[verify]`). The Shari'ah rulings themselves (what is allowed and what is not) are arguably ideas or rules, often from classical fiqh that AAOIFI did not create. We teach the rulings in our own expression. | Toward StudyHub, if the lawyer agrees that rulings are not protected expression. |
| **Structure, order and selection** | Our lessons follow each standard's order and our contents list mirrors its parts (with our own labels). A standard's arrangement and selection could be argued to be part of its protected expression. | Mixed. `[review]` This is the point we most want checked. |
| **Short phrases and terms of art** | Some short technical phrases (around 6 words) match, because they are the field's vocabulary. No sentence of AAOIFI's own wording of 8+ words remains. | Toward StudyHub, subject to the lawyer's view of how short is short enough. |
| **Clause numbers** | Each rule cites its clause number. Numbers alone are references, not expression. | Toward StudyHub. |
| **Purpose and fair dealing** | Malaysian fair dealing covers purposes such as research, private study, criticism and review, with acknowledgement, and weighs factors including whether a use is commercial or non-profit educational, the amount used, and the effect on the market for the work (s. 13(2)(a) and the factors added by the 2012 amendments `[verify]`). StudyHub is educational and free today. | Toward StudyHub today. `[review]` May change if use became commercial. |
| **Effect on AAOIFI's market** | StudyHub does not supply the standards and sends learners to AAOIFI's text ("the official AAOIFI text prevails"). Learners still need the standards. | Toward StudyHub, but `[review]`: a full course on every standard could be argued to compete with AAOIFI's own training or exam materials. |
| **AAOIFI's own terms** | AAOIFI's stated terms permit non-commercial use and require a licence for other use. Whether those terms bind StudyHub depends on how and where the team obtained the standards (for example a click-through on download) and on what the terms cover: the documents themselves, or any use of their content. | Mixed. Needs the actual terms. |
| **Cross-border** | AAOIFI is in Bahrain; StudyHub's learners are in Malaysia and abroad. Malaysia protects foreign works under its international obligations (`[verify]`: the regulations applying the Act to works of other countries). | Neutral; the lawyer should say which law governs. |
| **AAOIFI's name** | We use "AAOIFI", "Shari'ah Standards" and "CPSS" to say what the app teaches, with a clear "not affiliated" disclaimer. We do not use AAOIFI's logo. | Toward StudyHub as descriptive use, subject to any registered marks. `[review]` |

**Conclusion:** this triage does not conclude. The factors that may favour StudyHub are: own-words expression, no copying of the text, clause numbers as references, a free educational purpose, and sending learners to the official text. The factors that need a lawyer's view are: how closely we follow each standard's structure and order, AAOIFI's own terms of use, and what would change with any commercial use.

**First-view risk rating** (using the severity × likelihood framework; a starting point for discussion, not a measurement):

| Risk | Severity | Likelihood | Level |
| --- | --- | --- | --- |
| AAOIFI objects to StudyHub's use as it is today (free, own words, no text) | 3 Moderate: we might have to change or take down content | 2 Unlikely | **YELLOW (6)** |
| A copyright claim succeeds on structure, order or selection | 3 Moderate | 2 Unlikely `[review]` | **YELLOW (6)** |
| StudyHub is used commercially without AAOIFI's permission and AAOIFI's terms are read to require a licence | 4 High | 3 Possible | **ORANGE (12)** |

## 6. Options, with trade-offs (a first view, not a decision)

| Option | What it would mean | For | Against |
| --- | --- | --- | --- |
| **A. Keep the current method and keep asking AAOIFI** | Carry on as now (free, own words, no text, overlap check), keep a record of every contact with AAOIFI, and review again before any change in how StudyHub is used. | No cost; the method already keeps well clear of AAOIFI's wording. | Leaves the licence question open; depends on a reply that has not come. |
| **B. Seek a licence or written permission from AAOIFI** | Ask for a licence or a letter covering an educational app built on the standards, in our own words. | Removes the main uncertainty; could allow closer links (for example to AAOIFI's own text) and may build goodwill. | AAOIFI has not replied; terms and cost are unknown; a licence may bring conditions on content or branding. |
| **C. Change how closely lessons follow each standard** | Teach by topic rather than the standard's own order; drop or loosen the per-standard contents list; group rules from several standards together. | Weakens any argument based on structure or selection. | Harder to study side by side with the standard, which is what CPSS candidates need; large rewrite of existing standards. |
| **D. Add a lawyer-approved notice** | A short notice on each standard page, settled with the lawyer, on what StudyHub is and is not. | Cheap; clarifies our position. | Does not by itself answer the licence question. |

These options can be combined (for example A with D now, B in parallel). The owner decides after the lawyer's advice.

## 7. Questions for the lawyer

1. Under Malaysian law, does teaching the rulings of a published standard in our own words, with clause numbers, need the standard owner's permission? Does the answer change if lessons follow the standard's order and a contents list mirrors its parts with our own labels?
2. How do AAOIFI's stated terms ("free for non-commercial use; other use needs a licence") apply to a study app that does not copy or distribute the standards? Do those terms reach the **content** of the standards, or only copying and distributing the **documents**? Which law governs them?
3. In general terms, what would change if StudyHub were ever used commercially? Which of our current practices would then need AAOIFI's permission, if any?
4. Are short technical phrases (around 6 words, such as "back-to-back interest-free loans") and the full names of cited fatwa and resolutions safe to use as they are?
5. Is our use of "AAOIFI", "Shari'ah Standards" and "CPSS" to describe what we teach, with the "not affiliated" disclaimer, acceptable? Should we check for registered marks?
6. Given that AAOIFI has not replied, how should we record our attempts to contact them, and is there a better route to ask (for example a formal letter)?
7. Learners use StudyHub from several countries. Does any foreign law (for example Bahrain's, as AAOIFI's home) need a separate look?

## What a qualified Malaysian lawyer should check

- The current text of the Copyright Act 1987 (especially s. 7(2A), s. 13(2)(a) and the fair-dealing factors) and any case law on educational summaries of published works. `[verify]`
- AAOIFI's actual terms of use for the standards (website, download page and the PDF's copyright notice), and whether they bind StudyHub.
- Whether following a standard's structure and order, and a contents list with our own labels, is a risk under Malaysian law.
- Any trade marks AAOIFI holds in Malaysia for "AAOIFI" or "CPSS".
- The choice among the options in section 6.
