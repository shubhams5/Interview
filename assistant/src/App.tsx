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
  applyWindowLayout,
  applyWindowPosition,
  appQuit,
  registerOverlayShortcuts,
  setOverlayVisible,
  shortcutHintText,
} from "./features/window/overlay";
import {
  DEFAULT_SHORTCUTS,
  type AnswerState,
  type HorizontalAlign,
  type KbItem,
  type OverlaySettings,
} from "./types";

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
  const [shortcutHint, setShortcutHint] = useState<string | null>(() =>
    inTauri ? null : shortcutHintText()
  );
  const [externalContextWarn, setExternalContextWarn] = useState(false);

  const speechRef = useRef<TranscriptionProvider | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const speechMarkRef = useRef<number | null>(null);
  const answerScrollRef = useRef<HTMLDivElement | null>(null);
  const listeningRef = useRef(false);
  const toggleListenRef = useRef<() => Promise<void>>(async () => {});

  const compact = settings.displayMode === "compact" && !showSettings;
  const statusLabel = useMemo(() => {
    const parts: string[] = [];
    if (listening) parts.push("Listening");
    if (state.status === "searching") parts.push("Processing");
    else if (state.status === "streaming") parts.push("Generating");
    else if (state.status === "complete" && !listening) parts.push("Ready");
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
    // Layout applies opacity last (click-through would otherwise wipe Win32 alpha)
    void applyWindowLayout(settings).catch(() => {});
  }, [settings]);

  useEffect(() => {
    if (!inTauri) return;
    void registerOverlayShortcuts().then(setShortcutHint);
  }, []);

  // Keep latest answer scrolled into view while streaming
  useEffect(() => {
    const el = answerScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [state.answer, state.status]);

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

  const scrollAnswer = useCallback((dir: "up" | "down") => {
    const el = answerScrollRef.current;
    if (!el) return;
    el.scrollBy({ top: dir === "up" ? -80 : 80, behavior: "smooth" });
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
    if (listeningRef.current) {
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
  }, [finalizeQuestion, settings.localSttUrl, settings.sttProvider]);

  useEffect(() => {
    listeningRef.current = listening;
  }, [listening]);

  useEffect(() => {
    toggleListenRef.current = toggleListen;
  }, [toggleListen]);

  // Tray / global shortcut bridge — hide must NOT stop transcription
  useEffect(() => {
    if (!inTauri) return;
    const unlistenRef: { current: (() => void) | null } = { current: null };
    let cancelled = false;
    void (async () => {
      const { listen } = await import("@tauri-apps/api/event");
      if (cancelled) return;
      unlistenRef.current = await listen<string>("assistant-command", (event) => {
        const action = event.payload;
        switch (action) {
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
            setSettings((s) => ({ ...s, displayMode: "expanded" }));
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
      cancelled = true;
      unlistenRef.current?.();
    };
  }, [scrollAnswer]);

  // Reposition only on display change — full layout would fight shortcut click-through
  useEffect(() => {
    if (!inTauri) return;
    const onResize = () => {
      void applyWindowPosition(settings).catch(() => {});
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [settings]);

  const onManualSubmit = () => {
    const q = draft.trim();
    if (!q) return;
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

  const patch = (partialSettings: Partial<OverlaySettings>) =>
    setSettings((s) => ({ ...s, ...partialSettings }));

  const cssVars = {
    ["--overlay-alpha" as string]: String(settings.opacity),
    ["--answer-font" as string]: `${settings.fontSizePx}px`,
    ["--answer-leading" as string]: String(settings.lineHeight),
    ["--answer-max-h" as string]: `${settings.answerMaxHeightPx}px`,
  };

  return (
    <div className={`overlay${compact ? " compact" : " expanded"}`} style={cssVars}>
      <header className="overlay-header">
        <div className="drag-region" data-tauri-drag-region title="Drag to move">
          <span className="drag-grip" aria-hidden>
            ⋮⋮
          </span>
          <div className="status-line">
            <span
              className={`status-dot${listening ? " live" : ""}${state.status === "searching" || state.status === "streaming" ? " busy" : ""}${state.status === "error" ? " err" : ""}`}
            />
            <span className="status-text">{statusLabel}</span>
            {state.mode ? <span className="mode-pill">{state.mode}</span> : null}
          </div>
        </div>
        <div className="header-actions">
          {(state.status === "streaming" || state.status === "searching") && (
            <button type="button" onClick={cancelGeneration}>
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              patch({
                displayMode: settings.displayMode === "compact" ? "expanded" : "compact",
              })
            }
          >
            {settings.displayMode === "compact" ? "Expand" : "Compact"}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowSettings((v) => !v);
              if (!showSettings) patch({ displayMode: "expanded" });
            }}
          >
            Settings
          </button>
          {inTauri && (
            <button type="button" onClick={() => void setOverlayVisible(false)}>
              Hide
            </button>
          )}
          <button type="button" onClick={clearAnswer}>
            Clear
          </button>
        </div>
      </header>

      <div className="overlay-body">
        {/* Prompter answer — primary surface */}
        <div className="prompter-answer">
          <p className="label">Answer</p>
          <div
            className="answer-scroll"
            ref={answerScrollRef}
            style={{ maxHeight: settings.answerMaxHeightPx }}
          >
            <p className="a-text">
              {state.status === "searching"
                ? "Searching knowledge base…"
                : state.answer || (listening ? "Listening…" : "Waiting for a question…")}
            </p>
          </div>
          {!compact && state.sources.length > 0 && (
            <p className="sources">
              Sources:{" "}
              {state.sources
                .slice(0, 3)
                .map((s) => `${s.topic} (${s.score})`)
                .join(" · ")}
            </p>
          )}
          {!compact && state.timingsLabel && <p className="timings">{state.timingsLabel}</p>}
        </div>

        {/* Compact context strip */}
        <div className="context-strip">
          {(partial || listening) && (
            <div className="transcript mini">
              <span className="label">Live</span>
              <span className="q-text">{partial || "Speak now…"}</span>
            </div>
          )}
          {state.question && (
            <div className="transcript mini">
              <span className="label">Q</span>
              <span className="q-text">{state.question}</span>
            </div>
          )}
        </div>

        {state.error && <p className="error">{state.error}</p>}
        {externalContextWarn && (
          <p className="warn">Personal context included in OpenRouter request this answer.</p>
        )}

        {!compact && (
          <>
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
          </>
        )}

        {showSettings && (
          <div className="settings-panel">
            <p className="label">Teleprompter</p>
            <label className="settings-row">
              Top offset (px)
              <input
                type="number"
                min={0}
                max={800}
                value={settings.topOffset}
                onChange={(e) => patch({ topOffset: Number(e.target.value) })}
              />
            </label>
            <label className="settings-row">
              Width
              <input
                type="number"
                min={320}
                max={2000}
                value={settings.windowWidth}
                onChange={(e) => patch({ windowWidth: Number(e.target.value) })}
              />
            </label>
            <label className="settings-row">
              Height (compact)
              <input
                type="number"
                min={140}
                max={1200}
                value={settings.windowHeight}
                onChange={(e) => patch({ windowHeight: Number(e.target.value) })}
              />
            </label>
            <label className="settings-row">
              Align
              <select
                value={settings.horizontalAlign}
                onChange={(e) =>
                  patch({ horizontalAlign: e.target.value as HorizontalAlign })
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
                onChange={(e) => patch({ fontSizePx: Number(e.target.value) })}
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
                onChange={(e) => patch({ lineHeight: Number(e.target.value) })}
              />
            </label>
            <label className="settings-row">
              Answer max height
              <input
                type="number"
                min={60}
                max={800}
                value={settings.answerMaxHeightPx}
                onChange={(e) => patch({ answerMaxHeightPx: Number(e.target.value) })}
              />
            </label>
            <label className="settings-row">
              Opacity
              <input
                type="range"
                min={0.25}
                max={1}
                step={0.05}
                value={settings.opacity}
                onChange={(e) => patch({ opacity: Number(e.target.value) })}
              />
            </label>
            <label className="settings-row">
              <input
                type="checkbox"
                checked={settings.alwaysOnTop}
                onChange={(e) => patch({ alwaysOnTop: e.target.checked })}
              />
              Always on top
            </label>
            <label className="settings-row">
              <input
                type="checkbox"
                checked={settings.skipTaskbar}
                onChange={(e) => patch({ skipTaskbar: e.target.checked })}
              />
              Hide from taskbar (tray remains)
            </label>
            <label className="settings-row">
              <input
                type="checkbox"
                checked={settings.frameless}
                onChange={(e) => patch({ frameless: e.target.checked })}
              />
              Frameless window
            </label>
            <label className="settings-row">
              <input
                type="checkbox"
                checked={settings.clickThrough}
                onChange={(e) => patch({ clickThrough: e.target.checked })}
              />
              Click-through ({DEFAULT_SHORTCUTS.toggleClickThrough} restores)
            </label>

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
                  ? `Key: ${credMeta.hasKey ? credMeta.source : "none"}${credMeta.bundledRisk ? " (bundled risk)" : ""}`
                  : ""}
              </span>
            </div>
            <label className="settings-row">
              STT provider
              <select
                value={settings.sttProvider}
                onChange={(e) =>
                  patch({ sttProvider: e.target.value as OverlaySettings["sttProvider"] })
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
                onChange={(e) => patch({ localSttUrl: e.target.value })}
              />
            </label>
            <label className="settings-row">
              Primary model
              <input
                placeholder="openai/gpt-4o-mini"
                value={settings.primaryModel}
                onChange={(e) => patch({ primaryModel: e.target.value })}
              />
            </label>
            <label className="settings-row">
              Fallback model
              <input
                placeholder="openai/gpt-4o-mini"
                value={settings.fallbackModel}
                onChange={(e) => patch({ fallbackModel: e.target.value })}
              />
            </label>
            <label className="settings-row">
              <input
                type="checkbox"
                checked={settings.sendPersonalContextToLlm}
                onChange={(e) => patch({ sendPersonalContextToLlm: e.target.checked })}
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

            <p className="label">Shortcuts (fixed defaults)</p>
            <ul className="setup-list">
              {Object.entries(DEFAULT_SHORTCUTS).map(([k, v]) => (
                <li key={k}>
                  <strong>{v}</strong> — {k}
                </li>
              ))}
            </ul>
            <p className="hint">
              No stealth / screen-share invisibility. Window is a normal always-on-top overlay;
              capture tools can still see it.
            </p>
            {inTauri && (
              <div className="settings-row">
                <button type="button" className="danger-btn" onClick={() => void appQuit()}>
                  Exit app
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="overlay-footer">
        <button type="button" className="primary" onClick={() => void toggleListen()}>
          {listening ? "Stop mic" : "Start mic"}
        </button>
        {!compact && (
          <button type="button" onClick={onManualSubmit}>
            Ask
          </button>
        )}
        <button type="button" onClick={() => scrollAnswer("up")} title={DEFAULT_SHORTCUTS.scrollUp}>
          ↑
        </button>
        <button
          type="button"
          onClick={() => scrollAnswer("down")}
          title={DEFAULT_SHORTCUTS.scrollDown}
        >
          ↓
        </button>
      </footer>
    </div>
  );
}
