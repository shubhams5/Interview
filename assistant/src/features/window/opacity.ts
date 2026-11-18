import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../setup/runtime";

/** Browser: CSS panel alpha. Tauri: native whole-window fade (WebView2 cannot see-through via CSS). */
export async function applyOverlayOpacity(opacity: number): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_window_opacity", { opacity });
}
