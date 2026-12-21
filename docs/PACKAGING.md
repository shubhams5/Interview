# Packaging & E2E (Self-Contained Windows Installer)

## What ships

| Piece | How |
|-------|-----|
| React UI | Vite → Tauri `frontendDist` |
| Rust shell | Tauri NSIS Windows installer (`src-tauri/target/release/bundle/nsis/`) |
| Python runtime | Bundled CPython 3.12 standalone + pinned `requirements.txt` + `faster-whisper` (`resources/python-runtime/`, downloaded via `scripts/build-python-runtime.mjs`) |
| Python backend source | Bundled under app resources (`resources/python-rag/`) |
| Whisper STT model | Bundled `Systran/faster-whisper-base.en` weights (`resources/models/faster-whisper-base.en/`, fetched via `scripts/fetch-whisper-model.mjs`) |
| Public KB seed | `resources/data/questions.v2.json` (`records.jsonl`) |
| Runtime data | `%APPDATA%/com.interview.assistant/rag` (SQLite, auth token) — created per install, not in installer |

**Excluded from installer (never bundled):** `.venv`, `.pyc` / `__pycache__`, `tests/` inside the standalone runtime, `.env` / secrets, `private-data/`, or any employer-specific / private notes. Run `node scripts/privacy-scan.mjs` at repo root before cutting a release.

**Interpreter precedence (`resolve_python` in `src-tauri/src/rag_sidecar.rs`):**
1. `RAG_PYTHON` environment override (explicit path)
2. Bundled `resource_dir/python-runtime/python.exe` (or `resource_dir/resources/python-runtime/python.exe`)
3. Dev `{python-rag}/.venv` (`Scripts/python.exe` / `bin/python`)

The supervisor never silently falls back to system `PATH` Python and spawns the Python sidecar with `CREATE_NO_WINDOW` on Windows.

**STT model resolution (`SttEngine.resolve_model_source` in `python-rag/app/speech/stt/engine.py`):**
1. Explicit directory path or `RAG_STT_MODEL_DIR` / bundled `resources/models/faster-whisper-base.en/` (`local_files_only=True`, zero Hugging Face download)
2. Fallback to Hugging Face Hub download (`base.en`) if the bundled folder is absent or another model name is selected.

## Dev — create env + start desktop (Windows)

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

## Self-contained Build (Windows NSIS)

`npm run tauri:build` automatically prepares all three stages in order:
1. `node scripts/build-python-runtime.mjs` — downloads pinned CPython 3.12 (`x86_64-pc-windows-msvc`), verifies SHA256, extracts to `src-tauri/resources/python-runtime/`, installs `python-rag/requirements.txt` + `faster-whisper`, prunes `tests` and `__pycache__`, and verifies `fastapi`, `faster_whisper`, and `ctranslate2` imports.
2. `node scripts/fetch-whisper-model.mjs` — downloads `Systran/faster-whisper-base.en` files into `src-tauri/resources/models/faster-whisper-base.en/`.
3. `npm run package:prepare && tauri build` — stages `resources/python-rag/` + `resources/data/` + `PYTHON_RUNTIME.txt`, builds Vite, compiles Rust, and packages the NSIS `.exe` installer.

```bash
cd /d/Projects/Interview/assistant
npm install
npm run tauri:build
```

Installer output: `src-tauri/target/release/bundle/nsis/Interview Assistant_0.1.0_x64-setup.exe`.

## Runtime env (optional)

| Env | Meaning |
|-----|---------|
| `RAG_AUTO_START=0` | Skip supervisor auto-start |
| `RAG_PYTHON` | Override interpreter path (highest priority) |
| `RAG_SIDECAR_DIR` | Override `python-rag` source tree |
| `RAG_STT_MODEL_DIR` | Override bundled Whisper models folder |
| `RAG_TOKEN` | Override per-install token (dev) |
| `RAG_PORT` | Default `8787` |
| `RAG_BUNDLED_KB` | Seed JSON/JSONL path |

## E2E smoke

Hermetic (default — spawns fake STT/LLM on a free port):

```bash
cd assistant
npm run e2e:smoke
```

## Clean-machine test checklist (Windows Sandbox / fresh VM)

Run these checks on a clean Windows 10/11 machine or Windows Sandbox with **no Python installed** and **no repo checkout**:

- [ ] Verify pre-install state: `where python` returns nothing and `%APPDATA%\com.interview.assistant` does not exist.
- [ ] Run `Interview Assistant_0.1.0_x64-setup.exe` and confirm NSIS install completes without UAC/Python prompts or missing DLL errors.
- [ ] Confirm installed files under install dir include `resources\python-runtime\python.exe`, `resources\models\faster-whisper-base.en\model.bin`, `resources\python-rag\app\main.py`, and `resources\data\questions.v2.json` (and **zero** `.venv`, `.env`, `private-data`, or `__pycache__`).
- [ ] Launch **Interview Assistant** from Start Menu / Desktop: confirm **no flashing black console window** (`CREATE_NO_WINDOW`) appears.
- [ ] Disable internet / unplug network and open **Settings → Diagnostics**: confirm backend reaches `ready`, KB reports bundled records (`> 0`), and STT loads `base.en` from the bundled local path (`loaded=true`, zero Hugging Face download).
- [ ] Speak `"What is Next.js?"` into the microphone: confirm transcript arrives without downloading model weights and KB fast-path returns an answer.
- [ ] Reconnect network, configure an LLM key (stored in Windows Credential Manager / keyring), and verify fallback / `hybrid` answers work.
- [ ] Test system audio loopback capture, `Ctrl+Shift+\` (Hide/Unhide), `Ctrl+Shift+L` (Mic toggle), `Ctrl+Shift+T` (Click-through), and `Ctrl+Shift+Q` (Exit stops Python sidecar cleanly in Task Manager).
- [ ] Uninstall via Windows Apps & Features and verify install directory is removed cleanly.
