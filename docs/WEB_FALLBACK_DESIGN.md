# Web search fallback — design proposal

**Status:** design only (Step 12). Not implemented.  
**Goal:** when the local knowledge base has no sufficient answer, optionally ground the reply in web search instead of (or before) a bare LLM guess.

Today the planner chooses `direct_kb` / `hybrid` / `llm_only` (`answer_generator.decide_plan`). A web fallback would sit **after** KB failure and **before or beside** `llm_only`, behind an explicit user setting (default **off**).

---

## Trigger (shared)

Fire web fallback only when all hold:

1. Setting `webFallback` enabled (and provider configured).
2. Plan would be `llm_only` (or hybrid with empty/weak KB answer).
3. Question passes the existing question detector (no filler).
4. Query is not obviously private (optional deny-list: employer terms from privacy scan — out of scope here).

Return citations in the Ask/stream payload so the UI can show links. Never log full page bodies.

---

## Option A — Self-hosted SearXNG

Run a local [SearXNG](https://docs.searxng.org/) instance (Docker or bare metal). Sidecar calls `http://127.0.0.1:8080/search?format=json&q=…`, takes top *N* results, fetches or uses snippets, then LLM summarizes with forced citation markers.

| Axis | Assessment |
|------|------------|
| **Privacy** | Best. Query stays on loopback if engines are configured carefully; no third-party search API key. Still: upstream engines see the query unless you use only local/cached engines. |
| **Cost** | Free software; ops cost is your machine (RAM/CPU). No per-query fee. |
| **Latency (CPU laptop)** | Worst cold start: container + metasearch can be **2–8+ s** before LLM. Snippet-only mode helps; full-page fetch hurts more. |
| **Citations** | Result `url` + `title` + snippet → `sources[]` with `kind: "web"`. Straightforward. |

**Fit:** power users who already run Docker and care about privacy over speed.

---

## Option B — Hosted search API (Brave Search / Tavily-style)

Call a commercial Search API from the Python sidecar with a key in the OS keyring (same pattern as OpenRouter). Pass titles/snippets (and optional extracted content from the API) into the LLM prompt.

| Axis | Assessment |
|------|------------|
| **Privacy** | Weaker. Query + (often) user-agent leave the machine. Vendor ToS and retention apply. Acceptable only with clear Settings copy and default off. |
| **Cost** | Free tiers then paid. Brave Search API and Tavily both bill by request; interview use is bursty but usually low volume (~tens/day). Budget risk if left on for every utterance. |
| **Latency (CPU laptop)** | Best of the web options: typically **200–800 ms** for search JSON, then LLM time. No local search stack. |
| **Citations** | API returns canonical URLs; map to `sources[]`. Some APIs return structured “answer boxes” — treat as untrusted context, still cite. |

**Fit:** default path if web fallback ships: least ops, predictable latency, keyring-stored key.

---

## Option C — No web (LLM only)

Keep current behavior: weak/no KB → provider chain answers from parametric knowledge + any thin local context. No external search.

| Axis | Assessment |
|------|------------|
| **Privacy** | Best for *search* (none). LLM provider still sees the question if cloud models used; Ollama stays local. |
| **Cost** | No search cost. LLM tokens only. |
| **Latency (CPU laptop)** | Same as today: local Ollama can be slow; cloud first-token often faster than SearXNG+LLM. |
| **Citations** | None from the web. UI should label `answer_type: llm_generated` as unverified / no KB hit. |

**Fit:** status quo and the right **default**. Prefer teaching “say you don’t know” in prompts over silent hallucination.

---

## Comparison (summary)

| | SearXNG (A) | Brave/Tavily (B) | LLM only (C) |
|--|-------------|------------------|--------------|
| Privacy | Strong (local) | Weak (vendor) | No search leak |
| Cost | Ops / RAM | Per query | Tokens only |
| Laptop latency | High variance | Lowest web path | No search overhead |
| Citations | Yes (URLs) | Yes (URLs) | No |
| Ops burden | High | Low | None |

---

## Recommendation

1. **Default: Option C** — leave web fallback off. Preserve privacy posture and current latency budget.
2. **If implementing later: Option B first** (Brave or Tavily behind one `WebSearchProvider` interface), key in OS keyring, Settings toggle default off, hard cap (e.g. 3 results, 1.5 s search timeout, skip on question-detector miss).
3. **Option A as a follow-on** implementing the same `WebSearchProvider` interface with a `searxng` backend for users who refuse hosted search.

Do **not** auto-enable web for every `llm_only` path; gate on setting + timeout + result count. Prefer snippets over scraping full HTML on a CPU laptop.

Citation UX: extend Ask/stream `sources` with `{ id, title, url, snippet, kind: "web" }` and show a compact “Web” chip in the overlay (no new dashboard).

---

## Files that would change (if built later)

| File | Change |
|------|--------|
| `assistant/python-rag/app/config.py` | `web_fallback_enabled`, provider id, base URL, timeout, max results |
| `assistant/python-rag/app/web/` (new) | `WebSearchProvider` protocol; `brave.py` / `tavily.py` / `searxng.py`; snippet normalize |
| `assistant/python-rag/app/core/answer_generator.py` | After KB miss: optional search → messages include web blocks → `answer_type` e.g. `web_grounded` |
| `assistant/python-rag/app/schemas/retrieval.py` | Web source fields on AskResponse / stream meta |
| `assistant/python-rag/app/llm/prompts.py` | Prompt: use only provided web snippets; cite `[n]` |
| `assistant/python-rag/app/main.py` | Settings GET/PUT for web fallback; no secrets in responses |
| `assistant/src-tauri/src/lib.rs` / keyring | Store `brave_api_key` / `tavily_api_key` like other LLM keys |
| `assistant/src/features/settings/storage.ts` + `App.tsx` | Toggle + provider select; default off |
| `assistant/src/features/rag/localSidecar.ts` | Pass flag on ask/stream; render web sources |
| `assistant/src-tauri/src/rag_sidecar.rs` | Inject web API key env at spawn |
| `docs/TESTING.md` + hermetic tests | Fake search provider; assert no network in CI |
| `docs/PRIVACY_REVIEW.md` | Note that enabling web sends queries off-box |

No Nest/Postgres/new paid infra in-tree beyond the chosen HTTP API.
