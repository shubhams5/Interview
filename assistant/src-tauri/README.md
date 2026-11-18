# Tauri shell

Config: `tauri.conf.json`. Run from **`assistant/`**, not repo root.

```bash
cd assistant
npm install
npm run tauri:dev
```

## Mic

WebView2 Web Speech fails with `network`. Use `scripts/local_stt_server.py` or browser `npm run dev`.

## Secrets

`secret_set` / `secret_get` / `secret_delete` use OS keyring (`com.interview.assistant`).

## Overlay

- Opacity: `set_window_opacity` (Win32 layered)
- Always on top / click-through / show-hide commands
- Global shortcuts registered from frontend plugin

No screen-capture exclusion / stealth behavior.
