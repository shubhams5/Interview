# Persistence & migration

## Frontend (unchanged)

- Browser: IndexedDB
- Tauri: `kb-store.json` under app data
- Export/import JSONL bridges runtimes

## Sidecar

- SQLite under `{app_data}/rag/knowledge.sqlite3` (Tauri) or `RAG_DATA_DIR`
- Bundled seed: `data/questions.v2.json` if DB empty on boot

## Migrate TS → SQLite

1. Start sidecar
2. KB → RAG & Indexes → **Push KB JSONL → sidecar**
3. Or `POST /api/v1/knowledge/import/jsonl` with exported NDJSON

Duplicates keyed by question fingerprint; `replace_duplicates` updates answer.
