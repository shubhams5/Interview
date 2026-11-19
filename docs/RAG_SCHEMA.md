# Knowledge SQLite schema

DB file: `{RAG_DATA_DIR}/knowledge.sqlite3`

## Tables

- `meta` — schema_version, seed flags
- `knowledge_records` — id, question, answer, topic, topic_key, aliases/tags JSON, status, origin, hashes, timestamps
- `knowledge_fts` — FTS5 over question/answer/topic/aliases (porter)
- `embeddings` — optional float32 blob per record + model name
- `import_jobs` — audit of imports
- `model_registry` — consent/install metadata

Schema version: `1` (see `assistant/python-rag/app/storage/database.py`).
