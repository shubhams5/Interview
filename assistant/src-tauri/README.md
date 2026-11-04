# Tauri shell (blocked until Rust installed)

Native floating overlay (always-on-top, transparency, global shortcuts) needs:

1. Install Rust: https://rustup.rs/
2. Install WebView2 (Windows usually has it)
3. From `assistant/`: `npm install -D @tauri-apps/cli @tauri-apps/api` then `npx tauri init` / `npx tauri dev`

Until then, use browser MVP:

```bash
cd assistant
npm run dev
```

Chrome/Edge required for Web Speech STT.
