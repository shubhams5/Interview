import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import kbRaw from "../../data/questions.v2.json";
import "./App.css";
import { streamAnswer } from "./features/llm/openRouter";
import { fastPathAnswer, retrieve } from "./features/rag/fastPath";
import { loadSettings, saveSettings } from "./features/settings/storage";
import { speechSupported, WebSpeechProvider } from "./features/transcription/speech";
import type { AnswerState, KbItem, OverlaySettings } from "./types";

const kb = kbRaw as KbItem[];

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
      setState((prev) => ({
        ...prev,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      }));
    }
  }, []);

  const finalizeQuestion = useCallback(
    (text: string) => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        const cleaned = text.trim();
        if (cleaned.length < 8) return;
        void runPipeline(cleaned);
      }, 600);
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
  }, [settings]);

  const onManualAsk = () => {
    const q = window.prompt("Type interview question");
    if (q) void runPipeline(q);
  };

  return (
    <div className="overlay">
      <div className="overlay-card" style={{ opacity: settings.opacity }}>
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
          {(partial || listening) && (
            <div className="transcript">
              <p className="label">Live transcript</p>
              <p className="q-text">{partial || "…"}</p>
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
              Start listening or type a question. Strong KB matches use fast-path (no LLM). Else
              OpenRouter streams. Set `VITE_OPENROUTER_API_KEY` in `.env`.
            </p>
          )}
        </div>

        <footer className="overlay-footer">
          <button type="button" className="primary" onClick={() => void toggleListen()}>
            {listening ? "Stop mic" : "Start mic"}
          </button>
          <button type="button" onClick={onManualAsk}>
            Type Q
          </button>
          <label className="opacity-ctrl">
            Opacity
            <input
              type="range"
              min={0.5}
              max={1}
              step={0.05}
              value={settings.opacity}
              onChange={(e) => setSettings({ opacity: Number(e.target.value) })}
            />
          </label>
        </footer>
      </div>
    </div>
  );
}
