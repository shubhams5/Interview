# Phase 6 — Backend lifecycle & security

## Supervisor (Tauri `rag_sidecar.rs`)

- Auto-start on desktop launch (`RAG_AUTO_START=0` to skip).
- Prefer `python-rag/.venv` then `RAG_PYTHON` then system Python.
- Bind **127.0.0.1** only (`RAG_HOST` forced).
- Per-install token: `app_data/rag/auth_token` (or `RAG_TOKEN` env for dev). Sidecar **refuses start** if token empty.
- Wait on `GET /api/v1/ready` before reporting running (`app_id` present).
- Attach: if port already ready, `GET /api/v1/identity` with Bearer token; require `app_id=interview-assistant`. Fail → no attach, clear UI error.
- Crash → exponential backoff restart (1s…30s), owned children only.
- Clean kill on stop / app quit.
- Log lines containing token/authorization/api_key redacted.
- LLM keys: OS keyring (`com.interview.assistant`); inject `RAG_*_API_KEY` at spawn. Migrate+delete legacy `llm_secrets.json`.

## Health split

| Path | Meaning |
|------|---------|
| `GET /api/v1/health` | Liveness (process up) |
| `GET /api/v1/ready` | RAG/KB usable (Ask gate); includes `app_id` |
| `GET /api/v1/identity` | Auth required; attach verify (`app_id`) |
| `GET /api/v1/health/rag` | Storage / embed / rerank |
| `GET /api/v1/health/stt` | Whisper load status |
| `GET /api/v1/llm/health` | Provider probe (may fail while RAG works) |
| `GET /api/v1/health/detail` | Full snapshot including LLM |

## Security

- CORS: explicit localhost / Tauri origins (`RAG_CORS_ORIGINS` comma list). No `*` + credentials.
- Refuse non-loopback bind unless `RAG_ALLOW_REMOTE=1`.
- Bearer / `X-Rag-Token` on mutating + Ask APIs.
- STT upload size: `RAG_STT_MAX_UPLOAD_BYTES` (default 8MB).
- Do not log auth tokens.
