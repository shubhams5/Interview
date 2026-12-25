import { useEffect, useRef, useState, type RefObject } from "react";
import { DEFAULT_SHORTCUTS, type OverlaySettings } from "../../types";
import { UiIcon } from "./UiIcon";

export interface FooterBarProps {
  listening: boolean;
  finalizing: boolean;
  starting: boolean;
  draft: string;
  settings: OverlaySettings;
  draftInputRef: RefObject<HTMLInputElement | null>;
  onToggleListen: () => void;
  onClearSession: () => void;
  onDraftChange: (value: string) => void;
  onManualSubmit: () => void;
  onAskDetailed: () => void;
  onScrollAnswer: (dir: "up" | "down" | "top") => void;
  onOpacityInput: (value: number) => void;
  onToggleShortcutBar: (visible: boolean) => void;
}

export function FooterBar({
  listening,
  finalizing,
  starting,
  draft,
  settings,
  draftInputRef,
  onToggleListen,
  onClearSession,
  onDraftChange,
  onManualSubmit,
  onAskDetailed,
  onScrollAnswer,
  onOpacityInput,
  onToggleShortcutBar,
}: FooterBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!menuWrapRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <>
      <footer className="overlay-footer">
        <button
          type="button"
          className={listening ? "icon-btn danger-btn" : "icon-btn primary"}
          aria-label={
            finalizing
              ? "Finalizing"
              : starting
                ? "Starting"
                : listening
                  ? "Stop mic"
                  : "Start mic"
          }
          title={
            finalizing
              ? "Finalizing…"
              : starting
                ? "Starting…"
                : `${listening ? "Stop mic" : "Start mic"} (${DEFAULT_SHORTCUTS.toggleListen})`
          }
          disabled={finalizing || starting}
          onClick={onToggleListen}
        >
          <UiIcon name={listening ? "micOff" : "mic"} />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Clear"
          title={`Clear (${DEFAULT_SHORTCUTS.clear})`}
          onClick={onClearSession}
        >
          <UiIcon name="clear" />
        </button>
        <input
          ref={draftInputRef}
          type="text"
          className="draft-input ask-draft"
          value={draft}
          placeholder="Ask anything…"
          aria-label="Manual question"
          title="Enter submits question"
          disabled={finalizing || starting}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            onManualSubmit();
          }}
        />
        <button
          type="button"
          className="icon-btn"
          aria-label="Ask"
          title="Ask (Enter)"
          onClick={onManualSubmit}
          disabled={finalizing || starting}
        >
          <UiIcon name="send" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="More detail"
          title={`More detail (${DEFAULT_SHORTCUTS.moreDetail})`}
          onClick={onAskDetailed}
          disabled={finalizing || starting}
        >
          <UiIcon name="detail" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Scroll up"
          title={`Scroll up (${DEFAULT_SHORTCUTS.scrollUp})`}
          onClick={() => onScrollAnswer("up")}
        >
          <UiIcon name="up" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Scroll down"
          title={`Scroll down (${DEFAULT_SHORTCUTS.scrollDown})`}
          onClick={() => onScrollAnswer("down")}
        >
          <UiIcon name="down" />
        </button>
        <div className="overflow-menu-wrap" ref={menuWrapRef}>
          <button
            type="button"
            className={menuOpen ? "icon-btn active" : "icon-btn"}
            aria-label="More controls"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            title="More controls"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <UiIcon name="more" />
          </button>
          {menuOpen && (
            <div className="overflow-menu" role="dialog" aria-label="Quick controls">
              <label className="overflow-menu-row">
                <span className="overflow-menu-label">
                  <UiIcon name="opacity" />
                  <span>Opacity</span>
                  <span className="range-value">
                    {Math.round(settings.opacity * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  aria-label="Overlay opacity"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={settings.opacity}
                  onChange={(e) => onOpacityInput(Number(e.target.value))}
                />
              </label>
              <label className="settings-check overflow-menu-check">
                <input
                  type="checkbox"
                  checked={settings.showShortcutBar}
                  onChange={(e) => onToggleShortcutBar(e.target.checked)}
                />
                Show shortcut strip
              </label>
            </div>
          )}
        </div>
      </footer>
      {settings.showShortcutBar && (
        <div className="shortcut-bar" aria-label="Keyboard shortcuts">
          <div className="shortcut-bar-items">
            <span>
              <kbd>{DEFAULT_SHORTCUTS.toggleListen}</kbd> Mic
            </span>
            <span>
              <kbd>{DEFAULT_SHORTCUTS.clear}</kbd> Clear
            </span>
            <span>
              <kbd>{DEFAULT_SHORTCUTS.toggleWindow}</kbd> Hide/Unhide
            </span>
            <span>
              <kbd>{DEFAULT_SHORTCUTS.toggleClickThrough}</kbd> Click-through
            </span>
            <span>
              <kbd>{DEFAULT_SHORTCUTS.openSettings}</kbd> Settings
            </span>
          </div>
          <button
            type="button"
            className="shortcut-dismiss-btn"
            aria-label="Dismiss shortcut strip"
            title="Hide shortcut strip (re-enable in More controls or Settings)"
            onClick={() => onToggleShortcutBar(false)}
          >
            <UiIcon name="close" />
          </button>
        </div>
      )}
    </>
  );
}
