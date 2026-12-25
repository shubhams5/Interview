import { useEffect, useRef, useState, type RefObject } from "react";
import { SLOW_TTFT_STREAK } from "../llm/provider";
import { answerSourceLabel, type SessionState } from "../session/lifecycle";
import { DEFAULT_SHORTCUTS, type OverlaySettings, type RetrievedHit } from "../../types";
import type { AnswerHistoryEntry } from "./answerHistory";
import { HistoryDrawer } from "./HistoryDrawer";
import type { LastCompletedAnswer } from "./hooks/useAnswerStream";
import { nextLiveAnnouncement } from "./liveAnnounce";
import { MarkdownAnswer } from "./MarkdownAnswer";
import { UiIcon } from "./UiIcon";

export interface MainAnswerViewProps {
  session: SessionState;
  answerText: string;
  sources: RetrievedHit[];
  lastCompleted: LastCompletedAnswer | null;
  history: AnswerHistoryEntry[];
  historyOpen: boolean;
  settings: OverlaySettings;
  compact: boolean;
  listening: boolean;
  slowTtftStreak: number;
  ignoredStatementHint: string | null;
  externalContextWarn: boolean;
  copyFeedback: "idle" | "plain" | "markdown" | "error";
  answerScrollRef: RefObject<HTMLDivElement | null>;
  draftInputRef: RefObject<HTMLInputElement | null>;
  onScrollAnswer: (dir: "up" | "down" | "top") => void;
  onSetDraft: (value: string) => void;
  onRestoreLastAnswer: () => void;
  onCopyAnswer: (format: "plain" | "markdown") => void;
  onStopGenerating: () => void;
  onRegenerate: () => void;
  onToggleHistory: () => void;
  onCloseHistory: () => void;
  onSelectHistory: (entry: AnswerHistoryEntry) => void;
  onClearHistory: () => void;
  onAskIgnoredStatement: (question: string) => void;
  onDismissIgnoredStatement: () => void;
}

