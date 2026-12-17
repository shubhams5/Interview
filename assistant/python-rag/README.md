# Interview Assistant — Local RAG Sidecar

CPU-only FastAPI service: SQLite FTS5 + hybrid retrieval + optional neural embeddings/rerank + local LLM (Ollama or llama.cpp OpenAI-compatible server).

## Quick start (dev)

```bash
cd assistant/python-rag
# optional venv
pip install -r requirements.txt
pip install faster-whisper   # STT (mic / system audio)
# optional neural models (large download — user consent):
# pip install sentence-transformers

# Required — refuse start if unset. Desktop Tauri generates per-install token.
# Old hard-coded default is compromised; never reuse it.
set RAG_TOKEN=<generate-a-secret>
set RAG_DATA_DIR=%LOCALAPPDATA%\interview-assistant\rag
set RAG_PORT=8787
set RAG_LLM_BASE_URL=http://127.0.0.1:11434/v1
set RAG_LLM_MODEL=qwen2.5:3b
# optional: set RAG_STT_PRELOAD=1
# LLM keys: prefer OS keyring (desktop) or:
# set RAG_OPENROUTER_API_KEY=...
# set RAG_GROQ_API_KEY=...
# set RAG_GEMINI_API_KEY=...

python -m app.main
```

Browser / manual FE: store same token in `localStorage.ia.ragSidecarToken` (no hard-coded fallback).

Liveness: `GET http://127.0.0.1:8787/api/v1/health`
Ready (Ask gate): `GET http://127.0.0.1:8787/api/v1/ready` (includes `app_id`)
Identity (attach): `GET http://127.0.0.1:8787/api/v1/identity` (Bearer required)
RAG / STT / LLM: `/api/v1/health/rag`, `/api/v1/health/stt`, `/api/v1/llm/health`
STT (Flask-compatible): `GET http://127.0.0.1:8787/health`
STT warmup: `POST http://127.0.0.1:8787/warmup`
LLM settings: `GET/PUT /api/v1/llm/settings` · key: `PUT /api/v1/llm/openrouter-key`

Auth: `Authorization: Bearer <RAG_TOKEN>` or `X-Rag-Token`.

Secrets: never written to `llm_secrets.json` (legacy file migrated once then deleted). Desktop stores keys in OS keyring and injects env at spawn.

## Enable embeddings / reranker

Models are **not** downloaded automatically.

```bash
set RAG_EMBED_ENABLED=1
set RAG_RERANK_ENABLED=1
```

Then `POST /api/v1/models/activate` with `{"embed":true,"rerank":true}` after installing `sentence-transformers`.

Approx sizes: BGE-small ~130MB, MiniLM cross-encoder ~80MB.

## Migrate existing KB

Export JSONL from the React KB page, then:

```http
POST /api/v1/knowledge/import/jsonl
Authorization: Bearer …
{"text":"<jsonl>","replace_duplicates":false}
```

When embeddings enabled + ready, import auto-indexes only changed ids.

## Reindex embeddings

```http
POST /api/v1/knowledge/reindex-embeddings
Authorization: Bearer …
{"force": false}
```

## Tests

```bash
pip install pytest
pytest -q
```

Tests use mocked encoders — no HuggingFace download.

## Notes

- N-gram hash in the TypeScript app is **not** used here as semantic embeddings.
- When sidecar is down, the React app keeps using the existing in-process TS RAG + OpenRouter/Ollama.
- SQLite path defaults under `RAG_DATA_DIR` (set to Tauri app data in production).
