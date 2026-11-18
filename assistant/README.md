# Interview Assistant

Local-first Windows teleprompter overlay for interview practice. Reuses `../data/questions.v2.json`.

## Prerequisites

- Node.js 20+
- Chrome/Edge for browser Web Speech
- Desktop: Rust + WebView2 (`npm run tauri:dev` from **this** folder)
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

http://localhost:5173 — tray/teleprompter window APIs inactive in browser.

## Windows desktop (teleprompter + tray)

```bash
cd assistant
npm run tauri:dev
```

Defaults: frameless, always-on-top, **skip taskbar**, top-centered strip, system tray icon.

### System tray

| Action | Behavior |
|---|---|
| Left-click tray | Open / focus teleprompter |
| Open Teleprompter | Show window |
| Hide Window | Hide (process stays alive; mic keeps running) |
| Start / Stop Listening | Emits to UI (does not require visible window for Stop) |
| Settings | Show + open settings |
| Exit | Quit app, clear click-through, hide tray |

Close (X) **hides** to tray — does not exit. Use tray **Exit** or `Ctrl+Shift+Q`.

### Dragging

**Yes — drag allowed.** Grab the left header strip (`⋮⋮` + status). Buttons on the right stay clickable (not a drag region). Frameless window needs this region to move.

### Default global shortcuts

| Shortcut | Action |
|---|---|
| Ctrl+Shift+A | Show / hide teleprompter |
| Ctrl+Shift+L | Start / stop listening |
| Ctrl+Shift+↑ / ↓ | Scroll answer |
| Ctrl+Shift+Space | Toggle click-through (restore interaction) |
| Ctrl+Shift+, | Open settings |
| Ctrl+Shift+Q | Exit application |

Shortcuts are fixed defaults (registered in Rust). Avoid remapping OS-reserved combos.

### Teleprompter settings (persisted)

- Top offset (sit below webcam)
- Width / height / horizontal align
- Font size, line height, answer max height
- Opacity, always-on-top, frameless, skip taskbar
- Compact / Expanded display mode

### Local STT

```bash
pip install -r scripts/requirements-stt.txt
python scripts/local_stt_server.py
```

Health: http://127.0.0.1:8765/health

## OpenRouter

Settings → Save API key. Desktop uses OS keyring; browser uses `localStorage` or `VITE_` for local dev only (bundled into JS — not for production keys).

## Screen capture / privacy (honest limits)

- This is a **normal always-on-top window**. It is **not** invisible to screen sharing, recording, or monitoring software.
- `skipTaskbar` only hides the taskbar button; tray icon remains.
- Click-through only passes mouse events — does not hide pixels from capture.
- Do not use this app to conceal AI assistance from interviewers.

## Build / check

```bash
npm run check:fastpath
npm run check:retrieval
npm run build
npm run lint
npm run tauri:build   # needs Rust
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| No tray icon | Rebuild with `tray-icon` feature; check notification area overflow |
| Window gone | Tray → Open, or Ctrl+Shift+A |
| Click-through stuck | Ctrl+Shift+Space |
| Mic still on while hidden | Expected — Stop Listening / Ctrl+Shift+L |
| `EBUSY` file watcher on `target\` | Harmless Windows lock noise during cargo build |
| Vite missing plugin-global-shortcut | Not required — shortcuts are Rust-only |

## Known limitations

- Desktop STT needs Python server + model download
- Shortcut remapping not runtime-configurable yet
- PDF import not bundled (txt/md/paste)
- No screen-share exclusion / stealth
- Embedding retrieval is local n-gram hash, not a neural model
