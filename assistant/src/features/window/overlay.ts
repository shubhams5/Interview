import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../setup/runtime";

export async function setAlwaysOnTop(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_always_on_top", { enabled });
}

/**
 * Click-through: mouse events pass to windows below.
 * Restore with Ctrl+Shift+Space — do not leave user locked out without escape.
 */
export async function setClickThrough(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_click_through", { enabled });
}

export async function setOverlayVisible(visible: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_overlay_visible", { visible });
}

/** Register global shortcuts via Tauri plugin (desktop only). */
export async function registerOverlayShortcuts(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { register, isRegistered } = await import("@tauri-apps/plugin-global-shortcut");
    const toggleOverlay = "CommandOrControl+Shift+A";
    const toggleClick = "CommandOrControl+Shift+Space";

    if (!(await isRegistered(toggleOverlay))) {
      await register(toggleOverlay, async () => {
        await invoke("toggle_overlay_visible");
      });
    }
    if (!(await isRegistered(toggleClick))) {
      await register(toggleClick, async () => {
        await invoke("toggle_click_through");
      });
    }
    return "Ctrl+Shift+A toggle overlay · Ctrl+Shift+Space toggle click-through";
  } catch (err) {
    return `Shortcuts unavailable: ${err instanceof Error ? err.message : String(err)}`;
  }
}
