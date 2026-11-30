---
name: candidate-panel
description: Run the portfolio's candidate panel, then raise its score with real, checkable facts.
---

<!-- Canonical file; harness copies are symlinks (`bun run agents:sync`). -->

# Candidate panel

Judges from several vendors screen www.chrisvouga.dev against target-role briefs. The loop is:
measure, ask Chris what the judges asked, add his answers as facts, measure again. Read
`packages/portfolio/README.md` ("Candidate panel") first.

## Run

```sh
cd packages/portfolio
bun run build                         # the visual judge screenshots dist/
bun run eval                          # 4 models × 3 roles: pool rank, verdicts, A/B, visual judge
bun run eval --samples 2 --roles all  # less noise before accepting a change
```

The report is in `eval/out/report.md`. The headline is the **pool rank**: the share of a fixed
reference pool (`eval/pool/`) the page beats, with the interview bar at 95. A change counts only if
it moves the pool rank by more than twice its ±, with the same judges answering in both runs.

## Improve

1. Take the top "Questions that would most raise the decision". Ask Chris each one, word for word.
   Never answer them yourself, estimate a number, or reword a claim to sound stronger.
2. Add each answer to the knowledge base (`src/knowledge/`): a number in the achievement text, a
   link to the artifact, a case study. Facts go there, never into `src/content.ts`.
3. Decide what the page shows in `src/content.ts` (which achievements and projects). Keep the
   reading time near or under two minutes; the résumé must stay one page (the build enforces it).
4. Re-run the panel. Accept the change when the pool rank rises by more than twice its ± and the
   A/B win rate is not below 50% by more than its ±:
   `bun run eval --save-baseline --record`, and commit `eval/baseline.md` and `eval/history.jsonl`.
5. Unanswered questions stay in `CONTENT_QUESTIONS.md`.

## Rules

- Never edit `eval/pool/` to raise the rank. Change a reference applicant only to fix a failed
  `bun run eval:calibrate` check, then re-run it and say so in the PR; ranks before and after are
  not comparable.
- Optimize the evidence, not the judges. Do not tune `eval/rubric.ts` to raise the score; a rubric
  change resets comparability, so record it in `history.jsonl` as a new series and say why in the PR.
- Every new claim needs a source a stranger can open, or a number Chris supplied.
