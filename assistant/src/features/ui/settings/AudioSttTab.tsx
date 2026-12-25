import type { Dispatch, SetStateAction } from "react";
import type { LevelReading } from "../../audio/levels";
import { listAudioDevices } from "../../audio/systemCapture";
import type { AudioDeviceInfo, AudioInputMode } from "../../audio/types";
import type { BackendSttSettings } from "../../rag/localSidecar";
import type { OverlaySettings } from "../../../types";
import { MicTestControl, type MicTestStatus } from "./MicTestControl";

export interface AudioSttTabProps {
  inTauri: boolean;
  form: OverlaySettings;
  errors: Record<string, string>;
  listening: boolean;
  testingMic: boolean;
  testingSys: boolean;
  audioDevices: AudioDeviceInfo[];
  micReading: LevelReading;
  micTestStatus: MicTestStatus;
  sysReading: LevelReading;
  backendStt: BackendSttSettings | null;
  effectiveBackendStt: BackendSttSettings | null;
  patchForm: (partial: Partial<OverlaySettings>) => void;
  setAudioDevices: (devices: AudioDeviceInfo[]) => void;
  setApplyMsg: (msg: { ok: boolean; text: string } | null) => void;
  setBackendStt: Dispatch<SetStateAction<BackendSttSettings | null>>;
  onToggleMicTest: () => void;
  onToggleSysTest: () => void;
}

