import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauriRuntime } from "../setup/runtime";

/**
 * Start native window drag via Tauri 2 API.
 * Requires capability: core:window:allow-start-dragging
 * Call from mousedown on a dedicated drag handle — not on buttons/inputs.
 */
export async function startWindowDrag(ev?: { button: number }): Promise<void> {
  if (!isTauriRuntime()) return;
  if (ev && ev.button !== 0) return;
  try {
    await getCurrentWindow().startDragging();
  } catch {
    /* permission missing or unsupported */
  }
}
