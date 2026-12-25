import { useEffect } from "react";
import type { AnswerHistoryEntry } from "./answerHistory";
import { UiIcon } from "./UiIcon";

export interface HistoryDrawerProps {
  open: boolean;
  items: AnswerHistoryEntry[];
  persisted: boolean;
  onClose: () => void;
  onSelect: (entry: AnswerHistoryEntry) => void;
  onClear: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function HistoryDrawer({
  open,
  items,
  persisted,
  onClose,
  onSelect,
  onClear,
}: HistoryDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="history-drawer"
      role="dialog"
      aria-label="Answer history"
      aria-modal="false"
    >
      <div className="history-drawer-head">
        <span className="history-drawer-title">
          History ({items.length})
          <span className="history-drawer-mode">
            {persisted ? " · Saved locally" : " · Session only"}
          </span>
        </span>
        <div className="history-drawer-actions">
          <button
            type="button"
            className="danger-btn history-clear-btn"
            disabled={items.length === 0}
            onClick={onClear}
          >
            Clear history
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close history"
            title="Close history (Esc)"
            onClick={onClose}
          >
            <UiIcon name="close" />
          </button>
        </div>
      </div>
      <div className="history-drawer-list">
        {items.length === 0 ? (
          <p className="hint history-empty">
            No answers yet in this session. Completed questions and answers appear here (up to 20).
          </p>
        ) : (
          items.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="history-item"
              onClick={() => {
                onSelect(entry);
                onClose();
              }}
            >
              <span className="history-item-q">{entry.question}</span>
              <span className="history-item-meta">
                {formatTime(entry.createdAt)}
                {entry.llmProvider ? ` · ${entry.llmProvider}` : entry.mode === "kb" ? " · KB" : ""}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
