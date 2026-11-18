import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../setup/runtime";

export async function setAlwaysOnTop(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_always_on_top", { enabled });
}

/**
 * Click-through: mouse events pass to windows below.
 * Restore with Ctrl+Shift+Space — registered in Rust setup (no JS plugin import).
 */
export async function setClickThrough(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_click_through", { enabled });
}

export async function setOverlayVisible(visible: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_overlay_visible", { visible });
}

/** Shortcuts registered natively in src-tauri setup — hint only for UI. */
export async function registerOverlayShortcuts(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return "Ctrl+Shift+A toggle overlay · Ctrl+Shift+Space toggle click-through";
}
