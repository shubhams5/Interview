# JobCopilot Python RAG — Targeted Backend Improvements

You are working on the existing `python-rag` backend of JobCopilot.

Implement the changes below directly in the existing architecture. The goal is to improve KB answer accuracy, eliminate unnecessary LLM calls, prevent irrelevant retrieval evidence, and improve provider/streaming reliability.

**Do not spend tokens exploring the entire repository.** The relevant files and known issues are listed below. Start by reading only these files and their directly related tests. Expand scope only when a required dependency or test genuinely demands it.

# Execution instructions — Implementation-only environment

IMPORTANT: You are running on an organization laptop that has Python installed but does NOT have the complete JobCopilot runtime environment.

The actual integration testing and full regression testing will be performed later on the user's personal PC.

Your responsibility is to implement all requested code changes and add/update the automated tests. Do not waste time attempting to recreate the full runtime environment.

## Environment restrictions

Assume the following are unavailable:

- Tauri and Rust desktop runtime.
- Ollama installation and downloaded models.
- Whisper/Faster-Whisper model files.
- Downloaded embedding models.
- Downloaded CrossEncoder models.
- Reliable access to OpenRouter or other external LLM APIs.
- Any model-dependent integration environment.

Python is installed. Use the existing project dependencies where available.

Do not install Tauri, Rust, Ollama, AI models or large ML dependencies.

Do not download models or attempt live AI inference.

## What you MUST do

1. Inspect only the specified implementation files and directly related tests.
2. Implement all requested phases completely.
3. Add deterministic unit tests using mocks and temporary SQLite databases.
4. Update existing tests where implementation behavior changes.
5. Run static checks that do not require unavailable runtime components, if the necessary tools are already installed.
6. Review imports, typing, error handling, concurrency behavior and API compatibility.
7. Check for syntax errors using Python compilation where practical.
8. Review the final diff for accidental unrelated changes.
9. Ensure no test requires a live API key, downloaded model or external service unless explicitly marked as an integration test.

## What you MUST NOT do

- Do not run the full test suite repeatedly after every phase.
- Do not attempt live Ollama/OpenRouter requests.
- Do not download or initialize Whisper, embedding or reranking models.
- Do not install large packages just to make unavailable integration tests pass.
- Do not spend time troubleshooting missing Tauri/Rust dependencies.
- Do not claim integration tests passed if they were not executed.
- Do not skip implementing functionality because its runtime dependency is unavailable.

## Test-writing requirements

Write tests for all requested behavior.

Use:

- Mock LLM providers.
- Mock embedding and reranking services.
- Temporary SQLite databases.
- Fake audio payloads.
- Mocked STT transcription.
- Mocked HTTP responses.

Clearly separate:

- Unit tests — should run in the available Python environment.
- Integration tests — require local AI models or external services.
- Desktop/runtime tests — require Tauri and the desktop environment.

Do not make unit tests depend on integration or desktop runtime dependencies.

## Final deliverables

At completion, provide:

1. Complete implementation of all requested phases.
2. List of changed files.
3. List of new and modified tests.
4. Tests actually executed and their results.
5. Tests not executed due to unavailable dependencies.
6. Required packages, models or environment variables for later validation.
7. Any remaining implementation limitations.
8. Database migration requirements, if any.
9. Frontend API compatibility assessment.

Do not stop after preparing a plan. Implement the changes.

**Definition of done:** All requested backend changes are implemented, deterministic tests are added, code is statically checked where possible, and the final diff is ready to transfer to the user's personal PC for full testing. Do not claim full runtime validation.

# PHASE 1 — Correct KB retrieval and answer selection

## 3. Implement shared question normalization

Relevant files:

- `app/core/query_analyzer.py`
- `app/storage/repository.py`
- `app/core/retrieval_engine.py`

Currently:

- `normalize_query()` only lowercases and collapses whitespace.
- `fingerprint_question()` separately strips punctuation, some prefixes and stopwords.
- Retrieval alias matching uses loose substring comparisons.

Create one shared normalization/fingerprinting implementation.

Requirements:

1. Normalize case and whitespace.
2. Handle trailing punctuation consistently.
3. Normalize common question prefixes without removing meaningful technical terms.
4. Preserve terms such as:
   - JavaScript
   - Node.js
   - TypeScript
   - C++
   - C#
   - async/await
   - event loop
5. Use the same function for:
   - Import duplicate detection.
   - Canonical question matching.
   - Alias matching.
   - Query normalization where appropriate.

Do not make normalization excessively aggressive. Different technical concepts must not collapse into the same fingerprint.

Remove the loose substring alias matching:

`qn == a or qn in a or a in qn`

Use exact canonical fingerprint equality for direct question/alias matches.

## 4. Add deterministic exact KB resolution

