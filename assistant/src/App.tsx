import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { ingestLocalFile, planGithubImport, fetchGithubFiles } from "./features/kb/ingest";
import { getKbItems, kbStats, loadKbStore, mergeImported, searchKb } from "./features/kb/store";
import type { GithubImportPlan } from "./features/kb/ingest";
import type { KbRecord } from "./features/kb/types";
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
import { ANSWER_LENGTH_LIMITS, type AnswerLengthMode } from "./features/llm/messages";
import {
  listOllamaModels,
  OLLAMA_DEFAULTS,
  testOllamaConnection,
} from "./features/llm/ollama";
import {
  streamAnswerProvider,
  type LlmProviderMode,
} from "./features/llm/provider";
import {
  beginListenCycle,
  endListenCycleFromMarks,
  mark,
  summarizePipelineMarks,
} from "./features/metrics/pipelineMarks";
import { formatTimings, nowMs, type PipelineTimings } from "./features/metrics/timing";
import { retrievePipeline } from "./features/rag/pipeline";
import {
  getAudioPrep,
  retryAudioPrep,
  subscribeAudioPrep,
  type AudioPrepSnapshot,
} from "./features/audio/audioPrep";
import {
  answerDisplayText,
  applyBeginListen,
  applyClear,
  applyComplete,
  applyError,
  applyFinalUtterance,
  applyFinalizing,
  applyPartial,
  applyStreaming,
  beginSubmit,
  combineUtteranceParts,
  createSession,
  resolveManualQuestion,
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
import { LOCAL_STT_LIMITS } from "./features/transcription/localHttp";
import { getSttTimings, summarizeSttTimings } from "./features/transcription/timings";
import { startWindowDrag } from "./features/window/drag";
import {
  applyWindowLayout,
  applyWindowPosition,
  appQuit,
  registerOverlayShortcuts,
  setClickThrough,
  setOverlayVisible,
  shortcutHintText,
} from "./features/window/overlay";
import { applyOverlayOpacity } from "./features/window/opacity";
import type {
  HorizontalAlign,
  OverlaySettings,
  RetrievedHit,
  ThemePreference,
} from "./types";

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
  const [kbReady, setKbReady] = useState(false);
  const [kbQuery, setKbQuery] = useState("");
  const [kbHits, setKbHits] = useState<KbRecord[]>([]);
  const [kbImportMsg, setKbImportMsg] = useState("");
  const [ghPlan, setGhPlan] = useState<GithubImportPlan | null>(null);
  const [ghUrl, setGhUrl] = useState("");
  const [ghSelected, setGhSelected] = useState<string[]>([]);
  const [ghApproveLicence, setGhApproveLicence] = useState(false);
  const [pendingImport, setPendingImport] = useState<KbRecord[] | null>(null);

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
  const listeningRef = useRef(false);
  const toggleListenRef = useRef<() => Promise<void>>(async () => {});
  const utterancePartsRef = useRef<string[]>([]);
  const suppressAutoSubmitRef = useRef(false);
  const submitLockRef = useRef(false);
  const settingsRef = useRef(settings);
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const compact = settings.displayMode === "compact" && !showSettings;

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
  }, [settings]);

  useEffect(() => {
    void applyWindowLayout(settings).catch(() => {});
    // Initial layout only — further geometry via Apply settings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mark("app_start");
    applyThemeToDom(settings.themePreference);
    void loadKbStore().then(() => {
      setKbReady(true);
      setKbHits(searchKb("", 15));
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
    return () => {
      void micTestRef.current?.stop();
      void sysTestRef.current?.stop();
      micPumpRef.current.stop();
      sysPumpRef.current.stop();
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

  const openSettings = useCallback(async () => {
    setApplyMsg(null);
    const nextDraft = { ...settings, displayMode: "expanded" as const };
    setDraftSettings(nextDraft);
    setShowSettings(true);
    // Click-through makes Apply unclickable (WS_EX_TRANSPARENT) — force interactive
    try {
      await setClickThrough(false);
      await applyWindowLayout(nextDraft, { settingsOpen: true, forceInteractive: true });
    } catch (err) {
      setApplyMsg({
        ok: false,
        text: err instanceof Error ? err.message : String(err),
      });
    }
    void listAudioDevices().then(setAudioDevices).catch(() => undefined);
  }, [settings]);

  const closeSettings = useCallback(
    async (commit: boolean) => {
      await stopLevelTests();
      setShowSettings(false);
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
        displayMode: "expanded",
      };
      setSettings(validated);
      setDraftSettings(validated);
      saveSettings(validated);
      // Keep interactive while Settings stay open
      await applyWindowLayout(validated, { settingsOpen: true, forceInteractive: true });
      applyThemeToDom(validated.themePreference);
      setApplyMsg({ ok: true, text: "Settings applied." });
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      setApplyMsg({ ok: false, text: `Apply failed: ${text}` });
      setSession((s) => ({ ...s, status: "error", error: text }));
    } finally {
      setApplying(false);
    }
  }, [draftSettings, settings]);

  const cancelSettings = useCallback(() => {
    void closeSettings(false);
  }, [closeSettings]);

  const onOpacityInput = (value: number) => {
    if (showSettings) {
      patchForm({ opacity: value });
    } else {
      patchSettings({ opacity: value });
      void applyOverlayOpacity(value).catch(() => {});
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
    async (
      question: string,
      speechFinalizeMs?: number,
      answerLengthOverride?: AnswerLengthMode
    ) => {
      const q = question.trim();
      if (!q) return;
      if (submitLockRef.current) return;
      submitLockRef.current = true;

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
      const retrieved = retrievePipeline(getKbItems(), q, {
        fastPathThreshold: settings.fastPathThreshold,
        hybridCacheThreshold: settings.hybridCacheThreshold,
        embeddingProvider: settings.embeddingProvider,
      });
      timings.retrievalMs = retrieved.retrievalMs || nowMs() - tRetrieve;
      setSources(
        retrieved.confidenceBand === "high" || retrieved.confidenceBand === "medium"
          ? retrieved.hits
          : []
      );

      // HIGH confidence cached: stored answer only — no LLM
      if (retrieved.cached) {
        const hit = retrieved.cached;
        if (hit) {
          timings.cachedAnswerMs = timings.retrievalMs;
          setSession((prev) =>
            applyComplete(prev, submitMeta.requestId, submitMeta.clearEpoch, {
              answer: hit.answer,
              mode: "fast-path",
              timingsLabel: formatTimings({
                ...timings,
                llmProvider: "kb",
                llmModel: retrieved.mode,
              }),
            })
          );
          submitLockRef.current = false;
          return;
        }
      }

      // MEDIUM: pass hits as context; LOW/none: LLM may run with empty/weak context
      const hits =
        retrieved.confidenceBand === "low" || retrieved.confidenceBand === "none"
          ? []
          : retrieved.hits;
      const mode = settings.llmProviderMode;
      const needsOpenRouter =
        mode === "openrouter" ||
        mode === "openrouter-then-ollama" ||
        mode === "ollama-then-openrouter";
      const keyOk =
        !needsOpenRouter ||
        mode === "ollama-then-openrouter" ||
        hasOpenRouterKey() ||
        (await credentialStatus()).hasKey;

      if (mode === "openrouter" && !keyOk) {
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
        submitLockRef.current = false;
        return;
      }

      const personal = personalContext.getSummary();
      const includePersonal =
        settings.sendPersonalContextToLlm && Boolean(personal.text.trim());
      setExternalContextWarn(includePersonal);

      try {
        let assembled = "";
        for await (const token of streamAnswerProvider(
          {
            question: q,
            context: hits,
            personalContext: personal,
            includePersonalContext: includePersonal,
            signal: controller.signal,
            mode: settings.llmProviderMode,
            answerLength: answerLengthOverride ?? settings.answerLengthMode,
            openRouterModel: settings.primaryModel || undefined,
            openRouterFallbackModel: settings.fallbackModel || undefined,
            ollamaBaseUrl: settings.ollamaBaseUrl || OLLAMA_DEFAULTS.baseUrl,
            ollamaModel: settings.ollamaModel || OLLAMA_DEFAULTS.model,
            ollamaKeepAlive: settings.ollamaKeepAlive || OLLAMA_DEFAULTS.keepAlive,
          },
          (meta) => {
            if (meta.timeToFirstTokenMs != null) timings.llmTtftMs = meta.timeToFirstTokenMs;
            if (meta.totalMs != null) timings.llmTotalMs = meta.totalMs;
            if (meta.provider) timings.llmProvider = meta.provider;
            if (meta.modelUsed) timings.llmModel = meta.modelUsed;
            if (meta.tokensPerSec != null) timings.llmTokPerSec = meta.tokensPerSec;
            if (meta.usedFallback) timings.llmFallback = true;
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
        if (controller.signal.aborted) {
          submitLockRef.current = false;
          return;
        }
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
      } finally {
        submitLockRef.current = false;
      }
    },
    [settings]
  );

  const scheduleSubmit = useCallback(
    (utterance: string) => {
      if (suppressAutoSubmitRef.current) return;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      const marked = speechMarkRef.current;
      debounceRef.current = window.setTimeout(() => {
        if (suppressAutoSubmitRef.current) return;
        const cleaned = utterance.trim();
        const current = sessionRef.current;
        if (!shouldSubmitUtterance(cleaned, current.submittedQuestion)) return;
        const speechFinalizeMs = marked != null ? nowMs() - marked : undefined;
        speechMarkRef.current = null;
        void runPipeline(cleaned, speechFinalizeMs);
      }, settingsRef.current.pauseMs);
    },
    [runPipeline]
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
        const fromProvider = provider ? await provider.finalizeStop() : "";
        speechRef.current = null;
        const live = sessionRef.current.livePartial;
        const combined = combineUtteranceParts([
          ...utterancePartsRef.current,
          fromProvider,
          live,
        ]);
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

        speechMarkRef.current = nowMs();
        setSession((s) => applyFinalUtterance(s, combined));
        setDraft(combined);
        const current = sessionRef.current;
        if (shouldSubmitUtterance(combined, current.submittedQuestion)) {
          const speechFinalizeMs =
            speechMarkRef.current != null ? nowMs() - speechMarkRef.current : undefined;
          speechMarkRef.current = null;
          void runPipeline(combined, speechFinalizeMs);
        } else {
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
          setSession((s) => applyPartial(s, text));
        });
        provider.onFinal((utterance) => {
          const cleaned = utterance.trim();
          if (!cleaned) return;
          utterancePartsRef.current.push(cleaned);
          speechMarkRef.current = nowMs();
          setSession((s) => applyFinalUtterance(s, cleaned));
          setDraft(cleaned);
          if (settingsRef.current.autoSubmitOnSilence) {
            scheduleSubmit(cleaned);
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
  }, [scrollAnswer, openSettings]);

  useEffect(() => {
    if (!inTauri) return;
    const onResize = () => {
      void applyWindowPosition(settings).catch(() => {});
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [settings]);

  const onManualSubmit = () => {
    const q = resolveManualQuestion(draft, session.finalizedUtterance, session.livePartial);
    if (!q) return;
    // Manual Ask may re-submit same question intentionally
    submitLockRef.current = false;
    void runPipeline(q);
  };

  const onAskDetailed = () => {
    const q =
      resolveManualQuestion(draft, session.finalizedUtterance, session.livePartial) ||
      session.submittedQuestion;
    if (!q.trim()) return;
    submitLockRef.current = false;
    void runPipeline(q, undefined, "detailed");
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
  const busy =
    session.status === "searching" ||
    session.status === "streaming" ||
    session.status === "finalizing" ||
    finalizing;

  return (
    <div
      className={`overlay${compact ? " compact" : " expanded"}${showSettings ? " settings-open" : ""}`}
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
              {listening ? "● REC · " : starting ? "… " : ""}
              {statusLabel}
            </span>
            <span className={`prep-badge ${prepBadge.cls}`} title={audioPrep.detail}>
              {prepBadge.text}
            </span>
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
              if (showSettings) void closeSettings(false);
              else void openSettings();
            }}
          >
            {showSettings ? "Close" : "Settings"}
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
                .map((s) => {
                  const title = s.sourceTitle || s.topic;
                  const bit = s.sourceUrl ? `${title}` : title;
                  return `${bit} (${s.score})`;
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
            <div className="settings-shell">
              <div className="settings-scroll">
                <div className="settings-section">
                  <p className="label">Appearance</p>
                  <label className="settings-row">
                    Theme
                    <select
                      value={form.themePreference}
                      onChange={(e) =>
                        patchForm({ themePreference: e.target.value as ThemePreference })
                      }
                    >
                      <option value="system">System</option>
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </label>
                  <label className="settings-row">
                    Opacity
                    <input
                      type="range"
                      min={0.25}
                      max={1}
                      step={0.05}
                      value={form.opacity}
                      onChange={(e) => onOpacityInput(Number(e.target.value))}
                    />
                    <span>{Math.round(form.opacity * 100)}%</span>
                  </label>
                  <label className="settings-row">
                    Font size
                    <input
                      type="number"
                      min={12}
                      max={42}
                      value={form.fontSizePx}
                      onChange={(e) => patchForm({ fontSizePx: Number(e.target.value) })}
                    />
                  </label>
                  <label className="settings-row">
                    Line height
                    <input
                      type="number"
                      min={1}
                      max={2.5}
                      step={0.05}
                      value={form.lineHeight}
                      onChange={(e) => patchForm({ lineHeight: Number(e.target.value) })}
                    />
                  </label>
                </div>

                <div className="settings-section">
                  <p className="label">Window</p>
                  <label className="settings-row">
                    Top offset
                    <input
                      type="number"
                      min={0}
                      max={800}
                      value={form.topOffset}
                      onChange={(e) => patchForm({ topOffset: Number(e.target.value) })}
                    />
                  </label>
                  <label className="settings-row">
                    Width
                    <input
                      type="number"
                      min={320}
                      max={2000}
                      value={form.windowWidth}
                      onChange={(e) => patchForm({ windowWidth: Number(e.target.value) })}
                    />
                  </label>
                  <label className="settings-row">
                    Height
                    <input
                      type="number"
                      min={140}
                      max={1200}
                      value={form.windowHeight}
                      onChange={(e) => patchForm({ windowHeight: Number(e.target.value) })}
                    />
                  </label>
                  <label className="settings-row">
                    Align
                    <select
                      value={form.horizontalAlign}
                      onChange={(e) =>
                        patchForm({ horizontalAlign: e.target.value as HorizontalAlign })
                      }
                    >
                      <option value="left">left</option>
                      <option value="center">center</option>
                      <option value="right">right</option>
                    </select>
                  </label>
                  <label className="settings-row">
                    Display
                    <select
                      value={form.displayMode}
                      onChange={(e) =>
                        patchForm({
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
                      checked={form.alwaysOnTop}
                      onChange={(e) => patchForm({ alwaysOnTop: e.target.checked })}
                    />
                    Always on top
                  </label>
                  <label className="settings-row">
                    <input
                      type="checkbox"
                      checked={form.skipTaskbar}
                      onChange={(e) => patchForm({ skipTaskbar: e.target.checked })}
                    />
                    Hide from taskbar
                  </label>
                  <label className="settings-row">
                    <input
                      type="checkbox"
                      checked={form.frameless}
                      onChange={(e) => patchForm({ frameless: e.target.checked })}
                    />
                    Frameless
                  </label>
                  <label className="settings-row">
                    <input
                      type="checkbox"
                      checked={form.clickThrough}
                      onChange={(e) => patchForm({ clickThrough: e.target.checked })}
                    />
                    Click-through (applied after Settings closes)
                  </label>
                  <p className="hint">
                    Click-through stays off while Settings is open so controls remain clickable.
                  </p>
                </div>

                <div className="settings-section">
                  <p className="label">Audio input</p>
                  <p className="hint">
                    System audio uses Windows WASAPI loopback. User-started only — not covert.
                  </p>
                  <label className="settings-row">
                    Mode
                    <select
                      value={form.audioInputMode}
                      disabled={listening || testingMic || testingSys}
                      onChange={(e) =>
                        patchForm({ audioInputMode: e.target.value as AudioInputMode })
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
                            setApplyMsg({
                              ok: false,
                              text: err instanceof Error ? err.message : String(err),
                            })
                          );
                      }}
                    >
                      Refresh devices
                    </button>
                  </div>
                  <label className="settings-row">
                    Playback (loopback)
                    <select
                      value={form.playbackDeviceId}
                      disabled={listening || testingSys}
                      onChange={(e) => patchForm({ playbackDeviceId: e.target.value })}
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
                                  text: err instanceof Error ? err.message : String(err),
                                });
                              }
                            })();
                          }}
                        >
                          {testingMic ? "Stop mic test" : "Test mic"}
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
                                  text: err instanceof Error ? err.message : String(err),
                                });
                              }
                            })();
                          }}
                        >
                          {testingSys ? "Stop system test" : "Test system"}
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
                    Meters use real PCM RMS/peak. Speak or play audio while testing / listening.
                    Independent sources — no simulated motion.
                  </p>
                </div>

                <div className="settings-section">
                  <p className="label">Transcription</p>
                  <label className="settings-row">
                    STT provider
                    <select
                      value={form.sttProvider}
                      onChange={(e) =>
                        patchForm({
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
                      value={form.localSttUrl}
                      onChange={(e) => patchForm({ localSttUrl: e.target.value })}
                    />
                  </label>
                  <label className="settings-row">
                    Pause before submit (ms)
                    <input
                      type="number"
                      min={200}
                      max={3000}
                      value={form.pauseMs}
                      onChange={(e) => patchForm({ pauseMs: Number(e.target.value) })}
                    />
                  </label>
                  <label className="settings-row">
                    <input
                      type="checkbox"
                      checked={form.autoSubmitOnSilence}
                      disabled={listening}
                      onChange={(e) =>
                        patchForm({ autoSubmitOnSilence: e.target.checked })
                      }
                    />
                    Automatic submission on silence
                  </label>
                </div>

                <div className="settings-section">
                  <p className="label">AI provider</p>
                  <label className="settings-row">
                    Provider
                    <select
                      value={form.llmProviderMode}
                      onChange={(e) =>
                        patchForm({
                          llmProviderMode: e.target.value as LlmProviderMode,
                        })
                      }
                    >
                      <option value="ollama">Ollama</option>
                      <option value="openrouter">OpenRouter</option>
                      <option value="ollama-then-openrouter">
                        Ollama → OpenRouter fallback
                      </option>
                      <option value="openrouter-then-ollama">
                        OpenRouter → Ollama fallback
                      </option>
                    </select>
                  </label>
                  <label className="settings-row">
                    Answer length
                    <select
                      value={form.answerLengthMode}
                      onChange={(e) =>
                        patchForm({
                          answerLengthMode: e.target.value as AnswerLengthMode,
                        })
                      }
                    >
                      {(Object.keys(ANSWER_LENGTH_LIMITS) as AnswerLengthMode[]).map(
                        (k) => (
                          <option key={k} value={k}>
                            {ANSWER_LENGTH_LIMITS[k].label} ({ANSWER_LENGTH_LIMITS[k].hint})
                          </option>
                        )
                      )}
                    </select>
                  </label>
                  <p className="hint">
                    Default Quick suits this CPU (~9 tok/s on qwen2.5:3b). Fallback never silent —
                    shown in timings.
                  </p>

                  <p className="label">Ollama (local)</p>
                  <label className="settings-row">
                    Base URL
                    <input
                      value={form.ollamaBaseUrl}
                      onChange={(e) => patchForm({ ollamaBaseUrl: e.target.value })}
                      placeholder="http://127.0.0.1:11434"
                    />
                  </label>
                  <label className="settings-row">
                    Model
                    <select
                      value={form.ollamaModel}
                      onChange={(e) => patchForm({ ollamaModel: e.target.value })}
                    >
                      {!ollamaModels.includes(form.ollamaModel) && (
                        <option value={form.ollamaModel}>{form.ollamaModel}</option>
                      )}
                      {ollamaModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                      <option value="qwen2.5:3b">qwen2.5:3b</option>
                      <option value="qwen2.5:7b-instruct">qwen2.5:7b-instruct</option>
                    </select>
                  </label>
                  <label className="settings-row">
                    Keep-alive
                    <input
                      value={form.ollamaKeepAlive}
                      onChange={(e) => patchForm({ ollamaKeepAlive: e.target.value })}
                      placeholder="30m"
                    />
                  </label>
                  <div className="settings-row">
                    <button
                      type="button"
                      disabled={ollamaTesting}
                      onClick={() => {
                        void (async () => {
                          setOllamaTesting(true);
                          setOllamaStatus("Testing…");
                          const st = await testOllamaConnection(form.ollamaBaseUrl);
                          setOllamaStatus(st.detail);
                          setOllamaModels(st.models);
                          setOllamaTesting(false);
                        })();
                      }}
                    >
                      {ollamaTesting ? "Testing…" : "Test Ollama"}
                    </button>
                    <button
                      type="button"
                      disabled={ollamaTesting}
                      onClick={() => {
                        void listOllamaModels(form.ollamaBaseUrl).then((ms) => {
                          setOllamaModels(ms);
                          setOllamaStatus(
                            ms.length ? `Models: ${ms.join(", ")}` : "No models listed"
                          );
                        });
                      }}
                    >
                      Refresh models
                    </button>
                  </div>
                  {ollamaStatus && <p className="hint">{ollamaStatus}</p>}
                  <p className="hint">
                    Uses existing Docker `jobcopilot_ollama` @ 11434. Does not pull models or
                    create containers. Prefer qwen2.5:3b on this laptop.
                  </p>

                  <p className="label">OpenRouter</p>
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
                    Primary model
                    <input
                      value={form.primaryModel}
                      onChange={(e) => patchForm({ primaryModel: e.target.value })}
                      placeholder="openai/gpt-4o-mini"
                    />
                  </label>
                  <label className="settings-row">
                    Fallback model
                    <input
                      value={form.fallbackModel}
                      onChange={(e) => patchForm({ fallbackModel: e.target.value })}
                      placeholder="openai/gpt-4o-mini"
                    />
                  </label>
                  <label className="settings-row">
                    <input
                      type="checkbox"
                      checked={form.sendPersonalContextToLlm}
                      onChange={(e) =>
                        patchForm({ sendPersonalContextToLlm: e.target.checked })
                      }
                    />
                    Send personal context to LLM
                  </label>
                </div>

                <div className="settings-section">
                  <p className="label">Knowledge base</p>
                  <p className="hint">
                    {kbReady
                      ? `${kbStats().active} active / ${kbStats().total} total · ${kbStats().topics.length} topics`
                      : "Loading KB…"}
                  </p>
                  <label className="settings-row">
                    Search KB
                    <input
                      value={kbQuery}
                      onChange={(e) => {
                        setKbQuery(e.target.value);
                        setKbHits(searchKb(e.target.value, 15));
                      }}
                      placeholder="topic or question…"
                    />
                  </label>
                  <ul className="setup-list">
                    {kbHits.slice(0, 8).map((r) => (
                      <li key={r.id}>
                        <strong>{r.topic}</strong> — {r.question.slice(0, 80)}
                        {r.source?.license ? ` · ${r.source.license}` : ""}
                      </li>
                    ))}
                  </ul>
                  <div className="settings-row">
                    <button
                      type="button"
                      onClick={() => {
                        const input = document.createElement("input");
                        input.type = "file";
                        input.accept = ".md,.markdown,.txt,.json,.jsonl";
                        input.onchange = async () => {
                          const file = input.files?.[0];
                          if (!file) return;
                          const report = await ingestLocalFile(file);
                          if (!report.ok) {
                            setKbImportMsg(report.errors.join("; ") || "Import failed");
                            return;
                          }
                          setPendingImport(report.preview);
                          setKbImportMsg(
                            `Preview ${report.preview.length} records from ${file.name}. Confirm merge.`
                          );
                        };
                        input.click();
                      }}
                    >
                      Import file
                    </button>
                    {pendingImport && (
                      <button
                        type="button"
                        className="primary"
                        onClick={() => {
                          const rep = mergeImported(pendingImport, false);
                          setPendingImport(null);
                          setKbHits(searchKb(kbQuery, 15));
                          setKbImportMsg(
                            `Merged: +${rep.added} · dup ${rep.skippedDuplicate} · bad ${rep.skippedMalformed}`
                          );
                        }}
                      >
                        Confirm import
                      </button>
                    )}
                  </div>
                  <label className="settings-row">
                    GitHub repo URL
                    <input
                      value={ghUrl}
                      onChange={(e) => setGhUrl(e.target.value)}
                      placeholder="https://github.com/org/repo"
                    />
                  </label>
                  <div className="settings-row">
                    <button
                      type="button"
                      onClick={() => {
                        void (async () => {
                          try {
                            const plan = await planGithubImport(ghUrl);
                            setGhPlan(plan);
                            setGhSelected(plan.files.slice(0, 10).map((f) => f.path));
                            setKbImportMsg(plan.detail);
                          } catch (err) {
                            setKbImportMsg(err instanceof Error ? err.message : String(err));
                          }
                        })();
                      }}
                    >
                      Inspect GitHub
                    </button>
                  </div>
                  {ghPlan && (
                    <>
                      <p className="hint">
                        {ghPlan.owner}/{ghPlan.repo}@{ghPlan.branch} · licence{" "}
                        {ghPlan.license || "unknown"} · {ghPlan.files.length} text files
                      </p>
                      {ghPlan.requiresApproval && (
                        <label className="settings-row">
                          <input
                            type="checkbox"
                            checked={ghApproveLicence}
                            onChange={(e) => setGhApproveLicence(e.target.checked)}
                          />
                          I approve import despite unverified licence (local only)
                        </label>
                      )}
                      <div className="settings-row">
                        <button
                          type="button"
                          disabled={ghPlan.requiresApproval && !ghApproveLicence}
                          onClick={() => {
                            void (async () => {
                              try {
                                const recs = await fetchGithubFiles(
                                  ghPlan,
                                  ghSelected,
                                  ghApproveLicence
                                );
                                setPendingImport(recs);
                                setKbImportMsg(`Fetched ${recs.length} records — confirm merge`);
                              } catch (err) {
                                setKbImportMsg(
                                  err instanceof Error ? err.message : String(err)
                                );
                              }
                            })();
                          }}
                        >
                          Fetch selected files
                        </button>
                      </div>
                      <ul className="setup-list">
                        {ghPlan.files.slice(0, 12).map((f) => (
                          <li key={f.path}>
                            <label>
                              <input
                                type="checkbox"
                                checked={ghSelected.includes(f.path)}
                                onChange={(e) => {
                                  setGhSelected((prev) =>
                                    e.target.checked
                                      ? [...prev, f.path]
                                      : prev.filter((p) => p !== f.path)
                                  );
                                }}
                              />{" "}
                              {f.path}
                            </label>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {kbImportMsg && <p className="hint">{kbImportMsg}</p>}

                  <p className="label">Personal context</p>
                  <div className="settings-row">
                    <button type="button" onClick={() => void onImportContext("resume")}>
                      Import resume .txt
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
                </div>

                <div className="settings-section">
                  <p className="label">
                    Diagnostics{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setShowDiagnostics((v) => !v);
                        void refreshSetup();
                        setPipelineDiag(summarizePipelineMarks());
                      }}
                    >
                      {showDiagnostics ? "Hide" : "Show"}
                    </button>
                  </p>
                  {showDiagnostics && (
                    <>
                      <p className="hint">STT: {sttStatus?.detail ?? "—"}</p>
                      <p className="hint">
                        Audio prep: <strong>{audioPrep.state}</strong> — {audioPrep.detail}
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
                      </div>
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
                      <p className="label">Pipeline marks</p>
                      <pre className="diag-pre">
                        {pipelineDiag || summarizePipelineMarks()}
                      </pre>
                      <p className="label">STT stage timings</p>
                      <pre className="diag-pre">{sttDiag || summarizeSttTimings()}</pre>
                      <p className="hint">Samples: {getSttTimings().length}</p>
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
              </div>

              <div className="settings-footer">
                <button type="button" onClick={cancelSettings} disabled={applying}>
                  Cancel
                </button>
                <span className="spacer" />
                {applyMsg && (
                  <p className={`apply-msg${applyMsg.ok ? "" : " fail"}`}>{applyMsg.text}</p>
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

      <footer className="overlay-footer">
        <button
          type="button"
          className="primary"
          disabled={finalizing || starting}
          onClick={() => void toggleListen()}
        >
          {finalizing
            ? "Finalizing…"
            : starting
              ? "Starting…"
              : listening
                ? "Stop mic"
                : "Start mic"}
        </button>
        <button type="button" onClick={clearSession}>
          Clear
        </button>
        {!compact && (
          <button type="button" onClick={onManualSubmit}>
            Ask
          </button>
        )}
        {!compact && (
          <button
            type="button"
            title="Re-ask with Detailed length (~180–250 tokens)"
            onClick={onAskDetailed}
          >
            More detail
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
