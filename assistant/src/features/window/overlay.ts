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

export async function setGhostMode(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_ghost_mode", { enabled });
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

export interface LayoutOpts {
  /** Settings panel open — grow window so content + sticky footer fit */
  settingsOpen?: boolean;
  /** Force click-through off (Settings must receive mouse) */
  forceInteractive?: boolean;
}

function resolveHeight(settings: OverlaySettings, settingsOpen?: boolean): number {
  if (settingsOpen) {
    const screenH =
      typeof window !== "undefined" ? window.screen.availHeight || 900 : 900;
    const target = Math.min(680, Math.max(520, screenH - 80));
    return Math.max(settings.windowHeight, target);
  }
  if (settings.displayMode === "compact") return settings.windowHeight;
  return Math.max(settings.windowHeight, 420);
}

/** Position only — safe on resize; does not touch click-through / opacity. */
export async function applyWindowPosition(
  settings: OverlaySettings,
  opts: LayoutOpts = {}
): Promise<void> {
  if (!isTauriRuntime()) return;
  await positionTeleprompter({
    topOffset: settings.topOffset,
    width: Math.max(settings.windowWidth, opts.settingsOpen ? 520 : 320),
    height: resolveHeight(settings, opts.settingsOpen),
    align: settings.horizontalAlign,
  });
}

/**
 * Apply chrome + placement.
 * Opacity applied LAST — Win32 click-through / layered style changes clear alpha.
 */
export async function applyWindowLayout(
  settings: OverlaySettings,
  opts: LayoutOpts = {}
): Promise<void> {
  if (!isTauriRuntime()) return;
  const clickThrough = opts.forceInteractive ? false : settings.clickThrough;
  await setAlwaysOnTop(settings.alwaysOnTop);
  await setSkipTaskbar(settings.skipTaskbar);
  await setDecorations(!settings.frameless);
  await setClickThrough(clickThrough);
  await setGhostMode(settings.ghostMode);
  await applyWindowPosition(settings, opts);
  await applyOverlayOpacity(settings.opacity);
}

export function shortcutHintText(): string {
  const s = DEFAULT_SHORTCUTS;
  return `${s.toggleWindow} hide/unhide · ${s.toggleListen} mic · ${s.moreDetail} detail · ${s.clear} clear · ${s.scrollUp}/${s.scrollDown} scroll · ${s.toggleClickThrough} click-through · ${s.openSettings} settings · ${s.exit} exit`;
}

/** Shortcuts registered natively — UI hint only. */
export async function registerOverlayShortcuts(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return shortcutHintText();
}