Relevant file: `app/core/retrieval_engine.py`

Before relying on semantic retrieval, identify whether the incoming question exactly matches:

- A canonical KB question.
- A verified KB alias.

Return the matching record as an explicit exact-match result.

Requirements:

- Exact canonical match has precedence over alias match.
- Alias match must use the shared normalizer.
- Only active records are eligible.
- Do not return an answer merely because a short alias is a substring of the incoming question.
- Preserve retrieval diagnostics and candidate metadata.
- Make the exact-match result available to the answer planner.

An exact verified match should bypass the LLM and return the stored KB answer directly.

Do not change the public API unnecessarily to support this.

## 5. Fix FTS/BM25 score handling

Relevant file: `app/storage/repository.py`

The current FTS score conversion is:

`1.0 / (1.0 + abs(raw))`

This can reverse the relevance ordering of SQLite BM25 results.

Correct this.

Requirements:

- Preserve the original BM25 ranking semantics: lower BM25 values indicate better matches.
- Use rank-based scoring for fusion with other retrieval methods.
- Ensure higher fused relevance consistently means a better candidate.
- Do not treat the transformed BM25 score as a calibrated confidence probability.
- Keep the existing RRF architecture.

Update tests to verify that better BM25-ranked results remain better after fusion.

## 6. Fix evidence selection

Relevant file: `app/core/retrieval_engine.py`

The current `select_evidence()` logic is too permissive.

Known problematic behavior:

Scenario selection currently accepts candidates when:

`gained or len(supporting) < 5`

This can include unrelated candidates simply because the supporting list has not reached its limit.

Definition/general selection currently uses:

`len(supporting) < 3 and c.score > 0`

This is unsafe because `Candidate.score` may represent a CrossEncoder score or a different retrieval score depending on configuration. CrossEncoder scores are not probabilities and may be negative.

Replace these acceptance rules.

Requirements:

1. A candidate must demonstrate actual relevance before entering primary/supporting evidence.
2. Prefer concept coverage and independent retrieval signals.
3. Do not accept a candidate solely because a list has available capacity.
4. Do not use `score > 0` as a universal confidence test.
5. Keep comparison, scenario and definition/general selection behavior distinct.
6. Comparison questions should retrieve evidence for both sides where available.
7. Scenario questions should select complementary evidence only when it contributes to the requested scenario.
8. Unrelated candidates must remain rejected/related and must not enter the LLM prompt.
9. Preserve useful candidate role and reason metadata.
10. Keep evidence limits configurable or clearly defined; do not increase them to compensate for poor filtering.

Inspect `Candidate` and `RetrievalDiagnostics` before changing schemas. Existing roles already include:

`primary`, `supporting`, `complementary`, `related`, `duplicate`, `irrelevant`, `retrieved`.

Reuse them.

## 7. Improve concept coverage and query analysis

Relevant files:

- `app/core/query_analyzer.py`
- `app/core/retrieval_engine.py`

Current query parsing can leave words such as `does` in extracted concepts for questions like:

"How does JavaScript execute code?"

Improve parsing for common forms:

- What is...
- Explain...
- How does...
- How do...
- Why does...
- What happens when...
- Describe...
- Define...
- Compare...

Do not break technical names or multi-word concepts.

Improve `covers_concept()` so it does not consider a candidate relevant merely because individual words appear incidentally in different parts of its answer.

Use:

- Phrase matching.
- Token-aware matching.
- Aliases.
- Tags.
- Subtopics.
- Question/title relevance.

Return or calculate enough coverage information to support evidence selection. Avoid unnecessary NLP dependencies.

Also use the existing `QueryAnalysis.needs_synthesis` signal in answer planning. Comparison and scenario questions generally require synthesis even when an individual candidate has a high score.

---

# PHASE 2 — Centralize answer planning

## 8. Implement one answer decision planner

Relevant file: `app/core/answer_generator.py`

The current `should_use_kb_fast_path()` uses score thresholds that assume incompatible score scales.

Replace this decision logic with a single reusable planner used by both normal and streaming requests.

Internal decisions:

- `direct_kb`
- `hybrid`
- `llm_only`

Expected behavior:

| Situation                                             | Decision                             |
| ----------------------------------------------------- | ------------------------------------ |
| Exact canonical question                              | direct_kb                            |
| Exact verified alias                                  | direct_kb                            |
| Strong semantic match with sufficient answer coverage | direct_kb                            |
| Multiple relevant KB records needed                   | hybrid                               |
| Comparison/scenario requiring synthesis               | hybrid when relevant evidence exists |
| Weak or irrelevant evidence                           | llm_only                             |

Important:

