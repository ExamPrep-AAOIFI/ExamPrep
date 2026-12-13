# CPSS Prep content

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
```

## Lesson files (`lesson-NN.md`)

Markdown with YAML front matter: `id`, `standard`, `order`, `title`, `covers` (clauses), `status`, `goals`.

Special blocks use GitHub alert syntax. The app should render each as its own styled box:

| Block | Meaning | Suggested look |
| --- | --- | --- |
| `> [!plain] Term` | Plain meaning of a term (first line after the tag is the term) | Light info box with a 💡 icon |
| `> [!example]` | Worked example | Neutral box |
| `> [!valid]` | Valid case | Green box with ✓ |
| `> [!invalid]` | Invalid case | Red box with ✗ |
| `> [!basis]` | Shari'ah basis | Box with a book icon |
| `> [!mistake]` | Common mistake or warning | Amber box with ⚠ |
| `> [!link]` | Link to another lesson | Small box with a link icon |

## Question files (`questions/lesson-NN.yaml`)

Each question has: `id`, `type` (`true_false`, `mcq`, `which_clause`, `scenario`), `difficulty` (`easy`, `medium`, `hard`), `clause`, `section` (the lesson part to re-read), `prompt`, `explanation`.

- `true_false` has `answer: true|false`.
- All other types have exactly 4 `options`, each with `text`, `correct` and `why`. Exactly one is correct.

Rules for the app:

- Never send `answer`, `correct`, `why` or `explanation` to the browser before the student answers.
- A lesson quiz needs 80% to unlock the next lesson. Shuffle options. Show the difficulty only after answering.

## Terms (`terms.yaml`)

One card per term: `term`, `search` (plain spellings for search), `arabic`, `category`, `meaning`, `example`, `non_example`, `opposite`, `appears_in`, `related`. Every term is also a flashcard (front: term and Arabic; back: meaning, example, clause).

## Status

`draft` → `in_review` → `approved` → `published`. Only `published` content is shown to students; in development, show everything.

## Copyright

Never copy AAOIFI text. Write in our own words and cite clauses. Never add the standards PDF to this repository.
