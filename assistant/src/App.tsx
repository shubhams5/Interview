import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import kbRaw from "../../data/questions.v2.json";
import "./App.css";
import {
  extractTextFromFile,
  personalContext,
} from "./features/context/store";
import type { ContextDocKind, ContextDocument } from "./features/context/types";
import {
  clearOpenRouterKey,
  credentialStatus,
  saveOpenRouterKey,
  type CredentialSource,
} from "./features/llm/credentials";
import { streamAnswerTimed } from "./features/llm/openRouter";
import { formatTimings, nowMs, type PipelineTimings } from "./features/metrics/timing";
import { retrievePipeline } from "./features/rag/pipeline";
import {
  answerDisplayText,
  applyClear,
  applyComplete,
  applyError,
  applyFinalUtterance,
  applyPartial,
  applyStreaming,
  beginSubmit,
  createSession,
  shouldSubmitUtterance,
  type SessionState,
} from "./features/session/lifecycle";
import { loadSettings, saveSettings } from "./features/settings/storage";
import {
  collectSetupStatusAsync,
  hasOpenRouterKey,
  isTauriRuntime,
  type SetupItem,
} from "./features/setup/status";
import { MultiSourceSttProvider } from "./features/audio/multiSourceProvider";
import { listAudioDevices } from "./features/audio/systemCapture";
import type { AudioDeviceInfo, AudioInputMode } from "./features/audio/types";
import {
  createTranscriptionProvider,
  resolveTranscriptionStatus,
  type TranscriptionProvider,
  type TranscriptionStatus,
} from "./features/transcription";
import { LOCAL_STT_LIMITS } from "./features/transcription/localHttp";
import { getSttTimings, summarizeSttTimings } from "./features/transcription/timings";
import { startWindowDrag } from "./features/window/drag";
import {
  applyWindowLayout,
  applyWindowPosition,
  appQuit,
  registerOverlayShortcuts,
  setOverlayVisible,
  shortcutHintText,
} from "./features/window/overlay";
import { applyOverlayOpacity } from "./features/window/opacity";
import type { HorizontalAlign, KbItem, OverlaySettings, RetrievedHit } from "./types";

const kb = kbRaw as KbItem[];
const inTauri = isTauriRuntime();

