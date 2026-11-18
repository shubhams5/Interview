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
import { loadSettings, saveSettings } from "./features/settings/storage";
import {
  collectSetupStatusAsync,
  hasOpenRouterKey,
  isTauriRuntime,
  type SetupItem,
} from "./features/setup/status";
import {
  createTranscriptionProvider,
  resolveTranscriptionStatus,
  type TranscriptionProvider,
  type TranscriptionStatus,
} from "./features/transcription";
import {
  registerOverlayShortcuts,
  setAlwaysOnTop,
  setClickThrough,
} from "./features/window/overlay";
import { applyOverlayOpacity } from "./features/window/opacity";
import type { AnswerState, KbItem, OverlaySettings } from "./types";

const kb = kbRaw as KbItem[];
const inTauri = isTauriRuntime();

const idle: AnswerState = {
  status: "idle",
  question: "",
  answer: "",
  sources: [],
};

export default function App() {
  const [settings, setSettings] = useState<OverlaySettings>(() => loadSettings());
  const [partial, setPartial] = useState("");
  const [draft, setDraft] = useState("");
  const [state, setState] = useState<AnswerState>(idle);
  const [listening, setListening] = useState(false);
  const [setupItems, setSetupItems] = useState<SetupItem[]>([]);
  const [sttStatus, setSttStatus] = useState<TranscriptionStatus | null>(null);
  const [credMeta, setCredMeta] = useState<CredentialSource | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [ctxDocs, setCtxDocs] = useState<ContextDocument[]>(() => personalContext.list());
  const [shortcutHint, setShortcutHint] = useState<string | null>(null);
  const [externalContextWarn, setExternalContextWarn] = useState(false);

  const speechRef = useRef<TranscriptionProvider | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const speechMarkRef = useRef<number | null>(null);

  const statusLabel = useMemo(() => {
    const parts: string[] = [];
    if (listening) parts.push("Listening");
    if (state.status === "searching") parts.push("Retrieving");
    else if (state.status === "streaming") parts.push("Generating");
    else if (state.status === "complete" && !listening) parts.push("Complete");
    else if (state.status === "error" && !listening) parts.push("Error");
    else if (!listening && state.status === "idle") parts.push("Idle");
    return parts.join(" · ") || "Idle";
  }, [listening, state.status]);

  const refreshSetup = useCallback(async () => {
    const [items, stt, creds] = await Promise.all([
      collectSetupStatusAsync(settings.localSttUrl),
      resolveTranscriptionStatus(settings.localSttUrl),
      credentialStatus(),
    ]);
    setSetupItems(items);
    setSttStatus(stt);
    setCredMeta(creds);
  }, [settings.localSttUrl]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [items, stt, creds] = await Promise.all([
        collectSetupStatusAsync(settings.localSttUrl),
        resolveTranscriptionStatus(settings.localSttUrl),
        credentialStatus(),
      ]);
      if (cancelled) return;
      setSetupItems(items);
      setSttStatus(stt);
      setCredMeta(creds);
    })();
    return () => {
      cancelled = true;
    };
  }, [settings.localSttUrl]);

  useEffect(() => {
    saveSettings(settings);
    void applyOverlayOpacity(settings.opacity).catch(() => {});
    void setAlwaysOnTop(settings.alwaysOnTop).catch(() => {});
    void setClickThrough(settings.clickThrough).catch(() => {});
  }, [settings]);

  useEffect(() => {
    if (!inTauri) return;
    void registerOverlayShortcuts().then(setShortcutHint);
  }, []);

  useEffect(() => {
    return () => {
      void speechRef.current?.dispose();
      abortRef.current?.abort();
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const clearAnswer = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState(idle);
    setExternalContextWarn(false);
  }, []);

  const cancelGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState((prev) =>
      prev.status === "streaming" || prev.status === "searching"
        ? { ...prev, status: prev.answer ? "complete" : "idle", error: "Cancelled" }
        : prev
    );
  }, []);

  const runPipeline = useCallback(
    async (question: string, speechFinalizeMs?: number) => {
      const q = question.trim();
      if (!q) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const timings: PipelineTimings = {};
      if (speechFinalizeMs != null) timings.speechFinalizeMs = speechFinalizeMs;

      setState({
        status: "searching",
        question: q,
        answer: "",
        sources: [],
      });

      const tRetrieve = nowMs();
      const retrieved = retrievePipeline(kb, q, {
        fastPathThreshold: settings.fastPathThreshold,
        hybridCacheThreshold: settings.hybridCacheThreshold,
        embeddingProvider: settings.embeddingProvider,
      });
      timings.retrievalMs = retrieved.retrievalMs || nowMs() - tRetrieve;

      if (retrieved.cached) {
        timings.cachedAnswerMs = timings.retrievalMs;
        setState({
          status: "complete",
          question: q,
          answer: retrieved.cached.answer,
          sources: retrieved.hits.length ? retrieved.hits : [retrieved.cached],
          mode: "fast-path",
          timingsLabel: formatTimings(timings),
        });
        return;
      }

      const hits = retrieved.hits;
      const keyOk = hasOpenRouterKey() || (await credentialStatus()).hasKey;

      if (!keyOk) {
        const soft = hits[0];
        setState({
          status: soft ? "complete" : "error",
          question: q,
          answer: soft
            ? `${soft.answer}\n\n—\nNo OpenRouter key. Showing best KB hit (score ${soft.score}). Save key in Settings.`
            : "No strong KB match and OpenRouter key missing. Save key in Settings.",
          sources: hits,
          mode: soft ? "fast-path" : undefined,
          error: soft ? undefined : "Missing OpenRouter API key",
          timingsLabel: formatTimings(timings),
        });
        return;
      }

      const personal = personalContext.getSummary();
      const includePersonal =
        settings.sendPersonalContextToLlm && Boolean(personal.text.trim());
      setExternalContextWarn(includePersonal);

      setState((prev) => ({
        ...prev,
        status: "streaming",
        sources: hits,
        mode: "llm",
        answer: "",
      }));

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
          setState((prev) => ({
            ...prev,
            status: "streaming",
            answer: assembled,
            mode: "llm",
            timingsLabel: formatTimings(timings),
          }));
        }
        if (!controller.signal.aborted) {
          setState((prev) => ({
            ...prev,
            status: "complete",
            timingsLabel: formatTimings(timings),
          }));
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const soft = hits[0];
        const msg = err instanceof Error ? err.message : String(err);
        setState({
          status: soft ? "complete" : "error",
          question: q,
          answer: soft
            ? `${soft.answer}\n\n—\nLLM failed (${msg}). Showing best KB hit.`
            : `LLM failed: ${msg}`,
          sources: hits,
          mode: soft ? "fast-path" : undefined,
          error: soft ? undefined : msg,
          timingsLabel: formatTimings(timings),
        });
      }
    },
    [settings]
  );

  const finalizeQuestion = useCallback(
    (text: string) => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      const marked = speechMarkRef.current;
      debounceRef.current = window.setTimeout(() => {
        const cleaned = text.trim();
        if (cleaned.length < 4) return;
        const speechFinalizeMs = marked != null ? nowMs() - marked : undefined;
        speechMarkRef.current = null;
        setDraft(cleaned);
        void runPipeline(cleaned, speechFinalizeMs);
      }, settings.pauseMs);
    },
    [runPipeline, settings.pauseMs]
  );

  const toggleListen = useCallback(async () => {
    if (listening) {
      await speechRef.current?.stop();
      speechRef.current = null;
      setListening(false);
      return;
    }

    try {
      const provider = await createTranscriptionProvider({
        kind: settings.sttProvider,
        localSttUrl: settings.localSttUrl,
      });
      await speechRef.current?.dispose();
      speechRef.current = provider;
      provider.onPartial(setPartial);
      provider.onFinal((text) => {
        speechMarkRef.current = nowMs();
        setPartial(text);
        setDraft(text);
        finalizeQuestion(text);
      });
      provider.onError((error) => {
        setState((prev) => ({ ...prev, status: "error", error: error.message }));
        setListening(false);
        void speechRef.current?.dispose();
        speechRef.current = null;
        // No silent provider switch
      });

      await provider.start();
      setListening(true);
      setSttStatus({
        kind: provider.id === "local-http" ? "local-http" : "web-speech",
        label: provider.label,
        ready: true,
        detail: `Active: ${provider.label}`,
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      }));
      setListening(false);
    }
  }, [finalizeQuestion, listening, settings.localSttUrl, settings.sttProvider]);

  const onManualSubmit = () => {
    const q = draft.trim();
    if (!q) return;
    // Keep transcript; do not clear partial
    void runPipeline(q);
  };

  const onSaveKey = async () => {
    const key = window.prompt("OpenRouter API key (stored locally; never logged)");
    if (!key) return;
    const meta = await saveOpenRouterKey(key);
    setCredMeta(meta);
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
        setState((prev) => ({ ...prev, status: "error", error: note }));
        return;
      }
      personalContext.addText({ kind, title: file.name, text, sourceName: file.name });
      setCtxDocs(personalContext.list());
    };
    input.click();
  };

  const onPasteContext = () => {
    const kind = (window.prompt(
      "Kind: resume | job_description | company | project | skills | notes",
      "notes"
    ) || "notes") as ContextDocKind;
    const title = window.prompt("Title", kind) || kind;
    const text = window.prompt("Paste text");
    if (!text) return;
    personalContext.addText({ kind, title, text, sourceName: "paste" });
    setCtxDocs(personalContext.list());
  };

  return (
    <div
      className="overlay"
      style={
        inTauri ? undefined : { ["--overlay-alpha" as string]: String(settings.opacity) }
      }
    >
      <header className="overlay-header" data-tauri-drag-region>
        <div>
          <span
            className={`status-dot${listening ? " live" : ""}${state.status === "error" ? " err" : ""}`}
          />
          {statusLabel}
          {state.mode ? ` · ${state.mode}` : ""}
        </div>
        <div className="header-actions">
          {(state.status === "streaming" || state.status === "searching") && (
            <button type="button" onClick={cancelGeneration}>
              Cancel
            </button>
          )}
          <button type="button" onClick={() => setShowSettings((v) => !v)}>
            Settings
          </button>
          <button type="button" onClick={clearAnswer}>
            Clear
          </button>
        </div>
      </header>

      <div className="overlay-body">
        <div className="setup-panel">
          <p className="label">Setup · STT: {sttStatus?.label ?? "…"}</p>
          {sttStatus && <p className="hint">{sttStatus.detail}</p>}
          <ul className="setup-list">
            {setupItems.map((item) => (
              <li key={item.id} className={item.ok ? "ok" : "missing"}>
                <strong>{item.ok ? "OK" : "MISSING"}</strong> — {item.title}
                {!item.ok && <span className="setup-fix"> {item.fix}</span>}
              </li>
            ))}
          </ul>
          {shortcutHint && <p className="hint">{shortcutHint}</p>}
        </div>

        {showSettings && (
          <div className="settings-panel">
            <p className="label">Settings</p>
            <div className="settings-row">
              <button type="button" onClick={() => void onSaveKey()}>
                Save API key
              </button>
              <button type="button" onClick={() => void onClearKey()}>
                Clear key
              </button>
              <span className="hint">
                {credMeta
                  ? `Key: ${credMeta.hasKey ? credMeta.source : "none"}${credMeta.bundledRisk ? " (bundled risk)" : ""}`
                  : ""}
              </span>
            </div>
            <label className="settings-row">
              STT provider
              <select
                value={settings.sttProvider}
                onChange={(e) =>
                  setSettings({
                    ...settings,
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
                onChange={(e) => setSettings({ ...settings, localSttUrl: e.target.value })}
              />
            </label>
            <label className="settings-row">
              Primary model
              <input
                placeholder="openai/gpt-4o-mini"
                value={settings.primaryModel}
                onChange={(e) => setSettings({ ...settings, primaryModel: e.target.value })}
              />
            </label>
            <label className="settings-row">
              Fallback model
              <input
                placeholder="openai/gpt-4o-mini"
                value={settings.fallbackModel}
                onChange={(e) => setSettings({ ...settings, fallbackModel: e.target.value })}
              />
            </label>
            <label className="settings-row">
              <input
                type="checkbox"
                checked={settings.alwaysOnTop}
                onChange={(e) => setSettings({ ...settings, alwaysOnTop: e.target.checked })}
              />
              Always on top
            </label>
            <label className="settings-row">
              <input
                type="checkbox"
                checked={settings.clickThrough}
                onChange={(e) => setSettings({ ...settings, clickThrough: e.target.checked })}
              />
              Click-through (Ctrl+Shift+Space restores)
            </label>
            <label className="settings-row">
              <input
                type="checkbox"
                checked={settings.sendPersonalContextToLlm}
                onChange={(e) =>
                  setSettings({ ...settings, sendPersonalContextToLlm: e.target.checked })
                }
              />
              Send personal context to OpenRouter (external)
            </label>
            <div className="settings-row">
              <button type="button" onClick={() => void onImportContext("resume")}>
                Import .txt resume
              </button>
              <button type="button" onClick={onPasteContext}>
                Paste context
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
                    {d.kind}: {d.title} ({d.charCount} chars){" "}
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
        )}

        {externalContextWarn && (
          <p className="warn">Personal context included in OpenRouter request this answer.</p>
        )}

        {(partial || listening) && (
          <div className="transcript">
            <p className="label">Live transcript</p>
            <p className="q-text">{partial || "Speak now…"}</p>
          </div>
        )}

        <div className="draft-block">
          <p className="label">Question (edit + submit)</p>
          <textarea
            className="draft-input"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type or speak a question…"
          />
          <div className="draft-actions">
            <button type="button" className="primary" onClick={onManualSubmit}>
              Ask
            </button>
          </div>
        </div>

        {state.question && (
          <div className="transcript">
            <p className="label">Submitted</p>
            <p className="q-text">{state.question}</p>
          </div>
        )}

        {(state.answer || state.status === "streaming" || state.status === "searching") && (
          <div className="answer-block">
            <p className="label">Answer</p>
            <p className="a-text">
              {state.status === "searching" ? "Searching knowledge base…" : state.answer || "…"}
            </p>
            {state.sources.length > 0 && (
              <p className="sources">
                Sources:{" "}
                {state.sources
                  .slice(0, 3)
                  .map((s) => `${s.id.slice(0, 24)}…/${s.topic} (${s.score})`)
                  .join(" · ")}
              </p>
            )}
            {state.timingsLabel && <p className="timings">{state.timingsLabel}</p>}
          </div>
        )}

        {state.error && <p className="error">{state.error}</p>}

        {!state.question && !listening && (
          <p className="hint">
            Mic: browser Web Speech or local STT server. Desktop WebView2 STT not used. Text answers
            only — no TTS.
          </p>
        )}
      </div>

      <footer className="overlay-footer">
        <button type="button" className="primary" onClick={() => void toggleListen()}>
          {listening ? "Stop mic" : "Start mic"}
        </button>
        <button type="button" onClick={onManualSubmit}>
          Ask
        </button>
        <label className="opacity-ctrl">
          Opacity
          <input
            type="range"
            min={0.25}
            max={1}
            step={0.05}
            value={settings.opacity}
            onChange={(e) => setSettings({ ...settings, opacity: Number(e.target.value) })}
          />
        </label>
      </footer>
    </div>
  );
}
