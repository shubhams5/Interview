import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { KnowledgeBasePage } from "./features/kb/KnowledgeBasePage";
import { MarkdownAnswer } from "./features/ui/MarkdownAnswer";
import { loadKbStore } from "./features/kb/store";
import { personalContext } from "./features/context/store";
import {
  clearProviderKey,
  clearOpenRouterKey,
  credentialStatus,
  providerCredentialStatus,
  saveProviderKey,
  saveOpenRouterKey,
  syncOpenRouterKeyToBackend,
  type CredentialSource,
  type ManagedProviderId,
} from "./features/llm/credentials";
import {
  ANSWER_LENGTH_LIMITS,
  resolveEffectiveAnswerLength,
  type AnswerLengthMode,
} from "./features/llm/messages";
import {
  listOllamaModels,
  testOllamaConnection,
} from "./features/llm/ollama";
import {
  describeActiveLlm,
  FAST_MODEL_SUGGESTIONS,
  isReasoningModelName,
  nextSlowTtftStreak,
  SLOW_TTFT_STREAK,
  toProviderChoice,
  type LlmProviderChoice,
  type LlmProviderMode,
} from "./features/llm/provider";
import {
  beginListenCycle,
  endListenCycleFromMarks,
  mark,
  summarizePipelineMarks,
} from "./features/metrics/pipelineMarks";
import {
  activeQuestionLatency,
  rememberQuestionLatency,
  summarizeRecentQuestionLatencies,
} from "./features/metrics/questionLatency";
import { formatTimings, nowMs, type PipelineTimings } from "./features/metrics/timing";
import {
  BackendUnavailableError,
  fetchBackendLlmProviders,
  fetchBackendRetrievalSettings,
  fetchBackendSttSettings,
  sidecarAsk,
  sidecarAskStream,
  syncLlmSettingsToBackend,
  syncProviderTimeoutsToBackend,
  syncRetrievalSettingsToBackend,
  syncSttSettingsToBackend,
  type BackendLlmProviderSpec,
  type BackendRetrievalSettings,
  type BackendSttSettings,
} from "./features/rag/localSidecar";
import {
  createStreamAccum,
  markStreamAborted,
  reduceStreamEvent,
  sessionModeFromAnswerType,
  type StreamAccum,
} from "./features/rag/streamAnswer";
import {
  getAudioPrep,
  retryAudioPrep,
  subscribeAudioPrep,
  type AudioPrepSnapshot,
} from "./features/audio/audioPrep";
import {
  answerDisplayText,
  answerSourceLabel,
  applyBeginListen,
  applyClear,
  applyComplete,
  applyError,
  applyFinalUtterance,
  applyFinalizing,
  applyInterrupted,
  applyPartial,
  applyStreaming,
  beginSubmit,
  combineFinalizedUtterances,
  combineUtteranceParts,
  createSession,
  resolveManualQuestion,
  type SessionState,
} from "./features/session/lifecycle";
import {
  AutoSubmitGate,
  cleanQuestionTranscript,
  isLongIgnoredStatement,
  resolveSubmitPauseMs,
} from "./features/session/questionDetector";
import { loadSettings, saveSettings } from "./features/settings/storage";
import {
  collectSetupStatusAsync,
  isTauriRuntime,
  type SetupItem,
} from "./features/setup/status";
import {
  createLevelPump,
  levelToPercent,
  startMicLevelTest,
  startSystemLevelTest,
  type LevelReading,
  type MicTestHandle,
  type SysTestHandle,
} from "./features/audio/levels";
import { MultiSourceSttProvider } from "./features/audio/multiSourceProvider";
import { listAudioDevices } from "./features/audio/systemCapture";
import type { AudioDeviceInfo, AudioInputMode } from "./features/audio/types";
import { applyThemeToDom, watchSystemTheme } from "./features/theme/theme";
import {
  createTranscriptionProvider,
  resolveTranscriptionStatus,
  type TranscriptionProvider,
  type TranscriptionStatus,
} from "./features/transcription";
import { getEffectiveSttLimits } from "./features/transcription/sttLimits";
import { getSttTimings, summarizeSttTimings } from "./features/transcription/timings";
import { startWindowDrag } from "./features/window/drag";
import {
  applyWindowLayout,
  applyWindowPosition,
  appQuit,
  registerOverlayShortcuts,
  setClickThrough,
  setGhostMode,
  setOverlayVisible,
  shortcutHintText,
} from "./features/window/overlay";
import { applyOverlayOpacity } from "./features/window/opacity";
import {
  DEFAULT_SHORTCUTS,
  type HorizontalAlign,
  type OverlaySettings,
  type RetrievedHit,
  type ThemePreference,
} from "./types";

const inTauri = isTauriRuntime();

type UiIconName =
  | "assistant"
  | "kb"
  | "settings"
  | "audio"
  | "ghost"
  | "ghostOff"
  | "hide"
  | "mic"
  | "micOff"
  | "clear"
  | "send"
  | "detail"
  | "up"
  | "down"
  | "opacity"
  | "stop";

