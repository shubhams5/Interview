# Interview Assistant (MVP)

Gradual desktop AI interview coach. Reuses `../data/questions.v2.json`.

## Works without full setup

App must not crash if pieces missing. UI shows **Setup status**:

| Piece | Without it |
|---|---|
| Rust / Tauri | Browser mode OK. Banner: MISSING desktop shell |
| OpenRouter key | KB fast-path + best-hit fallback still work |
| Web Speech / mic | **Type Q** still works; mic button disabled |

## Run (this locked machine or GitHub clone)

```bash
cd assistant
cp .env.example .env   # optional until you want LLM
npm install
npm run dev
```

Open http://localhost:5173 — Chrome/Edge for mic.

## Other machine (has Rust) — desktop shell later

1. Install Rust (`rustup`)
2. Follow `src-tauri/README.md`
3. `npx tauri init` then `npx tauri dev`

## Self-check

```bash
npm run check:fastpath
npm run build
```

## Privacy

- Mic starts only on button click
- API key via `.env` (never commit)
- No screen capture in this MVP
