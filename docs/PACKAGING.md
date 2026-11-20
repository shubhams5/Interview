# Phase 9 — Packaging & E2E

## What ships

| Piece | How |
|-------|-----|
| React UI | Vite → Tauri `frontendDist` |
| Rust shell | Tauri installer (mic / WASAPI / supervisor) |
| Python backend **source** | Bundled under app resources (`python-rag/`) |
| KB seed | `resources/data/questions.v2.json` (or `records.jsonl`) |
| Runtime data | `%APPDATA%/…/rag` (SQLite, auth token) — not in installer |

**Not bundled:** `.venv`, model weights, HuggingFace caches.

**Interpreter policy:** supervisor uses only `RAG_PYTHON` or `{python-rag}/.venv` (verified `import fastapi`). No silent PATH / Installer-Python fallback.

## Dev — create env + start desktop (Windows Git Bash)

```bash
cd /d/Projects/Interview/assistant/python-rag
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -U pip
./.venv/Scripts/python.exe -m pip install -r requirements.txt
./.venv/Scripts/python.exe -m pip install faster-whisper
./.venv/Scripts/python.exe -c "import fastapi; print(fastapi.__version__)"

cd /d/Projects/Interview/assistant
npm install
npm run tauri:dev
```

Expect log: `[backend] interpreter (project .venv): ...` and `[backend] fastapi OK`.

If `resources/python-rag` was prepared earlier without a venv, supervisor still prefers **source** `assistant/python-rag/.venv` in debug builds.

## Packaged machine

1. Install Python 3.11+.
2. After app install (or from repo resources copy), create venv **inside** the bundled `python-rag` folder (see `PYTHON_RUNTIME.txt`), **or** set `RAG_PYTHON` to that interpreter.
3. Launch app.

## Build (Windows)

```bash
cd /d/Projects/Interview/assistant
npm install
npm run package:prepare          # copy source only — never .venv
npm run tauri:build
```

Installer artifacts under `src-tauri/target/release/bundle/`.

## Runtime env (optional)

| Env | Meaning |
|-----|---------|
| `RAG_AUTO_START=0` | Skip supervisor auto-start |
| `RAG_PYTHON` | **Required** absolute python if no `.venv` under rag dir |
| `RAG_SIDECAR_DIR` | Override python-rag source tree |
| `RAG_TOKEN` | Override per-install token (dev) |
| `RAG_PORT` | Default `8787` |
| `RAG_BUNDLED_KB` | Seed JSON/JSONL path |

## E2E smoke

Start backend (Tauri app, or `cd python-rag && python -m app.main`), then:

```bash
cd assistant
set RAG_TOKEN=ia-000000000000498c18e988a9a8325618   # or token from app_data/rag/auth_token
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
