# RAG Architecture Audit — Interview Assistant (JobCopilot)

> **Superseded (Phase 8, 2026-11-20):** TS RAG engine deleted. See `ARCHITECTURE_MIGRATION.md` + `TS_BACKEND_REMOVAL.md`. Canonical path = Python FastAPI.

Date: 2026-11-19  
Scope: `assistant/` (Tauri 2 + React + TypeScript) + repo `data/` KB.

## 1. Existing architecture

```
React overlay (App.tsx)
  ├─ Audio / STT (features/audio/*, features/transcription/*)
  ├─ Session lifecycle (features/session/lifecycle.ts)
  ├─ KB UI (features/kb/KnowledgeBasePage.tsx)
  ├─ In-process RAG (features/rag/*)
  └─ LLM providers (features/llm/*) → OpenRouter and/or Ollama

Persistence:
  Browser → IndexedDB (features/kb/persist.ts)
  Tauri   → app-data JSON file (src-tauri/src/kb_persist.rs)
  Bundled → data/questions.v2.json (+ optional /kb/records.jsonl)

No Python FastAPI RAG sidecar today.
Existing Python: scripts/local_stt_server.py (Flask + faster-whisper) only.
```

### Source map (actual files)

| Concern | Location |
|--------|----------|
| Ask / progressive answer | `assistant/src/App.tsx` |
| Hybrid retrieval | `assistant/src/features/rag/pipeline.ts` |
| BM25 | `assistant/src/features/rag/bm25.ts` |
| RRF | `assistant/src/features/rag/rrf.ts` |
| N-gram “embeddings” (lexical hash, not neural) | `assistant/src/features/rag/embeddings.ts` |
| Query normalize / intent stems | `assistant/src/features/rag/queryNormalize.ts` |
| Multi-concept selection | `assistant/src/features/rag/answerSelect.ts` |
| Keyword fast path | `assistant/src/features/rag/fastPath.ts` |
| KB store + import | `assistant/src/features/kb/store.ts` |
| Markdown Q&A parse | `assistant/src/features/kb/markdownQa.ts` |
| GitHub / local ingest | `assistant/src/features/kb/ingest.ts` |
| Topic canonicalize | `assistant/src/features/kb/topicNormalize.ts` |
| Duplicates | `assistant/src/features/kb/duplicates.ts` |
| OpenRouter / Ollama stream | `assistant/src/features/llm/provider.ts` |
| Tauri KB file | `assistant/src-tauri/src/kb_persist.rs` |
| Bundled KB | `data/questions.v2.json` (~378 rows) |

## 2. Problems identified

1. **No true semantic embeddings** — UI correctly labels n-gram hash as lexical; not BGE/neural.
2. **No cross-encoder reranker**.
3. **No SQLite canonical store** — IDB/JSON file only; browser ≠ Tauri datasets.
4. **Cloud LLM default** — OpenRouter still first-class (conflicts with offline-only target).
5. **No managed local generation sidecar** — Ollama optional; no llama.cpp lifecycle.
6. **Retrieval is strong for lexical/exact**, weaker for paraphrase/scenario synthesis.
7. **Model download / consent UX** absent for embeddings/reranker/GGUF.

## 3. Reusable modules (keep)

- Markdown / GitHub ingest, topic normalize, duplicate rules (port logic or call via export).
- Query concept analysis ideas from `answerSelect.ts` / `queryNormalize.ts`.
- RRF algorithm (`rrf.ts` → Python equivalent).
- Progressive answer UX, session AbortController, audio/STT stack (do not rewrite).
- Ollama OpenAI-compatible streaming as interim local LLM until llama.cpp packaged.
- Export/import JSONL as migration bridge into SQLite.

## 4. Modules requiring replacement / addition

| Replace / add | Why |
|---------------|-----|
| Neural embeddings | FastEmbed / sentence-transformers BGE-small |
| Cross-encoder rerank | MiniLM ms-marco (lazy CPU) |
| Canonical DB | SQLite + FTS5 in app data dir |
| Python FastAPI sidecar | Hybrid retrieval + local gen |
| Tauri process manager | Spawn/health/shutdown of sidecar |
| Evidence selector | Coverage-aware multi-record context |

**Do not delete** TS RAG: keep as browser-dev / sidecar-down fallback.

## 5. Database migration strategy

1. Export current durable store (Tauri JSON / browser IDB → JSONL).
2. Backup file before first SQLite migrate.
3. Import JSONL + bundled `questions.v2.json` transactionally.
4. Normalize topics; exact-dup merge; preserve provenance/status.
5. Build FTS5 + embedding rows (lazy embed on rebuild).
6. Record `schema_version` + `migration_completed_at`.
7. Fail → leave backup + JSON file intact.

## 6. Integration strategy

1. Sidecar binds `127.0.0.1:<port>` with session token.
2. React: if sidecar healthy → `/api/v1/assistant/ask` stream; else existing TS pipeline.
3. KB page: show sidecar DB path, embedding/reranker status; rebuild via API.
4. Audio unchanged; models warm outside mic path.
5. OpenRouter: keep code path for emergency/dev but prefer local; document offline mode.

## 7. Risks and compatibility

| Risk | Mitigation |
|------|------------|
| First BGE/MiniLM download large + slow | Consent + size UI; lazy load; lexical-only until ready |
| GGUF / llama.cpp packaging on Windows | HTTP to llama-server or Ollama first; PyInstaller later |
| Cargo/Python PATH on CI | Document; tests skip heavy models |
| Dual KB during migration | Explicit migrate; never silent overwrite |
| Prompt “no OpenRouter” vs preserve UX | Local-first default; OpenRouter optional when sidecar/LLM local down |

## 8. Environment note (this audit machine)

- Python 3.12 present; FastAPI/uvicorn/numpy/httpx/sentence_transformers available.
- `fastembed`, `llama_cpp`, `rank_bm25` not installed.
- `cargo` not on PATH in agent shell — Rust sidecar wiring needs local `tauri:dev`.
