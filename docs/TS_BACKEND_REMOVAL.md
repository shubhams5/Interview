# Phase 8 — Obsolete TypeScript backend removal

## Deleted

**RAG engine:** `pipeline`, `bm25`, `rrf`, `embeddings`, `fastPath`, `answerSelect`, plus TS retrieval check scripts.

**LLM stream stack:** `openRouter`, `openaiCompat`, `sse`, `errors` (Ask generation is Python-only since Phase 1/3).

## Kept (thin)

| Path | Why |
|------|-----|
| `features/rag/localSidecar.ts` | Python HTTP client (Ask, health, LLM settings sync) |
| `features/llm/credentials.ts` | Keyring + push key to backend |
| `features/llm/ollama.ts` | Settings connectivity / model list |
| `features/llm/provider.ts` | Mode types + UI labels |
| `features/llm/messages.ts` | Answer-length presets for Settings |
| `features/kb/queryNormalize.ts` | Shared fingerprint for KB duplicates (moved from rag/) |

## UI

KB → Backend & RAG: Python health, reconcile, retrieval test only. No TS index rebuild.
