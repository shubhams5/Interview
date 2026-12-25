# Testing guide

Hermetic by default: no real mic, no model downloads, no live LLM network (except optional live smoke).

## Privacy

See `docs/PRIVACY_REVIEW.md`. Optional local scan:

```bash
mkdir -p private-data
cp docs/privacy-terms.example.txt private-data/terms.txt
# edit terms
node scripts/privacy-scan.mjs
```

CI skips scan when `private-data/terms.txt` absent. Optional `private-data/*.json` packs merge on `npm run kb:sync`.

## Quick local

```bash
# Frontend (from assistant/)
npm ci
npm run lint
npm run build
npm run check:all
npm run kb:check

# Backend (from assistant/python-rag/)
pip install -r requirements.txt pytest
pytest -q

# Hermetic process smoke (spawns fake backend, kills after)
cd ../   # assistant/
npm run e2e:smoke
```

Live backend smoke (already running sidecar):

```bash
set E2E_BASE_URL=http://127.0.0.1:8787
set E2E_TOKEN=<same-as-RAG_TOKEN>
npm run e2e:smoke
```

## Frontend checks (`assistant/`)

| Command | Covers |
|---------|--------|
| `npm run lint` | oxlint |
| `npm run build` | `kb:sync` + `tsc` + Vite build |
| `npm run kb:sync` / `kb:check` | Generate/verify KB from `data/questions.v2.json` |
| `npm run check:all` | All hermetic FE checks below |
| `check:lifecycle` | Session lifecycle |
| `check:ingest` | KB ingest helpers |
| `check:topic` | Topic normalize |
| `check:dup` | Duplicate detection |
| `check:progressive` | Progressive disclosure |
| `check:react` | React extract |
| `check:persist` | Persist helpers |
| `check:kb-api` | KB API client shapes |
| `check:kb-overview` | KB single-source-of-truth counts & out-of-sync banner detection |
| `check:latency` | Question latency tracker |
| `check:stt-core` | STT HTTP core (no mic) |
| `check:stream` | SSE streamAnswer parser |
| `check:question` | Question detector / submit gate |
| `check:settings` | Settings storage defaults, migrations, Groq default (`openai/gpt-oss-20b`), `answerFont`, `showShortcutBar`, `persistHistory`, `onboardingCompleted` |
| `check:settings-ui` | Settings window presets, inline range/timeout validation, and dirty-tab tracking |
| `check:diagnostics` | Redacted diagnostics report (excludes secrets, prompts, and transcript text) |
| `check:markdown` | Markdown block/inline parsing, plain-text conversion, and `MarkdownAnswer` render structure |
| `check:live-announce` | Sentence-boundary polite `aria-live` streaming announcement throttling |
| `check:history` | Answer history 20-entry limit, clear behavior, persistence on/off, and secret-field stripping |
| `check:answer-length` | Answer length mode token budgets |
| `npm run e2e:smoke` | Process-level health / ready / identity / ask / stream / 401 |

## Backend tests (`assistant/python-rag/`)

| Command | Covers |
|---------|--------|
| `pytest -q` | Full suite (407 passed; skips bundled-seed test locally when unstaged, fails fast in `CI` if staging breaks) |
| `pytest tests/test_spoken_variant_routing.py tests/test_speech_normalization_rag.py tests/test_prompt_regressions.py -q` | Spoken-term normalization, prompt regressions, and 40+ variant routing on frozen + generated KB |
| `pytest tests/test_e2e_hermetic.py -q` | Step 10 hermetic e2e: ready/health, auth reject, STT happy path, KB bypass LLM, 429 fallback, stream + latency |
| `pytest tests/test_step9_security.py -q` | Token required, identity, secrets migration |
| `pytest tests/test_stt_*.py -q` | STT window / latest-wins / API |
| `pytest tests/test_registry_chain.py -q` | Provider chain / retry / cooldown |
| `pytest tests/test_latency.py -q` | Latency helpers + metadata keys |

Individual modules under `tests/` map to retrieval, KB routing, orchestrator, import/index, embeddings (mocked encoder), lifecycle/CORS/bind.

## CI (`.github/workflows/assistant.yml`)

On `assistant/**`, `data/**`, `scripts/**` changes:

1. **Assistant frontend** — `npm ci` → `kb:sync` → `kb:check` → `lint` → `build` → `check:all`
2. **Assistant python-rag** — install deps → KB sync check → stage bundled KB seed (`prepare-package-resources.mjs`) → spoken-variant & prompt gate → `pytest -q` → `npm run e2e:smoke` (hermetic)

## Diagnostic & gap scripts (local)

* `node assistant/scripts/kb_gap_check.mjs` — checks `data/questions.v2.json` topics for missing basic definitions and writes `data/kb-gap-proposal.json` without editing the KB.
* `python assistant/python-rag/scripts/bench_stt_prompt.py` — measures Faster-Whisper latency with and without `initial_prompt` + `hotwords`.
* `python assistant/python-rag/scripts/profile_stt.py` — profiles cold vs warm VAD, inference, and post-processing latencies.

Repo-wide question validation: `.github/workflows/validate.yml` → `node scripts/validate-questions-v2.js`.

## Hermetic e2e server

`python -m app.e2e_server` (from `python-rag/`) sets `RAG_E2E_FAKE=1`, picks a free port / temp data dir, installs fake STT + LLM, prints:

```text
E2E_READY base_url=http://127.0.0.1:PORT token=... data_dir=...
```

Used by `scripts/e2e_smoke.mjs` when `E2E_BASE_URL` is unset.
