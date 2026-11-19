# Phase 5 — Python canonical Knowledge Base

**Goal:** one SQLite KB under FastAPI. FE IndexedDB / `kb-store.json` stays backup until counts match.

## Counts

| Store | Typical |
|-------|---------|
| Bundled seed (`questions.v2.json` / `public/kb/records.jsonl`) | ~378 |
| FE durable (browser/Tauri after imports) | ~1350 historically |
| Python before reconcile | often ~378 (seed only) |

## Migrate safely

1. **Backup FE JSONL** (KB → RAG section → Backup FE JSONL).
2. Start backend.
3. **Reconcile push FE → Python** (auto-saves another FE backup, then `POST /api/v1/knowledge/import/jsonl`).
4. Confirm reconcile delta → 0 (FE total ≈ Python total).
5. Optional: Backup Python JSONL.
6. Do **not** delete FE store until verified in the field.

## Upsert rules

1. Match **id** first (preserve FE ids; update when content hash changes).
2. Else match question **fingerprint** (skip unless `replace_duplicates`).
3. Else insert (keep provided id).

FE camelCase / `codeExamples` / `shortAnswer` coerced via `frontend_adapt.coerce_frontend_record`.

## APIs

| Method | Path |
|--------|------|
| GET | `/api/v1/knowledge/stats` |
| GET | `/api/v1/knowledge/records` |
| GET | `/api/v1/knowledge/records/{id}` |
| POST | `/api/v1/knowledge/records` |
| PUT | `/api/v1/knowledge/records/{id}` |
| DELETE | `/api/v1/knowledge/records/{id}` |
| GET | `/api/v1/knowledge/export/jsonl` |
| POST | `/api/v1/knowledge/import` |
| POST | `/api/v1/knowledge/import/jsonl` |
| POST | `/api/v1/knowledge/rebuild` |
| POST | `/api/v1/knowledge/reindex-embeddings` |

FE thin client: `assistant/src/features/kb/kbApi.ts`.

## Phase 7 — React thin clients

- **Overview:** shows Python stats when `/ready`; local store labeled backup.
- **Browse:** prefers `browseKnowledgeRecords` (Python). Falls back to local `browseKb` if backend down.
- **Edit / status / delete:** hit Python PUT/DELETE when browse source is Python; else local store.
- Difficulty/source filters on Python path: client-side over up to 2k rows (API has q/status/topic_key only).
- Do **not** delete local store until reconcile verified.
