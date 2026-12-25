import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { AnswerLengthMode } from "../../llm/messages";
import {
  describeActiveLlm,
  toProviderChoice,
  type LlmProviderChoice,
  type LlmProviderMode,
} from "../../llm/provider";
import { nowMs } from "../../metrics/timing";
import { syncLlmSettingsToBackend } from "../../rag/localSidecar";
import {
  applyClear,
  combineUtteranceParts,
  createSession,
  resolveManualQuestion,
  type SessionState,
} from "../../session/lifecycle";
import {
  AutoSubmitGate,
  cleanQuestionTranscript,
  isLongIgnoredStatement,
  resolveSubmitPauseMs,
} from "../../session/questionDetector";
import { saveSettings } from "../../settings/storage";
import type { OverlaySettings, RetrievedHit } from "../../../types";
import {
  appendHistory,
  clearHistoryStorage,
  loadHistory,
  syncHistoryPersistence,
  type AnswerHistoryEntry,
} from "../answerHistory";
import { runAnswerPipeline } from "./runAnswerPipeline";

export interface UseAnswerStreamOptions {
  settings: OverlaySettings;
  settingsRef: React.RefObject<OverlaySettings>;
  setSettings: Dispatch<SetStateAction<OverlaySettings>>;
  setDraftSettings: Dispatch<SetStateAction<OverlaySettings | null>>;
}

export interface LastCompletedAnswer {
  question: string;
  answer: string;
  mode?: SessionState["mode"];
  llmProvider?: string;
  llmModel?: string;
  timingsLabel?: string;
  sources: RetrievedHit[];
}

