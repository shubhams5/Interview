import type { AudioPrepSnapshot } from "../audio/audioPrep";
import type { LevelReading } from "../audio/levels";
import { toProviderChoice, type LlmProviderChoice } from "../llm/provider";
import type { SessionState } from "../session/lifecycle";
import { startWindowDrag } from "../window/drag";
import { setOverlayVisible } from "../window/overlay";
import { DEFAULT_SHORTCUTS, type OverlaySettings } from "../../types";
import { UiIcon } from "./UiIcon";

export type AppPage = "assistant" | "knowledge" | "settings";
export type SettingsTab = "general" | "audio" | "ai" | "diagnostics";

export interface ToolbarProps {
  inTauri: boolean;
  appPage: AppPage;
  panelOpen: boolean;
  settings: OverlaySettings;
  form: OverlaySettings;
  session: SessionState;
  listening: boolean;
  starting: boolean;
  finalizing: boolean;
  busy: boolean;
  statusLabel: string;
  micReading: LevelReading;
  prepBadge: { cls: string; text: string };
  audioPrep: AudioPrepSnapshot;
  activeLlm: { choice: LlmProviderChoice; preferenceLabel: string; model: string };
  onGoAssistant: () => void;
  onOpenKnowledge: () => void;
  onOpenSettings: () => void;
  onCloseSettings: (commit: boolean) => void;
  onSwitchLlmProvider: (choice: LlmProviderChoice) => void;
  onToggleGhostMode: () => void;
  onToggleListen: () => void;
  onCancelGeneration: () => void;
  onHideInBrowser: () => void;
}

export function Toolbar({
  inTauri,
  appPage,
  panelOpen,
  settings,
  form,
  session,
  listening,
  starting,
  finalizing,
  busy,
  statusLabel,
  micReading,
  prepBadge,
  audioPrep,
  activeLlm,
  onGoAssistant,
  onOpenKnowledge,
  onOpenSettings,
  onCloseSettings,
  onSwitchLlmProvider,
  onToggleGhostMode,
  onToggleListen,
  onCancelGeneration,
  onHideInBrowser,
}: ToolbarProps) {
  const ghostMode = appPage === "settings" ? form.ghostMode : settings.ghostMode;

  return (
    <header className="overlay-header">
      <div
        className="drag-handle"
        onMouseDown={(e) => {
          void startWindowDrag(e);
        }}
        title="Drag to move window"
      >
        <span className="drag-grip" aria-hidden>
          ⋮⋮
        </span>
        <div className="status-line" role="status" aria-live="polite" aria-atomic="true">
          <span
            className={`status-dot${listening ? " live" : ""}${busy ? " busy" : ""}${session.status === "error" ? " err" : ""}`}
            title={listening ? statusLabel : finalizing ? "Processing" : statusLabel}
          />
          {listening && (
            <span
              className="mini-mic-meter"
              role="meter"
              aria-label="Live microphone level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(micReading.percent)}
            >
              <span style={{ width: `${Math.round(micReading.percent)}%` }} />
            </span>
          )}
          <span className="status-text">
            {starting ? "Starting…" : statusLabel}
          </span>
          <span
            className={`prep-pill ${prepBadge.cls}`}
            title={`${prepBadge.text}: ${audioPrep.detail}`}
            aria-label={prepBadge.text}
          >
            <span className="prep-dot" aria-hidden="true" />
            <UiIcon name="audio" />
            <span>{prepBadge.text.replace(/^Audio\s*/i, "") || "Audio"}</span>
          </span>
        </div>
      </div>
      <nav className="app-nav" aria-label="Main">
        <button
          type="button"
          title="Assistant"
          aria-label="Assistant"
          aria-current={appPage === "assistant" ? "page" : undefined}
          className={
            appPage === "assistant"
              ? "app-nav-btn icon-btn active"
              : "app-nav-btn icon-btn"
          }
          onClick={() => {
            if (appPage !== "assistant") onGoAssistant();
          }}
        >
          <UiIcon name="assistant" />
          <span className="nav-btn-label">Assistant</span>
        </button>
        <button
          type="button"
          title="Knowledge Base"
          aria-label="Knowledge Base"
          aria-current={appPage === "knowledge" ? "page" : undefined}
          className={
            appPage === "knowledge"
              ? "app-nav-btn icon-btn active"
              : "app-nav-btn icon-btn"
          }
          onClick={() => {
            if (appPage !== "knowledge") onOpenKnowledge();
          }}
        >
          <UiIcon name="kb" />
          <span className="nav-btn-label">Knowledge Base</span>
        </button>
        <button
          type="button"
          title={`Settings (${DEFAULT_SHORTCUTS.openSettings})`}
          aria-label="Settings"
          aria-current={appPage === "settings" ? "page" : undefined}
          className={
            appPage === "settings"
              ? "app-nav-btn icon-btn active"
              : "app-nav-btn icon-btn"
          }
          onClick={() => {
            if (appPage !== "settings") onOpenSettings();
            else onCloseSettings(false);
          }}
        >
          <UiIcon name="settings" />
          <span className="nav-btn-label">Settings</span>
        </button>
      </nav>
      <div className="header-actions">
        <label
          className="provider-picker"
          title={`AI: ${activeLlm.preferenceLabel} · ${activeLlm.model}`}
        >
          <span className="provider-prefix" aria-hidden="true">
            AI:
          </span>
          <select
            className="provider-select"
            value={toProviderChoice(
              appPage === "settings" ? form.llmProviderMode : settings.llmProviderMode
            )}
            onChange={(e) =>
              onSwitchLlmProvider(e.target.value as LlmProviderChoice)
            }
            aria-label="AI provider"
          >
            <option value="chain">Auto chain</option>
            <option value="openrouter">OpenRouter</option>
            <option value="ollama">Ollama</option>
          </select>
        </label>
        <button
          type="button"
          className={ghostMode ? "icon-btn ghost-btn active" : "icon-btn ghost-btn"}
          aria-label="Toggle ghost mode"
          aria-pressed={ghostMode}
          disabled={!inTauri}
          title={
            !inTauri
              ? "Ghost mode requires the Tauri desktop app"
              : ghostMode
                ? "Ghost mode ON — hidden from screen share & recording"
                : "Ghost mode OFF — visible in screen share & recording"
          }
          onClick={onToggleGhostMode}
        >
          <UiIcon name={ghostMode ? "ghost" : "ghostOff"} />
        </button>
        {panelOpen && listening && (
          <button
            type="button"
            className="icon-btn primary"
            aria-label="Stop mic"
            title={`Stop mic (${DEFAULT_SHORTCUTS.toggleListen})`}
            disabled={finalizing || starting}
            onClick={onToggleListen}
          >
            <UiIcon name="micOff" />
          </button>
        )}
        {busy && (
          <button
            type="button"
            className="icon-btn"
            aria-label="Cancel generation"
            title="Cancel generation"
            onClick={onCancelGeneration}
          >
            <UiIcon name="stop" />
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          aria-label="Hide or unhide overlay"
          title={`Hide / unhide (${DEFAULT_SHORTCUTS.toggleWindow})`}
          onClick={() =>
            inTauri ? void setOverlayVisible(false) : onHideInBrowser()
          }
        >
          <UiIcon name="hide" />
        </button>
      </div>
    </header>
  );
}
