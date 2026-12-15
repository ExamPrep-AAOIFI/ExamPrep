---
id: SS01-L5
standard: SS01
order: 5
title: Promises, parallel deals and guarantees
covers: ["2/9", "2/9/1", "2/9/2", "2/9/3"]
status: published
estimated_minutes: 20
goals:
  - Distinguish a unilateral promise from a bilateral promise, state their rulings and explain why they differ
  - Explain why parallel purchase and sale of currencies is not permissible
  - Apply the rule on guarantees against currency risk between partners
---

<!-- card: overview -->

> [!link]
> This lesson connects to **Lesson 2: Forwards and hedging**. A binding promise from both parties to exchange currencies in the future works like a forward contract, and is treated the same way.

> [!exam] Exam focus
> Expect questions on: the difference between a **binding bilateral promise** (prohibited, even for hedging) and a **unilateral promise** (permitted, even if binding) in clause 2/9/1; the **three defects** of parallel purchase and sale in clause 2/9/2; and who may and may not **guarantee currency risk** in a Musharakah or Mudarabah (clause 2/9/3).

<!-- card: case -->

## Case study

> [!case] The importer's two options
> An importer wants certainty about the cost of USD it must pay next quarter. Its Islamic bank offers two options:
>
> - **Option 1:** the importer and the bank both sign **binding promises**: in three months the importer will buy, and the bank will sell, USD 100,000 at RM 4.70.
> - **Option 2:** only the bank gives a **binding promise** to sell USD 100,000 at RM 4.70 if the importer asks within three months; the exchange itself would then be made immediately.
>
> **Question:** Which option, if either, is permissible under SS 1?

<!-- card: content -->

## Unilateral and bilateral promises

*SS 1, clause 2/9*

