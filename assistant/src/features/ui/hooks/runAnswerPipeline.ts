import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { personalContext } from "../../context/store";
import { resolveEffectiveAnswerLength, type AnswerLengthMode } from "../../llm/messages";
import { nextSlowTtftStreak } from "../../llm/provider";
import { activeQuestionLatency, rememberQuestionLatency } from "../../metrics/questionLatency";
import { formatTimings, nowMs, type PipelineTimings } from "../../metrics/timing";
import {
  BackendUnavailableError,
  sidecarAsk,
  sidecarAskStream,
} from "../../rag/localSidecar";
import {
  createStreamAccum,
  markStreamAborted,
  reduceStreamEvent,
  sessionModeFromAnswerType,
  type StreamAccum,
} from "../../rag/streamAnswer";
import {
  applyComplete,
  applyError,
  applyInterrupted,
  applyStreaming,
  beginSubmit,
  type SessionState,
} from "../../session/lifecycle";
import type { OverlaySettings, RetrievedHit } from "../../../types";

export interface RunAnswerPipelineArgs {
  question: string;
  speechFinalizeMs?: number;
  answerLengthOverride?: AnswerLengthMode;
  settings: OverlaySettings;
  abortRef: MutableRefObject<AbortController | null>;
  submitLockRef: MutableRefObject<boolean>;
  slowTtftStreakRef: MutableRefObject<number>;
  setSession: Dispatch<SetStateAction<SessionState>>;
  setDraft: (value: string) => void;
  setSources: Dispatch<SetStateAction<RetrievedHit[]>>;
  setExternalContextWarn: Dispatch<SetStateAction<boolean>>;
  setSlowTtftStreak: Dispatch<SetStateAction<number>>;
  setIgnoredStatementHint: Dispatch<SetStateAction<string | null>>;
  onTtft?: (provider: string | undefined, ttftMs: number | undefined) => void;
}

export async function runAnswerPipeline({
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
  onTtft,
}: RunAnswerPipelineArgs): Promise<void> {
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
    if (usedLlm) onTtft?.(side.llm_provider ?? undefined, ttft);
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
    if (usedLlm) onTtft?.(acc.llmProvider ?? undefined, timings.llmTtftMs ?? undefined);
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
}