export function MainAnswerView({
  session,
  answerText,
  sources,
  lastCompleted,
  history,
  historyOpen,
  settings,
  compact,
  listening,
  slowTtftStreak,
  ignoredStatementHint,
  externalContextWarn,
  copyFeedback,
  answerScrollRef,
  draftInputRef,
  onScrollAnswer,
  onSetDraft,
  onRestoreLastAnswer,
  onCopyAnswer,
  onStopGenerating,
  onRegenerate,
  onToggleHistory,
  onCloseHistory,
  onSelectHistory,
  onClearHistory,
  onAskIgnoredStatement,
  onDismissIgnoredStatement,
}: MainAnswerViewProps) {
  const [answerScrolled, setAnswerScrolled] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const announcedLenRef = useRef(0);

  useEffect(() => {
    const el = answerScrollRef.current;
    setAnswerScrolled(Boolean(el && el.scrollTop > 40));
  }, [answerText, answerScrollRef]);

  useEffect(() => {
    if (session.status === "searching" || session.status === "idle") {
      announcedLenRef.current = 0;
    }
    const next = nextLiveAnnouncement(
      session.answer,
      session.status,
      announcedLenRef.current
    );
    announcedLenRef.current = next.announcedLength;
    if (next.announcement) {
      setLiveAnnouncement(next.announcement);
    } else if (session.status === "idle" && !session.answer) {
      setLiveAnnouncement("");
    }
  }, [session.answer, session.status]);

  const isEmptyIdle = !session.answer && session.status === "idle" && !listening;
  const isGenerating = session.status === "streaming" || session.status === "searching";
  const hasAnswer = Boolean(session.answer.trim());
  const canRegenerate =
    session.status === "complete" && Boolean(session.submittedQuestion.trim());

  return (
    <>
      <section className="section section-answer">
        <div className="label-row">
          <p className="label">Answer</p>
          {answerSourceLabel(session) && (
            <span
              className="answer-badge"
              title={
                sources.map((s) => s.question || s.topic).filter(Boolean).join(" · ") ||
                undefined
              }
            >
              {session.mode === "kb" || session.mode === "fast-path"
                ? sources.length > 1
                  ? `KB Grounded · ${sources.length} sources`
                  : "KB Grounded"
                : answerSourceLabel(session)}
            </span>
          )}
          {answerSourceLabel(session) && session.tokenBudget != null && (
            <span
              className="answer-budget"
              title={`Effective token budget (${session.answerLengthResolved ?? settings.answerLengthMode})`}
            >
              {session.tokenBudget} tok
            </span>
          )}
          <div className="answer-actions">
            {isGenerating && (
              <button
                type="button"
                className="answer-action-btn danger-btn"
                aria-label="Stop generating"
                title="Stop generating"
                onClick={onStopGenerating}
              >
                <UiIcon name="stop" />
                <span>Stop</span>
              </button>
            )}
            {canRegenerate && (
              <button
                type="button"
                className="answer-action-btn"
                aria-label="Regenerate answer"
                title="Regenerate answer"
                onClick={onRegenerate}
              >
                <UiIcon name="refresh" />
                <span>Regenerate</span>
              </button>
            )}
            {hasAnswer && (
              <>
                <button
                  type="button"
                  className="answer-action-btn"
                  aria-label="Copy answer"
                  title="Copy answer as plain text (Ctrl+Shift+C)"
                  onClick={() => onCopyAnswer("plain")}
                >
                  <UiIcon name={copyFeedback === "plain" ? "check" : "copy"} />
                  <span>{copyFeedback === "plain" ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  className="answer-action-btn"
                  aria-label="Copy answer as markdown"
                  title="Copy answer as markdown"
                  onClick={() => onCopyAnswer("markdown")}
                >
                  <span>{copyFeedback === "markdown" ? "Copied MD" : "MD"}</span>
                </button>
              </>
            )}
            <button
              type="button"
              className={historyOpen ? "answer-action-btn active" : "answer-action-btn"}
              aria-label="Answer history"
              aria-expanded={historyOpen}
              title="Answer history (Ctrl+Shift+H)"
              onClick={onToggleHistory}
            >
              <UiIcon name="history" />
              <span>{history.length > 0 ? `History (${history.length})` : "History"}</span>
            </button>
            {answerScrolled && (
              <button
                type="button"
                className="jump-top-btn"
                aria-label="Jump to top"
                title="Jump to top"
                onClick={() => onScrollAnswer("top")}
              >
                <UiIcon name="top" />
                <span>Jump to top</span>
              </button>
            )}
          </div>
        </div>
        <HistoryDrawer
          open={historyOpen}
          items={history}
          persisted={settings.persistHistory}
          onClose={onCloseHistory}
          onSelect={onSelectHistory}
          onClear={onClearHistory}
        />
        <div
          className="scroll-box answer-scroll"
          ref={answerScrollRef}
          onScroll={(e) => {
            setAnswerScrolled(e.currentTarget.scrollTop > 40);
          }}
        >
          {isEmptyIdle ? (
            <div className="empty-state">
              <p className="empty-state-title">Waiting for a question…</p>
              <p className="empty-state-hint">
                Press <kbd>{DEFAULT_SHORTCUTS.toggleListen}</kbd> to start the microphone, or
                type a question below and press <kbd>Enter</kbd>.
              </p>
              {lastCompleted && (
                <button
                  type="button"
                  className="empty-state-btn"
                  onClick={onRestoreLastAnswer}
                >
                  Show last answer
                </button>
              )}
            </div>
          ) : (
            <MarkdownAnswer text={answerText} />
          )}
        </div>
        <div className="sr-only" aria-live="polite" aria-atomic="false">
          {liveAnnouncement}
        </div>
        {session.enhancing && (
          <p className="hint enhance-hint">Generating explanation…</p>
        )}
        {session.enhanceError && (
          <p className="hint enhance-fail">{session.enhanceError}</p>
        )}
        {slowTtftStreak >= SLOW_TTFT_STREAK && (
          <p className="hint warn">
            First token took &gt;2s on {slowTtftStreak} consecutive answers — check provider
            latency or reorder the provider chain in Settings.
          </p>
        )}
        {!compact && sources.length > 0 && (
          <p className="sources">
            {session.mode === "kb" || session.mode === "fast-path"
              ? "KB sources: "
              : "Sources: "}
            {sources
              .slice(0, 6)
              .map((s) => {
                const title = s.question || s.sourceTitle || s.topic;
                return title;
              })
              .join(" · ")}
          </p>
        )}
        {!compact && session.timingsLabel && (
          <p className="timings">{session.timingsLabel}</p>
        )}
      </section>

      {(session.livePartial || listening) && (
        <section className="section section-live">
          <p className="label">Live</p>
          <div className="scroll-box">
            <p className="live-text">{session.livePartial || "Speak now…"}</p>
          </div>
        </section>
      )}

      {session.submittedQuestion && (
        <section className="section section-question">
          <p className="label">Question</p>
          <div className="scroll-box">
            <button
              type="button"
              className="q-edit-btn"
              title="Click to edit and ask again"
              onClick={() => {
                const nextQ =
                  session.interpretedQuestion || session.submittedQuestion;
                onSetDraft(nextQ);
                window.requestAnimationFrame(() => {
                  draftInputRef.current?.focus();
                });
              }}
            >
              <p className="q-text">{session.submittedQuestion}</p>
            </button>
            {session.rawTranscript &&
              session.interpretedQuestion &&
              session.rawTranscript.trim() !==
                session.interpretedQuestion.trim() && (
                <>
                  <p className="q-meta-line">
                    <strong>Heard:</strong> {session.rawTranscript}
                  </p>
                  <p className="q-meta-line">
                    <strong>Interpreted as:</strong>{" "}
                    {session.interpretedQuestion}
                  </p>
                </>
              )}
          </div>
        </section>
      )}

      {ignoredStatementHint && (
        <div className="ignored-hint" role="status">
          <span className="ignored-hint-text" title={ignoredStatementHint}>
            Ignored statement ({ignoredStatementHint.slice(0, 64)}
            {ignoredStatementHint.length > 64 ? "…" : ""})
          </span>
          <button
            type="button"
            className="ignored-hint-ask"
            onClick={() => onAskIgnoredStatement(ignoredStatementHint)}
          >
            Ask
          </button>
          <button
            type="button"
            className="ignored-hint-dismiss"
            aria-label="Dismiss statement hint"
            onClick={onDismissIgnoredStatement}
          >
            ×
          </button>
        </div>
      )}
      {externalContextWarn && (
        <p className="warn">Personal context included in AI request.</p>
      )}
      {session.error && <p className="error">{session.error}</p>}
    </>
  );
}
