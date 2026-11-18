# Interview Assistant

Local-first desktop/browser AI interview practice overlay. Reuses `../data/questions.v2.json`.

## Prerequisites

- Node.js 20+
- Chrome/Edge for browser Web Speech
- Optional desktop: Rust + WebView2 (`npm run tauri:dev` from **this** folder)
- Optional local STT: Python 3.10+ + `scripts/requirements-stt.txt`
- Optional LLM: OpenRouter API key

## Installation

```bash
cd assistant
npm install
cp .env.example .env   # optional; prefer Settings → Save API key
```

## Browser development

```bash
npm run dev
```

Open http://localhost:5173 — mic uses Web Speech in Chrome/Edge.

## Windows desktop development

Must run from **`assistant/`** (parent of `src-tauri`):

```bash
npm run tauri:dev
```

Build installer:

```bash
npm run tauri:build
```

WebView2 Web Speech is **not** used (Google STT `network` failure). Use local STT or Type/Ask.

### Overlay shortcuts (desktop)

| Shortcut | Action |
|---|---|
| Ctrl+Shift+A | Show/hide overlay |
| Ctrl+Shift+Space | Toggle click-through (restores interaction) |

Opacity slider fades whole HWND. Frameless window; drag via header. **No screen-share stealth** — not claimed, not implemented.

## Local STT (desktop mic)

1. Install Python deps (downloads Whisper model on first transcribe, ~150MB+ for `base.en`):

```bash
pip install -r scripts/requirements-stt.txt
python scripts/local_stt_server.py
```

2. Health check: http://127.0.0.1:8765/health
3. In app Settings → STT provider `auto` or `local-http`
4. Start mic

CPU OK for `base.en`. GPU: `--device cuda --compute-type float16`. Larger models: `--model small.en`.

If server down, Start mic fails with a clear error — **no silent provider switch**.

## OpenRouter configuration

- Settings → Save API key
- Desktop: OS credential store via Tauri (`keyring`)
- Browser: `localStorage` (or `VITE_OPENROUTER_API_KEY` in `.env` for local dev only — **embedded in JS bundle**)
- Models: Settings primary/fallback, or `VITE_OPENROUTER_MODEL` / `VITE_OPENROUTER_FALLBACK_MODEL`

Never commit keys. Keys are never logged.

## Retrieval architecture

1. Exact question match → cached answer  
2. Keyword score (`fastPath.ts`)  
3. Local n-gram hash embeddings (no model download; cached in `localStorage`)  
4. Hybrid rank  
5. Confidence thresholds → cache vs LLM  

Personal context (resume/JD/notes) stays separate; only sent to OpenRouter when user enables **Send personal context**.

## Build / check commands

```bash
npm run check:fastpath
npm run check:retrieval
npm run build
npm run lint
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| Mic `network` in Tauri | Expected for Web Speech. Use local STT or browser. |
| Mic `not-allowed` | Allow mic; or delete `%LOCALAPPDATA%\com.interview.assistant\EBWebView` |
| Local STT not ready | Start `local_stt_server.py`; check `/health` |
| OpenRouter 401 | Re-save key in Settings |
| Click-through stuck | Ctrl+Shift+Space |
| `Couldn't recognize … Tauri project` | `cd assistant` first |
| Vite: cannot resolve `@tauri-apps/plugin-global-shortcut` | Fixed — shortcuts are Rust-only now. Pull latest; restart `tauri:dev`. |
| `EBUSY … watch target\debug\…` | Harmless Windows file-lock noise during cargo build; ignore if build finishes. |

## Known limitations

- Desktop STT requires the Python server + model download (not bundled)
- PDF import not decoded (use `.txt`/`.md` or paste)
- Embedding provider is local hashing, not a neural model (paraphrase help is limited)
- Global shortcuts registered in Rust (`Ctrl+Shift+A` / `Ctrl+Shift+Space`); no JS shortcut package required
- No TTS; text answers only
- No undetectable / screen-share exclusion

## Privacy

- Mic starts only on button click
- Documents stay local unless user opts into LLM context send
- No automatic uploads
