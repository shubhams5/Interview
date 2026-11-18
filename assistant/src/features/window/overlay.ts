import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../setup/runtime";
import type { HorizontalAlign, OverlaySettings } from "../../types";
import { DEFAULT_SHORTCUTS } from "../../types";
import { applyOverlayOpacity } from "./opacity";

export async function setAlwaysOnTop(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_always_on_top", { enabled });
}

export async function setClickThrough(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_click_through", { enabled });
}

export async function setOverlayVisible(visible: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_overlay_visible", { visible });
}

export async function setSkipTaskbar(skip: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_skip_taskbar", { skip });
}

export async function setDecorations(decorations: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_decorations", { decorations });
}

export async function positionTeleprompter(opts: {
  topOffset: number;
  width: number;
  height: number;
  align: HorizontalAlign;
}): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("position_teleprompter", {
    topOffset: opts.topOffset,
    width: opts.width,
    height: opts.height,
    align: opts.align,
  });
}

export async function appQuit(): Promise<void> {
  if (!isTauriRuntime()) {
    window.close();
    return;
  }
  await invoke("app_quit");
}

/** Position only — safe on resize; does not touch click-through / opacity. */
export async function applyWindowPosition(settings: OverlaySettings): Promise<void> {
  if (!isTauriRuntime()) return;
  await positionTeleprompter({
    topOffset: settings.topOffset,
    width: settings.windowWidth,
    height:
      settings.displayMode === "compact"
        ? settings.windowHeight
        : Math.max(settings.windowHeight, 420),
    align: settings.horizontalAlign,
  });
}

/**
 * Apply chrome + placement.
 * Opacity applied LAST — Win32 click-through / layered style changes clear alpha.
 */
export async function applyWindowLayout(settings: OverlaySettings): Promise<void> {
  if (!isTauriRuntime()) return;
  await setAlwaysOnTop(settings.alwaysOnTop);
  await setSkipTaskbar(settings.skipTaskbar);
  await setDecorations(!settings.frameless);
  await setClickThrough(settings.clickThrough);
  await applyWindowPosition(settings);
  await applyOverlayOpacity(settings.opacity);
}

export function shortcutHintText(): string {
  const s = DEFAULT_SHORTCUTS;
  return `${s.toggleWindow} show/hide · ${s.toggleListen} mic · ${s.scrollUp}/${s.scrollDown} scroll · ${s.toggleClickThrough} click-through · ${s.exit} exit`;
}

/** Shortcuts registered natively — UI hint only. */
export async function registerOverlayShortcuts(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return shortcutHintText();
}