- Do not automatically return the top semantic candidate as a direct answer.
- A semantically related question is not necessarily equivalent.
- A direct answer must have sufficient evidence and answer coverage.
- Do not use a universal numeric score threshold across CrossEncoder, RRF and FTS.
- Use retrieval method, score components, exact match status, concept coverage and query intent together.
- If evidence is insufficient, do not send unrelated records to the LLM.
- Do not use an irrelevant KB answer as an exception fallback.

Preserve existing public response types if possible:

`kb_grounded`, `hybrid`, `llm_generated`, `error`.

Map the internal decisions to these types rather than breaking frontend expectations.

## 9. Preserve existing answer and streaming behavior

Relevant file: `app/core/answer_generator.py`

Both `ask()` and `stream_events()` must call the same planner.

Requirements:

- Direct KB responses must not invoke the LLM.
- Hybrid responses must use only selected relevant evidence.
- LLM-only responses must not include irrelevant KB context.
- Keep current answer-length options.
- Preserve source and diagnostics information.
- Keep the existing streaming event contract unless a necessary backward-compatible addition is required.

Do not duplicate planning logic between streaming and non-streaming paths.

---

# PHASE 3 — LLM provider reliability

## 10. Fix shared mutable provider configuration

Relevant files:

- `app/core/answer_generator.py`
- `app/llm/providers/orchestrator.py`
- `app/llm/providers/openrouter.py`
- Any directly involved provider configuration class.

Currently, `AnswerGenerator` calls `self.llm.configure()` for each request. The orchestrator is shared, so concurrent requests with different model overrides can overwrite each other's configuration.

Fix this.

Requirements:

- Provider/model/base URL overrides must be request-scoped.
- Do not mutate shared provider instances for individual requests.
- Concurrent requests must not leak configuration into one another.
- Preserve application-level defaults.
- Keep the existing provider modes:
  - openrouter
  - ollama
  - openrouter-then-ollama
  - ollama-then-openrouter

Avoid a large provider architecture rewrite.

## 11. Improve OpenRouter completion handling

Relevant files:

- `app/llm/openai_compat.py`
- `app/llm/providers/openrouter.py`
- `app/llm/providers/orchestrator.py`

Current non-streaming completion uses streaming and extracts `delta.content`.

This can result in empty responses when a reasoning model consumes its token budget without producing normal content.

Implement a proper non-streaming completion path for `complete()` while retaining SSE for `stream()`.

Requirements:

- Parse normal completion response content.
- Preserve streaming parsing separately.
- Capture finish reason.
- Capture usage when available.
- Treat empty content as an explicit provider failure.
- Detect token-limit exhaustion.
- Preserve provider fallback behavior.
- Do not silently return an empty successful response.
- Support optional provider-specific request parameters, including reasoning settings where supported.

Do not globally disable reasoning. Some models require it.

## 12. Fix token budget configuration

Relevant file: `app/core/answer_generator.py`

Current values:

`quick: 80`, `balanced: 140`, `detailed: 250`.

These are too restrictive for some reasoning models.

Also, `Settings.llm_max_tokens` exists but is not currently used by the answer generator.

Requirements:

- Use configured token limits.
- Preserve quick/balanced/detailed answer modes.
- Apply a sensible per-mode default.
- Respect the configured maximum.
- Avoid arbitrarily large token budgets.
- Keep prompts concise by improving evidence selection rather than dumping more KB content.

---

# PHASE 4 — Streaming failure correctness

## 13. Prevent duplicate fallback answers

Relevant file: `app/core/answer_generator.py`

Current stream error events can include a full KB fallback answer even after partial LLM tokens have already been emitted.

Fix this.

Requirements:

- Track whether any LLM token has been emitted.
- If failure occurs before the first token, use a valid KB fallback if one exists.
- If failure occurs after partial output, do not append the complete KB answer automatically.
- Send an explicit partial-generation failure event.
- Preserve provider/model/error metadata.
- Ensure the frontend can distinguish completed, failed and partial responses.

Do not change the event contract unnecessarily. Add fields only when needed and keep them backward-compatible.

---

# PHASE 5 — Import consistency and data integrity

## 14. Fix import deduplication edge cases

Relevant file: `app/storage/repository.py`

Inspect `upsert_many()` and correct these known issues:

1. The fingerprint index is built from all records, including disabled records. Define and consistently apply the intended deduplication behavior.
2. Duplicate fingerprints inside the same import batch must be handled deterministically.
3. Updating a record by ID can change its question fingerprint without removing its old fingerprint mapping.
4. Unchanged question/answer content currently skips the record even when aliases, tags, subtopics or other metadata changed.

Requirements:

- Keep ID-based update behavior.
- Keep fingerprint-based duplicate detection.
- Preserve provided IDs when appropriate.
- Detect duplicates inside a batch.
- Update fingerprint indexes consistently.
- Update changed metadata even when question/answer content is unchanged.
- Keep DB changes and FTS updates transactionally consistent.
- Preserve existing import report semantics unless a correction is required.