> [!plain] Unilateral promise (wa'd, وعد)
> A promise from one party only. For example, the bank promises to sell USD later; the customer promises nothing.

> [!plain] Bilateral promise (muwā'adah, مواعدة)
> Promises from both parties to each other. For example, the bank promises to sell and the customer promises to buy.

> [!plain] Binding (mulzim, ملزم)
> A promise that must be kept and can be enforced.

A promise is not yet a contract. It is a statement about the future: "I will sell", "I will buy". The question SS 1 answers is: **when does a promise about a future exchange become, in effect, the exchange itself?**

<!-- card: content -->

## The ruling on promises

*SS 1, clause 2/9/1*

- A **bilateral promise** to buy and sell currencies is **prohibited if it is binding**, even when the purpose is to hedge against a currency falling.
- A **unilateral promise** is **permitted, even if it is binding**.

| | Promise from one party | Promises from both parties |
| --- | --- | --- |
| Not binding | Permitted | Permitted |
| Binding | Permitted | **Prohibited** |

**Why the difference?** Think about what each party can do tomorrow:

- **Both bound:** neither can withdraw. The rate, the amount and the date are fixed for both. That is exactly a contract made today with delivery later: a forward.
- **Only one bound:** the other party is still free. No exchange exists yet. If they choose to go ahead, the real exchange is made later, immediately, hand to hand.

> [!valid]
> The bank alone promises: "If you ask within three months, we will sell you USD 100,000 at RM 4.70." The customer has promised nothing. When she asks, both amounts are exchanged at once.

> [!invalid]
> The bank promises to sell and the customer promises to buy USD 100,000 at RM 4.70 in three months, and both promises are binding.

<!-- card: checkpoint -->

```checkpoint
question: "Which of the following is permissible under SS 1?"
options:
  - text: "The bank and the customer both sign binding promises to exchange USD for RM in three months at today's rate"
    correct: false
  - text: "Only the bank gives a binding promise to sell USD if the customer asks, with the exchange then made immediately"
    correct: true
  - text: "A binding bilateral promise, provided it is used only for hedging"
    correct: false
  - text: "A forward contract signed by both parties"
    correct: false
explanation: "Clause 2/9/1 prohibits a binding bilateral promise, even for hedging, and permits a unilateral promise even if binding. Forwards are prohibited by clause 2/2."
```

<!-- card: checkpoint -->

```checkpoint
question: "True or false: a bilateral promise to exchange currencies is permitted as long as neither promise is binding."
options:
  - text: "True"
    correct: true
  - text: "False"
    correct: false
explanation: "Clause 2/9/1 prohibits a bilateral promise only when it is binding. Non-binding promises from both sides leave each party free, so no deferred exchange exists."
```

<!-- card: content -->

## Parallel purchase and sale of currencies

*SS 1, clause 2/9/2*

> [!plain] Parallel purchase and sale
> Two currency deals arranged together as one package, such as a bank buying USD from a customer today and, as part of the same arrangement, selling USD back to that customer later.

Parallel purchase and sale of currencies is **not permitted**, because it always has **at least one** of these defects:

| Defect | What it means | Why it is a problem |
| --- | --- | --- |
| **(a) No delivery** | The currencies are not actually handed over and received | The deal becomes a deferred sale of currency |
| **(b) A linking condition** | One exchange is made **conditional on another** | The second exchange is locked in today for a later date |
| **(c) A binding bilateral promise** | Both parties are bound to the future exchange | Prohibited under clause 2/9/1 |

**The common thread:** every version locks in a future exchange today. Whatever the product is called, and however it is presented, it does what a forward does.

> [!invalid]
> A bank tells a customer: "We will buy your USD 50,000 today **on condition** that you buy it back from us in six months at RM 4.75." One exchange depends on the other.

> [!valid]
> A customer sells USD 50,000 to the bank today, with both amounts exchanged at once, and nothing is agreed about the future. Six months later she decides to buy USD again, and makes a new spot exchange at that day's rate.

<!-- card: content -->

## Guarantees against currency risk between partners

*SS 1, clause 2/9/3*

> [!plain] Musharakah (مشاركة) and Mudarabah (مضاربة)
> Two forms of partnership. In Musharakah, partners contribute capital and share profit and loss (SS 12). In Mudarabah, one party provides capital and the other manages it for an agreed share of profit (SS 13).

> [!plain] Guarantee (ḍamān, ضمان)
> A commitment to cover someone else's loss.

- A partner in a Musharakah or Mudarabah **may not guarantee the other partner** against losses from currency movements.
- A **third party** may **voluntarily** give such a guarantee, **as long as it is not written into the partnership contract**.

**Why can't a partner guarantee?** A partnership means sharing risk. If one partner promises to cover the other's currency losses, the other partner keeps the profit but carries no risk, which turns the investment into something close to a guaranteed loan. That conflicts with the nature of partnership (see SS 12 and SS 13).

**Why can a third party?** An outsider who volunteers is giving a gift, not changing the partnership's terms. Keeping the guarantee out of the contract makes sure the partnership itself still shares risk properly.

> [!invalid]
> The managing partner in a Mudarabah signs a clause promising to cover the investor's loss if the US dollar falls against the ringgit.

> [!valid]
> An unrelated company volunteers to cover currency losses for the partnership, and the partnership contract does not mention it.

<!-- card: checkpoint -->

```checkpoint
question: "Which of these is NOT one of the defects listed for parallel purchase and sale of currencies?"
options:
  - text: "No delivery of the two currencies, so the contract becomes a deferred sale"
    correct: false
  - text: "One currency exchange made conditional on another"
    correct: false
  - text: "A binding bilateral promise"
    correct: false
  - text: "An exchange rate above the market rate"
    correct: true
explanation: "Clause 2/9/2 lists three defects: no delivery (a), a linking condition (b), and a binding bilateral promise (c). The rate level is not among them."
```

<!-- card: checkpoint -->

```checkpoint
question: "An investment fund is run as a Mudarabah. Who may cover the investors against currency losses?"
options:
  - text: "The fund manager, if the clause is in the Mudarabah contract"
    correct: false
  - text: "The fund manager, if the clause is in a side letter"
    correct: false
  - text: "An unrelated third party, voluntarily, with nothing stated in the contract"
    correct: true
  - text: "No one, under any circumstances"
    correct: false
explanation: "Clause 2/9/3: a partner may not guarantee the other against currency risk; a third party may, voluntarily, if the guarantee is not stated in the contract."
```

<!-- card: content -->

## In practice: promises and guarantees in bank products

*SS 1, clause 2/9*

| Product idea | Structure | Ruling |
| --- | --- | --- |
| "Rate lock" for importers | Bank alone promises a rate; customer free to use it or not; exchange made immediately when used | Permitted (2/9/1) |
| "Two-way rate agreement" | Bank and customer both bound to exchange later | Prohibited (2/9/1) |
| "Buy now, sell back later" package | Second exchange conditional on the first | Prohibited (2/9/2) |
| Investment account with "currency protection" by the bank as manager | Partner guaranteeing partner | Prohibited (2/9/3) |
| Currency cover volunteered by an unrelated party, outside the contract | Voluntary third-party guarantee | Permitted (2/9/3) |

> [!example] What Shari'ah reviewers look for
> In a "rate lock" product, reviewers check that only the bank is bound, that nothing in the documents binds the customer to buy, and that the exchange itself happens immediately when the customer uses the promise.

> [!link] Related standards
> - **SS 49** (Unilateral and Bilateral Promise): the general rules on promises.
> - **SS 5** (Guarantees): the general rules on guarantees.
> - **SS 12** (Sharikah) and **SS 13** (Mudarabah): partnership and risk sharing.

<!-- card: content -->

## Summary table and Shari'ah basis

| Situation | Allowed? | Clause |
| --- | --- | --- |
| Binding promise from both parties to exchange currencies | No, even for hedging | SS 1, clause 2/9/1 |
| Binding promise from one party only | Yes | SS 1, clause 2/9/1 |
| Parallel purchase and sale of currencies | No | SS 1, clause 2/9/2 |
| One currency exchange conditional on another | No | SS 1, clause 2/9/2 (b) |
| Partner guaranteeing a partner against currency risk | No | SS 1, clause 2/9/3 |
| Third party volunteering a guarantee not stated in the contract | Yes | SS 1, clause 2/9/3 |

> [!basis]
> **Bilateral promises.** Most jurists hold that a binding bilateral promise in currency exchange is prohibited, because binding promises from both parties are **the same as a contract**, and because possession does not follow at once, since the parties do not intend to receive anything at that time (SS 1, Appendix B).

> [!basis]
> **Unilateral promises.** Financial institutions usually treat promises as binding even when they formally are not. A promise from one party only, as opposed to both, is permitted in currency exchange even if binding (SS 1, Appendix B).

> [!basis]
> **Partner guarantees.** **Al Baraka Seminar No. 9 (9/5)** confirmed that one party in a Mudarabah or Musharakah may not guarantee the other against currency risk (SS 1, Appendix B).

<!-- card: summary -->

## Case study resolved, and summary

> [!case] The importer's two options: the case again
> An importer wants certainty about the cost of USD it must pay next quarter. Its Islamic bank offers two options:
>
> - **Option 1:** the importer and the bank both sign **binding promises**: in three months the importer will buy, and the bank will sell, USD 100,000 at RM 4.70.
> - **Option 2:** only the bank gives a **binding promise** to sell USD 100,000 at RM 4.70 if the importer asks within three months; the exchange itself would then be made immediately.
>
> **Question:** Which option, if either, is permissible under SS 1?

> [!case] The answer
> **Option 1 is prohibited:** both parties give binding promises, which amounts to a forward (clause 2/9/1). **Option 2 is permitted:** only the bank is bound, and the exchange itself is made immediately when the importer asks.

> [!mistake]
> "Any promise to exchange currency later is prohibited." Only a binding bilateral promise is; a unilateral promise is permitted, even if binding.

> [!mistake]
> "Nobody may guarantee currency risk in a partnership." A third party may, voluntarily, if the guarantee is not in the contract (clause 2/9/3).

**Summary**

- **Promises from both sides:** binding promises by both parties to exchange currencies later are prohibited, even for hedging, because together they work like a forward (2/9/1).
- **A promise from one side only:** permitted, even if it is binding, because the other party stays free and the exchange itself happens later, immediately and hand to hand (2/9/1).
- Parallel purchase and sale of currencies is prohibited because of no delivery, a linking condition, or a binding bilateral promise (2/9/2).
- A partner may not guarantee another partner against currency risk; a volunteer third party may, if it is not in the contract (2/9/3).
