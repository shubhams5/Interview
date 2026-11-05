# Tauri shell

Project config lives here: `tauri.conf.json`.

## Run desktop app (needs Rust + WebView2)

From `assistant/`:

```bash
npm install
npm run tauri:dev
```

Build installer:

```bash
npm run tauri:build
```

## If CLI says "Couldn't recognize the current folder as a Tauri project"

Run commands from **`assistant/`** (parent of `src-tauri`), not from repo root:

```bash
cd assistant
npm run tauri:dev
```

## No Rust on locked machines

Use browser MVP instead:

```bash
cd assistant
npm run dev
```

## Mic shows `not-allowed` after deny

WebView remembers deny. Quit app, delete folder, relaunch:

`%LOCALAPPDATA%\com.interview.assistant\EBWebView`

Also check Windows Settings → Privacy → Microphone → allow desktop apps.