Do not introduce a schema migration unless absolutely necessary.

---

# PHASE 6 — STT route protection and resource limits

## 15. Secure STT routes

Relevant files:

- `app/main.py`
- `app/speech/stt/routes.py`

The main API uses `verify_token`, but the STT router is currently included without equivalent authentication.

Apply the existing token verification to STT endpoints.

Requirements:

- Protect audio upload, session end and warmup endpoints.
- Preserve the intended health/liveness behavior.
- Reuse the existing authentication implementation.
- Update STT tests to send valid tokens.
- Verify unauthenticated protected requests return 401.

Do not introduce a second authentication mechanism.

## 16. Bound audio upload resource consumption

Relevant file: `app/speech/stt/routes.py`

Current upload handling reads the full request body before checking its size.

Fix this so the size limit is enforced while reading.

Also:

- Validate `max_sec` against a configured maximum.
- Validate PCM payload alignment.
- Reject malformed audio payloads.
- Limit active sessions where appropriate.
- Clean up abandoned sessions.
- Avoid repeated full-buffer concatenation where practical.

Keep existing audio capture and transcription behavior compatible with the Tauri frontend.

---

# PHASE 7 — Regression tests

## 17. Add focused tests

Add tests for the following cases using the existing test framework and fixtures.

### Retrieval and answer decisions

1. Exact canonical question returns KB answer without LLM call.
2. Exact alias returns KB answer without LLM call.
3. Punctuation/case variations still match.
4. Similar but different questions are not treated as exact matches.
5. Short aliases do not produce substring false positives.
6. Unrelated high-scoring candidates are rejected.
7. Scenario evidence selection does not accept unrelated candidates merely to fill capacity.
8. Comparison questions select evidence for both concepts where available.
9. CrossEncoder enabled and disabled do not cause incompatible confidence semantics.
10. FTS-only retrieval ranks better BM25 matches correctly.
11. LLM-only requests receive no irrelevant KB evidence.
12. `needs_synthesis` is respected.

### Provider reliability

13. Concurrent requests with different model overrides do not leak configuration.
14. Empty OpenRouter content is treated as failure.
15. Token-limit exhaustion is handled explicitly.
16. Non-streaming completion uses the normal completion response.
17. Provider fallback still works.

### Streaming

18. Failure before first token uses a valid fallback.
19. Failure after partial tokens does not append a full KB answer.
20. Streaming and non-streaming use the same planner.

### Import integrity

21. Duplicate fingerprints inside a batch are handled.
22. Updating a question updates the fingerprint index.
23. Metadata-only changes are persisted.
24. FTS remains consistent after imports and updates.

### STT

25. Unauthenticated protected STT requests return 401.
26. Oversized upload is rejected without reading the entire body.
27. Invalid PCM payload is rejected.
28. Excessive `max_sec` is rejected.
29. Abandoned sessions are cleaned up.

Use deterministic mocks. Do not require live OpenRouter, Ollama, Whisper downloads or internet access for tests.

---

# Implementation constraints

1. Work in the existing codebase; do not create a replacement backend.
2. Do not scan unrelated frontend, Tauri or packaging code.
3. Inspect only the named modules, their direct dependencies and relevant tests.
4. Preserve existing API contracts and database compatibility.
5. Do not remove existing features.
6. Do not add heavyweight dependencies for normalization or retrieval.
7. Do not change default model/provider preferences without a clear reason.
8. Do not silently swallow provider errors.
9. Do not lower retrieval thresholds just to increase direct KB answers.
10. Do not make every answer an LLM response.
11. Keep implementation modular and typed.
12. Add comments only where behavior is non-obvious.
13. Avoid unrelated refactoring and formatting churn.

# Execution instructions

Implement the phases in order.

After each phase:

- Run the relevant tests.
- Fix regressions before proceeding.
- Keep changes focused.
- Do not stop after producing an implementation plan; actually implement the changes.

At completion, run:

`pytest -q`

Then provide a concise report containing:

1. Files changed.
2. Specific behavior changes.
3. Tests added.
4. Final test count and result.
5. Any remaining limitations.
6. Any database migration required (ideally none).
7. Any frontend API compatibility changes (ideally none).

If an assumption cannot be verified from the existing code, do not invent behavior. Inspect the directly related implementation and choose the smallest backward-compatible solution.

**Definition of done:** Exact KB matches return immediately without LLM calls; irrelevant evidence is excluded; semantic matches are not mistaken for exact answers; provider configuration is concurrency-safe; streaming failures do not duplicate answers; imports remain consistent; STT endpoints are protected; and the complete regression suite passes.
