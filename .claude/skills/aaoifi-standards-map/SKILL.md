---
name: aaoifi-standards-map
description: The correct number, title, module and status of every AAOIFI Shari'ah Standard, from StudyHub's own catalogue. Use whenever you name, cite, number or link a Shari'ah Standard ("SS 8", "the Murabahah standard"), decide which standard covers a topic, write "you will study it in SS n", or check a reference in a lesson, question, term, case study, plan or marketing text. Never cite a standard from memory.
---

# AAOIFI Shari'ah Standards map

Standard numbers are easy to get wrong from memory, and a wrong number in a
lesson teaches students a wrong reference. Public sources often mix up the
numbers too (one widely shared "knowledge pack" lists Murabahah as SS 2; in
fact SS 2 is the card standard and Murabahah is SS 8). So every number and
title comes from the files below, every time.

## The sources (read them; don't recall them)

| File | What it holds |
| --- | --- |
| `content/catalogue.yaml` | All 61 standards: `number`, `title`, `arabic_title`, `title_source`, `edition`, and `note` (open questions such as "possibly revised by SS 61") |
| `content/pathway.yaml` | The 11 themed modules, in study order, and which standards each holds |
| `content/ssNN-*/standard.yaml` | A written standard: its lessons, `status`, and `contents:` (clause → lesson → card) |
| `content/ssNN-*/lesson-NN.md` | Front matter `covers:` lists the clauses each lesson teaches |

A standard is **available to students** only when its folder exists and its
files have `status: published`. Every other standard is "coming soon".

## Rules

1. **Number and title from the catalogue.** Write numbers as `SS 8`, titles
   exactly as `title:` spells them (Murabahah, Mudarabah, Istisna'a, Ijarah…).
   If an entry has a `note:` that says "to confirm", say so instead of
   asserting it.
2. **Shari'ah Standards only.** AAOIFI also issues accounting standards (FAS),
   auditing, governance and ethics standards. Those are not "SS" and are not
   in the CPSS scope. Never write "SS 28" when FAS 28 is meant, or the reverse.
3. **AAOIFI only.** IFSB, Bank Negara Malaysia and its Shariah Advisory
   Council, the OIC International Islamic Fiqh Academy and national boards are
   other bodies. Never present their positions as an AAOIFI standard.
4. **Clause references point somewhere real.** A clause cited for a written
   standard must appear in its `standard.yaml` `contents:` or a lesson's
   `covers:`. For a standard not yet written, cite only the whole standard
   (`SS 8`), never a clause number from memory.
5. **Forward references.** When a lesson mentions a contract studied
   elsewhere, check the catalogue for its standard and write "You will study
   it fully in SS n" (content/README.md writing rule 4).
6. **"Which standard covers X?"** Search the catalogue titles, then the
   `appears_in` lists in every `terms.yaml`. If neither settles it, say you are
   not sure and name the candidates; never guess.

## Quick checks

- List every `SS n` in a file: `grep -noE "SS ?[0-9]+" <file>`, then check each
  number and title against `content/catalogue.yaml`.
- Published standards: `grep -l "^status: published" content/ss*/standard.yaml`.
- Module of a standard: find its number in `content/pathway.yaml`.
