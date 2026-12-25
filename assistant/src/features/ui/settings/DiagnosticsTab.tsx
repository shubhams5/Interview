import { useEffect, useState } from "react";
import type { LevelReading } from "../../audio/levels";
import { retryAudioPrep, type AudioPrepSnapshot } from "../../audio/audioPrep";
import type { AudioDeviceInfo } from "../../audio/types";
import type { CredentialSource, ManagedProviderId } from "../../llm/credentials";
import { summarizePipelineMarks } from "../../metrics/pipelineMarks";
import {
  activeQuestionLatency,
  summarizeRecentQuestionLatencies,
} from "../../metrics/questionLatency";
import { fetchSidecarHealth } from "../../rag/localSidecar";
import type { SetupItem } from "../../setup/status";
import type { TranscriptionStatus } from "../../transcription";
import { getEffectiveSttLimits } from "../../transcription/sttLimits";
import { getSttTimings, summarizeSttTimings } from "../../transcription/timings";
import { appQuit } from "../../window/overlay";
import { DEFAULT_SHORTCUTS, type OverlaySettings } from "../../../types";
import { buildRedactedDiagnosticsReport } from "./diagnosticsReport";
import { MicTestControl, type MicTestStatus } from "./MicTestControl";

const SHORTCUT_ROWS: readonly (readonly [string, string])[] = [
  ["Start / stop microphone", DEFAULT_SHORTCUTS.toggleListen],
  ["Submit typed question", "Enter"],
  ["More detail on current question", DEFAULT_SHORTCUTS.moreDetail],
  ["Clear answer & draft", DEFAULT_SHORTCUTS.clear],
  ["Scroll answer up", DEFAULT_SHORTCUTS.scrollUp],
  ["Scroll answer down", DEFAULT_SHORTCUTS.scrollDown],
  ["Open Settings", DEFAULT_SHORTCUTS.openSettings],
  ["Copy answer (window focused)", "Ctrl+Shift+C"],
  ["Toggle answer history (window focused)", "Ctrl+Shift+H"],
  ["Hide / unhide overlay", DEFAULT_SHORTCUTS.toggleWindow],
  ["Toggle click-through", DEFAULT_SHORTCUTS.toggleClickThrough],
  ["Exit app", DEFAULT_SHORTCUTS.exit],
];

export interface DiagnosticsTabProps {
  inTauri: boolean;
  form: OverlaySettings;
  credMeta: CredentialSource | null;
  providerCredMeta: Record<ManagedProviderId, CredentialSource | null>;
  sttStatus: TranscriptionStatus | null;
  audioPrep: AudioPrepSnapshot;
  setupItems: SetupItem[];
  shortcutHint: string | null;
  pipelineDiag: string;
  sttDiag: string;
  listening: boolean;
  testingMic: boolean;
  testingSys: boolean;
  micReading: LevelReading;
  micTestStatus: MicTestStatus;
  onToggleMicTest: () => void;
  onRunSetupAgain: () => void;
  patchForm: (partial: Partial<OverlaySettings>) => void;
  setAudioDevices: (devices: AudioDeviceInfo[]) => void;
  setPipelineDiag: (diag: string) => void;
  refreshSetup: () => Promise<void>;
}