export function useAnswerStream({
  settings,
  settingsRef,
  setSettings,
  setDraftSettings,
}: UseAnswerStreamOptions) {
  const [session, setSession] = useState<SessionState>(() => createSession());
  const [draft, setDraft] = useState("");
  const [sources, setSources] = useState<RetrievedHit[]>([]);
  const [lastCompleted, setLastCompleted] = useState<LastCompletedAnswer | null>(null);
  const [history, setHistory] = useState<AnswerHistoryEntry[]>(() =>
    loadHistory(settings.persistHistory)
  );
  const [lastTtftByProvider, setLastTtftByProvider] = useState<Record<string, number>>({});
  const [externalContextWarn, setExternalContextWarn] = useState(false);
  const [slowTtftStreak, setSlowTtftStreak] = useState(0);
  const [ignoredStatementHint, setIgnoredStatementHint] = useState<string | null>(null);

  const slowTtftStreakRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const speechMarkRef = useRef<number | null>(null);
  const answerScrollRef = useRef<HTMLDivElement | null>(null);
  const draftInputRef = useRef<HTMLInputElement | null>(null);
  const onAskDetailedRef = useRef<() => void>(() => {});
  const utterancePartsRef = useRef<string[]>([]);
  const suppressAutoSubmitRef = useRef(false);
  const submitLockRef = useRef(false);
  const autoSubmitGateRef = useRef(new AutoSubmitGate());
  const sessionRef = useRef(session);
  const lastRecordedReqRef = useRef<number>(-1);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    syncHistoryPersistence(history, settings.persistHistory);
  }, [history, settings.persistHistory]);

  useEffect(() => {
    if (session.status !== "complete") return;
    if (session.interrupted) return;
    if (!session.submittedQuestion.trim() || !session.answer.trim()) return;
    if (lastRecordedReqRef.current === session.requestId) return;
    lastRecordedReqRef.current = session.requestId;
    const entry: AnswerHistoryEntry = {
      id: `${Date.now()}-${session.requestId}`,
      question: session.submittedQuestion,
      answer: session.answer,
      mode: session.mode,
      llmProvider: session.llmProvider,
      llmModel: session.llmModel,
      createdAt: Date.now(),
    };
    setHistory((prev) => appendHistory(prev, entry));
  }, [
    session.status,
    session.interrupted,
    session.submittedQuestion,
    session.answer,
    session.requestId,
    session.mode,
    session.llmProvider,
    session.llmModel,
  ]);

  const recordTtft = useCallback((provider: string | undefined, ttftMs: number | undefined) => {
    if (!provider || ttftMs == null || !Number.isFinite(ttftMs)) return;
    const pid = provider.toLowerCase();
    const ms = Math.round(ttftMs);
    setLastTtftByProvider((prev) => ({ ...prev, [pid]: ms }));
  }, []);

  useEffect(() => {
    const el = answerScrollRef.current;
    if (!el || session.status !== "streaming") return;
    el.scrollTop = el.scrollHeight;
  }, [session.answer, session.status]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const sourcesRef = useRef<RetrievedHit[]>([]);
  useEffect(() => {
    sourcesRef.current = sources;
  }, [sources]);

  const clearSession = useCallback(() => {
    const prev = sessionRef.current;
    if (prev.answer.trim()) {
      setLastCompleted({
        question: prev.submittedQuestion,
        answer: prev.answer,
        mode: prev.mode,
        llmProvider: prev.llmProvider,
        llmModel: prev.llmModel,
        timingsLabel: prev.timingsLabel,
        sources: sourcesRef.current,
      });
    }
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

  const restoreLastAnswer = useCallback(() => {
    if (!lastCompleted) return;
    setSources(lastCompleted.sources);
    setSession((prev) => ({
      ...prev,
      submittedQuestion: lastCompleted.question,
      answer: lastCompleted.answer,
      mode: lastCompleted.mode,
      llmProvider: lastCompleted.llmProvider,
      llmModel: lastCompleted.llmModel,
      timingsLabel: lastCompleted.timingsLabel,
      status: "complete",
      error: undefined,
    }));
  }, [lastCompleted]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    clearHistoryStorage();
  }, []);

  const selectHistoryEntry = useCallback((entry: AnswerHistoryEntry) => {
    lastRecordedReqRef.current = -1;
    setSources([]);
    setIgnoredStatementHint(null);
    setSession((prev) => {
      const nextReq = prev.requestId + 1;
      lastRecordedReqRef.current = nextReq;
      return {
        ...prev,
        submittedQuestion: entry.question,
        answer: entry.answer,
        mode: entry.mode as SessionState["mode"],
        llmProvider: entry.llmProvider,
        llmModel: entry.llmModel,
        status: "complete",
        error: undefined,
        enhanceError: undefined,
        interrupted: false,
        requestId: nextReq,
      };
    });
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
    [settings, setSettings, setDraftSettings]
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
    (
      question: string,
      speechFinalizeMs?: number,
      answerLengthOverride?: AnswerLengthMode
    ) =>
      runAnswerPipeline({
        question,
        speechFinalizeMs,
        answerLengthOverride,
        settings,
        abortRef,
        submitLockRef,
        slowTtftStreakRef,
        setSession,
        setDraft,
        setSources,
        setExternalContextWarn,
        setSlowTtftStreak,
        setIgnoredStatementHint,
        onTtft: recordTtft,
      }),
    [settings, recordTtft]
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
    [runPipeline, settingsRef]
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
    [tryAutoSubmit, settingsRef]
  );

  const onManualSubmit = useCallback(() => {
    const q = cleanQuestionTranscript(
      resolveManualQuestion(draft, session.finalizedUtterance, session.livePartial)
    );
    if (!q) return;
    // Manual Ask may re-submit same question intentionally
    submitLockRef.current = false;
    void runPipeline(q);
  }, [draft, session.finalizedUtterance, session.livePartial, runPipeline]);

  const onAskDetailed = useCallback(() => {
    const q = cleanQuestionTranscript(
      resolveManualQuestion(draft, session.finalizedUtterance, session.livePartial) ||
        session.submittedQuestion
    );
    if (!q) return;
    submitLockRef.current = false;
    void runPipeline(q, undefined, "detailed");
  }, [draft, session.finalizedUtterance, session.livePartial, session.submittedQuestion, runPipeline]);

  const onAskIgnoredStatement = useCallback(
    (q: string) => {
      setIgnoredStatementHint(null);
      setDraft(q);
      submitLockRef.current = false;
      void runPipeline(q);
    },
    [runPipeline]
  );

  const regenerateAnswer = useCallback(() => {
    const q = sessionRef.current.submittedQuestion.trim();
    if (!q) return;
    submitLockRef.current = false;
    void runPipeline(q);
  }, [runPipeline]);

  useEffect(() => {
    onAskDetailedRef.current = onAskDetailed;
  }, [onAskDetailed]);

  return {
    session,
    setSession,
    sessionRef,
    draft,
    setDraft,
    sources,
    lastCompleted,
    restoreLastAnswer,
    history,
    lastTtftByProvider,
    clearHistory,
    selectHistoryEntry,
    regenerateAnswer,
    externalContextWarn,
    slowTtftStreak,
    ignoredStatementHint,
    setIgnoredStatementHint,
    debounceRef,
    speechMarkRef,
    answerScrollRef,
    draftInputRef,
    onAskDetailedRef,
    utterancePartsRef,
    suppressAutoSubmitRef,
    submitLockRef,
    activeLlm,
    switchLlmProvider,
    scrollAnswer,
    clearSession,
    cancelGeneration,
    runPipeline,
    tryAutoSubmit,
    scheduleSubmit,
    onManualSubmit,
    onAskDetailed,
    onAskIgnoredStatement,
  };
}
