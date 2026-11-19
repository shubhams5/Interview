# Phase 9 — Packaging & E2E

## What ships

| Piece | How |
|-------|-----|
| React UI | Vite → Tauri `frontendDist` |
| Rust shell | Tauri installer (mic / WASAPI / supervisor) |
| Python backend **source** | Bundled under app resources (`python-rag/`) |
| KB seed | `resources/data/questions.v2.json` (or `records.jsonl`) |
| Runtime data | `%APPDATA%/…/rag` (SQLite, auth token) — not in installer |

**Not bundled:** `.venv`, model weights, HuggingFace caches. System Python 3.11+ (or `RAG_PYTHON`) required on target machine. Prefer creating `python-rag/.venv` after install.

## Build (Windows)

```bash
cd assistant
npm install
npm run package:prepare          # copy python-rag → src-tauri/resources
# optional: create venv for local run
cd python-rag && python -m venv .venv && .venv\Scripts\pip install -r requirements.txt
cd ..
npm run tauri:build              # also runs package:prepare
```

Installer artifacts under `src-tauri/target/release/bundle/`.

## Runtime env (optional)

| Env | Meaning |
|-----|---------|
| `RAG_AUTO_START=0` | Skip supervisor auto-start |
| `RAG_PYTHON` | Python executable |
| `RAG_SIDECAR_DIR` | Override python-rag path |
| `RAG_TOKEN` | Override per-install token (dev) |
| `RAG_PORT` | Default `8787` |
| `RAG_BUNDLED_KB` | Seed JSON/JSONL path |

## E2E smoke

Start backend (Tauri app, or `cd python-rag && python -m app.main`), then:

```bash
cd assistant
set RAG_TOKEN=dev-token-change-me   # or token from app_data/rag/auth_token
npm run e2e:smoke
```

Checks: `/health` · `/ready` · knowledge stats · Ask · 401 without token.

## Manual checklist

- [ ] App launch auto-starts backend (or attach if already up)
- [ ] KB → Ready shows records > 0 after seed/reconcile
- [ ] Ask returns answer (KB fast path or LLM)
- [ ] Mic / system audio STT (needs `faster-whisper`)
- [ ] Quit app stops supervised child
- [ ] Re-launch restores same `auth_token` / DB under app data

## Limits (honest)

Full offline single-EXE with embedded CPython + Whisper weights is out of scope. This phase packages **source + supervisor**; operator installs Python deps once.