export function DiagnosticsTab({
  inTauri,
  form,
  credMeta,
  providerCredMeta,
  sttStatus,
  audioPrep,
  setupItems,
  shortcutHint,
  pipelineDiag,
  sttDiag,
  listening,
  testingMic,
  testingSys,
  micReading,
  micTestStatus,
  onToggleMicTest,
  onRunSetupAgain,
  patchForm,
  setAudioDevices,
  setPipelineDiag,
  refreshSetup,
}: DiagnosticsTabProps) {
  const [backendVersion, setBackendVersion] = useState<string>("checking…");
  const [copiedDiag, setCopiedDiag] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetchSidecarHealth()
      .then((h) => {
        if (!alive) return;
        setBackendVersion(h.ok ? h.backend_version || "unknown" : "offline");
      })
      .catch(() => {
        if (alive) setBackendVersion("offline");
      });
    return () => {
      alive = false;
    };
  }, []);

  const appVersion = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0";
  const buildCommit = typeof __BUILD_COMMIT__ !== "undefined" ? __BUILD_COMMIT__ : "dev";

  const onCopyDiagnostics = () => {
    const text = buildRedactedDiagnosticsReport({
      appVersion,
      buildCommit,
      backendVersion,
      runtime: inTauri ? "desktop" : "browser",
      audioPrepState: audioPrep.state,
      sttLabel: sttStatus?.label ?? "unknown",
      sttReady: Boolean(sttStatus?.ready),
      keysConfigured: {
        groq: Boolean(providerCredMeta.groq?.hasKey),
        gemini: Boolean(providerCredMeta.gemini?.hasKey),
        openrouter: Boolean(credMeta?.hasKey),
      },
      settings: form,
      pipelineMarks: pipelineDiag || summarizePipelineMarks(),
      sttTimings: sttDiag || summarizeSttTimings(),
      questionLatencies: summarizeRecentQuestionLatencies(),
    });
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedDiag(true);
      window.setTimeout(() => setCopiedDiag(false), 1800);
    }).catch(() => undefined);
  };

  return (
    <div className="settings-section">
      <div className="kb-meta-box" style={{ marginBottom: 10 }}>
        <div className="kb-meta-line">
          <span>
            App: <strong>v{appVersion}</strong> ({buildCommit})
          </span>
          <span>
            · Backend: <strong>{backendVersion}</strong>
          </span>
        </div>
      </div>
      <div className="settings-row">
        <button type="button" onClick={onCopyDiagnostics}>
          {copiedDiag ? "Copied diagnostics" : "Copy diagnostics"}
        </button>
        <button type="button" onClick={onRunSetupAgain}>
          Run setup again
        </button>
      </div>
      <label className="settings-check">
        <input
          type="checkbox"
          checked={form.showLatencySummary}
          onChange={(e) =>
            patchForm({ showLatencySummary: e.target.checked })
          }
        />
        Show timing bar below answers
      </label>
      <p className="hint">STT: {sttStatus?.detail ?? "—"}</p>
      <p className="hint">
        Audio prep: <strong>{audioPrep.state}</strong> —{" "}
        {audioPrep.detail}
        {audioPrep.stt
          ? ` · STT ${audioPrep.stt.ok ? "up" : "down"}${
              audioPrep.stt.modelLoaded ? "+model" : ""
            }`
          : ""}
      </p>
      {audioPrep.errors.length > 0 && (
        <ul className="setup-list">
          {audioPrep.errors.map((e) => (
            <li key={e} className="missing">
              {e}
            </li>
          ))}
        </ul>
      )}
      <div className="settings-row">
        <button
          type="button"
          onClick={() => {
            void retryAudioPrep({
              localSttUrl: form.localSttUrl,
              audioInputMode: form.audioInputMode,
              warmupModel: true,
            }).then((snap) => {
              setAudioDevices(snap.devices);
              setPipelineDiag(summarizePipelineMarks());
            });
          }}
        >
          Retry audio prep
        </button>
        <button
          type="button"
          onClick={() => {
            void refreshSetup();
            setPipelineDiag(summarizePipelineMarks());
          }}
        >
          Refresh status
        </button>
      </div>
      <div className="settings-row">
        <MicTestControl
          listening={listening}
          testingMic={testingMic}
          testingSys={testingSys}
          micReading={micReading}
          micTestStatus={micTestStatus}
          onToggleMicTest={onToggleMicTest}
        />
      </div>
      <ul className="setup-list">
        {setupItems.map((item) => (
          <li key={item.id} className={item.ok ? "ok" : "missing"}>
            <strong>{item.ok ? "OK" : "MISSING"}</strong> — {item.title}
            {!item.ok && <span className="setup-fix">{item.fix}</span>}
          </li>
        ))}
      </ul>
      <div className="shortcuts-diag">
        <p className="label">Keyboard shortcuts</p>
        <table className="shortcut-table">
          <thead>
            <tr>
              <th scope="col">Action</th>
              <th scope="col">Shortcut</th>
            </tr>
          </thead>
          <tbody>
            {SHORTCUT_ROWS.map(([action, key]) => (
              <tr key={action}>
                <td>{action}</td>
                <td>
                  <kbd>{key}</kbd>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shortcutHint && <p className="hint">{shortcutHint}</p>}
      </div>
      <details className="kb-details-box">
        <summary>Timings & STT limits ({getSttTimings().length} samples)</summary>
        <p className="label">Local STT limits</p>
        <pre className="diag-pre">
          {JSON.stringify(getEffectiveSttLimits(), null, 2)}
        </pre>
        <p className="label">Pipeline marks</p>
        <pre className="diag-pre">
          {pipelineDiag || summarizePipelineMarks()}
        </pre>
        <p className="label">STT stage timings</p>
        <pre className="diag-pre">
          {sttDiag || summarizeSttTimings()}
        </pre>
        {form.showLatencySummary && (
          <>
            <p className="label">Question latency</p>
            <pre className="diag-pre">
              {summarizeRecentQuestionLatencies()}
            </pre>
            <p className="hint">
              Last: {activeQuestionLatency.formatSummary()}
            </p>
          </>
        )}
      </details>
      {inTauri && (
        <div className="settings-row" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="danger-btn"
            onClick={() => {
              if (window.confirm("Exit Interview Assistant?")) {
                void appQuit();
              }
            }}
          >
            Exit app
          </button>
        </div>
      )}
    </div>
  );
}
