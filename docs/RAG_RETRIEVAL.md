# Retrieval design

## Intent

- **definition** — single concept; best hit may short-circuit to KB text
- **comparison** — extract concepts (`between X and Y`); require complementary evidence covering each side
- **scenario** — multi-evidence synthesis

## Fusion

RRF over: FTS list, alias list, dense list (optional), per-concept FTS lists. Weights tunable in `RetrievalEngine`.

## Evidence select

`select_evidence` keeps primary + supporting until concepts covered; rejects budget-fill noise. Comparison forces complementary if only one side found.

## Diagnostics

`/api/v1/retrieval/search` returns candidates, primary, supporting, rejected, timings, method counts. KB UI "Run Python retrieval" surfaces same.
