# Tauri shell — teleprompter + tray

Run from `assistant/`:

```bash
npm run tauri:dev
```

## Features (Rust)

- System tray (`tray-icon` feature): Open / Hide / Listen / Settings / Exit
- Close → hide (process + tray stay alive)
- `skipTaskbar`, always-on-top, frameless, opacity, click-through
- `position_teleprompter` clamps to monitor work area
- Global shortcuts emit `assistant-command` for listen/scroll/settings

No screen-capture stealth.