function UiIcon({ name }: { name: UiIconName }) {
  const paths: Record<UiIconName, string[]> = {
    assistant: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
    kb: [
      "M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20",
    ],
    settings: [
      "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
      "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z",
    ],
    audio: [
      "M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3",
    ],
    ghost: [
      "M9 10h.01",
      "M15 10h.01",
      "M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8Z",
    ],
    ghostOff: [
      "M2 2l20 20",
      "M10.5 2.2A8 8 0 0 1 20 10v6",
      "M4 10v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19",
    ],
    hide: ["M5 12h14"],
    mic: [
      "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z",
      "M19 10v2a7 7 0 0 1-14 0v-2",
      "M12 19v3",
    ],
    micOff: ["M6 6h12v12H6z"],
    clear: [
      "M3 6h18",
      "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
      "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
    ],
    send: ["M22 2 11 13", "M22 2 15 22 11 13 2 9z"],
    detail: [
      "M4 6h16",
      "M4 12h10",
      "M4 18h14",
      "M19 11v6",
      "M16 14h6",
    ],
    up: ["M18 15l-6-6-6 6"],
    down: ["M6 9l6 6 6-6"],
    opacity: [
      "M12 3a9 9 0 1 0 9 9",
      "M12 3v18",
      "M12 7l5 5",
      "M12 12l4 4",
    ],
    stop: ["M18 6 6 18", "M6 6l12 12"],
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

export default function App() {
  const [settings, setSettings] = useState<OverlaySettings>(() => loadSettings());
  const [session, setSession] = useState<SessionState>(() => createSession());
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [sources, setSources] = useState<RetrievedHit[]>([]);
  const [setupItems, setSetupItems] = useState<SetupItem[]>([]);
  const [sttStatus, setSttStatus] = useState<TranscriptionStatus | null>(null);
  const [credMeta, setCredMeta] = useState<CredentialSource | null>(null);
  const [providerCredMeta, setProviderCredMeta] = useState<
    Record<ManagedProviderId, CredentialSource | null>
  >({ groq: null, gemini: null });
  const [providerKeyDrafts, setProviderKeyDrafts] = useState<
    Record<ManagedProviderId | "openrouter", string>
  >({ groq: "", gemini: "", openrouter: "" });
  const [providerKeyMessage, setProviderKeyMessage] = useState("");
  type AppPage = "assistant" | "knowledge" | "settings";
  type SettingsTab = "general" | "audio" | "ai" | "diagnostics";
  const [appPage, setAppPage] = useState<AppPage>("assistant");
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general");
  const [browserHidden, setBrowserHidden] = useState(false);
  const [shortcutHint, setShortcutHint] = useState<string | null>(() =>
    inTauri ? null : shortcutHintText()
  );
  const [externalContextWarn, setExternalContextWarn] = useState(false);
  const [sttDiag, setSttDiag] = useState("");
  const [audioDevices, setAudioDevices] = useState<AudioDeviceInfo[]>([]);
  const [micReading, setMicReading] = useState<LevelReading>(() => ({
    rms: 0,
    peak: 0,
    percent: 0,
    available: true,
  }));
  const [sysReading, setSysReading] = useState<LevelReading>(() => ({
    rms: 0,
    peak: 0,
    percent: 0,
    available: true,
  }));
  const [finalizing, setFinalizing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [audioPrep, setAudioPrep] = useState<AudioPrepSnapshot>(() => getAudioPrep());
  const [pipelineDiag, setPipelineDiag] = useState("");
  const [draftSettings, setDraftSettings] = useState<OverlaySettings | null>(null);
  const [applyMsg, setApplyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [applying, setApplying] = useState(false);
  const [testingMic, setTestingMic] = useState(false);
  const [testingSys, setTestingSys] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState<string>("");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaTesting, setOllamaTesting] = useState(false);
  const [slowTtftStreak, setSlowTtftStreak] = useState(0);
  const [ignoredStatementHint, setIgnoredStatementHint] = useState<string | null>(null);
  const [backendStt, setBackendStt] = useState<BackendSttSettings | null>(null);
  const [backendRetrieval, setBackendRetrieval] = useState<BackendRetrievalSettings | null>(null);
  const [backendTimeouts, setBackendTimeouts] = useState<
    Record<string, { first_token_timeout_s: number; total_timeout_s: number }>
  >({});
  const [backendSettingsLoaded, setBackendSettingsLoaded] = useState(false);
  const slowTtftStreakRef = useRef(0);
  const speechRef = useRef<TranscriptionProvider | null>(null);
  const providerKeyRef = useRef("");
  const micTestRef = useRef<MicTestHandle | null>(null);
  const sysTestRef = useRef<SysTestHandle | null>(null);
  const micPumpRef = useRef(createLevelPump(setMicReading));
  const sysPumpRef = useRef(createLevelPump(setSysReading));
  /** Settings form binds to draft while open; else live settings */
  const form = draftSettings ?? settings;
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const speechMarkRef = useRef<number | null>(null);
  const answerScrollRef = useRef<HTMLDivElement | null>(null);
  const draftInputRef = useRef<HTMLInputElement | null>(null);
  const listeningRef = useRef(false);
  const toggleListenRef = useRef<() => Promise<void>>(async () => {});
  const onAskDetailedRef = useRef<() => void>(() => {});
  const utterancePartsRef = useRef<string[]>([]);
  const suppressAutoSubmitRef = useRef(false);
  const submitLockRef = useRef(false);
  const autoSubmitGateRef = useRef(new AutoSubmitGate());
  const settingsRef = useRef(settings);
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const panelOpen = appPage !== "assistant";
  const compact = settings.displayMode === "compact" && !panelOpen;

  const statusLabel = useMemo(() => {
    const parts: string[] = [];
    if (finalizing || session.status === "finalizing") parts.push("Finalizing");
    else if (starting) parts.push("Starting");
    else if (listening) parts.push("Listening");
    if (session.status === "searching") parts.push("Searching");
    else if (session.status === "streaming") parts.push("Generating");
    else if (session.status === "complete" && !listening && !finalizing && !starting)
      parts.push("Ready");
    else if (session.status === "error" && !listening && !finalizing && !starting)
      parts.push("Error");
    else if (!listening && !finalizing && !starting && session.status === "idle")
      parts.push("Idle");
    return parts.join(" · ") || "Idle";
  }, [listening, finalizing, starting, session.status]);

  const prepBadge = useMemo(() => {
    switch (audioPrep.state) {
      case "ready":
        return { cls: "prep-ready", text: "Audio ready" };
      case "partially_ready":
        return { cls: "prep-partial", text: "Audio partial" };
      case "initializing":
        return { cls: "prep-init", text: "Audio init…" };
      case "error":
        return { cls: "prep-err", text: "Audio error" };
      default:
        return { cls: "prep-idle", text: "Audio…" };
    }
  }, [audioPrep.state]);

  const refreshSetup = useCallback(async () => {
    const [items, stt, creds, groqCreds, geminiCreds] = await Promise.all([
      collectSetupStatusAsync(settings.localSttUrl),
      resolveTranscriptionStatus(settings.localSttUrl),
      credentialStatus(),
      providerCredentialStatus("groq"),
      providerCredentialStatus("gemini"),
    ]);
    setSetupItems(items);
    setSttStatus(stt);
    setCredMeta(creds);
    setProviderCredMeta({ groq: groqCreds, gemini: geminiCreds });
    setSttDiag(summarizeSttTimings());
  }, [settings.localSttUrl]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [items, stt, creds, groqCreds, geminiCreds] = await Promise.all([
        collectSetupStatusAsync(settings.localSttUrl),
        resolveTranscriptionStatus(settings.localSttUrl),
        credentialStatus(),
        providerCredentialStatus("groq"),
        providerCredentialStatus("gemini"),
      ]);
      if (!alive) return;
      setSetupItems(items);
      setSttStatus(stt);
      setCredMeta(creds);
      setProviderCredMeta({ groq: groqCreds, gemini: geminiCreds });
    })();
    return () => {
      alive = false;
    };
  }, [settings.localSttUrl]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    void applyWindowLayout(settings).catch(() => {});
    // Initial layout only — further geometry via Apply settings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mark("app_start");
    applyThemeToDom(settings.themePreference);
    void loadKbStore();
    // Phase 3: push key + LLM prefs to Python when backend is up
    void syncOpenRouterKeyToBackend();
    void syncLlmSettingsToBackend({
      mode: settings.llmProviderMode,
      openrouter_model: settings.primaryModel || undefined,
      ollama_base_url: settings.ollamaBaseUrl || undefined,
      ollama_model: settings.ollamaModel || undefined,
      ollama_keep_alive: settings.ollamaKeepAlive || undefined,
      groq_model: settings.groqModel || undefined,
      gemini_model: settings.geminiModel || undefined,
    });
    void syncRetrievalSettingsToBackend({
      embeddingProvider: settings.embeddingProvider,
      rerankEnabled: settings.rerankEnabled,
      kbRelevanceThreshold: settings.kbRelevanceThreshold,
    });
    void syncSttSettingsToBackend({
      vocabBiasEnabled: settings.sttVocabBiasEnabled,
      initialPrompt: settings.sttInitialPrompt,
      hotwords: settings.sttHotwords,
    });
    return subscribeAudioPrep(setAudioPrep);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    applyThemeToDom(settings.themePreference);
    if (settings.themePreference !== "system") return;
    return watchSystemTheme(() => applyThemeToDom("system"));
  }, [settings.themePreference]);

  useEffect(() => {
    void retryAudioPrep({
      localSttUrl: settings.localSttUrl,
      audioInputMode: settings.audioInputMode,
      warmupModel: true,
    }).then((snap) => setAudioDevices(snap.devices));
  }, [settings.localSttUrl, settings.audioInputMode]);

  useEffect(() => {
    const micPump = micPumpRef.current;
    const sysPump = sysPumpRef.current;
    return () => {
      void micTestRef.current?.stop();
      void sysTestRef.current?.stop();
      micPump.stop();
      sysPump.stop();
    };
  }, []);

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

  const patchForm = (partial: Partial<OverlaySettings>) => {
    setDraftSettings((d) => ({ ...(d ?? settings), ...partial }));
  };

  const stopLevelTests = useCallback(async () => {
    if (micTestRef.current) {
      await micTestRef.current.stop().catch(() => undefined);
      micTestRef.current = null;
    }
    if (sysTestRef.current) {
      await sysTestRef.current.stop().catch(() => undefined);
      sysTestRef.current = null;
    }
    setTestingMic(false);
    setTestingSys(false);
    micPumpRef.current.stop();
    sysPumpRef.current.stop();
  }, []);

  const expandPanel = useCallback(async () => {
    const nextDraft = draftSettings ?? settings;
    if (!draftSettings) setDraftSettings(nextDraft);
    try {
      await setClickThrough(false);
      await applyWindowLayout(
        { ...nextDraft, displayMode: "expanded" },
        { settingsOpen: true, forceInteractive: true }
      );
    } catch {
      /* best-effort */
    }
  }, [draftSettings, settings]);

  const refreshBackendSettings = useCallback(async () => {
    try {
      const [sttCfg, retCfg, provList] = await Promise.all([
        fetchBackendSttSettings(),
        fetchBackendRetrievalSettings(),
        fetchBackendLlmProviders(),
      ]);
      setBackendStt(sttCfg);
      setBackendRetrieval(retCfg);
      if (provList) {
        const nextTo: Record<string, { first_token_timeout_s: number; total_timeout_s: number }> = {};
        for (const p of provList) {
          nextTo[p.id] = {
            first_token_timeout_s: p.first_token_timeout_s,
            total_timeout_s: p.total_timeout_s,
          };
        }
        setBackendTimeouts(nextTo);
      }
      if (retCfg) {
        setDraftSettings((d) =>
          d
            ? {
                ...d,
                embeddingProvider: retCfg.embed_enabled ? "bge-small" : "ngram-hash",
                rerankEnabled: retCfg.rerank_enabled,
                kbRelevanceThreshold: retCfg.kb_relevance_threshold,
              }
            : d
        );
      }
      setBackendSettingsLoaded(Boolean(sttCfg || retCfg || provList));
    } catch {
      setBackendSettingsLoaded(false);
    }
  }, []);

  const openSettings = useCallback(async () => {
    setApplyMsg(null);
    setProviderKeyMessage("");
    setProviderKeyDrafts({ groq: "", gemini: "", openrouter: "" });
    setDraftSettings({ ...settings });
    setAppPage("settings");
    try {
      await setClickThrough(false);
      await applyWindowLayout(
        { ...settings, displayMode: "expanded" },
        { settingsOpen: true, forceInteractive: true }
      );
    } catch (err) {
      setApplyMsg({
        ok: false,
        text: err instanceof Error ? err.message : String(err),
      });
    }
    void listAudioDevices().then(setAudioDevices).catch(() => undefined);
    void refreshBackendSettings();
  }, [settings, refreshBackendSettings]);

  const openKnowledge = useCallback(async () => {
    setProviderKeyDrafts({ groq: "", gemini: "", openrouter: "" });
    setAppPage("knowledge");
    await expandPanel();
  }, [expandPanel]);

  const goAssistant = useCallback(async () => {
    await stopLevelTests();
    setProviderKeyDrafts({ groq: "", gemini: "", openrouter: "" });
    setAppPage("assistant");
    setDraftSettings(null);
    setApplyMsg(null);
    try {
      await applyWindowLayout(settings, { settingsOpen: false, forceInteractive: false });
    } catch {
      /* restore best-effort */
    }
  }, [settings, stopLevelTests]);

  const closeSettings = useCallback(
    async (commit: boolean) => {
      await stopLevelTests();
      setProviderKeyDrafts({ groq: "", gemini: "", openrouter: "" });
      setAppPage("assistant");
      setDraftSettings(null);
      setApplyMsg(null);
      const live = commit ? { ...settings } : settings;
      try {
        await applyWindowLayout(live, { settingsOpen: false, forceInteractive: false });
      } catch {
        /* restore best-effort */
      }
    },
    [settings, stopLevelTests]
  );

  const applySettings = useCallback(async () => {
    const next = draftSettings ?? settings;
    setApplying(true);
    setApplyMsg(null);
    try {
      // Validate numeric bounds
      const opacity = Math.min(1, Math.max(0.25, Number(next.opacity) || 0.9));
      const windowHeight = Math.min(1200, Math.max(140, Number(next.windowHeight) || 280));
      const windowWidth = Math.min(2000, Math.max(320, Number(next.windowWidth) || 720));
      const topOffset = Math.min(800, Math.max(0, Number(next.topOffset) || 0));
      const validated: OverlaySettings = {
        ...next,
        opacity,
        windowHeight,
        windowWidth,
        topOffset,
      };
      setSettings(validated);
      setDraftSettings(validated);
      saveSettings(validated);
      let sttRestarted = false;
      const syncTasks: Promise<void>[] = [
        syncLlmSettingsToBackend({
          mode: validated.llmProviderMode,
          openrouter_model: validated.primaryModel || undefined,
          ollama_base_url: validated.ollamaBaseUrl || undefined,
          ollama_model: validated.ollamaModel || undefined,
          ollama_keep_alive: validated.ollamaKeepAlive || undefined,
          groq_model: validated.groqModel || undefined,
          gemini_model: validated.geminiModel || undefined,
        }),
        syncRetrievalSettingsToBackend({
          embeddingProvider: validated.embeddingProvider,
          rerankEnabled: validated.rerankEnabled,
          kbRelevanceThreshold: validated.kbRelevanceThreshold,
          kbDenseThreshold: backendRetrieval?.kb_dense_threshold,
          retrievalLimit: backendRetrieval?.retrieval_limit,
          contextLimit: backendRetrieval?.context_limit,
          rerankCandidates: backendRetrieval?.rerank_candidates,
        }).then((retRes) => {
          if (retRes) setBackendRetrieval(retRes);
        }),
        syncSttSettingsToBackend({
          vocabBiasEnabled: validated.sttVocabBiasEnabled,
          initialPrompt: validated.sttInitialPrompt,
          hotwords: validated.sttHotwords,
          model: backendStt?.model,
          device: backendStt?.device,
          computeType: backendStt?.compute_type,
          maxWindowS: backendStt?.max_window_s,
          maxUtteranceS: backendStt?.max_utterance_s,
          partialIntervalMs: backendStt?.partial_interval_ms,
          silenceCommitMs: backendStt?.silence_commit_ms,
          minSpeechMs: backendStt?.min_speech_ms,
        }).then((sttRes) => {
          if (sttRes) {
            setBackendStt(sttRes);
            sttRestarted = Boolean(sttRes.restarted);
          }
        }),
        syncOpenRouterKeyToBackend(),
      ];
      if (backendSettingsLoaded) {
        for (const [pid, to] of Object.entries(backendTimeouts)) {
          syncTasks.push(
            syncProviderTimeoutsToBackend(
              pid,
              to.first_token_timeout_s,
              to.total_timeout_s
            ).then((reg: BackendLlmProviderSpec[]) => {
              const found = reg.find((r) => r.id === pid);
              if (found) {
                setBackendTimeouts((prev) => ({
                  ...prev,
                  [pid]: {
                    first_token_timeout_s: found.first_token_timeout_s,
                    total_timeout_s: found.total_timeout_s,
                  },
                }));
              }
            })
          );
        }
      }
      await Promise.all(syncTasks);
      // Keep interactive while Settings stay open
      await applyWindowLayout(validated, { settingsOpen: true, forceInteractive: true });
      applyThemeToDom(validated.themePreference);
      setApplyMsg({
        ok: true,
        text: sttRestarted
          ? "Settings applied (speech engine restarting with new Whisper settings)."
          : "Settings applied.",
      });
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      setApplyMsg({ ok: false, text: `Apply failed: ${text}` });
      setSession((s) => ({ ...s, status: "error", error: text }));
    } finally {
      setApplying(false);
    }
  }, [
    backendRetrieval,
    backendSettingsLoaded,
    backendStt,
    backendTimeouts,
    draftSettings,
    settings,
  ]);

  const cancelSettings = useCallback(() => {
    void closeSettings(false);
  }, [closeSettings]);

  const onOpacityInput = (value: number) => {
    if (appPage === "settings") {
      patchForm({ opacity: value });
    } else {
      patchSettings({ opacity: value });
      void applyOverlayOpacity(value).catch(() => {});
    }
  };

  const toggleGhostMode = async () => {
    const next = !(appPage === "settings" ? form.ghostMode : settings.ghostMode);
    patchSettings({ ghostMode: next });
    if (draftSettings) {
      setDraftSettings((d) => (d ? { ...d, ghostMode: next } : d));
    }
    try {
      await setGhostMode(next);
    } catch (err) {
      setSession((s) => ({
        ...s,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      }));
    }
  };

  const clearSession = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    utterancePartsRef.current = [];
    submitLockRef.current = false;
    setIgnoredStatementHint(null);
    setSession((s) => applyClear(s));
    setDraft("");
    setSources([]);
    setExternalContextWarn(false);
    slowTtftStreakRef.current = 0;
    setSlowTtftStreak(0);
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

  const activeLlm = useMemo(
    () =>
      describeActiveLlm({
        mode: settings.llmProviderMode,
        primaryModel: settings.primaryModel,
        ollamaModel: settings.ollamaModel,
      }),
    [settings.llmProviderMode, settings.primaryModel, settings.ollamaModel]
  );

  /** Immediate persist; cancels in-flight LLM. No silent cross-provider fallback. */
  const switchLlmProvider = useCallback(
    (choice: LlmProviderChoice) => {
      const mode: LlmProviderMode = choice;
      if (toProviderChoice(settings.llmProviderMode) === choice && settings.llmProviderMode === mode) {
        return;
      }
      abortRef.current?.abort();
      abortRef.current = null;
      submitLockRef.current = false;
      setSession((prev) =>
        prev.status === "streaming" || prev.status === "searching"
          ? {
              ...prev,
              status: prev.answer ? "complete" : "idle",
              error: `Switched to ${
                choice === "ollama"
                  ? "Ollama"
                  : choice === "chain"
                    ? "Auto chain"
                    : "OpenRouter"
              } — request cancelled`,
              requestId: prev.requestId + 1,
            }
          : { ...prev, error: undefined }
      );
      const next = { ...settings, llmProviderMode: mode };
      setSettings(next);
      saveSettings(next);
      setDraftSettings((d) => (d ? { ...d, llmProviderMode: mode } : d));
      void syncLlmSettingsToBackend({ mode });
    },
    [settings]
  );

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
    async (
      question: string,
      speechFinalizeMs?: number,
      answerLengthOverride?: AnswerLengthMode
    ) => {
      const q = question.trim();
      if (!q) return;

      // New question always wins — abort prior stream; ignore its late events via requestId
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      submitLockRef.current = true;

      const effectiveLen = resolveEffectiveAnswerLength(
        answerLengthOverride ?? settings.answerLengthMode,
        q
      );
      const submitMeta = { requestId: 0, clearEpoch: 0 };
      setIgnoredStatementHint(null);
      setSession((prev) => {
        const next = beginSubmit(prev, q);
        submitMeta.requestId = next.requestId;
        submitMeta.clearEpoch = next.clearEpoch;
        return {
          ...next,
          tokenBudget: effectiveLen.maxTokens,
          answerLengthResolved: effectiveLen.resolvedMode,
        };
      });
      setDraft(q);
      setSources([]);

      const timings: PipelineTimings = {};
      if (speechFinalizeMs != null) timings.sttFinalizeMs = speechFinalizeMs;
      const latId = activeQuestionLatency.begin();
      activeQuestionLatency.markOnce("final_text");
      activeQuestionLatency.markOnce("question_submitted");
      if (typeof console !== "undefined" && console.debug) {
        console.debug("[latency] question_submitted", latId);
      }

      const askOpts = {
        answerLength: effectiveLen.resolvedMode,
        personal: undefined as string | undefined,
        signal: controller.signal,
        providerMode: settings.llmProviderMode,
        openrouterModel: settings.primaryModel || undefined,
        ollamaModel: settings.ollamaModel || undefined,
        ollamaBaseUrl: settings.ollamaBaseUrl || undefined,
      };
      const personal = personalContext.getSummary();
      const includePersonal =
        settings.sendPersonalContextToLlm && Boolean(personal.text.trim());
      setExternalContextWarn(includePersonal);
      if (includePersonal) askOpts.personal = personal.text;

      const finishLatency = (acc: StreamAccum) => {
        activeQuestionLatency.applyBackend(
          (acc.latency as Parameters<typeof activeQuestionLatency.applyBackend>[0]) ||
            undefined,
          acc.requestId
        );
        activeQuestionLatency.markOnce("answer_complete");
        const latSnap = activeQuestionLatency.snapshot();
        rememberQuestionLatency(latSnap);
      };

      const sourcesFromAcc = (acc: StreamAccum): RetrievedHit[] =>
        (acc.sources || []).map((s) => ({
          id: s.id,
          question: s.question,
          answer: s.answer,
          topic: s.topic,
          category: s.topic,
          score: s.score,
          selectionRole: "used",
          selectionReason: s.reason || s.role,
        }));

      const applyAskResult = (side: Awaited<ReturnType<typeof sidecarAsk>>) => {
        timings.retrievalMs = side.diagnostics?.retrieval_ms ?? timings.retrievalMs;
        if (side.generation_ms != null) timings.llmTotalMs = side.generation_ms;
        timings.llmProvider = side.llm_provider || undefined;
        timings.llmModel = side.llm_model || side.answer_type;
        timings.llmFallback = Boolean(side.llm_used_fallback);
        timings.llmPreferredMode =
          side.llm_preferred_mode || settings.llmProviderMode || undefined;
        if (side.llm_primary_ms != null) timings.llmPrimaryMs = side.llm_primary_ms;
        if (side.llm_fallback_ms != null) timings.llmFallbackMs = side.llm_fallback_ms;
        if (!side.llm_provider && side.answer_type === "kb_grounded") {
          timings.llmProvider = "python-backend";
        }
        activeQuestionLatency.applyBackend(
          side.latency || undefined,
          side.request_id || undefined
        );
        activeQuestionLatency.markOnce("answer_complete");
        rememberQuestionLatency(activeQuestionLatency.snapshot());
        const sideHits: RetrievedHit[] = (side.sources || []).map((s) => ({
          id: s.id,
          question: s.question,
          answer: s.answer,
          topic: s.topic,
          category: s.topic,
          score: s.score,
          selectionRole: "used",
          selectionReason: s.reason || s.role,
        }));
        setSources(sideHits);
        if (side.error && !side.answer?.trim()) {
          setSession((prev) =>
            applyError(prev, submitMeta.requestId, submitMeta.clearEpoch, {
              status: "error",
              answer: side.error || "Backend error",
              error: side.error || "Backend error",
              enhancing: false,
              timingsLabel: formatTimings(timings),
            })
          );
          return;
        }
        const usedLlm = side.answer_type !== "kb_grounded";
        const ttft = usedLlm ? (timings.llmTtftMs ?? side.generation_ms ?? undefined) : undefined;
        const nextStreak = nextSlowTtftStreak(slowTtftStreakRef.current, ttft, usedLlm);
        slowTtftStreakRef.current = nextStreak;
        setSlowTtftStreak(nextStreak);
        setSession((prev) =>
          applyComplete(prev, submitMeta.requestId, submitMeta.clearEpoch, {
            answer: side.answer || sideHits[0]?.answer || "",
            mode: sessionModeFromAnswerType(side.answer_type),
            enhancing: false,
            enhanceError: side.error || undefined,
            interrupted: false,
            llmProvider: side.llm_provider || undefined,
            llmModel: side.llm_model || undefined,
            ttftMs: ttft,
            rawTranscript: side.diagnostics?.original || undefined,
            interpretedQuestion: side.diagnostics?.normalized_transcript || undefined,
            timingsLabel: formatTimings(timings),
          })
        );
      };

      let sawToken = false;
      try {
        const tSide = nowMs();
        let acc = createStreamAccum();
        let firstTokenAt: number | null = null;

        await sidecarAskStream(q, {
          ...askOpts,
          onEvent: (ev) => {
            if (controller.signal.aborted) {
              acc = markStreamAborted(acc);
              return;
            }
            acc = reduceStreamEvent(acc, ev);
            if (acc.gotToken) sawToken = true;
            if (acc.retrievalMs != null) timings.retrievalMs = acc.retrievalMs;
            else if (!timings.retrievalMs) timings.retrievalMs = nowMs() - tSide;

            if (ev.event === "meta") {
              if (
                acc.rawTranscript ||
                acc.interpretedQuestion ||
                acc.tokenBudget != null
              ) {
                setSession((prev) =>
                  prev.requestId === submitMeta.requestId &&
                  prev.clearEpoch === submitMeta.clearEpoch
                    ? {
                        ...prev,
                        rawTranscript: acc.rawTranscript ?? prev.rawTranscript,
                        interpretedQuestion:
                          acc.interpretedQuestion ?? prev.interpretedQuestion,
                        tokenBudget: acc.tokenBudget ?? prev.tokenBudget,
                        answerLengthResolved:
                          acc.answerLengthResolved ?? prev.answerLengthResolved,
                      }
                    : prev
                );
              }
            }

            if (ev.event === "meta" && acc.kbImmediate && acc.text) {
              const mode = sessionModeFromAnswerType(acc.answerType);
              setSources(sourcesFromAcc(acc));
              if (!acc.useLlm) {
                setSession((prev) =>
                  applyComplete(prev, submitMeta.requestId, submitMeta.clearEpoch, {
                    answer: acc.text,
                    mode,
                    enhancing: false,
                    interrupted: false,
                    timingsLabel: formatTimings(timings),
                  })
                );
              } else {
                setSession((prev) =>
                  applyStreaming(
                    prev,
                    submitMeta.requestId,
                    submitMeta.clearEpoch,
                    acc.text,
                    { mode: "kb-enhancing", enhancing: true }
                  )
                );
              }
            }

            if (ev.event === "token" && acc.gotToken) {
              if (firstTokenAt == null) {
                firstTokenAt = nowMs();
                timings.llmTtftMs = firstTokenAt - tSide;
                activeQuestionLatency.markOnce("first_token");
              }
              setSession((prev) =>
                applyStreaming(
                  prev,
                  submitMeta.requestId,
                  submitMeta.clearEpoch,
                  acc.text,
                  {
                    mode: sessionModeFromAnswerType(acc.answerType),
                    enhancing: false,
                  }
                )
              );
            }
          },
        });

        if (controller.signal.aborted) return;

        if (acc.fallbackToAsk) {
          const side = await sidecarAsk(q, askOpts);
          if (controller.signal.aborted) return;
          applyAskResult(side);
          return;
        }

        if (acc.interrupted) {
          timings.llmProvider = acc.llmProvider || timings.llmProvider;
          timings.llmModel = acc.llmModel || timings.llmModel;
          timings.llmFallback = Boolean(acc.llmUsedFallback);
          timings.llmPreferredMode =
            acc.llmPreferredMode || settings.llmProviderMode || undefined;
          if (acc.llmPrimaryMs != null) timings.llmPrimaryMs = acc.llmPrimaryMs;
          if (acc.llmFallbackMs != null) timings.llmFallbackMs = acc.llmFallbackMs;
          if (firstTokenAt != null) timings.llmTotalMs = nowMs() - tSide;
          const nextStreak = nextSlowTtftStreak(
            slowTtftStreakRef.current,
            timings.llmTtftMs,
            acc.answerType !== "kb_grounded"
          );
          slowTtftStreakRef.current = nextStreak;
          setSlowTtftStreak(nextStreak);
          finishLatency(acc);
          setSources(sourcesFromAcc(acc));
          setSession((prev) =>
            applyInterrupted(prev, submitMeta.requestId, submitMeta.clearEpoch, {
              answer: acc.text,
              mode: sessionModeFromAnswerType(acc.answerType),
              llmProvider: acc.llmProvider,
              llmModel: acc.llmModel,
              ttftMs: timings.llmTtftMs ?? undefined,
              enhanceError: acc.error || "Answer interrupted",
              timingsLabel: formatTimings(timings),
            })
          );
          return;
        }

        timings.llmProvider = acc.llmProvider || timings.llmProvider;
        timings.llmModel = acc.llmModel || acc.answerType || timings.llmModel;
        timings.llmFallback = Boolean(acc.llmUsedFallback);
        timings.llmPreferredMode =
          acc.llmPreferredMode || settings.llmProviderMode || undefined;
        if (acc.llmPrimaryMs != null) timings.llmPrimaryMs = acc.llmPrimaryMs;
        if (acc.llmFallbackMs != null) timings.llmFallbackMs = acc.llmFallbackMs;
        if (!acc.llmProvider && acc.answerType === "kb_grounded") {
          timings.llmProvider = "python-backend";
        }
        if (firstTokenAt != null) timings.llmTotalMs = nowMs() - tSide;
        const usedLlm = acc.answerType !== "kb_grounded";
        const nextStreak = nextSlowTtftStreak(
          slowTtftStreakRef.current,
          timings.llmTtftMs,
          usedLlm
        );
        slowTtftStreakRef.current = nextStreak;
        setSlowTtftStreak(nextStreak);
        finishLatency(acc);
        setSources(sourcesFromAcc(acc));
        setSession((prev) =>
          applyComplete(prev, submitMeta.requestId, submitMeta.clearEpoch, {
            answer: acc.text,
            mode: sessionModeFromAnswerType(acc.answerType),
            enhancing: false,
            interrupted: false,
            llmProvider: acc.llmProvider,
            llmModel: acc.llmModel,
            ttftMs: usedLlm ? (timings.llmTtftMs ?? undefined) : undefined,
            timingsLabel: formatTimings(timings),
          })
        );
      } catch (err) {
        if (controller.signal.aborted) return;
        const isAbort =
          (err instanceof DOMException && err.name === "AbortError") ||
          (err instanceof Error && err.name === "AbortError");
        if (isAbort) return;

        if (sawToken) {
          // Mid-stream transport failure — keep partial, no /ask second answer
          setSession((prev) =>
            applyInterrupted(prev, submitMeta.requestId, submitMeta.clearEpoch, {
              answer: prev.answer,
              mode: prev.mode || "llm",
              enhanceError: err instanceof Error ? err.message : String(err),
              timingsLabel: formatTimings(timings),
            })
          );
          return;
        }

        // Failure before first token → one /ask fallback
        try {
          const side = await sidecarAsk(q, askOpts);
          if (controller.signal.aborted) return;
          applyAskResult(side);
          return;
        } catch (askErr) {
          if (controller.signal.aborted) return;
          const msg =
            askErr instanceof BackendUnavailableError
              ? askErr.message
              : askErr instanceof Error
                ? askErr.message
                : err instanceof Error
                  ? err.message
                  : String(err);
          setSession((prev) =>
            applyError(prev, submitMeta.requestId, submitMeta.clearEpoch, {
              status: "error",
              answer: msg,
              error: msg,
              enhancing: false,
              timingsLabel: formatTimings(timings),
            })
          );
        }
      } finally {
        if (abortRef.current === controller) {
          submitLockRef.current = false;
        }
      }
    },
    [settings]
  );

  const tryAutoSubmit = useCallback(
    (utterance: string, speechFinalizeMs?: number) => {
      const cleaned = cleanQuestionTranscript(utterance);
      if (!cleaned) return false;
      const s = settingsRef.current;
      const decision = autoSubmitGateRef.current.decide(cleaned, {
        mode: s.questionTriggerMode ?? "questionsOnly",
        cooldownMs: s.autoSubmitCooldownMs ?? 3000,
      });
      if (!decision.shouldSubmit) {
        if (typeof console !== "undefined" && console.debug) {
          console.debug("[question]", decision.kind, decision.reason);
        }
        if (
          (s.questionTriggerMode ?? "questionsOnly") === "questionsOnly" &&
          isLongIgnoredStatement(cleaned, decision)
        ) {
          setIgnoredStatementHint(cleaned);
        }
        return false;
      }
      // New question while answer in flight → runPipeline aborts prior stream
      setIgnoredStatementHint(null);
      autoSubmitGateRef.current.recordSubmit(cleaned);
      void runPipeline(cleaned, speechFinalizeMs);
      return true;
    },
    [runPipeline]
  );

  const scheduleSubmit = useCallback(
    (utterance: string) => {
      if (suppressAutoSubmitRef.current) return;
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      const marked = speechMarkRef.current;
      const pause = resolveSubmitPauseMs(utterance, {
        shortPauseMs: settingsRef.current.pauseMs ?? 450,
        incompletePauseMs: settingsRef.current.incompletePauseMs ?? 2500,
      });
      debounceRef.current = window.setTimeout(() => {
        debounceRef.current = null;
        if (suppressAutoSubmitRef.current) return;
        const joined =
          cleanQuestionTranscript(combineUtteranceParts(utterancePartsRef.current)) ||
          utterance;
        utterancePartsRef.current = [];
        const sinceMark = marked != null ? nowMs() - marked : undefined;
        speechMarkRef.current = null;
        tryAutoSubmit(joined, sinceMark ?? pause);
      }, pause);
    },
    [tryAutoSubmit]
  );

  const toggleListen = useCallback(async () => {
    if (listeningRef.current || finalizing) {
      if (finalizing) return;
      const provider = speechRef.current;
      setListening(false);
      listeningRef.current = false;
      setFinalizing(true);
      setSession((s) => applyFinalizing(s));
      suppressAutoSubmitRef.current = true;
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }

      try {
        const tStt = nowMs();
        const fromProvider = provider ? await provider.finalizeStop() : "";
        const sttFinalizeMs = nowMs() - tStt;
        speechRef.current = null;
        const live = sessionRef.current.livePartial;
        const combined = cleanQuestionTranscript(
          combineFinalizedUtterances(
            utterancePartsRef.current,
            fromProvider,
            live
          )
        );
        utterancePartsRef.current = [];
        micPumpRef.current.stop();
        sysPumpRef.current.stop();
        setFinalizing(false);
        endListenCycleFromMarks();
        setPipelineDiag(summarizePipelineMarks());

        if (!combined.trim()) {
          setSession((s) => ({
            ...s,
            livePartial: "",
            status:
              s.status === "finalizing"
                ? s.answer
                  ? "complete"
                  : "idle"
                : s.status,
            error: undefined,
          }));
          return;
        }

        setSession((s) => applyFinalUtterance(s, combined));
        setDraft(combined);
        // Mic stop: gate by questionTriggerMode (manual → draft only)
        if (!tryAutoSubmit(combined, sttFinalizeMs)) {
          setSession((s) => ({
            ...s,
            status: s.answer ? "complete" : "idle",
          }));
        }
      } catch (err) {
        speechRef.current = null;
        setFinalizing(false);
        micPumpRef.current.stop();
        sysPumpRef.current.stop();
        setSession((s) => ({
          ...s,
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        }));
      } finally {
        suppressAutoSubmitRef.current = false;
      }
      return;
    }

    beginListenCycle();
    activeQuestionLatency.resetListen();
    setStarting(true);
    utterancePartsRef.current = [];
    suppressAutoSubmitRef.current = false;

    const providerKey = [
      settings.sttProvider,
      settings.localSttUrl,
      settings.audioInputMode,
      settings.playbackDeviceId,
      settings.autoSubmitOnSilence ? "1" : "0",
    ].join("|");

    try {
      // Finish any missing prep without blocking UI label (Starting…)
      if (
        audioPrep.state === "not_initialized" ||
        audioPrep.state === "initializing" ||
        audioPrep.state === "error"
      ) {
        await retryAudioPrep({
          localSttUrl: settings.localSttUrl,
          audioInputMode: settings.audioInputMode,
          warmupModel: true,
        });
      }

      let provider = speechRef.current;
      if (!provider || providerKeyRef.current !== providerKey) {
        await speechRef.current?.dispose();
        provider = await createTranscriptionProvider({
          kind: settings.sttProvider,
          localSttUrl: settings.localSttUrl,
          audioInputMode: settings.audioInputMode,
          playbackDeviceId: settings.playbackDeviceId,
          autoCommitOnSilence: settings.autoSubmitOnSilence,
        });
        speechRef.current = provider;
        providerKeyRef.current = providerKey;

        provider.onPartial((text) => {
          if (text.trim() && debounceRef.current) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
          }
          setSession((s) => applyPartial(s, text));
        });
        provider.onFinal((utterance) => {
          const cleaned = cleanQuestionTranscript(utterance);
          if (!cleaned) return;
          utterancePartsRef.current.push(cleaned);
          const joined = cleanQuestionTranscript(
            combineUtteranceParts(utterancePartsRef.current)
          );
          speechMarkRef.current = nowMs();
          setSession((s) => applyFinalUtterance(s, cleaned));
          setDraft(joined);
          if (settingsRef.current.autoSubmitOnSilence) {
            scheduleSubmit(joined);
          }
        });
        provider.onError((error) => {
          setSession((s) => ({ ...s, status: "error", error: error.message }));
          setListening(false);
          setStarting(false);
          setFinalizing(false);
          micPumpRef.current.stop();
          sysPumpRef.current.stop();
          void speechRef.current?.dispose();
          speechRef.current = null;
          providerKeyRef.current = "";
        });

        if (provider instanceof MultiSourceSttProvider) {
          provider.onLevel((rms, source) => {
            const reading = {
              rms,
              peak: rms,
              percent: levelToPercent(rms, rms),
              available: true,
            };
            if (source === "mic") micPumpRef.current.push(reading);
            else sysPumpRef.current.push(reading);
          });
        }
      }

      provider.setAutoCommitOnSilence?.(settings.autoSubmitOnSilence);
      await provider.start();
      // Listening only after capture activation succeeds
      setSession((s) => applyBeginListen(s));
      setListening(true);
      setStarting(false);
      setSttStatus({
        kind:
          provider.id.includes("http") || provider.id.includes("multi")
            ? "local-http"
            : "web-speech",
        label: provider.label,
        ready: true,
        detail: `Active: ${provider.label} · mode ${settings.audioInputMode}`,
      });
      setPipelineDiag(summarizePipelineMarks());
    } catch (err) {
      setSession((s) => ({
        ...s,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      }));
      setListening(false);
      setStarting(false);
      setFinalizing(false);
    }
  }, [
    audioPrep.state,
    finalizing,
    runPipeline,
    scheduleSubmit,
    tryAutoSubmit,
    settings.audioInputMode,
    settings.autoSubmitOnSilence,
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
          case "more-detail":
            onAskDetailedRef.current();
            break;
          case "clear":
            clearSession();
            break;
          case "open-settings":
            void openSettings();
            break;
          case "scroll-up":
            scrollAnswer("up");
            break;
          case "scroll-down":
            scrollAnswer("down");
            break;
          case "click-through-on":
            setSettings((s) => {
              const next = { ...s, clickThrough: true };
              void applyWindowLayout(next).catch(() => {});
              return next;
            });
            break;
          case "click-through-off":
            setSettings((s) => {
              const next = { ...s, clickThrough: false };
              void applyWindowLayout(next).catch(() => {});
              return next;
            });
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
  }, [scrollAnswer, openSettings, clearSession]);

  useEffect(() => {
    if (inTauri) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || !e.shiftKey || e.altKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (e.code === "Backslash" || e.key === "|") {
        e.preventDefault();
        setBrowserHidden((v) => !v);
      } else if (e.code === "KeyL" || key === "l") {
        e.preventDefault();
        void toggleListenRef.current();
      } else if (e.code === "KeyK" || key === "k") {
        e.preventDefault();
        onAskDetailedRef.current();
      } else if (e.code === "Backspace" || e.key === "Backspace") {
        e.preventDefault();
        clearSession();
      } else if (e.code === "PageUp" || e.key === "PageUp") {
        e.preventDefault();
        scrollAnswer("up");
      } else if (e.code === "PageDown" || e.key === "PageDown") {
        e.preventDefault();
        scrollAnswer("down");
      } else if (e.code === "Semicolon" || e.key === ";" || e.key === ":") {
        e.preventDefault();
        void openSettings();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [scrollAnswer, openSettings, clearSession]);

  useEffect(() => {
    if (!inTauri) return;
    const onResize = () => {
      void applyWindowPosition(settings).catch(() => {});
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [settings]);

  const onManualSubmit = () => {
    const q = cleanQuestionTranscript(
      resolveManualQuestion(draft, session.finalizedUtterance, session.livePartial)
    );
    if (!q) return;
    // Manual Ask may re-submit same question intentionally
    submitLockRef.current = false;
    void runPipeline(q);
  };

  const onAskDetailed = () => {
    const q = cleanQuestionTranscript(
      resolveManualQuestion(draft, session.finalizedUtterance, session.livePartial) ||
        session.submittedQuestion
    );
    if (!q) return;
    submitLockRef.current = false;
    void runPipeline(q, undefined, "detailed");
  };
  onAskDetailedRef.current = onAskDetailed;

  const onSaveKey = async () => {
    const key = providerKeyDrafts.openrouter.trim();
    if (!key) return;
    try {
      setCredMeta(await saveOpenRouterKey(key));
      setProviderKeyDrafts((current) => ({ ...current, openrouter: "" }));
      setProviderKeyMessage("OpenRouter key saved.");
      void refreshSetup();
    } catch (error) {
      setProviderKeyMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const onClearKey = async () => {
    setProviderKeyDrafts((current) => ({ ...current, openrouter: "" }));
    await clearOpenRouterKey();
    setCredMeta(await credentialStatus());
    setProviderKeyMessage("OpenRouter key cleared.");
    void refreshSetup();
  };

  const onSaveProviderKey = async (providerId: ManagedProviderId) => {
    try {
      const meta = await saveProviderKey(providerId, providerKeyDrafts[providerId]);
      setProviderCredMeta((current) => ({ ...current, [providerId]: meta }));
      setProviderKeyDrafts((current) => ({ ...current, [providerId]: "" }));
      setProviderKeyMessage(`${providerId === "groq" ? "Groq" : "Gemini"} key saved.`);
      void refreshSetup();
    } catch (error) {
      const meta = await providerCredentialStatus(providerId);
      setProviderCredMeta((current) => ({ ...current, [providerId]: meta }));
      if (meta.hasKey) {
        setProviderKeyDrafts((current) => ({ ...current, [providerId]: "" }));
      }
      setProviderKeyMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const onClearProviderKey = async (providerId: ManagedProviderId) => {
    setProviderKeyDrafts((current) => ({ ...current, [providerId]: "" }));
    try {
      await clearProviderKey(providerId);
      const meta = await providerCredentialStatus(providerId);
      setProviderCredMeta((current) => ({ ...current, [providerId]: meta }));
      setProviderKeyMessage(`${providerId === "groq" ? "Groq" : "Gemini"} key cleared.`);
      void refreshSetup();
    } catch (error) {
      const meta = await providerCredentialStatus(providerId);
      setProviderCredMeta((current) => ({ ...current, [providerId]: meta }));
      setProviderKeyMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const cssVars = {
    ["--overlay-alpha" as string]: String(settings.opacity),
    ["--answer-font" as string]: `${settings.fontSizePx}px`,
    ["--answer-leading" as string]: String(settings.lineHeight),
  };

  const answerText = answerDisplayText(session, listening);
  const busy =
    session.status === "searching" ||
    session.status === "streaming" ||
    session.status === "finalizing" ||
    finalizing;

  if (!inTauri && browserHidden) {
    return (
      <div className="overlay compact" style={cssVars}>
        <header className="overlay-header">
          <div className="status-line">
            <span className="status-text">Overlay hidden</span>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => setBrowserHidden(false)}
              title={`Unhide overlay (${DEFAULT_SHORTCUTS.toggleWindow})`}
            >
              Unhide ({DEFAULT_SHORTCUTS.toggleWindow})
            </button>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div
      className={`overlay${compact ? " compact" : " expanded"}${panelOpen ? " settings-open" : ""}`}
      style={cssVars}
    >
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
              title={listening ? "Recording" : finalizing ? "Finalizing" : statusLabel}
            />
            <span className="status-text">
              {listening ? "● REC" : starting ? "…" : statusLabel}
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
            className={
              appPage === "assistant"
                ? "app-nav-btn icon-btn active"
                : "app-nav-btn icon-btn"
            }
            onClick={() => {
              if (appPage !== "assistant") void goAssistant();
            }}
          >
            <UiIcon name="assistant" />
          </button>
          <button
            type="button"
            title="Knowledge Base"
            aria-label="Knowledge Base"
            className={
              appPage === "knowledge"
                ? "app-nav-btn icon-btn active"
                : "app-nav-btn icon-btn"
            }
            onClick={() => {
              if (appPage !== "knowledge") void openKnowledge();
            }}
          >
            <UiIcon name="kb" />
          </button>
          <button
            type="button"
            title={`Settings (${DEFAULT_SHORTCUTS.openSettings})`}
            aria-label="Settings"
            className={
              appPage === "settings"
                ? "app-nav-btn icon-btn active"
                : "app-nav-btn icon-btn"
            }
            onClick={() => {
              if (appPage !== "settings") void openSettings();
              else void closeSettings(false);
            }}
          >
            <UiIcon name="settings" />
          </button>
        </nav>
        <div className="header-actions">
          <select
            className="provider-select"
            value={activeLlm.choice}
            onChange={(e) =>
              switchLlmProvider(e.target.value as LlmProviderChoice)
            }
            aria-label="AI provider"
            title={`AI: ${activeLlm.preferenceLabel} · ${activeLlm.model}`}
          >
            <option value="chain">Auto</option>
            <option value="openrouter">OpenRouter</option>
            <option value="ollama">Ollama</option>
          </select>
          <button
            type="button"
            className={
              (appPage === "settings" ? form.ghostMode : settings.ghostMode)
                ? "icon-btn ghost-btn active"
                : "icon-btn ghost-btn"
            }
            aria-label="Toggle ghost mode"
            aria-pressed={appPage === "settings" ? form.ghostMode : settings.ghostMode}
            disabled={!inTauri}
            title={
              !inTauri
                ? "Ghost mode requires the Tauri desktop app"
                : (appPage === "settings" ? form.ghostMode : settings.ghostMode)
                  ? "Ghost mode ON — hidden from screen share & recording"
                  : "Ghost mode OFF — visible in screen share & recording"
            }
            onClick={() => void toggleGhostMode()}
          >
            <UiIcon
              name={
                (appPage === "settings" ? form.ghostMode : settings.ghostMode)
                  ? "ghost"
                  : "ghostOff"
              }
            />
          </button>
          {panelOpen && listening && (
            <button
              type="button"
              className="icon-btn primary"
              aria-label="Stop mic"
              title={`Stop mic (${DEFAULT_SHORTCUTS.toggleListen})`}
              disabled={finalizing || starting}
              onClick={() => void toggleListen()}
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
              onClick={cancelGeneration}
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
              inTauri ? void setOverlayVisible(false) : setBrowserHidden(true)
            }
          >
            <UiIcon name="hide" />
          </button>
        </div>
      </header>

      <div className="overlay-body">
        {appPage === "assistant" && (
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
                <button type="button" onClick={() => scrollAnswer("top")} title="Scroll to top">
                  Top
                </button>
              </div>
              <div className="scroll-box answer-scroll" ref={answerScrollRef}>
                <MarkdownAnswer text={answerText} />
              </div>
              {session.enhancing && (
                <p className="hint enhance-hint">Generating explanation…</p>
              )}
              {session.enhanceError && (
                <p className="hint enhance-fail">{session.enhanceError}</p>
              )}
              {slowTtftStreak >= SLOW_TTFT_STREAK && (
                <p className="hint warn">
                  First token took &gt;2s on {slowTtftStreak} consecutive answers — try a faster
                  non-reasoning model in Settings (e.g. llama-3.1-8b-instant).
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
                      setDraft(nextQ);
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
                  onClick={() => {
                    const q = ignoredStatementHint;
                    setIgnoredStatementHint(null);
                    setDraft(q);
                    submitLockRef.current = false;
                    void runPipeline(q);
                  }}
                >
                  Ask
                </button>
                <button
                  type="button"
                  className="ignored-hint-dismiss"
                  aria-label="Dismiss statement hint"
                  onClick={() => setIgnoredStatementHint(null)}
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
        )}

        {appPage === "knowledge" && (
          <section className="section section-kb">
            <div className="settings-shell">
              <div className="settings-scroll">
                <KnowledgeBasePage />
              </div>
            </div>
          </section>
        )}

        {appPage === "settings" && (
          <section className="section section-settings">
            <div className="settings-shell">
              <div className="panel-head">
                <p className="panel-head-title">Settings</p>
                <nav className="kb-tabs" aria-label="Settings sections">
                  {(
                    [
                      ["general", "General"],
                      ["audio", "Audio & STT"],
                      ["ai", "AI & Retrieval"],
                      ["diagnostics", "Diagnostics"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={settingsTab === id ? "kb-tab active" : "kb-tab"}
                      onClick={() => {
                        setSettingsTab(id);
                        if (id === "diagnostics") {
                          void refreshSetup();
                          setPipelineDiag(summarizePipelineMarks());
                        }
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
              </div>

              <div className="settings-scroll">
                {settingsTab === "general" && (
                  <>
                    <div className="settings-section">
                      <p className="label">Appearance</p>
                      <div className="settings-grid-2">
                        <label className="field-stack">
                          Theme
                          <select
                            value={form.themePreference}
                            onChange={(e) =>
                              patchForm({
                                themePreference: e.target.value as ThemePreference,
                              })
                            }
                          >
                            <option value="system">System</option>
                            <option value="light">Light</option>
                            <option value="dark">Dark</option>
                          </select>
                        </label>
                        <label className="field-stack">
                          Opacity
                          <div className="range-inline">
                            <input
                              type="range"
                              min={0.25}
                              max={1}
                              step={0.05}
                              value={form.opacity}
                              onChange={(e) => onOpacityInput(Number(e.target.value))}
                            />
                            <span className="range-value">
                              {Math.round(form.opacity * 100)}%
                            </span>
                          </div>
                        </label>
                        <label className="field-stack">
                          Font size (px)
                          <input
                            type="number"
                            min={12}
                            max={42}
                            value={form.fontSizePx}
                            onChange={(e) =>
                              patchForm({ fontSizePx: Number(e.target.value) })
                            }
                          />
                        </label>
                        <label className="field-stack">
                          Line height
                          <input
                            type="number"
                            min={1}
                            max={2.5}
                            step={0.05}
                            value={form.lineHeight}
                            onChange={(e) =>
                              patchForm({ lineHeight: Number(e.target.value) })
                            }
                          />
                        </label>
                      </div>
                    </div>

                    <div className="settings-section">
                      <p className="label">Window</p>
                      <div className="settings-grid-3">
                        <label className="field-stack">
                          Width
                          <input
                            type="number"
                            min={320}
                            max={2000}
                            value={form.windowWidth}
                            onChange={(e) =>
                              patchForm({ windowWidth: Number(e.target.value) })
                            }
                          />
                        </label>
                        <label className="field-stack">
                          Height
                          <input
                            type="number"
                            min={140}
                            max={1200}
                            value={form.windowHeight}
                            onChange={(e) =>
                              patchForm({ windowHeight: Number(e.target.value) })
                            }
                          />
                        </label>
                        <label className="field-stack">
                          Top offset
                          <input
                            type="number"
                            min={0}
                            max={800}
                            value={form.topOffset}
                            onChange={(e) =>
                              patchForm({ topOffset: Number(e.target.value) })
                            }
                          />
                        </label>
                      </div>
                      <div className="settings-grid-2">
                        <label className="field-stack">
                          Align
                          <select
                            value={form.horizontalAlign}
                            onChange={(e) =>
                              patchForm({
                                horizontalAlign: e.target.value as HorizontalAlign,
                              })
                            }
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </label>
                        <label className="field-stack">
                          Display mode
                          <select
                            value={form.displayMode}
                            onChange={(e) =>
                              patchForm({
                                displayMode: e.target
                                  .value as OverlaySettings["displayMode"],
                              })
                            }
                          >
                            <option value="compact">Compact</option>
                            <option value="expanded">Expanded</option>
                          </select>
                        </label>
                      </div>
                      <div className="settings-check-grid">
                        <label className="settings-check">
                          <input
                            type="checkbox"
                            checked={form.alwaysOnTop}
                            onChange={(e) =>
                              patchForm({ alwaysOnTop: e.target.checked })
                            }
                          />
                          Always on top
                        </label>
                        <label className="settings-check">
                          <input
                            type="checkbox"
                            checked={form.skipTaskbar}
                            onChange={(e) =>
                              patchForm({ skipTaskbar: e.target.checked })
                            }
                          />
                          Hide from taskbar
                        </label>
                        <label className="settings-check">
                          <input
                            type="checkbox"
                            checked={form.frameless}
                            onChange={(e) =>
                              patchForm({ frameless: e.target.checked })
                            }
                          />
                          Frameless window
                        </label>
                        <label className="settings-check">
                          <input
                            type="checkbox"
                            checked={form.clickThrough}
                            onChange={(e) =>
                              patchForm({ clickThrough: e.target.checked })
                            }
                          />
                          Click-through
                        </label>
                        <label className="settings-check">
                          <input
                            type="checkbox"
                            checked={form.ghostMode}
                            disabled={!inTauri}
                            onChange={(e) =>
                              patchForm({ ghostMode: e.target.checked })
                            }
                          />
                          Ghost mode (hide from screen share)
                        </label>
                      </div>
                      <p className="hint">
                        Ghost mode excludes the window from screen shares and recordings
                        (Windows WDA_EXCLUDEFROMCAPTURE). Click-through pauses while panels
                        are open.
                      </p>
                    </div>
                  </>
                )}

                {settingsTab === "audio" && (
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
                                  text:
                                    err instanceof Error ? err.message : String(err),
                                })
                              );
                          }}
                        >
                          Refresh
                        </button>
                      </div>

                      <div className="settings-row">
                        <div className="level-block">
                          <div className="level-label-row">
                            <span>Mic {Math.round(micReading.percent)}%</span>
                            <button
                              type="button"
                              disabled={listening || testingSys}
                              onClick={() => {
                                void (async () => {
                                  if (testingMic) {
                                    await micTestRef.current?.stop();
                                    micTestRef.current = null;
                                    setTestingMic(false);
                                    micPumpRef.current.stop();
                                    return;
                                  }
                                  try {
                                    setTestingMic(true);
                                    micTestRef.current = await startMicLevelTest((r) =>
                                      micPumpRef.current.push(r)
                                    );
                                  } catch (err) {
                                    setTestingMic(false);
                                    setMicReading({
                                      rms: 0,
                                      peak: 0,
                                      percent: 0,
                                      available: false,
                                    });
                                    setApplyMsg({
                                      ok: false,
                                      text:
                                        err instanceof Error
                                          ? err.message
                                          : String(err),
                                    });
                                  }
                                })();
                              }}
                            >
                              {testingMic ? "Stop test" : "Test mic"}
                            </button>
                          </div>
                          <div
                            className={`level-bar${micReading.available ? "" : " unavailable"}`}
                            title={
                              micReading.available
                                ? `rms ${micReading.rms.toFixed(4)}`
                                : "unavailable"
                            }
                          >
                            <span style={{ width: `${micReading.percent}%` }} />
                          </div>
                        </div>
                        <div className="level-block">
                          <div className="level-label-row">
                            <span>System {Math.round(sysReading.percent)}%</span>
                            <button
                              type="button"
                              disabled={listening || testingMic || !inTauri}
                              onClick={() => {
                                void (async () => {
                                  if (testingSys) {
                                    await sysTestRef.current?.stop();
                                    sysTestRef.current = null;
                                    setTestingSys(false);
                                    sysPumpRef.current.stop();
                                    return;
                                  }
                                  try {
                                    setTestingSys(true);
                                    sysTestRef.current = await startSystemLevelTest(
                                      form.playbackDeviceId || null,
                                      (r) => sysPumpRef.current.push(r)
                                    );
                                  } catch (err) {
                                    setTestingSys(false);
                                    setSysReading({
                                      rms: 0,
                                      peak: 0,
                                      percent: 0,
                                      available: false,
                                    });
                                    setApplyMsg({
                                      ok: false,
                                      text:
                                        err instanceof Error
                                          ? err.message
                                          : String(err),
                                    });
                                  }
                                })();
                              }}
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
                              sttProvider: e.target
                                .value as OverlaySettings["sttProvider"],
                            })
                          }
                        >
                          <option value="auto">Auto (Local first)</option>
                          <option value="web-speech">Browser (Web Speech)</option>
                          <option value="local-http">Local Whisper (FastAPI)</option>
                        </select>
                      </label>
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
                            value={form.pauseMs}
                            onChange={(e) =>
                              patchForm({ pauseMs: Number(e.target.value) })
                            }
                          />
                        </label>
                        <label className="field-stack">
                          Incomplete pause (ms)
                          <input
                            type="number"
                            min={500}
                            max={6000}
                            step={100}
                            value={form.incompletePauseMs}
                            onChange={(e) =>
                              patchForm({ incompletePauseMs: Number(e.target.value) })
                            }
                          />
                        </label>
                        <label className="field-stack">
                          Auto-submit cooldown (ms)
                          <input
                            type="number"
                            min={0}
                            max={30000}
                            value={form.autoSubmitCooldownMs}
                            disabled={listening || form.questionTriggerMode === "manual"}
                            onChange={(e) =>
                              patchForm({
                                autoSubmitCooldownMs: Number(e.target.value) || 0,
                              })
                            }
                          />
                        </label>
                      </div>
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
                    </div>

                    <div className="settings-section">
                      <p className="label">Audio and speech</p>
                      {!backendStt ? (
                        <p className="hint">
                          Backend offline — start the local sidecar to inspect and change Whisper model and speech timings.
                        </p>
                      ) : (
                        <>
                          <p className="hint">
                            Effective: <strong>{backendStt.model}</strong> · {backendStt.device}/{backendStt.compute_type} · state{" "}
                            <strong>{backendStt.state}</strong> · window {backendStt.max_window_s}s · max utterance{" "}
                            {backendStt.max_utterance_s}s. Changing model, device, or compute type restarts the speech engine.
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
                          <div className="settings-grid-3">
                            <label className="field-stack">
                              Silence commit (ms)
                              <input
                                type="number"
                                min={200}
                                max={10000}
                                step={50}
                                value={backendStt.silence_commit_ms}
                                onChange={(e) =>
                                  setBackendStt((s) =>
                                    s
                                      ? { ...s, silence_commit_ms: Number(e.target.value) }
                                      : s
                                  )
                                }
                              />
                            </label>
                            <label className="field-stack">
                              Partial interval (ms)
                              <input
                                type="number"
                                min={100}
                                max={5000}
                                step={50}
                                value={backendStt.partial_interval_ms}
                                onChange={(e) =>
                                  setBackendStt((s) =>
                                    s
                                      ? { ...s, partial_interval_ms: Number(e.target.value) }
                                      : s
                                  )
                                }
                              />
                            </label>
                            <label className="field-stack">
                              Min speech (ms)
                              <input
                                type="number"
                                min={50}
                                max={5000}
                                step={50}
                                value={backendStt.min_speech_ms}
                                onChange={(e) =>
                                  setBackendStt((s) =>
                                    s ? { ...s, min_speech_ms: Number(e.target.value) } : s
                                  )
                                }
                              />
                            </label>
                          </div>
                          <div className="settings-grid-2">
                            <label className="field-stack">
                              Preview window (s)
                              <input
                                type="number"
                                min={1}
                                max={30}
                                step={1}
                                value={backendStt.max_window_s}
                                onChange={(e) =>
                                  setBackendStt((s) =>
                                    s ? { ...s, max_window_s: Number(e.target.value) } : s
                                  )
                                }
                              />
                            </label>
                            <label className="field-stack">
                              Max utterance length (s)
                              <input
                                type="number"
                                min={5}
                                max={300}
                                step={5}
                                value={backendStt.max_utterance_s}
                                onChange={(e) =>
                                  setBackendStt((s) =>
                                    s ? { ...s, max_utterance_s: Number(e.target.value) } : s
                                  )
                                }
                              />
                            </label>
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}

                {settingsTab === "ai" && (
                  <>
                    <div className="settings-section">
                      <p className="label">AI Provider</p>
                      <div className="settings-grid-2">
                        <label className="field-stack">
                          Provider mode
                          <select
                            value={toProviderChoice(form.llmProviderMode)}
                            onChange={(e) =>
                              switchLlmProvider(e.target.value as LlmProviderChoice)
                            }
                          >
                            <option value="chain">
                              Auto chain (Groq → Gemini → OpenRouter → Ollama)
                            </option>
                            <option value="openrouter">OpenRouter only</option>
                            <option value="ollama">Ollama only</option>
                          </select>
                        </label>
                        <label className="field-stack">
                          Answer length
                          <select
                            value={form.answerLengthMode}
                            onChange={(e) =>
                              patchForm({
                                answerLengthMode: e.target.value as AnswerLengthMode,
                              })
                            }
                          >
                            {(
                              Object.keys(ANSWER_LENGTH_LIMITS) as AnswerLengthMode[]
                            ).map((k) => (
                              <option key={k} value={k}>
                                {ANSWER_LENGTH_LIMITS[k].label} (
                                {ANSWER_LENGTH_LIMITS[k].hint})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <p className="hint">
                        Auto chain tries configured providers in order (Groq → Gemini →
                        OpenRouter → Ollama) before tokens start. OpenRouter only and
                        Ollama only stay on that single provider without crossing over.
                      </p>
                      <label className="settings-check">
                        <input
                          type="checkbox"
                          checked={form.sendPersonalContextToLlm}
                          onChange={(e) =>
                            patchForm({ sendPersonalContextToLlm: e.target.checked })
                          }
                        />
                        Send personal resume context to LLM (manage under Knowledge Base → Personal)
                      </label>
                      {providerKeyMessage && (
                        <p className="hint ok-msg" role="status">
                          {providerKeyMessage}
                        </p>
                      )}
                      {!inTauri && (
                        <p className="hint">
                          Browser mode uses backend env vars for Groq/Gemini
                          (RAG_GROQ_API_KEY, RAG_GEMINI_API_KEY).
                        </p>
                      )}
                    </div>

                    <div className="provider-card">
                      <div className="provider-card-head">
                        <p className="label">Groq</p>
                        <span
                          className={`status-pill${providerCredMeta.groq?.hasKey ? " ok" : ""}`}
                        >
                          {providerCredMeta.groq?.hasKey ? "Key saved" : "No key"}
                        </span>
                      </div>
                      <label className="settings-row">
                        <span className="field-label">Model</span>
                        <input
                          type="text"
                          list="groq-model-suggestions"
                          value={form.groqModel}
                          onChange={(e) => patchForm({ groqModel: e.target.value })}
                          placeholder="llama-3.1-8b-instant"
                        />
                        <datalist id="groq-model-suggestions">
                          {FAST_MODEL_SUGGESTIONS.groq.map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                      </label>
                      {isReasoningModelName(form.groqModel) && (
                        <p className="hint warn">
                          Reasoning models (e.g. gpt-oss, o1/o3, r1, qwq) usually have a slower
                          first token for live use.
                        </p>
                      )}
                      {inTauri && (
                        <div className="settings-row">
                          <span className="field-label">API key</span>
                          <input
                            type="password"
                            autoComplete="new-password"
                            aria-label="Groq API key"
                            placeholder={
                              providerCredMeta.groq?.hasKey
                                ? "•••••••• (saved in keyring)"
                                : "gsk_..."
                            }
                            value={providerKeyDrafts.groq}
                            onChange={(e) => {
                              setProviderKeyDrafts((c) => ({
                                ...c,
                                groq: e.target.value,
                              }));
                              setProviderKeyMessage("");
                            }}
                          />
                          <button
                            type="button"
                            disabled={!providerKeyDrafts.groq.trim()}
                            onClick={() => void onSaveProviderKey("groq")}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={!providerCredMeta.groq?.hasKey}
                            onClick={() => void onClearProviderKey("groq")}
                          >
                            Clear
                          </button>
                        </div>
                      )}
                      {backendTimeouts.groq && (
                        <div className="settings-grid-2">
                          <label className="field-stack">
                            First-token timeout (s)
                            <input
                              type="number"
                              min={1}
                              max={120}
                              step={1}
                              value={backendTimeouts.groq.first_token_timeout_s}
                              onChange={(e) =>
                                setBackendTimeouts((prev) => ({
                                  ...prev,
                                  groq: {
                                    ...prev.groq,
                                    first_token_timeout_s: Number(e.target.value),
                                  },
                                }))
                              }
                            />
                          </label>
                          <label className="field-stack">
                            Total timeout (s)
                            <input
                              type="number"
                              min={2}
                              max={300}
                              step={1}
                              value={backendTimeouts.groq.total_timeout_s}
                              onChange={(e) =>
                                setBackendTimeouts((prev) => ({
                                  ...prev,
                                  groq: {
                                    ...prev.groq,
                                    total_timeout_s: Number(e.target.value),
                                  },
                                }))
                              }
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="provider-card">
                      <div className="provider-card-head">
                        <p className="label">Gemini</p>
                        <span
                          className={`status-pill${providerCredMeta.gemini?.hasKey ? " ok" : ""}`}
                        >
                          {providerCredMeta.gemini?.hasKey ? "Key saved" : "No key"}
                        </span>
                      </div>
                      <label className="settings-row">
                        <span className="field-label">Model</span>
                        <input
                          type="text"
                          list="gemini-model-suggestions"
                          value={form.geminiModel}
                          onChange={(e) => patchForm({ geminiModel: e.target.value })}
                          placeholder="gemini-4-neon"
                        />
                        <datalist id="gemini-model-suggestions">
                          {FAST_MODEL_SUGGESTIONS.gemini.map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                      </label>
                      {isReasoningModelName(form.geminiModel) && (
                        <p className="hint warn">
                          Reasoning models (e.g. gpt-oss, o1/o3, r1, qwq) usually have a slower
                          first token for live use.
                        </p>
                      )}
                      {inTauri && (
                        <div className="settings-row">
                          <span className="field-label">API key</span>
                          <input
                            type="password"
                            autoComplete="new-password"
                            aria-label="Gemini API key"
                            placeholder={
                              providerCredMeta.gemini?.hasKey
                                ? "•••••••• (saved in keyring)"
                                : "AIza..."
                            }
                            value={providerKeyDrafts.gemini}
                            onChange={(e) => {
                              setProviderKeyDrafts((c) => ({
                                ...c,
                                gemini: e.target.value,
                              }));
                              setProviderKeyMessage("");
                            }}
                          />
                          <button
                            type="button"
                            disabled={!providerKeyDrafts.gemini.trim()}
                            onClick={() => void onSaveProviderKey("gemini")}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={!providerCredMeta.gemini?.hasKey}
                            onClick={() => void onClearProviderKey("gemini")}
                          >
                            Clear
                          </button>
                        </div>
                      )}
                      {backendTimeouts.gemini && (
                        <div className="settings-grid-2">
                          <label className="field-stack">
                            First-token timeout (s)
                            <input
                              type="number"
                              min={1}
                              max={120}
                              step={1}
                              value={backendTimeouts.gemini.first_token_timeout_s}
                              onChange={(e) =>
                                setBackendTimeouts((prev) => ({
                                  ...prev,
                                  gemini: {
                                    ...prev.gemini,
                                    first_token_timeout_s: Number(e.target.value),
                                  },
                                }))
                              }
                            />
                          </label>
                          <label className="field-stack">
                            Total timeout (s)
                            <input
                              type="number"
                              min={2}
                              max={300}
                              step={1}
                              value={backendTimeouts.gemini.total_timeout_s}
                              onChange={(e) =>
                                setBackendTimeouts((prev) => ({
                                  ...prev,
                                  gemini: {
                                    ...prev.gemini,
                                    total_timeout_s: Number(e.target.value),
                                  },
                                }))
                              }
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="provider-card">
                      <div className="provider-card-head">
                        <p className="label">OpenRouter</p>
                        <span
                          className={`status-pill${credMeta?.hasKey ? " ok" : ""}`}
                        >
                          {credMeta?.hasKey
                            ? `Saved (${credMeta.source})`
                            : "No key"}
                        </span>
                      </div>
                      <div className="settings-grid-2">
                        <label className="field-stack">
                          Model
                          <input
                            type="text"
                            list="openrouter-model-suggestions"
                            value={form.primaryModel}
                            onChange={(e) => patchForm({ primaryModel: e.target.value })}
                            placeholder="openai/gpt-4o-mini"
                          />
                        </label>
                        <label className="field-stack">
                          Fallback model
                          <input
                            type="text"
                            list="openrouter-model-suggestions"
                            value={form.fallbackModel}
                            onChange={(e) => patchForm({ fallbackModel: e.target.value })}
                            placeholder="openai/gpt-4o-mini"
                          />
                        </label>
                        <datalist id="openrouter-model-suggestions">
                          {FAST_MODEL_SUGGESTIONS.openrouter.map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                      </div>
                      {(isReasoningModelName(form.primaryModel) ||
                        isReasoningModelName(form.fallbackModel)) && (
                        <p className="hint warn">
                          Reasoning models (e.g. gpt-oss, o1/o3, r1, qwq) usually have a slower
                          first token for live use.
                        </p>
                      )}
                      <div className="settings-row">
                        <span className="field-label">API key</span>
                        <input
                          type="password"
                          autoComplete="new-password"
                          aria-label="OpenRouter API key"
                          placeholder={
                            credMeta?.hasKey
                              ? `•••••••• (${credMeta.source})`
                              : "sk-or-..."
                          }
                          value={providerKeyDrafts.openrouter}
                          onChange={(e) => {
                            setProviderKeyDrafts((c) => ({
                              ...c,
                              openrouter: e.target.value,
                            }));
                            setProviderKeyMessage("");
                          }}
                        />
                        <button
                          type="button"
                          disabled={!providerKeyDrafts.openrouter.trim()}
                          onClick={() => void onSaveKey()}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          disabled={!credMeta?.hasKey}
                          onClick={() => void onClearKey()}
                        >
                          Clear
                        </button>
                      </div>
                      <p className="hint">
                        Key storage: the browser build stores the OpenRouter key in{" "}
                        <code>localStorage</code>, while the desktop app stores it in
                        the operating system keyring.
                      </p>
                      {backendTimeouts.openrouter && (
                        <div className="settings-grid-2">
                          <label className="field-stack">
                            First-token timeout (s)
                            <input
                              type="number"
                              min={1}
                              max={120}
                              step={1}
                              value={backendTimeouts.openrouter.first_token_timeout_s}
                              onChange={(e) =>
                                setBackendTimeouts((prev) => ({
                                  ...prev,
                                  openrouter: {
                                    ...prev.openrouter,
                                    first_token_timeout_s: Number(e.target.value),
                                  },
                                }))
                              }
                            />
                          </label>
                          <label className="field-stack">
                            Total timeout (s)
                            <input
                              type="number"
                              min={2}
                              max={300}
                              step={1}
                              value={backendTimeouts.openrouter.total_timeout_s}
                              onChange={(e) =>
                                setBackendTimeouts((prev) => ({
                                  ...prev,
                                  openrouter: {
                                    ...prev.openrouter,
                                    total_timeout_s: Number(e.target.value),
                                  },
                                }))
                              }
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="provider-card">
                      <div className="provider-card-head">
                        <p className="label">Ollama (Local)</p>
                        {ollamaStatus && <span className="hint">{ollamaStatus}</span>}
                      </div>
                      <label className="settings-row">
                        <span className="field-label">Base URL</span>
                        <input
                          type="text"
                          value={form.ollamaBaseUrl}
                          onChange={(e) =>
                            patchForm({ ollamaBaseUrl: e.target.value })
                          }
                          placeholder="http://127.0.0.1:11434/v1"
                        />
                      </label>
                      <div className="settings-grid-2">
                        <label className="field-stack">
                          Model
                          <select
                            value={form.ollamaModel}
                            onChange={(e) =>
                              patchForm({ ollamaModel: e.target.value })
                            }
                          >
                            {!ollamaModels.includes(form.ollamaModel) && (
                              <option value={form.ollamaModel}>
                                {form.ollamaModel}
                              </option>
                            )}
                            {ollamaModels.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                            {FAST_MODEL_SUGGESTIONS.ollama
                              .filter(
                                (m) => m !== form.ollamaModel && !ollamaModels.includes(m)
                              )
                              .map((m) => (
                                <option key={`sug-${m}`} value={m}>
                                  {m}
                                </option>
                              ))}
                          </select>
                        </label>
                        {isReasoningModelName(form.ollamaModel) && (
                          <p className="hint warn">
                            Reasoning models usually have a slower first token for live use.
                          </p>
                        )}
                        <label className="field-stack">
                          Keep-alive
                          <input
                            type="text"
                            value={form.ollamaKeepAlive}
                            onChange={(e) =>
                              patchForm({ ollamaKeepAlive: e.target.value })
                            }
                            placeholder="30m"
                          />
                        </label>
                      </div>
                      <div className="settings-row">
                        <button
                          type="button"
                          disabled={ollamaTesting}
                          onClick={() => {
                            void (async () => {
                              setOllamaTesting(true);
                              setOllamaStatus("Testing…");
                              const st = await testOllamaConnection(
                                form.ollamaBaseUrl
                              );
                              setOllamaStatus(st.detail);
                              setOllamaModels(st.models);
                              setOllamaTesting(false);
                            })();
                          }}
                        >
                          {ollamaTesting ? "Testing…" : "Test connection"}
                        </button>
                        <button
                          type="button"
                          disabled={ollamaTesting}
                          onClick={() => {
                            void listOllamaModels(form.ollamaBaseUrl).then((ms) => {
                              setOllamaModels(ms);
                              setOllamaStatus(
                                ms.length
                                  ? `${ms.length} model(s) loaded`
                                  : "No models found"
                              );
                            });
                          }}
                        >
                          Refresh models
                        </button>
                      </div>
                      {backendTimeouts.ollama && (
                        <div className="settings-grid-2">
                          <label className="field-stack">
                            First-token timeout (s)
                            <input
                              type="number"
                              min={1}
                              max={120}
                              step={1}
                              value={backendTimeouts.ollama.first_token_timeout_s}
                              onChange={(e) =>
                                setBackendTimeouts((prev) => ({
                                  ...prev,
                                  ollama: {
                                    ...prev.ollama,
                                    first_token_timeout_s: Number(e.target.value),
                                  },
                                }))
                              }
                            />
                          </label>
                          <label className="field-stack">
                            Total timeout (s)
                            <input
                              type="number"
                              min={2}
                              max={300}
                              step={1}
                              value={backendTimeouts.ollama.total_timeout_s}
                              onChange={(e) =>
                                setBackendTimeouts((prev) => ({
                                  ...prev,
                                  ollama: {
                                    ...prev.ollama,
                                    total_timeout_s: Number(e.target.value),
                                  },
                                }))
                              }
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="settings-section">
                      <p className="label">Retrieval and answers</p>
                      <div className="settings-grid-2">
                        <label className="field-stack">
                          Embeddings
                          <select
                            value={
                              form.embeddingProvider === "bge-small"
                                ? "bge-small"
                                : "ngram-hash"
                            }
                            onChange={(e) =>
                              patchForm({
                                embeddingProvider: e.target
                                  .value as OverlaySettings["embeddingProvider"],
                              })
                            }
                          >
                            <option value="ngram-hash">
                              Off — lexical FTS only
                            </option>
                            <option value="bge-small">
                              On — BGE-small semantic (~130MB)
                            </option>
                          </select>
                        </label>
                        <label className="field-stack">
                          KB relevance threshold (0–1)
                          <input
                            type="number"
                            min={0}
                            max={1}
                            step={0.05}
                            value={form.kbRelevanceThreshold}
                            onChange={(e) =>
                              patchForm({
                                kbRelevanceThreshold: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                      </div>
                      <label className="settings-check">
                        <input
                          type="checkbox"
                          checked={form.rerankEnabled}
                          onChange={(e) =>
                            patchForm({ rerankEnabled: e.target.checked })
                          }
                        />
                        Cross-encoder rerank (~80MB download; reorders top candidates)
                      </label>
                      {!backendRetrieval ? (
                        <p className="hint">
                          Backend offline — start the local sidecar to view and edit retrieval, context, and provider timeout limits.
                        </p>
                      ) : (
                        <>
                          <div className="settings-grid-3">
                            <label className="field-stack">
                              Retrieval limit (1–100)
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={backendRetrieval.retrieval_limit}
                                onChange={(e) =>
                                  setBackendRetrieval((r) =>
                                    r
                                      ? { ...r, retrieval_limit: Number(e.target.value) }
                                      : r
                                  )
                                }
                              />
                            </label>
                            <label className="field-stack">
                              Context limit (1–20)
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={backendRetrieval.context_limit}
                                onChange={(e) =>
                                  setBackendRetrieval((r) =>
                                    r ? { ...r, context_limit: Number(e.target.value) } : r
                                  )
                                }
                              />
                            </label>
                            <label className="field-stack">
                              Rerank candidates (1–40)
                              <input
                                type="number"
                                min={1}
                                max={40}
                                value={backendRetrieval.rerank_candidates}
                                onChange={(e) =>
                                  setBackendRetrieval((r) =>
                                    r
                                      ? { ...r, rerank_candidates: Number(e.target.value) }
                                      : r
                                  )
                                }
                              />
                            </label>
                          </div>
                          <div className="settings-grid-2">
                            <label className="field-stack">
                              Dense similarity floor (0–1)
                              <input
                                type="number"
                                min={0}
                                max={1}
                                step={0.02}
                                value={backendRetrieval.kb_dense_threshold}
                                onChange={(e) =>
                                  setBackendRetrieval((r) =>
                                    r
                                      ? {
                                          ...r,
                                          kb_dense_threshold: Number(e.target.value),
                                        }
                                      : r
                                  )
                                }
                              />
                            </label>
                            <p className="hint">
                              Active: retrieve top {backendRetrieval.retrieval_limit}, rerank{" "}
                              {backendRetrieval.rerank_candidates}, pass up to{" "}
                              {backendRetrieval.context_limit} KB sources to the LLM.
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}

                {settingsTab === "diagnostics" && (
                  <div className="settings-section">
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
                    <ul className="setup-list">
                      {setupItems.map((item) => (
                        <li key={item.id} className={item.ok ? "ok" : "missing"}>
                          <strong>{item.ok ? "OK" : "MISSING"}</strong> — {item.title}
                          {!item.ok && <span className="setup-fix">{item.fix}</span>}
                        </li>
                      ))}
                    </ul>
                    {shortcutHint && <p className="hint">Shortcuts: {shortcutHint}</p>}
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
                          onClick={() => void appQuit()}
                        >
                          Exit app
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="settings-footer">
                <button type="button" onClick={cancelSettings} disabled={applying}>
                  Cancel
                </button>
                <span className="spacer" />
                {applyMsg && (
                  <p className={`apply-msg${applyMsg.ok ? "" : " fail"}`}>
                    {applyMsg.text}
                  </p>
                )}
                <button
                  type="button"
                  className="primary"
                  disabled={applying}
                  onClick={() => void applySettings()}
                >
                  {applying ? "Applying…" : "Apply settings"}
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      {!panelOpen && (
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
            onClick={() => void toggleListen()}
          >
            <UiIcon name={listening ? "micOff" : "mic"} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Clear"
            title={`Clear (${DEFAULT_SHORTCUTS.clear})`}
            onClick={clearSession}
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
            onChange={(e) => setDraft(e.target.value)}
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
            onClick={() => scrollAnswer("up")}
          >
            <UiIcon name="up" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Scroll down"
            title={`Scroll down (${DEFAULT_SHORTCUTS.scrollDown})`}
            onClick={() => scrollAnswer("down")}
          >
            <UiIcon name="down" />
          </button>
          <label
            className="opacity-ctrl"
            title={`Opacity: ${Math.round(settings.opacity * 100)}%`}
          >
            <UiIcon name="opacity" />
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
        </footer>
      )}
      {!panelOpen && (
        <div className="shortcut-bar" aria-label="Keyboard shortcuts">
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
      )}
    </div>
  );
}