export default function App() {
  const [settings, setSettings] = useState<OverlaySettings>(() => loadSettings());
  const [session, setSession] = useState<SessionState>(() => createSession());
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [sources, setSources] = useState<RetrievedHit[]>([]);
  const [setupItems, setSetupItems] = useState<SetupItem[]>([]);
  const [sttStatus, setSttStatus] = useState<TranscriptionStatus | null>(null);
  const [credMeta, setCredMeta] = useState<CredentialSource | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [ctxDocs, setCtxDocs] = useState<ContextDocument[]>(() => personalContext.list());
  const [shortcutHint, setShortcutHint] = useState<string | null>(() =>
    inTauri ? null : shortcutHintText()
  );
  const [externalContextWarn, setExternalContextWarn] = useState(false);
  const [sttDiag, setSttDiag] = useState("");
  const [audioDevices, setAudioDevices] = useState<AudioDeviceInfo[]>([]);
  const [micLevel, setMicLevel] = useState(0);
  const [sysLevel, setSysLevel] = useState(0);

  const speechRef = useRef<TranscriptionProvider | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const speechMarkRef = useRef<number | null>(null);
  const answerScrollRef = useRef<HTMLDivElement | null>(null);
  const listeningRef = useRef(false);
  const toggleListenRef = useRef<() => Promise<void>>(async () => {});
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const compact = settings.displayMode === "compact" && !showSettings;

  const statusLabel = useMemo(() => {
    const parts: string[] = [];
    if (listening) parts.push("Listening");
    if (session.status === "searching") parts.push("Processing");
    else if (session.status === "streaming") parts.push("Generating");
    else if (session.status === "complete" && !listening) parts.push("Ready");
    else if (session.status === "error" && !listening) parts.push("Error");
    else if (!listening && session.status === "idle") parts.push("Idle");
    return parts.join(" · ") || "Idle";
  }, [listening, session.status]);

  const refreshSetup = useCallback(async () => {
    const [items, stt, creds] = await Promise.all([
      collectSetupStatusAsync(settings.localSttUrl),
      resolveTranscriptionStatus(settings.localSttUrl),
      credentialStatus(),
    ]);
    setSetupItems(items);
    setSttStatus(stt);
    setCredMeta(creds);
    setSttDiag(summarizeSttTimings());
  }, [settings.localSttUrl]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [items, stt, creds] = await Promise.all([
        collectSetupStatusAsync(settings.localSttUrl),
        resolveTranscriptionStatus(settings.localSttUrl),
        credentialStatus(),
      ]);
      if (!alive) return;
      setSetupItems(items);
      setSttStatus(stt);
      setCredMeta(creds);
    })();
    return () => {
      alive = false;
    };
  }, [settings.localSttUrl]);

  useEffect(() => {
    saveSettings(settings);
    void applyWindowLayout(settings).catch(() => {});
  }, [settings]);

  useEffect(() => {
    if (!inTauri) return;
    void registerOverlayShortcuts().then(setShortcutHint);
  }, []);

  useEffect(() => {
    const el = answerScrollRef.current;
    if (!el || session.status !== "streaming") return;
    el.scrollTop = el.scrollHeight;
  }, [session.answer, session.status]);

  useEffect(() => {
    return () => {
      void speechRef.current?.dispose();
      abortRef.current?.abort();
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const patchSettings = (partial: Partial<OverlaySettings>) =>
    setSettings((s) => ({ ...s, ...partial }));

  const onOpacityInput = (value: number) => {
    patchSettings({ opacity: value });
    void applyOverlayOpacity(value).catch(() => {});
  };

  const clearSession = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setSession((s) => applyClear(s));
    setDraft("");
    setSources([]);
    setExternalContextWarn(false);
    // mic stays running if listening
  }, []);

  const cancelGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSession((prev) =>
      prev.status === "streaming" || prev.status === "searching"
        ? {
            ...prev,
            status: prev.answer ? "complete" : "idle",
            error: "Cancelled",
            requestId: prev.requestId + 1,
          }
        : prev
    );
  }, []);

  const scrollAnswer = useCallback((dir: "up" | "down" | "top") => {
    const el = answerScrollRef.current;
    if (!el) return;
    if (dir === "top") {
      el.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    el.scrollBy({ top: dir === "up" ? -80 : 80, behavior: "smooth" });
  }, []);

  const runPipeline = useCallback(
    async (question: string, speechFinalizeMs?: number) => {
      const q = question.trim();
      if (!q) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const submitMeta = { requestId: 0, clearEpoch: 0 };
      setSession((prev) => {
        const next = beginSubmit(prev, q);
        submitMeta.requestId = next.requestId;
        submitMeta.clearEpoch = next.clearEpoch;
        return next;
      });
      setDraft(q);
      setSources([]);

      const timings: PipelineTimings = {};
      if (speechFinalizeMs != null) timings.speechFinalizeMs = speechFinalizeMs;

      const tRetrieve = nowMs();
      const retrieved = retrievePipeline(kb, q, {
        fastPathThreshold: settings.fastPathThreshold,
        hybridCacheThreshold: settings.hybridCacheThreshold,
        embeddingProvider: settings.embeddingProvider,
      });
      timings.retrievalMs = retrieved.retrievalMs || nowMs() - tRetrieve;
      setSources(retrieved.hits);

      if (retrieved.cached) {
        timings.cachedAnswerMs = timings.retrievalMs;
        setSession((prev) =>
          applyComplete(prev, submitMeta.requestId, submitMeta.clearEpoch, {
            answer: retrieved.cached!.answer,
            mode: "fast-path",
            timingsLabel: formatTimings(timings),
          })
        );
        return;
      }

      const hits = retrieved.hits;
      const keyOk = hasOpenRouterKey() || (await credentialStatus()).hasKey;

      if (!keyOk) {
        const soft = hits[0];
        setSession((prev) =>
          applyError(prev, submitMeta.requestId, submitMeta.clearEpoch, {
            status: soft ? "complete" : "error",
            answer: soft
              ? `${soft.answer}\n\n—\nNo OpenRouter key. Showing best KB hit.`
              : "No strong KB match and OpenRouter key missing.",
            mode: soft ? "fast-path" : undefined,
            error: soft ? undefined : "Missing OpenRouter API key",
            timingsLabel: formatTimings(timings),
          })
        );
        return;
      }

      const personal = personalContext.getSummary();
      const includePersonal =
        settings.sendPersonalContextToLlm && Boolean(personal.text.trim());
      setExternalContextWarn(includePersonal);

      try {
        let assembled = "";
        for await (const token of streamAnswerTimed(
          {
            question: q,
            context: hits,
            personalContext: personal,
            includePersonalContext: includePersonal,
            signal: controller.signal,
            model: settings.primaryModel || undefined,
            fallbackModel: settings.fallbackModel || undefined,
          },
          (meta) => {
            if (meta.timeToFirstTokenMs != null) timings.llmTtftMs = meta.timeToFirstTokenMs;
            if (meta.totalMs != null) timings.llmTotalMs = meta.totalMs;
          }
        )) {
          assembled += token;
          setSession((prev) =>
            applyStreaming(prev, submitMeta.requestId, submitMeta.clearEpoch, assembled, {
              timingsLabel: formatTimings(timings),
            })
          );
        }
        if (!controller.signal.aborted) {
          setSession((prev) =>
            applyComplete(prev, submitMeta.requestId, submitMeta.clearEpoch, {
              timingsLabel: formatTimings(timings),
              answer: assembled || prev.answer || "(empty response)",
            })
          );
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const soft = hits[0];
        const msg = err instanceof Error ? err.message : String(err);
        setSession((prev) =>
          applyError(prev, submitMeta.requestId, submitMeta.clearEpoch, {
            status: soft ? "complete" : "error",
            answer: soft
              ? `${soft.answer}\n\n—\nLLM failed (${msg}). Showing best KB hit.`
              : `LLM failed: ${msg}`,
            mode: soft ? "fast-path" : undefined,
            error: soft ? undefined : msg,
            timingsLabel: formatTimings(timings),
          })
        );
      }
    },
    [settings]
  );

  const scheduleSubmit = useCallback(
    (utterance: string) => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      const marked = speechMarkRef.current;
      debounceRef.current = window.setTimeout(() => {
        const cleaned = utterance.trim();
        const current = sessionRef.current;
        if (!shouldSubmitUtterance(cleaned, current.submittedQuestion)) return;
        const speechFinalizeMs = marked != null ? nowMs() - marked : undefined;
        speechMarkRef.current = null;
        void runPipeline(cleaned, speechFinalizeMs);
      }, settings.pauseMs);
    },
    [runPipeline, settings.pauseMs]
  );

  const toggleListen = useCallback(async () => {
    if (listeningRef.current) {
      await speechRef.current?.stop();
      speechRef.current = null;
      setListening(false);
      setMicLevel(0);
      setSysLevel(0);
      return;
    }

    try {
      const provider = await createTranscriptionProvider({
        kind: settings.sttProvider,
        localSttUrl: settings.localSttUrl,
        audioInputMode: settings.audioInputMode,
        playbackDeviceId: settings.playbackDeviceId,
      });
      await speechRef.current?.dispose();
      speechRef.current = provider;

      provider.onPartial((text) => {
        setSession((s) => applyPartial(s, text));
      });
      provider.onFinal((utterance) => {
        speechMarkRef.current = nowMs();
        setSession((s) => applyFinalUtterance(s, utterance));
        setDraft(utterance);
        scheduleSubmit(utterance);
      });
      provider.onError((error) => {
        setSession((s) => ({ ...s, status: "error", error: error.message }));
        setListening(false);
        setMicLevel(0);
        setSysLevel(0);
        void speechRef.current?.dispose();
        speechRef.current = null;
      });

      if (provider instanceof MultiSourceSttProvider) {
        provider.onLevel((rms, source) => {
          if (source === "mic") setMicLevel(rms);
          else setSysLevel(rms);
        });
      }

      await provider.start();
      setListening(true);
      setSttStatus({
        kind: provider.id.includes("http") || provider.id.includes("multi") ? "local-http" : "web-speech",
        label: provider.label,
        ready: true,
        detail: `Active: ${provider.label} · mode ${settings.audioInputMode}`,
      });
    } catch (err) {
      setSession((s) => ({
        ...s,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      }));
      setListening(false);
    }
  }, [
    scheduleSubmit,
    settings.audioInputMode,
    settings.localSttUrl,
    settings.playbackDeviceId,
    settings.sttProvider,
  ]);

  useEffect(() => {
    listeningRef.current = listening;
  }, [listening]);

  useEffect(() => {
    toggleListenRef.current = toggleListen;
  }, [toggleListen]);

  useEffect(() => {
    if (!inTauri) return;
    const unlistenBox: { current: (() => void) | null } = { current: null };
    let alive = true;
    void (async () => {
      const { listen } = await import("@tauri-apps/api/event");
      if (!alive) return;
      unlistenBox.current = await listen<string>("assistant-command", (event) => {
        switch (event.payload) {
          case "start-listen":
            if (!listeningRef.current) void toggleListenRef.current();
            break;
          case "stop-listen":
            if (listeningRef.current) void toggleListenRef.current();
            break;
          case "toggle-listen":
            void toggleListenRef.current();
            break;
          case "open-settings":
            setShowSettings(true);
            patchSettings({ displayMode: "expanded" });
            break;
          case "scroll-up":
            scrollAnswer("up");
            break;
          case "scroll-down":
            scrollAnswer("down");
            break;
          case "click-through-on":
            setSettings((s) => ({ ...s, clickThrough: true }));
            break;
          case "click-through-off":
            setSettings((s) => ({ ...s, clickThrough: false }));
            break;
          default:
            break;
        }
      });
    })();
    return () => {
      alive = false;
      unlistenBox.current?.();
    };
  }, [scrollAnswer]);

  useEffect(() => {
    if (!inTauri) return;
    const onResize = () => {
      void applyWindowPosition(settings).catch(() => {});
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [settings]);

  const onManualSubmit = () => {
    const q = draft.trim() || session.finalizedUtterance.trim();
    if (!q) return;
    void runPipeline(q);
  };

  const onSaveKey = async () => {
    const key = window.prompt("OpenRouter API key (stored locally; never logged)");
    if (!key) return;
    setCredMeta(await saveOpenRouterKey(key));
    void refreshSetup();
  };

  const onClearKey = async () => {
    await clearOpenRouterKey();
    setCredMeta(await credentialStatus());
    void refreshSetup();
  };

  const onImportContext = async (kind: ContextDocKind) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".txt,.md,.csv,text/plain";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const { text, note } = await extractTextFromFile(file);
      if (note) {
        setSession((s) => ({ ...s, status: "error", error: note }));
        return;
      }
      personalContext.addText({ kind, title: file.name, text, sourceName: file.name });
      setCtxDocs(personalContext.list());
    };
    input.click();
  };

  const cssVars = {
    ["--overlay-alpha" as string]: String(settings.opacity),
    ["--answer-font" as string]: `${settings.fontSizePx}px`,
    ["--answer-leading" as string]: String(settings.lineHeight),
  };

  const answerText = answerDisplayText(session, listening);
  const busy = session.status === "searching" || session.status === "streaming";

  return (
    <div className={`overlay${compact ? " compact" : " expanded"}`} style={cssVars}>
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
          <div className="status-line">
            <span
              className={`status-dot${listening ? " live" : ""}${busy ? " busy" : ""}${session.status === "error" ? " err" : ""}`}
            />
            <span className="status-text">{statusLabel}</span>
          </div>
        </div>
        <div className="header-actions">
          {busy && (
            <button type="button" onClick={cancelGeneration}>
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const opening = !showSettings;
              setShowSettings(opening);
              if (opening) {
                patchSettings({ displayMode: "expanded" });
                void listAudioDevices().then(setAudioDevices).catch(() => undefined);
              }
            }}
          >
            Settings
          </button>
          {inTauri && (
            <button type="button" onClick={() => void setOverlayVisible(false)}>
              Hide
            </button>
          )}
        </div>
      </header>

      <div className="overlay-body">
        <section className="section section-answer">
          <div className="label-row">
            <p className="label">Answer</p>
            <button type="button" onClick={() => scrollAnswer("top")} title="Scroll to top">
              Top
            </button>
          </div>
          <div className="scroll-box answer-scroll" ref={answerScrollRef}>
            <p className="a-text">{answerText}</p>
          </div>
          {!compact && sources.length > 0 && (
            <p className="sources">
              Sources:{" "}
              {sources
                .slice(0, 3)
                .map((s) => `${s.topic} (${s.score})`)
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
              <p className="q-text">{session.submittedQuestion}</p>
            </div>
          </section>
        )}

        {externalContextWarn && (
          <p className="warn">Personal context included in OpenRouter request.</p>
        )}
        {session.error && <p className="error">{session.error}</p>}

        {showSettings && (
          <section className="section section-settings">
            <div className="settings-panel">
              <p className="label">Teleprompter</p>
              <label className="settings-row">
                Opacity
                <input
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={settings.opacity}
                  onChange={(e) => onOpacityInput(Number(e.target.value))}
                />
                <span>{Math.round(settings.opacity * 100)}%</span>
              </label>
              <label className="settings-row">
                Top offset
                <input
                  type="number"
                  min={0}
                  max={800}
                  value={settings.topOffset}
                  onChange={(e) => patchSettings({ topOffset: Number(e.target.value) })}
                />
              </label>
              <label className="settings-row">
                Width
                <input
                  type="number"
                  min={320}
                  max={2000}
                  value={settings.windowWidth}
                  onChange={(e) => patchSettings({ windowWidth: Number(e.target.value) })}
                />
              </label>
              <label className="settings-row">
                Height
                <input
                  type="number"
                  min={140}
                  max={1200}
                  value={settings.windowHeight}
                  onChange={(e) => patchSettings({ windowHeight: Number(e.target.value) })}
                />
              </label>
              <label className="settings-row">
                Align
                <select
                  value={settings.horizontalAlign}
                  onChange={(e) =>
                    patchSettings({ horizontalAlign: e.target.value as HorizontalAlign })
                  }
                >
                  <option value="left">left</option>
                  <option value="center">center</option>
                  <option value="right">right</option>
                </select>
              </label>
              <label className="settings-row">
                Font size
                <input
                  type="number"
                  min={12}
                  max={42}
                  value={settings.fontSizePx}
                  onChange={(e) => patchSettings({ fontSizePx: Number(e.target.value) })}
                />
              </label>
              <label className="settings-row">
                Line height
                <input
                  type="number"
                  min={1}
                  max={2.5}
                  step={0.05}
                  value={settings.lineHeight}
                  onChange={(e) => patchSettings({ lineHeight: Number(e.target.value) })}
                />
              </label>
              <label className="settings-row">
                Display
                <select
                  value={settings.displayMode}
                  onChange={(e) =>
                    patchSettings({
                      displayMode: e.target.value as OverlaySettings["displayMode"],
                    })
                  }
                >
                  <option value="compact">compact</option>
                  <option value="expanded">expanded</option>
                </select>
              </label>
              <label className="settings-row">
                <input
                  type="checkbox"
                  checked={settings.alwaysOnTop}
                  onChange={(e) => patchSettings({ alwaysOnTop: e.target.checked })}
                />
                Always on top
              </label>
              <label className="settings-row">
                <input
                  type="checkbox"
                  checked={settings.skipTaskbar}
                  onChange={(e) => patchSettings({ skipTaskbar: e.target.checked })}
                />
                Hide from taskbar
              </label>
              <label className="settings-row">
                <input
                  type="checkbox"
                  checked={settings.frameless}
                  onChange={(e) => patchSettings({ frameless: e.target.checked })}
                />
                Frameless
              </label>
              <label className="settings-row">
                <input
                  type="checkbox"
                  checked={settings.clickThrough}
                  onChange={(e) => patchSettings({ clickThrough: e.target.checked })}
                />
                Click-through
              </label>

              <p className="label">Question draft</p>
              <textarea
                className="draft-input"
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Edit or type question…"
              />
              <div className="settings-row">
                <button type="button" className="primary" onClick={onManualSubmit}>
                  Ask
                </button>
              </div>

              <p className="label">Audio Input</p>
              <p className="hint">
                System audio uses Windows WASAPI loopback (playback device). User-started only —
                visible while listening. Not covert.
              </p>
              <label className="settings-row">
                Mode
                <select
                  value={settings.audioInputMode}
                  disabled={listening}
                  onChange={(e) =>
                    patchSettings({ audioInputMode: e.target.value as AudioInputMode })
                  }
                >
                  <option value="microphone">Microphone only</option>
                  <option value="system">System audio only</option>
                  <option value="both">Microphone + system</option>
                </select>
              </label>
              <div className="settings-row">
                <button
                  type="button"
                  onClick={() => {
                    void listAudioDevices()
                      .then(setAudioDevices)
                      .catch((err) =>
                        setSession((s) => ({
                          ...s,
                          status: "error",
                          error: err instanceof Error ? err.message : String(err),
                        }))
                      );
                  }}
                >
                  Refresh devices
                </button>
              </div>
              <label className="settings-row">
                Playback (loopback)
                <select
                  value={settings.playbackDeviceId}
                  disabled={listening}
                  onChange={(e) => patchSettings({ playbackDeviceId: e.target.value })}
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
              </label>
              <div className="settings-row">
                <span className="hint">Mic level</span>
                <meter min={0} max={0.2} value={Math.min(0.2, micLevel)} />
                <span className="hint">System level</span>
                <meter min={0} max={0.2} value={Math.min(0.2, sysLevel)} />
              </div>
              {listening && (
                <p className="hint">
                  Recording: {settings.audioInputMode}
                  {settings.audioInputMode !== "microphone"
                    ? " · loopback active (Stop mic to release)"
                    : ""}
                </p>
              )}
              <p className="hint">
                Both mode: auto-submit uses <strong>system</strong> finals (interviewer). Mic
                text still shown as [mic].
              </p>

              <p className="label">API / STT</p>
              <div className="settings-row">
                <button type="button" onClick={() => void onSaveKey()}>
                  Save API key
                </button>
                <button type="button" onClick={() => void onClearKey()}>
                  Clear key
                </button>
                <span className="hint">
                  {credMeta
                    ? `Key: ${credMeta.hasKey ? credMeta.source : "none"}`
                    : ""}
                </span>
              </div>
              <label className="settings-row">
                STT provider
                <select
                  value={settings.sttProvider}
                  onChange={(e) =>
                    patchSettings({
                      sttProvider: e.target.value as OverlaySettings["sttProvider"],
                    })
                  }
                >
                  <option value="auto">auto</option>
                  <option value="web-speech">web-speech</option>
                  <option value="local-http">local-http</option>
                </select>
              </label>
              <label className="settings-row">
                Local STT URL
                <input
                  value={settings.localSttUrl}
                  onChange={(e) => patchSettings({ localSttUrl: e.target.value })}
                />
              </label>
              <label className="settings-row">
                Pause before submit (ms)
                <input
                  type="number"
                  min={200}
                  max={3000}
                  value={settings.pauseMs}
                  onChange={(e) => patchSettings({ pauseMs: Number(e.target.value) })}
                />
              </label>
              <label className="settings-row">
                <input
                  type="checkbox"
                  checked={settings.sendPersonalContextToLlm}
                  onChange={(e) =>
                    patchSettings({ sendPersonalContextToLlm: e.target.checked })
                  }
                />
                Send personal context to OpenRouter
              </label>
              <div className="settings-row">
                <button type="button" onClick={() => void onImportContext("resume")}>
                  Import .txt
                </button>
                <button
                  type="button"
                  onClick={() => {
                    personalContext.clear();
                    setCtxDocs([]);
                  }}
                >
                  Clear context
                </button>
              </div>
              {ctxDocs.length > 0 && (
                <ul className="setup-list">
                  {ctxDocs.map((d) => (
                    <li key={d.id}>
                      {d.kind}: {d.title}{" "}
                      <button
                        type="button"
                        onClick={() => {
                          personalContext.remove(d.id);
                          setCtxDocs(personalContext.list());
                        }}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <p className="label">
                Diagnostics{" "}
                <button
                  type="button"
                  onClick={() => {
                    setShowDiagnostics((v) => !v);
                    void refreshSetup();
                  }}
                >
                  {showDiagnostics ? "Hide" : "Show"}
                </button>
              </p>
              {showDiagnostics && (
                <>
                  <p className="hint">STT: {sttStatus?.detail ?? "—"}</p>
                  <ul className="setup-list">
                    {setupItems.map((item) => (
                      <li key={item.id} className={item.ok ? "ok" : "missing"}>
                        <strong>{item.ok ? "OK" : "MISSING"}</strong> — {item.title}
                        {!item.ok && <span className="setup-fix">{item.fix}</span>}
                      </li>
                    ))}
                  </ul>
                  {shortcutHint && <p className="hint">{shortcutHint}</p>}
                  <p className="label">Local STT limits</p>
                  <pre className="diag-pre">{JSON.stringify(LOCAL_STT_LIMITS, null, 2)}</pre>
                  <p className="label">STT stage timings</p>
                  <pre className="diag-pre">{sttDiag || summarizeSttTimings()}</pre>
                  <p className="hint">Samples: {getSttTimings().length}</p>
                  <p className="hint">
                    No stealth / screen-share invisibility. Normal always-on-top window.
                  </p>
                </>
              )}

              {inTauri && (
                <div className="settings-row">
                  <button type="button" className="danger-btn" onClick={() => void appQuit()}>
                    Exit app
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      <footer className="overlay-footer">
        <button type="button" className="primary" onClick={() => void toggleListen()}>
          {listening ? "Stop mic" : "Start mic"}
        </button>
        <button type="button" onClick={clearSession}>
          Clear
        </button>
        {!compact && (
          <button type="button" onClick={onManualSubmit}>
            Ask
          </button>
        )}
        <button type="button" onClick={() => scrollAnswer("up")}>
          ↑
        </button>
        <button type="button" onClick={() => scrollAnswer("down")}>
          ↓
        </button>
        <label className="opacity-ctrl">
          Opacity
          <input
            type="range"
            min={0.25}
            max={1}
            step={0.05}
            value={settings.opacity}
            onChange={(e) => onOpacityInput(Number(e.target.value))}
          />
        </label>
      </footer>
    </div>
  );
}
