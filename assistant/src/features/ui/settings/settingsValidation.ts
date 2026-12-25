import type { OverlaySettings } from "../../../types";
import type { BackendRetrievalSettings, BackendSttSettings } from "../../rag/localSidecar";
import type { SettingsTab } from "../Toolbar";
import type { BackendTimeoutsMap } from "./ProviderCards";

export interface WindowPreset {
  id: "compact" | "wide" | "tall";
  label: string;
  windowWidth: number;
  windowHeight: number;
  topOffset: number;
  displayMode: OverlaySettings["displayMode"];
}

export const WINDOW_PRESETS: readonly WindowPreset[] = [
  { id: "compact", label: "Compact", windowWidth: 640, windowHeight: 240, topOffset: 40, displayMode: "compact" },
  { id: "wide", label: "Wide", windowWidth: 960, windowHeight: 320, topOffset: 48, displayMode: "expanded" },
  { id: "tall", label: "Tall", windowWidth: 680, windowHeight: 520, topOffset: 36, displayMode: "expanded" },
];

export function matchWindowPreset(s: Pick<OverlaySettings, "windowWidth" | "windowHeight" | "topOffset">): WindowPreset["id"] | null {
  for (const p of WINDOW_PRESETS) {
    if (s.windowWidth === p.windowWidth && s.windowHeight === p.windowHeight && s.topOffset === p.topOffset) {
      return p.id;
    }
  }
  return null;
}

function checkRange(
  errors: Record<string, string>,
  key: string,
  value: number,
  min: number,
  max: number,
  label: string
): void {
  if (!Number.isFinite(value) || value < min || value > max) {
    errors[key] = `${label} must be between ${min} and ${max}.`;
  }
}

export function validateSettings(
  form: OverlaySettings,
  backendStt: BackendSttSettings | null,
  backendRetrieval: BackendRetrievalSettings | null,
  backendTimeouts: BackendTimeoutsMap
): Record<string, string> {
  const errors: Record<string, string> = {};
  checkRange(errors, "opacity", form.opacity, 0.25, 1, "Opacity");
  checkRange(errors, "fontSizePx", form.fontSizePx, 12, 42, "Font size");
  checkRange(errors, "lineHeight", form.lineHeight, 1, 2.5, "Line height");
  checkRange(errors, "windowWidth", form.windowWidth, 320, 2000, "Width");
  checkRange(errors, "windowHeight", form.windowHeight, 140, 1200, "Height");
  checkRange(errors, "topOffset", form.topOffset, 0, 800, "Top offset");

  checkRange(errors, "pauseMs", form.pauseMs, 200, 3000, "Pause before submit");
  checkRange(errors, "incompletePauseMs", form.incompletePauseMs, 500, 6000, "Incomplete pause");
  checkRange(errors, "autoSubmitCooldownMs", form.autoSubmitCooldownMs, 0, 30000, "Auto-submit cooldown");

  checkRange(errors, "kbRelevanceThreshold", form.kbRelevanceThreshold, 0, 1, "KB relevance threshold");

  if (backendStt) {
    checkRange(errors, "stt.silence_commit_ms", backendStt.silence_commit_ms, 200, 10000, "Silence commit");
    checkRange(errors, "stt.partial_interval_ms", backendStt.partial_interval_ms, 100, 5000, "Partial interval");
    checkRange(errors, "stt.min_speech_ms", backendStt.min_speech_ms, 50, 5000, "Min speech");
    checkRange(errors, "stt.max_window_s", backendStt.max_window_s, 1, 30, "Preview window");
    checkRange(errors, "stt.max_utterance_s", backendStt.max_utterance_s, 5, 300, "Max utterance length");
  }

  if (backendRetrieval) {
    checkRange(errors, "ret.retrieval_limit", backendRetrieval.retrieval_limit, 1, 100, "Retrieval limit");
    checkRange(errors, "ret.context_limit", backendRetrieval.context_limit, 1, 20, "Context limit");
    checkRange(errors, "ret.rerank_candidates", backendRetrieval.rerank_candidates, 1, 40, "Rerank candidates");
    checkRange(errors, "ret.kb_dense_threshold", backendRetrieval.kb_dense_threshold, 0, 1, "Dense similarity floor");
  }

  for (const [pid, to] of Object.entries(backendTimeouts)) {
    checkRange(errors, `to.${pid}.first`, to.first_token_timeout_s, 1, 120, "First-token timeout");
    checkRange(errors, `to.${pid}.total`, to.total_timeout_s, 2, 300, "Total timeout");
    if (
      Number.isFinite(to.first_token_timeout_s) &&
      Number.isFinite(to.total_timeout_s) &&
      to.total_timeout_s < to.first_token_timeout_s
    ) {
      errors[`to.${pid}.total`] = "Total timeout must be ≥ first-token timeout.";
    }
  }
  return errors;
}

