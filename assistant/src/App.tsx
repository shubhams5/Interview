import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import kbRaw from "../../data/questions.v2.json";
import "./App.css";
import { streamAnswer } from "./features/llm/openRouter";
import { fastPathAnswer, retrieve } from "./features/rag/fastPath";
import { loadSettings, saveSettings } from "./features/settings/storage";
import { collectSetupStatus, hasOpenRouterKey, isTauriRuntime } from "./features/setup/status";
import { speechSupported, WebSpeechProvider } from "./features/transcription/speech";
import { applyOverlayOpacity } from "./features/window/opacity";
import type { AnswerState, KbItem, OverlaySettings } from "./types";

const kb = kbRaw as KbItem[];
const setupItems = collectSetupStatus();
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
  const [state, setState] = useState<AnswerState>(idle);
  const [listening, setListening] = useState(false);
  const speechRef = useRef<WebSpeechProvider | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);

  const statusLabel = useMemo(() => {
    if (listening) return "Listening";
    if (state.status === "searching") return "Searching KB";
    if (state.status === "streaming") return "Streaming";
    if (state.status === "complete") return "Complete";
    if (state.status === "error") return "Error";
    return "Idle";
  }, [listening, state.status]);

  const clearAnswer = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState(idle);
    setPartial("");
  }, []);

  const runPipeline = useCallback(async (question: string) => {
    const q = question.trim();
    if (!q) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setState({
      status: "searching",
      question: q,
      answer: "",
      sources: [],
    });

    const fast = fastPathAnswer(kb, q);
    if (fast) {
      setState({
        status: "complete",
        question: q,
        answer: fast.answer,
        sources: [fast],
        mode: "fast-path",
      });
      return;
    }

    const hits = retrieve(kb, q, 3);

    if (!hasOpenRouterKey()) {
      const soft = hits[0];
      setState({
        status: soft ? "complete" : "error",
        question: q,
        answer: soft
          ? `${soft.answer}\n\n—\nConfigure missing: add VITE_OPENROUTER_API_KEY in assistant/.env for LLM answers when KB match is weak. (Best KB score: ${soft.score})`
          : "No strong KB match and OpenRouter key missing. Add VITE_OPENROUTER_API_KEY in assistant/.env (see .env.example).",
        sources: hits,
        mode: soft ? "fast-path" : undefined,
        error: soft ? undefined : "Missing VITE_OPENROUTER_API_KEY",
      });
      return;
    }

    setState((prev) => ({
      ...prev,
      status: "streaming",
      sources: hits,
      mode: "llm",
      answer: "",
    }));

    try {
      let assembled = "";
      for await (const token of streamAnswer({
        question: q,
        context: hits,
        signal: controller.signal,
      })) {
        assembled += token;
        setState((prev) => ({
          ...prev,
          status: "streaming",
          answer: assembled,
          mode: "llm",
        }));
      }
      if (!controller.signal.aborted) {
        setState((prev) => ({ ...prev, status: "complete" }));
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const soft = hits[0];
      const msg = err instanceof Error ? err.message : String(err);
      setState({
        status: soft ? "complete" : "error",
        question: q,
        answer: soft
          ? `${soft.answer}\n\n—\nLLM failed (${msg}). Showing best KB hit. Check API key / model / network.`
          : `LLM failed: ${msg}`,
        sources: hits,
        mode: soft ? "fast-path" : undefined,
        error: soft ? undefined : msg,
      });
    }
  }, []);

  const finalizeQuestion = useCallback(
    (text: string) => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        const cleaned = text.trim();
        // Wait for a short phrase; live transcript still shows every partial.
        if (cleaned.length < 4) return;
        void runPipeline(cleaned);
      }, 900);
    },
    [runPipeline]
  );

  const toggleListen = useCallback(async () => {
    if (listening) {
      speechRef.current?.stop();
      setListening(false);
      return;
    }

    if (!speechSupported()) {
      setState((prev) => ({
        ...prev,
        status: "error",
        error: "Web Speech API unsupported here — use Chrome/Edge.",
      }));
      return;
    }

    const provider = new WebSpeechProvider();
    speechRef.current = provider;
    provider.onPartialTranscript(setPartial);
    provider.onFinalTranscript((text) => {
      setPartial(text);
      finalizeQuestion(text);
    });
    provider.onError((error) => {
      setState((prev) => ({ ...prev, status: "error", error: error.message }));
      setListening(false);
    });

    try {
      await provider.start();
      setListening(true);
      setState((prev) => ({ ...prev, status: "listening", error: undefined }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      }));
    }
  }, [finalizeQuestion, listening]);

  useEffect(() => {
    return () => {
      speechRef.current?.stop();
      abortRef.current?.abort();
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    saveSettings(settings);
    void applyOverlayOpacity(settings.opacity).catch(() => {
      /* browser / command unavailable */
    });
  }, [settings]);

  const onManualAsk = () => {
    const q = window.prompt("Type interview question");
    if (q) void runPipeline(q);
  };

  return (
    <div
      className="overlay"
      style={
        inTauri
          ? undefined
          : { ["--overlay-alpha" as string]: String(settings.opacity) }
      }
    >
      <header className="overlay-header">
        <div>
          <span
            className={`status-dot${listening ? " live" : ""}${state.status === "error" ? " err" : ""}`}
          />
          {statusLabel}
          {state.mode ? ` · ${state.mode}` : ""}
        </div>
        <div className="header-actions">
          <button type="button" onClick={clearAnswer}>
            Clear
          </button>
        </div>
      </header>

      <div className="overlay-body">
        <div className="setup-panel">
          <p className="label">Setup status</p>
          <ul className="setup-list">
            {setupItems.map((item) => (
              <li key={item.id} className={item.ok ? "ok" : "missing"}>
                <strong>{item.ok ? "OK" : "MISSING"}</strong> — {item.title}
                {!item.ok && <span className="setup-fix"> {item.fix}</span>}
              </li>
            ))}
          </ul>
        </div>

        {(partial || listening) && (
          <div className="transcript">
            <p className="label">Live transcript</p>
            <p className="q-text">{partial || "Speak now…"}</p>
          </div>
        )}

        {state.question && (
          <div className="transcript">
            <p className="label">Question</p>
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
                  .map((s) => `${s.topic}/${s.category} (${s.score})`)
                  .join(" · ")}
              </p>
            )}
          </div>
        )}

        {state.error && <p className="error">{state.error}</p>}

        {!state.question && !listening && (
          <p className="hint">
            Type Q anytime. Mic STT works in Chrome browser (`npm run dev`) — not Tauri WebView2.
            Opacity fades whole desktop window in Tauri.
          </p>
        )}
      </div>

      <footer className="overlay-footer">
        <button
          type="button"
          className="primary"
          onClick={() => void toggleListen()}
          disabled={(!speechSupported() || inTauri) && !listening}
          title={
            inTauri
              ? "WebView2 STT broken (network) — use browser npm run dev or Type Q"
              : !speechSupported()
                ? "Web Speech missing — use Type Q"
                : undefined
          }
        >
          {listening ? "Stop mic" : "Start mic"}
        </button>
        <button type="button" onClick={onManualAsk}>
          Type Q
        </button>
        <label className="opacity-ctrl">
          Opacity
          <input
            type="range"
            min={0.25}
            max={1}
            step={0.05}
            value={settings.opacity}
            onChange={(e) => setSettings({ opacity: Number(e.target.value) })}
          />
        </label>
      </footer>
    </div>
  );
}
