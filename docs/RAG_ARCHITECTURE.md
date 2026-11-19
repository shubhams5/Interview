# Local RAG architecture (Interview Assistant)

## Layers

1. **React/Tauri UI** — audio STT unchanged; Ask pipeline prefers Python sidecar when enabled + healthy; else in-process TS RAG + OpenRouter/Ollama.
2. **Tauri host** — `rag_sidecar_*` commands spawn/stop FastAPI on `127.0.0.1`, share token, store SQLite under app data `rag/`.
3. **Python sidecar** (`assistant/python-rag`) — SQLite FTS5 + hybrid RRF + optional dense/rerank + local LLM HTTP.

## Retrieval path (Python)

Query analyze (definition / comparison / scenario) → FTS BM25 + per-concept FTS + alias + optional dense → RRF → optional cross-encoder rerank → evidence select (primary + complementary for multi-concept) → answer (KB direct or local LLM with grounded context).

## TS fallback

Still: exact/alias/keyword/BM25/n-gram-hash RRF + progressive routes. N-gram hash is **lexical**, not neural.

## Auth / bind

Sidecar listens `127.0.0.1` only. Token via `RAG_TOKEN` / `Authorization: Bearer`.

## Honest limits

- Neural models **not** auto-downloaded; need consent + `sentence-transformers`.
- llama.cpp binary not bundled; use Ollama or OpenAI-compatible local server.
- Tauri spawn needs Python on PATH (or `RAG_PYTHON`).
- Browser/dev: start sidecar manually (`python -m app.main`).