const GENERAL_KEYS: (keyof OverlaySettings)[] = [
  "themePreference",
  "opacity",
  "fontSizePx",
  "lineHeight",
  "answerFont",
  "windowWidth",
  "windowHeight",
  "topOffset",
  "horizontalAlign",
  "displayMode",
  "alwaysOnTop",
  "skipTaskbar",
  "frameless",
  "clickThrough",
  "ghostMode",
  "showShortcutBar",
  "persistHistory",
];

const AUDIO_KEYS: (keyof OverlaySettings)[] = [
  "audioInputMode",
  "playbackDeviceId",
  "sttProvider",
  "localSttUrl",
  "pauseMs",
  "incompletePauseMs",
  "autoSubmitCooldownMs",
  "questionTriggerMode",
  "autoSubmitOnSilence",
  "sttVocabBiasEnabled",
  "sttInitialPrompt",
  "sttHotwords",
];

const AI_KEYS: (keyof OverlaySettings)[] = [
  "llmProviderMode",
  "answerLengthMode",
  "sendPersonalContextToLlm",
  "groqModel",
  "geminiModel",
  "primaryModel",
  "fallbackModel",
  "ollamaBaseUrl",
  "ollamaModel",
  "ollamaKeepAlive",
  "embeddingProvider",
  "rerankEnabled",
  "kbRelevanceThreshold",
];

function diffKeys(a: OverlaySettings, b: OverlaySettings, keys: (keyof OverlaySettings)[]): boolean {
  return keys.some((k) => a[k] !== b[k]);
}

export function getDirtySettingsTabs(args: {
  live: OverlaySettings;
  draft: OverlaySettings;
  backendSttLive: BackendSttSettings | null;
  backendSttDraft: BackendSttSettings | null;
  backendRetLive: BackendRetrievalSettings | null;
  backendRetDraft: BackendRetrievalSettings | null;
  backendToLive: BackendTimeoutsMap;
  backendToDraft: BackendTimeoutsMap;
}): Set<SettingsTab> {
  const dirty = new Set<SettingsTab>();
  const { live, draft } = args;
  if (diffKeys(live, draft, GENERAL_KEYS)) dirty.add("general");

  const sttChanged =
    args.backendSttLive !== null &&
    args.backendSttDraft !== null &&
    JSON.stringify({
      m: args.backendSttLive.model,
      d: args.backendSttLive.device,
      c: args.backendSttLive.compute_type,
      s: args.backendSttLive.silence_commit_ms,
      p: args.backendSttLive.partial_interval_ms,
      ms: args.backendSttLive.min_speech_ms,
      w: args.backendSttLive.max_window_s,
      u: args.backendSttLive.max_utterance_s,
    }) !==
      JSON.stringify({
        m: args.backendSttDraft.model,
        d: args.backendSttDraft.device,
        c: args.backendSttDraft.compute_type,
        s: args.backendSttDraft.silence_commit_ms,
        p: args.backendSttDraft.partial_interval_ms,
        ms: args.backendSttDraft.min_speech_ms,
        w: args.backendSttDraft.max_window_s,
        u: args.backendSttDraft.max_utterance_s,
      });
  if (diffKeys(live, draft, AUDIO_KEYS) || sttChanged) dirty.add("audio");

  const retChanged =
    args.backendRetLive !== null &&
    args.backendRetDraft !== null &&
    JSON.stringify({
      r: args.backendRetLive.retrieval_limit,
      c: args.backendRetLive.context_limit,
      rc: args.backendRetLive.rerank_candidates,
      dt: args.backendRetLive.kb_dense_threshold,
    }) !==
      JSON.stringify({
        r: args.backendRetDraft.retrieval_limit,
        c: args.backendRetDraft.context_limit,
        rc: args.backendRetDraft.rerank_candidates,
        dt: args.backendRetDraft.kb_dense_threshold,
      });
  const toChanged = JSON.stringify(args.backendToLive) !== JSON.stringify(args.backendToDraft);
  if (diffKeys(live, draft, AI_KEYS) || retChanged || toChanged) dirty.add("ai");

  if (live.showLatencySummary !== draft.showLatencySummary) dirty.add("diagnostics");
  return dirty;
}
