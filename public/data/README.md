# Quiz data

The app loads `quiz.json` at runtime. Replacing that file updates the parties,
questions, answers, and scoring without requiring changes to the React code.

Each answer has an `effects` object whose keys are party IDs and whose values are
score changes. Positive values increase affinity, negative values reduce it, and
missing party IDs are treated as `0`.

```json
{
  "id": "answer-id",
  "label": "Answer shown to the visitor",
  "effects": {
    "party-a": 2,
    "party-b": 1,
    "party-c": -2
  }
}
```

Keep every `party.id`, `question.id`, and `answer.id` unique. The current UI uses
`scoring.minEffect` and `scoring.maxEffect` to normalize the final raw totals to
a 0–100 display score. The bundled dataset is fictitious and intended only for
interface development.

Run `pnpm run validate:data` after editing the file. The normal production build
runs the same check automatically.