export function AudioSttTab({
  inTauri,
  form,
  errors,
  listening,
  testingMic,
  testingSys,
  audioDevices,
  micReading,
  micTestStatus,
  sysReading,
  backendStt,
  effectiveBackendStt,
  patchForm,
  setAudioDevices,
  setApplyMsg,
  setBackendStt,
  onToggleMicTest,
  onToggleSysTest,
}: AudioSttTabProps) {
  return (
    <>
      <div className="settings-section">
        <p className="label">Audio Input</p>
        <label className="settings-row">
          <span className="field-label">Input source</span>
          <select
            value={form.audioInputMode}
            disabled={listening || testingMic || testingSys}
            onChange={(e) =>
              patchForm({
                audioInputMode: e.target.value as AudioInputMode,
              })
            }
          >
            <option value="microphone">Microphone only</option>
            <option value="system">System audio only (WASAPI)</option>
            <option value="both">Microphone + System</option>
          </select>
        </label>
        <div className="settings-row">
          <span className="field-label">Playback device</span>
          <select
            value={form.playbackDeviceId}
            disabled={listening || testingSys}
            onChange={(e) =>
              patchForm({ playbackDeviceId: e.target.value })
            }
          >
            <option value="">Default playback</option>
            {audioDevices
              .filter((d) => d.kind === "output")
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                  {d.is_default ? " (default)" : ""}
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={() => {
              void listAudioDevices()
                .then(setAudioDevices)
                .catch((err) =>
                  setApplyMsg({
                    ok: false,
                    text: err instanceof Error ? err.message : String(err),
                  })
                );
            }}
          >
            Refresh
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
          <div className="level-block">
            <div className="level-label-row">
              <span>System {Math.round(sysReading.percent)}%</span>
              <button
                type="button"
                disabled={listening || testingMic || !inTauri}
                onClick={onToggleSysTest}
              >
                {testingSys ? "Stop test" : "Test system"}
              </button>
            </div>
            <div
              className={`level-bar${sysReading.available ? "" : " unavailable"}`}
              title={
                sysReading.available
                  ? `rms ${sysReading.rms.toFixed(4)}`
                  : inTauri
                    ? "unavailable"
                    : "desktop only"
              }
            >
              <span style={{ width: `${sysReading.percent}%` }} />
            </div>
          </div>
        </div>
        <p className="hint">
          User-started capture via Windows WASAPI loopback; speak or play
          audio to test levels.
        </p>
      </div>

      <div className="settings-section">
        <p className="label">Speech-to-Text & Auto-Submit</p>
        <label className="settings-row">
          <span className="field-label">STT provider</span>
          <select
            value={form.sttProvider}
            onChange={(e) =>
              patchForm({
                sttProvider: e.target.value as OverlaySettings["sttProvider"],
              })
            }
          >
            <option value="auto">Auto (Local first)</option>
            <option value="web-speech">Browser (Web Speech)</option>
            <option value="local-http">Local Whisper (FastAPI)</option>
          </select>
        </label>
        <label className="settings-row">
          <span className="field-label">Auto-submit trigger</span>
          <select
            value={form.questionTriggerMode}
            disabled={listening}
            onChange={(e) =>
              patchForm({
                questionTriggerMode: e.target
                  .value as OverlaySettings["questionTriggerMode"],
              })
            }
          >
            <option value="questionsOnly">
              Questions only (saves quota)
            </option>
            <option value="everyUtterance">Every utterance</option>
            <option value="manual">Manual — Ask button only</option>
          </select>
        </label>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={form.autoSubmitOnSilence}
            disabled={listening}
            onChange={(e) =>
              patchForm({ autoSubmitOnSilence: e.target.checked })
            }
          />
          Commit utterance on silence (gated by trigger mode)
        </label>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={form.sttVocabBiasEnabled}
            onChange={(e) =>
              patchForm({ sttVocabBiasEnabled: e.target.checked })
            }
          />
          Bias Whisper toward technical vocabulary (Next.js, Node.js, TypeScript, etc.)
        </label>

        <details className="kb-details-box">
          <summary>Advanced STT & auto-submit timing</summary>
          <label className="settings-row">
            <span className="field-label">STT backend URL</span>
            <input
              type="text"
              value={form.localSttUrl}
              onChange={(e) => patchForm({ localSttUrl: e.target.value })}
              placeholder="http://127.0.0.1:8787"
            />
          </label>
          <div className="settings-grid-3">
            <label className="field-stack">
              Pause before submit (ms)
              <input
                type="number"
                min={200}
                max={3000}
                aria-invalid={Boolean(errors.pauseMs)}
                value={form.pauseMs}
                onChange={(e) =>
                  patchForm({ pauseMs: Number(e.target.value) })
                }
              />
              {errors.pauseMs && (
                <span className="field-error" role="alert">
                  {errors.pauseMs}
                </span>
              )}
            </label>
            <label className="field-stack">
              Incomplete pause (ms)
              <input
                type="number"
                min={500}
                max={6000}
                step={100}
                aria-invalid={Boolean(errors.incompletePauseMs)}
                value={form.incompletePauseMs}
                onChange={(e) =>
                  patchForm({ incompletePauseMs: Number(e.target.value) })
                }
              />
              {errors.incompletePauseMs && (
                <span className="field-error" role="alert">
                  {errors.incompletePauseMs}
                </span>
              )}
            </label>
            <label className="field-stack">
              Auto-submit cooldown (ms)
              <input
                type="number"
                min={0}
                max={30000}
                aria-invalid={Boolean(errors.autoSubmitCooldownMs)}
                value={form.autoSubmitCooldownMs}
                disabled={listening || form.questionTriggerMode === "manual"}
                onChange={(e) =>
                  patchForm({
                    autoSubmitCooldownMs: Number(e.target.value) || 0,
                  })
                }
              />
              {errors.autoSubmitCooldownMs && (
                <span className="field-error" role="alert">
                  {errors.autoSubmitCooldownMs}
                </span>
              )}
            </label>
          </div>
          {form.sttVocabBiasEnabled && (
            <div className="settings-grid-2">
              <label className="field-stack">
                STT initial prompt (blank = KB default)
                <input
                  type="text"
                  value={form.sttInitialPrompt}
                  onChange={(e) =>
                    patchForm({ sttInitialPrompt: e.target.value })
                  }
                  placeholder="Auto from KB topics & tags"
                />
              </label>
              <label className="field-stack">
                STT hotwords (blank = KB default)
                <input
                  type="text"
                  value={form.sttHotwords}
                  onChange={(e) =>
                    patchForm({ sttHotwords: e.target.value })
                  }
                  placeholder="Next.js, Node.js, TypeScript, ..."
                />
              </label>
            </div>
          )}
        </details>
      </div>

      <div className="settings-section">
        <p className="label">Audio and speech (backend)</p>
        {!backendStt ? (
          <p className="hint">
            Backend offline — start the local sidecar to inspect and change Whisper model and speech timings.
          </p>
        ) : (
          <>
            <p className="hint">
              Effective: <strong>{effectiveBackendStt?.model ?? backendStt.model}</strong> ·{" "}
              {effectiveBackendStt?.device ?? backendStt.device}/
              {effectiveBackendStt?.compute_type ?? backendStt.compute_type} · state{" "}
              <strong>{effectiveBackendStt?.state ?? backendStt.state}</strong>. Changing model, device, or compute type restarts the speech engine.
            </p>
            <div className="settings-grid-3">
              <label className="field-stack">
                Whisper model
                <select
                  value={backendStt.model}
                  disabled={listening}
                  onChange={(e) =>
                    setBackendStt((s) =>
                      s ? { ...s, model: e.target.value } : s
                    )
                  }
                >
                  {(
                    backendStt.available_models ?? [
                      "tiny.en",
                      "base.en",
                      "small.en",
                      "medium.en",
                    ]
                  ).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-stack">
                Device
                <select
                  value={backendStt.device}
                  disabled={listening}
                  onChange={(e) =>
                    setBackendStt((s) =>
                      s
                        ? {
                            ...s,
                            device: e.target.value as BackendSttSettings["device"],
                          }
                        : s
                    )
                  }
                >
                  <option value="cpu">cpu</option>
                  <option value="cuda">cuda</option>
                  <option value="auto">auto</option>
                </select>
              </label>
              <label className="field-stack">
                Compute type
                <select
                  value={backendStt.compute_type}
                  disabled={listening}
                  onChange={(e) =>
                    setBackendStt((s) =>
                      s
                        ? {
                            ...s,
                            compute_type: e.target
                              .value as BackendSttSettings["compute_type"],
                          }
                        : s
                    )
                  }
                >
                  <option value="int8">int8</option>
                  <option value="float16">float16</option>
                  <option value="float32">float32</option>
                  <option value="int8_float16">int8_float16</option>
                </select>
              </label>
            </div>
            <p className="hint">
              tiny.en is fastest; base.en balances speed and accuracy; small.en and medium.en improve technical accuracy on CPU at higher latency.
            </p>
            <details className="kb-details-box">
              <summary>Advanced speech window & silence timings</summary>
              <div className="settings-grid-3">
                <label className="field-stack">
                  <span>
                    Silence commit (ms){" "}
                    {effectiveBackendStt && (
                      <span className="effective-val">
                        (effective: {effectiveBackendStt.silence_commit_ms})
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    min={200}
                    max={10000}
                    step={50}
                    aria-invalid={Boolean(errors["stt.silence_commit_ms"])}
                    value={backendStt.silence_commit_ms}
                    onChange={(e) =>
                      setBackendStt((s) =>
                        s
                          ? { ...s, silence_commit_ms: Number(e.target.value) }
                          : s
                      )
                    }
                  />
                  {errors["stt.silence_commit_ms"] && (
                    <span className="field-error" role="alert">
                      {errors["stt.silence_commit_ms"]}
                    </span>
                  )}
                </label>
                <label className="field-stack">
                  <span>
                    Partial interval (ms){" "}
                    {effectiveBackendStt && (
                      <span className="effective-val">
                        (effective: {effectiveBackendStt.partial_interval_ms})
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    min={100}
                    max={5000}
                    step={50}
                    aria-invalid={Boolean(errors["stt.partial_interval_ms"])}
                    value={backendStt.partial_interval_ms}
                    onChange={(e) =>
                      setBackendStt((s) =>
                        s
                          ? { ...s, partial_interval_ms: Number(e.target.value) }
                          : s
                      )
                    }
                  />
                  {errors["stt.partial_interval_ms"] && (
                    <span className="field-error" role="alert">
                      {errors["stt.partial_interval_ms"]}
                    </span>
                  )}
                </label>
                <label className="field-stack">
                  <span>
                    Min speech (ms){" "}
                    {effectiveBackendStt && (
                      <span className="effective-val">
                        (effective: {effectiveBackendStt.min_speech_ms})
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    min={50}
                    max={5000}
                    step={50}
                    aria-invalid={Boolean(errors["stt.min_speech_ms"])}
                    value={backendStt.min_speech_ms}
                    onChange={(e) =>
                      setBackendStt((s) =>
                        s ? { ...s, min_speech_ms: Number(e.target.value) } : s
                      )
                    }
                  />
                  {errors["stt.min_speech_ms"] && (
                    <span className="field-error" role="alert">
                      {errors["stt.min_speech_ms"]}
                    </span>
                  )}
                </label>
              </div>
              <div className="settings-grid-2">
                <label className="field-stack">
                  <span>
                    Preview window (s){" "}
                    {effectiveBackendStt && (
                      <span className="effective-val">
                        (effective: {effectiveBackendStt.max_window_s}s)
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    step={1}
                    aria-invalid={Boolean(errors["stt.max_window_s"])}
                    value={backendStt.max_window_s}
                    onChange={(e) =>
                      setBackendStt((s) =>
                        s ? { ...s, max_window_s: Number(e.target.value) } : s
                      )
                    }
                  />
                  {errors["stt.max_window_s"] && (
                    <span className="field-error" role="alert">
                      {errors["stt.max_window_s"]}
                    </span>
                  )}
                </label>
                <label className="field-stack">
                  <span>
                    Max utterance length (s){" "}
                    {effectiveBackendStt && (
                      <span className="effective-val">
                        (effective: {effectiveBackendStt.max_utterance_s}s)
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    step={5}
                    aria-invalid={Boolean(errors["stt.max_utterance_s"])}
                    value={backendStt.max_utterance_s}
                    onChange={(e) =>
                      setBackendStt((s) =>
                        s ? { ...s, max_utterance_s: Number(e.target.value) } : s
                      )
                    }
                  />
                  {errors["stt.max_utterance_s"] && (
                    <span className="field-error" role="alert">
                      {errors["stt.max_utterance_s"]}
                    </span>
                  )}
                </label>
              </div>
            </details>
          </>
        )}
      </div>
    </>
  );
}
