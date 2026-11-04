# Interview Assistant (MVP)

Gradual desktop AI interview coach. Reuses `../data/questions.v2.json`.

## Defaults chosen

- Lives in `Interview/assistant/` (not separate repo)
- Caveman + plan rules under `../.cursor/rules/`
- **No Rust on this machine yet** → browser Vite MVP first; Tauri shell when Rust installed (`src-tauri/README.md`)

## Milestones in this folder

1. Overlay-style UI (opacity, clear, status)
2. Web Speech STT + live transcript + debounce finalize
3. OpenRouter streaming + abort on new question + model fallback
4. Keyword fast-path against KB; LLM only if weak match

## Run

```bash
cd assistant
cp .env.example .env   # add VITE_OPENROUTER_API_KEY
npm install
npm run dev
```

Open http://localhost:5173 — use Chrome/Edge for mic.

Manual check without mic: **Type Q**.

## Self-check

```bash
npx tsx src/features/rag/fastPath.check.ts
```

## Privacy

- Mic starts only on button click
- API key via `.env` (never commit)
- No screen capture in this MVP
