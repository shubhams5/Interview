# Interview Assistant

Local-first Windows teleprompter for interview practice. Reuses `../data/questions.v2.json`.

## UI layout

**Compact:** drag handle + status · large answer · live strip · mic/clear/opacity  
**Expanded:** same + question · settings · diagnostics (collapsible)

Diagnostics (setup status, shortcuts, STT timings) live under **Settings → Diagnostics**, not the answer area.

## Dragging

Drag the left header (`⋮⋮` + status) via Tauri `startDragging()`  
(requires `core:window:allow-start-dragging`). Buttons stay clickable.

## Opacity

Footer slider + Settings slider. Persisted. Applied last after Win32 style changes so click-through/show-hide do not reset alpha.

## Run

```bash
cd assistant
npm install
npm run tauri:dev    # desktop + tray
# or
npm run dev          # browser only
```

## Audio input (Windows desktop)

Settings → **Audio Input**:

| Mode | Capture |
|---|---|
| Microphone only | getUserMedia → local STT |
| System audio only | WASAPI loopback on selected playback device → local STT |
| Both | Separate sessions; live shows `[mic]` / `[system]`; auto-submit uses **system** finals |

Loopback uses Microsoft WASAPI loopback recording (cpal opens an *input* stream on a *render* endpoint with `AUDCLNT_STREAMFLAGS_LOOPBACK`). Not a microphone API.

- Windows 10/11, desktop `tauri:dev` / installer only (not browser).
- Pick playback device that actually plays the call/meeting audio.
- Start/Stop via mic button — recording indicator in Settings while active.
- Capture is user-initiated and visible. No covert recording / no bypass of meeting controls.
- Streams are **not** mixed into one PCM buffer; source identity preserved.

**Test capture vs recognition:** play a known WAV through the selected playback device. Level meter should move (capture OK). Transcription still needs speech + local STT server.

## Local STT

```bash
pip install -r scripts/requirements-stt.txt
python scripts/local_stt_server.py --preload
# or let the app POST /warmup at launch (loads model once)
```

App launch prepares audio async (devices, mic permission warm, AudioContext, STT `/health`+`/warmup`). Start Mic activates capture only — no repeated health probes when cache warm. First PCM flush at 200 ms, then 600 ms.

## Knowledge base (JSONL v3)

Source of truth: `data/questions.v2.json`. Generated: `data/kb/records.jsonl`
(Vite copy at `assistant/public/kb/records.jsonl` is gitignored; `kb:sync` recreates it).

```bash
npm run kb:sync             # regenerate from questions.v2.json (+ id-aliases / aliases-overlay)
npm run kb:check            # exit 1 if generated file is stale
npm run check:ingest
```

`npm run dev` and `npm run build` run `kb:sync` first.

Hybrid retrieval: exact → alias → BM25 + keyword + n-gram semantic → RRF → confidence bands.
HIGH confidence returns stored answer (no LLM). MEDIUM uses hits as LLM context. LOW skips weak KB citations.

Settings → **Knowledge base**: search, file import (md/json/jsonl/txt), GitHub inspect with licence gate.

## LLM providers

Settings → **AI provider**:

| Mode | Behavior |
|---|---|
| Ollama | Local OpenAI-compatible `http://127.0.0.1:11434/v1` (default `qwen2.5:3b`) |
| OpenRouter | Cloud provider; save its key in Settings → AI provider |
| Groq / Gemini | Cloud providers; save keys in Tauri Settings → AI provider |
| Ollama → OpenRouter | Explicit fallback only if Ollama yields no tokens |
| OpenRouter → Ollama | Explicit fallback only if OpenRouter yields no tokens |

Tauri saves cloud provider keys in the Windows OS keyring. Auto chain order is
Groq → Gemini → OpenRouter → Ollama. In browser mode, OpenRouter can be saved
in Settings; Groq/Gemini need `RAG_GROQ_API_KEY` / `RAG_GEMINI_API_KEY` on a
manually started backend.

Answer length: Quick (default, ~80 tok) / Balanced / Detailed. Footer **More detail** re-asks at Detailed.

Uses existing Docker `jobcopilot_ollama` — does not create containers or pull models.

```bash
npm run bench:ollama
# node scripts/llm_benchmark.mjs --model qwen2.5:3b --rounds 3
```

On i5-10310U expect ~9 tok/s (3B) / ~4 tok/s (7B) — not assumed faster than OpenRouter.

### Actual utterance / audio limits (local-http)

| Limit | Value |
|---|---|
| Sample rate | 16000 Hz |
| Flush interval (`chunkMs`) | 600 ms |
| Silence RMS threshold | 0.01 |
| Silence commit | 900 ms after speech |
| Min speech before commit | 400 ms |
| Max server buffer | 12 s (trim oldest) |
| ScriptProcessor buffer | 4096 samples |
| Submit debounce (`pauseMs`) | 900 ms (settings) |
| Min submit length | 8 chars (lifecycle heuristic) |
| Character truncation | **none** |

Web Speech: each `isFinal` chunk is one utterance (not full session dump).

### Question lifecycle

1. **Start mic** → reset utterance buffer; keep prior Q/A; status Listening (● REC)  
2. Partials → `livePartial` only (never overwrite submitted question/answer)  
3. **Stop mic** → Finalizing → wait in-flight STT → flush last chunk → combine segments → auto-submit (no Ask click) → Searching → Generating  
4. Setting **Automatic submission on silence** (default ON): silence commits + auto-ask while mic stays on. OFF: hold until Stop mic, then one finalize+submit  
5. Manual **Ask**: draft → finalized → live (same pipeline)  
6. Answer stays visible when mic restarts; Clear bumps epoch (cancels stale STT/LLM)  
5. Clear bumps `clearEpoch` so late async cannot restore UI; mic keeps running  

### STT latency stages (Diagnostics)

Instrumented: `health`, `mic-open`, `http-roundtrip`, `server-infer`, `parse`, `final-emit`.  
Typical after preload: interim HTTP+infer often hundreds of ms–few seconds on CPU `base.en`; first load without `--preload` much slower.

## Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+Shift+\` | Hide / unhide |
| `Ctrl+Shift+L` | Mic start/stop |
| `Ctrl+Shift+K` | More detail |
| `Ctrl+Shift+Backspace` | Clear session |
| `Ctrl+Shift+PgUp` / `Ctrl+Shift+PgDn` | Scroll answer |
| `Ctrl+Shift+T` | Click-through |
| `Ctrl+Shift+;` | Settings |
| `Ctrl+Shift+Q` | Exit |

## Checks

```bash
npm run check:all
npm run e2e:smoke          # hermetic process smoke (fake backend)
# docs: ../docs/TESTING.md
npm run build
npm run lint
```

## Privacy / capture

Ghost mode is enabled by default in the desktop app (`SetWindowDisplayAffinity` with `WDA_EXCLUDEFROMCAPTURE` on Windows), excluding the overlay from Teams/Meet/Zoom screen shares and video recordings while keeping it visible on your screen. Toggle via the top-bar **Ghost** button or **Settings → General → Ghost mode**.
