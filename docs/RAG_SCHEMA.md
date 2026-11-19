# Knowledge SQLite schema

DB file: `{RAG_DATA_DIR}/knowledge.sqlite3`

## Tables

- `meta` — schema_version, seed flags
- `knowledge_records` — id, question, answer, topic, topic_key, aliases/tags JSON, status, origin, hashes, timestamps
- `knowledge_fts` — FTS5 over question/answer/topic/aliases (porter); active records only
- `embeddings` — float32 blob per `(record_id, model)`; `content_hash` = hash of embed input text
- `import_jobs` — audit of imports
- `model_registry` — consent/install metadata

## Schema version

- **v1** — `embeddings.record_id` sole PRIMARY KEY (one model row per record).
- **v2** — `PRIMARY KEY (record_id, model)` so model upgrades coexist. Migration renames `embeddings` → `embeddings_v1`, recreates, copies rows, drops old. Idempotent. See `assistant/python-rag/app/storage/database.py`.

Current: **2**.
