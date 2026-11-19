# Benchmarks (scaffold)

No formal latency/quality suite shipped yet. Manual checks:

1. `pytest` in `assistant/python-rag` — core FTS + comparison coverage (6 tests).
2. KB UI: Run Python retrieval on:
   - `What is a closure?`
   - `What is the difference between stateful and stateless components in React?`
   - `What is the difference between var, let and const?`
3. Expect dual-side evidence for comparison queries when both records exist.

Target later: golden JSONL eval under `assistant/python-rag/evals/` (not committed until dataset curated).
