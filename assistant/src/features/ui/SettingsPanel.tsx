import { useRef } from "react";
import type { SettingsTab } from "./Toolbar";
import { GeneralTab, type GeneralTabProps } from "./settings/GeneralTab";
import { AudioSttTab, type AudioSttTabProps } from "./settings/AudioSttTab";
import { AiRetrievalTab, type AiRetrievalTabProps } from "./settings/AiRetrievalTab";
import { DiagnosticsTab, type DiagnosticsTabProps } from "./settings/DiagnosticsTab";

export interface SettingsPanelProps {
  settingsTab: SettingsTab;
  dirtyTabs: Set<SettingsTab>;
  validationErrorCount: number;
  applying: boolean;
  applyMsg: { ok: boolean; text: string } | null;
  onSelectTab: (tab: SettingsTab) => void;
  onCancel: () => void;
  onApply: () => void;
  generalProps: GeneralTabProps;
  audioProps: AudioSttTabProps;
  aiProps: AiRetrievalTabProps;
  diagnosticsProps: DiagnosticsTabProps;
}

const SETTINGS_TABS: readonly (readonly [SettingsTab, string])[] = [
  ["general", "General"],
  ["audio", "Audio & STT"],
  ["ai", "AI & Retrieval"],
  ["diagnostics", "Diagnostics"],
] as const;

export function SettingsPanel({
  settingsTab,
  dirtyTabs,
  validationErrorCount,
  applying,
  applyMsg,
  onSelectTab,
  onCancel,
  onApply,
  generalProps,
  audioProps,
  aiProps,
  diagnosticsProps,
}: SettingsPanelProps) {
  const tabRefs = useRef<Partial<Record<SettingsTab, HTMLButtonElement | null>>>({});
  const hasUnsaved = dirtyTabs.size > 0;

  const moveFocus = (idx: number) => {
    const next = SETTINGS_TABS[(idx + SETTINGS_TABS.length) % SETTINGS_TABS.length][0];
    onSelectTab(next);
    window.requestAnimationFrame(() => {
      tabRefs.current[next]?.focus();
    });
  };

  return (
    <section className="section section-settings">
      <div className="settings-shell">
        <div className="panel-head">
          <p className="panel-head-title">Settings</p>
          <div className="kb-tabs" role="tablist" aria-label="Settings sections">
            {SETTINGS_TABS.map(([id, label], idx) => {
              const active = settingsTab === id;
              const dirty = dirtyTabs.has(id);
              return (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[id] = el;
                  }}
                  id={`settings-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`settings-panel-${id}`}
                  tabIndex={active ? 0 : -1}
                  className={active ? "kb-tab active" : "kb-tab"}
                  onClick={() => onSelectTab(id)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight") {
                      e.preventDefault();
                      moveFocus(idx + 1);
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      moveFocus(idx - 1);
                    } else if (e.key === "Home") {
                      e.preventDefault();
                      moveFocus(0);
                    } else if (e.key === "End") {
                      e.preventDefault();
                      moveFocus(SETTINGS_TABS.length - 1);
                    }
                  }}
                >
                  {label}
                  {dirty && (
                    <>
                      <span className="dirty-dot" aria-hidden="true" />
                      <span className="sr-only"> (unsaved changes)</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id={`settings-panel-${settingsTab}`}
          role="tabpanel"
          aria-labelledby={`settings-tab-${settingsTab}`}
          tabIndex={0}
          className="settings-scroll"
        >
          {settingsTab === "general" && <GeneralTab {...generalProps} />}
          {settingsTab === "audio" && <AudioSttTab {...audioProps} />}
          {settingsTab === "ai" && <AiRetrievalTab {...aiProps} />}
          {settingsTab === "diagnostics" && <DiagnosticsTab {...diagnosticsProps} />}
        </div>

        <div className="settings-footer">
          <button type="button" onClick={onCancel} disabled={applying}>
            Cancel
          </button>
          <span className="spacer" />
          {validationErrorCount > 0 && (
            <p className="apply-msg fail" role="alert">
              Fix {validationErrorCount} invalid field{validationErrorCount === 1 ? "" : "s"}
            </p>
          )}
          {validationErrorCount === 0 && applyMsg && (
            <p className={`apply-msg${applyMsg.ok ? "" : " fail"}`} role="status">
              {applyMsg.text}
            </p>
          )}
          <button
            type="button"
            className="primary apply-btn"
            disabled={applying || validationErrorCount > 0}
            onClick={onApply}
          >
            {applying ? "Applying…" : "Apply settings"}
            {hasUnsaved && !applying && (
              <>
                <span className="dirty-dot dirty-dot-on-accent" aria-hidden="true" />
                <span className="sr-only"> (unsaved changes)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
