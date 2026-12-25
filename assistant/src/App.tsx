import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { listAudioDevices } from "./features/audio/systemCapture";
import { SPEECH_LEVEL_THRESHOLD_PERCENT } from "./features/audio/levels";
import { summarizePipelineMarks } from "./features/metrics/pipelineMarks";
import { answerDisplayText } from "./features/session/lifecycle";
import { isTauriRuntime } from "./features/setup/status";
import {
  applyWindowLayout,
  registerOverlayShortcuts,
  setClickThrough,
  shortcutHintText,
} from "./features/window/overlay";
import { DEFAULT_SHORTCUTS } from "./types";
import { FooterBar } from "./features/ui/FooterBar";
import { KnowledgeBasePanel } from "./features/ui/KnowledgeBasePanel";
import { MainAnswerView } from "./features/ui/MainAnswerView";
import { OnboardingModal } from "./features/ui/OnboardingModal";
import { SettingsPanel } from "./features/ui/SettingsPanel";
import { Toolbar, type AppPage, type SettingsTab } from "./features/ui/Toolbar";
import { useAnswerStream } from "./features/ui/hooks/useAnswerStream";
import { useAudioStatus } from "./features/ui/hooks/useAudioStatus";
import { useSettingsForm } from "./features/ui/hooks/useSettingsForm";
import { markdownToPlainText } from "./features/ui/markdownBlocks";

const inTauri = isTauriRuntime();

export default function App() {
  const [appPage, setAppPage] = useState<AppPage>("assistant");
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general");
  const [browserHidden, setBrowserHidden] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<"idle" | "plain" | "markdown" | "error">("idle");
  const copyTimerRef = useRef<number | null>(null);
  const [shortcutHint, setShortcutHint] = useState<string | null>(() =>
    inTauri ? null : shortcutHintText()
  );

  const reportErrorRef = useRef<(message: string) => void>(() => {});
  const handleSettingsError = useCallback((message: string) => {
    reportErrorRef.current(message);
  }, []);

  const settingsForm = useSettingsForm({
    inTauri,
    isSettingsOpen: appPage === "settings",
    onError: handleSettingsError,
  });

  const stream = useAnswerStream({
    settings: settingsForm.settings,
    settingsRef: settingsForm.settingsRef,
    setSettings: settingsForm.setSettings,
    setDraftSettings: settingsForm.setDraftSettings,
  });

  const { setSession, clearSession, scrollAnswer, onAskDetailedRef } = stream;
  const {
    settings,
    setSettings,
    draftSettings,
    setDraftSettings,
    setApplyMsg,
    setProviderKeyMessage,
    setProviderKeyDrafts,
    refreshBackendSettings,
    setSttStatus,
    revertPreview,
    dirtyTabs,
    settingsErrors,
    validationErrorCount,
  } = settingsForm;

  useEffect(() => {
    reportErrorRef.current = (message: string) => {
      setSession((s) => ({ ...s, status: "error", error: message }));
    };
  }, [setSession]);

  const audio = useAudioStatus({
    settings,
    settingsRef: settingsForm.settingsRef,
    form: settingsForm.form,
    sessionRef: stream.sessionRef,
    setSession,
    setDraft: stream.setDraft,
    setSttStatus,
    setApplyMsg,
    debounceRef: stream.debounceRef,
    speechMarkRef: stream.speechMarkRef,
    utterancePartsRef: stream.utterancePartsRef,
    suppressAutoSubmitRef: stream.suppressAutoSubmitRef,
    scheduleSubmit: stream.scheduleSubmit,
    tryAutoSubmit: stream.tryAutoSubmit,
  });

  const { setAudioDevices, stopLevelTests, listeningRef, toggleListenRef } = audio;

  const panelOpen = appPage !== "assistant";
  const compact = settingsForm.settings.displayMode === "compact" && !panelOpen;

  const statusLabel = useMemo(() => {
    if (
      audio.finalizing ||
      stream.session.status === "finalizing" ||
      stream.session.status === "searching" ||
      stream.session.status === "streaming"
    ) {
      return "Processing";
    }
    if (audio.starting) return "Starting";
    if (audio.listening) {
      return audio.micReading.percent >= SPEECH_LEVEL_THRESHOLD_PERCENT
        ? "Hearing speech"
        : "Listening";
    }
    if (stream.session.status === "complete") return "Ready";
    if (stream.session.status === "error") return "Error";
    return "Idle";
  }, [audio.listening, audio.finalizing, audio.starting, audio.micReading.percent, stream.session.status]);

  useEffect(() => {
    if (!inTauri) return;
    void registerOverlayShortcuts().then(setShortcutHint);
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
  }, [draftSettings, setDraftSettings, settings]);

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
  }, [
    setAudioDevices,
    refreshBackendSettings,
    setApplyMsg,
    setDraftSettings,
    setProviderKeyDrafts,
    setProviderKeyMessage,
    settings,
  ]);

  const openKnowledge = useCallback(async () => {
    setProviderKeyDrafts({ groq: "", gemini: "", openrouter: "" });
    setAppPage("knowledge");
    await expandPanel();
  }, [expandPanel, setProviderKeyDrafts]);

  const goAssistant = useCallback(async () => {
    await stopLevelTests();
    setProviderKeyDrafts({ groq: "", gemini: "", openrouter: "" });
    setAppPage("assistant");
    setDraftSettings(null);
    setApplyMsg(null);
    try {
      await applyWindowLayout(settings, {
        settingsOpen: false,
        forceInteractive: false,
      });
    } catch {
      /* restore best-effort */
    }
  }, [stopLevelTests, setApplyMsg, setDraftSettings, setProviderKeyDrafts, settings]);

  const closeSettings = useCallback(
    async (commit: boolean) => {
      if (!commit && dirtyTabs.size > 0) {
        const ok = window.confirm("You have unsaved settings changes. Discard them?");
        if (!ok) return;
      }
      if (!commit) revertPreview();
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
    [
      dirtyTabs.size,
      revertPreview,
      stopLevelTests,
      setApplyMsg,
      setDraftSettings,
      setProviderKeyDrafts,
      settings,
    ]
  );

  const cancelSettings = useCallback(() => {
    void closeSettings(false);
  }, [closeSettings]);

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
  }, [
    listeningRef,
    toggleListenRef,
    openSettings,
    setSettings,
    clearSession,
    onAskDetailedRef,
    scrollAnswer,
  ]);

  const handleCopyAnswer = useCallback(
    (format: "plain" | "markdown") => {
      const raw = stream.sessionRef.current.answer.trim();
      if (!raw) return;
      const text = format === "plain" ? markdownToPlainText(raw) : raw;
      const done = () => {
        setCopyFeedback(format);
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => {
          setCopyFeedback("idle");
          copyTimerRef.current = null;
        }, 1800);
      };
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).then(done).catch(() => {
          setCopyFeedback("error");
        });
      } else {
        setCopyFeedback("error");
      }
    },
    [stream.sessionRef]
  );

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onAppKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || !e.shiftKey || e.altKey || e.metaKey) return;
      if (appPage !== "assistant") return;
      const key = e.key.toLowerCase();
      if (e.code === "KeyC" || key === "c") {
        if (!window.getSelection()?.toString()) {
          e.preventDefault();
          handleCopyAnswer("plain");
        }
      } else if (e.code === "KeyH" || key === "h") {
        e.preventDefault();
        setHistoryOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onAppKeyDown);
    return () => window.removeEventListener("keydown", onAppKeyDown);
  }, [appPage, handleCopyAnswer]);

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
  }, [toggleListenRef, openSettings, clearSession, onAskDetailedRef, scrollAnswer]);

  const previewVisual = appPage === "settings" ? settingsForm.form : settingsForm.settings;
  const cssVars = {
    ["--overlay-alpha" as string]: String(previewVisual.opacity),
    ["--answer-font" as string]: `${previewVisual.fontSizePx}px`,
    ["--answer-leading" as string]: String(previewVisual.lineHeight),
    ["--answer-font-family" as string]:
      previewVisual.answerFont === "monospace"
        ? "var(--code-font-family)"
        : "var(--ui-font-family)",
  };

  const answerText = answerDisplayText(stream.session, audio.listening);
  const busy =
    stream.session.status === "searching" ||
    stream.session.status === "streaming" ||
    stream.session.status === "finalizing" ||
    audio.finalizing;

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
      <Toolbar
        inTauri={inTauri}
        appPage={appPage}
        panelOpen={panelOpen}
        settings={settingsForm.settings}
        form={settingsForm.form}
        session={stream.session}
        listening={audio.listening}
        starting={audio.starting}
        finalizing={audio.finalizing}
        busy={busy}
        statusLabel={statusLabel}
        micReading={audio.micReading}
        prepBadge={audio.prepBadge}
        audioPrep={audio.audioPrep}
        activeLlm={stream.activeLlm}
        onGoAssistant={() => void goAssistant()}
        onOpenKnowledge={() => void openKnowledge()}
        onOpenSettings={() => void openSettings()}
        onCloseSettings={(commit) => void closeSettings(commit)}
        onSwitchLlmProvider={stream.switchLlmProvider}
        onToggleGhostMode={() => void settingsForm.toggleGhostMode()}
        onToggleListen={() => void audio.toggleListen()}
        onCancelGeneration={stream.cancelGeneration}
        onHideInBrowser={() => setBrowserHidden(true)}
      />

      <div className="overlay-body">
        {appPage === "assistant" && (
          <MainAnswerView
            session={stream.session}
            answerText={answerText}
            sources={stream.sources}
            lastCompleted={stream.lastCompleted}
            history={stream.history}
            historyOpen={historyOpen}
            settings={settingsForm.settings}
            compact={compact}
            listening={audio.listening}
            slowTtftStreak={stream.slowTtftStreak}
            ignoredStatementHint={stream.ignoredStatementHint}
            externalContextWarn={stream.externalContextWarn}
            copyFeedback={copyFeedback}
            answerScrollRef={stream.answerScrollRef}
            draftInputRef={stream.draftInputRef}
            onScrollAnswer={stream.scrollAnswer}
            onSetDraft={stream.setDraft}
            onRestoreLastAnswer={stream.restoreLastAnswer}
            onCopyAnswer={handleCopyAnswer}
            onStopGenerating={stream.cancelGeneration}
            onRegenerate={stream.regenerateAnswer}
            onToggleHistory={() => setHistoryOpen((v) => !v)}
            onCloseHistory={() => setHistoryOpen(false)}
            onSelectHistory={stream.selectHistoryEntry}
            onClearHistory={stream.clearHistory}
            onAskIgnoredStatement={stream.onAskIgnoredStatement}
            onDismissIgnoredStatement={() => stream.setIgnoredStatementHint(null)}
          />
        )}

        {appPage === "knowledge" && <KnowledgeBasePanel />}

        {appPage === "settings" && (
          <SettingsPanel
            settingsTab={settingsTab}
            dirtyTabs={dirtyTabs}
            validationErrorCount={validationErrorCount}
            applying={settingsForm.applying}
            applyMsg={settingsForm.applyMsg}
            onSelectTab={(id) => {
              setSettingsTab(id);
              if (id === "diagnostics") {
                void settingsForm.refreshSetup();
                audio.setPipelineDiag(summarizePipelineMarks());
              }
            }}
            onCancel={cancelSettings}
            onApply={() => void settingsForm.applySettings()}
            generalProps={{
              inTauri,
              form: settingsForm.form,
              errors: settingsErrors,
              patchForm: settingsForm.patchForm,
              onOpacityInput: settingsForm.onOpacityInput,
            }}
            audioProps={{
              inTauri,
              form: settingsForm.form,
              errors: settingsErrors,
              listening: audio.listening,
              testingMic: audio.testingMic,
              testingSys: audio.testingSys,
              audioDevices: audio.audioDevices,
              micReading: audio.micReading,
              micTestStatus: audio.micTestStatus,
              sysReading: audio.sysReading,
              backendStt: settingsForm.backendStt,
              effectiveBackendStt: settingsForm.effectiveBackendStt,
              patchForm: settingsForm.patchForm,
              setAudioDevices: audio.setAudioDevices,
              setApplyMsg: settingsForm.setApplyMsg,
              setBackendStt: settingsForm.setBackendStt,
              onToggleMicTest: audio.toggleMicTest,
              onToggleSysTest: audio.toggleSysTest,
            }}
            aiProps={{
              inTauri,
              form: settingsForm.form,
              errors: settingsErrors,
              credMeta: settingsForm.credMeta,
              providerCredMeta: settingsForm.providerCredMeta,
              providerKeyDrafts: settingsForm.providerKeyDrafts,
              providerKeyMessage: settingsForm.providerKeyMessage,
              backendTimeouts: settingsForm.backendTimeouts,
              lastTtftByProvider: stream.lastTtftByProvider,
              backendRetrieval: settingsForm.backendRetrieval,
              effectiveBackendRetrieval: settingsForm.effectiveBackendRetrieval,
              ollamaStatus: settingsForm.ollamaStatus,
              ollamaModels: settingsForm.ollamaModels,
              ollamaTesting: settingsForm.ollamaTesting,
              patchForm: settingsForm.patchForm,
              setProviderKeyDrafts: settingsForm.setProviderKeyDrafts,
              setProviderKeyMessage: settingsForm.setProviderKeyMessage,
              setBackendTimeouts: settingsForm.setBackendTimeouts,
              setBackendRetrieval: settingsForm.setBackendRetrieval,
              setOllamaStatus: settingsForm.setOllamaStatus,
              setOllamaModels: settingsForm.setOllamaModels,
              setOllamaTesting: settingsForm.setOllamaTesting,
              onSwitchLlmProvider: stream.switchLlmProvider,
              onSaveKey: settingsForm.onSaveKey,
              onClearKey: settingsForm.onClearKey,
              onSaveProviderKey: settingsForm.onSaveProviderKey,
              onClearProviderKey: settingsForm.onClearProviderKey,
            }}
            diagnosticsProps={{
              inTauri,
              form: settingsForm.form,
              credMeta: settingsForm.credMeta,
              providerCredMeta: settingsForm.providerCredMeta,
              sttStatus: settingsForm.sttStatus,
              audioPrep: audio.audioPrep,
              setupItems: settingsForm.setupItems,
              shortcutHint,
              pipelineDiag: audio.pipelineDiag,
              sttDiag: settingsForm.sttDiag,
              listening: audio.listening,
              testingMic: audio.testingMic,
              testingSys: audio.testingSys,
              micReading: audio.micReading,
              micTestStatus: audio.micTestStatus,
              onToggleMicTest: audio.toggleMicTest,
              onRunSetupAgain: () => {
                settingsForm.patchSettings({ onboardingCompleted: false });
                void closeSettings(false);
              },
              patchForm: settingsForm.patchForm,
              setAudioDevices: audio.setAudioDevices,
              setPipelineDiag: audio.setPipelineDiag,
              refreshSetup: settingsForm.refreshSetup,
            }}
          />
        )}
      </div>

      {!panelOpen && (
        <FooterBar
          listening={audio.listening}
          finalizing={audio.finalizing}
          starting={audio.starting}
          draft={stream.draft}
          settings={settingsForm.settings}
          draftInputRef={stream.draftInputRef}
          onToggleListen={() => void audio.toggleListen()}
          onClearSession={stream.clearSession}
          onDraftChange={stream.setDraft}
          onManualSubmit={stream.onManualSubmit}
          onAskDetailed={stream.onAskDetailed}
          onScrollAnswer={stream.scrollAnswer}
          onOpacityInput={settingsForm.onOpacityInput}
          onToggleShortcutBar={(visible) =>
            settingsForm.patchSettings({ showShortcutBar: visible })
          }
        />
      )}
      <OnboardingModal
        open={!settingsForm.settings.onboardingCompleted && appPage === "assistant"}
        inTauri={inTauri}
        listening={audio.listening}
        testingMic={audio.testingMic}
        testingSys={audio.testingSys}
        micReading={audio.micReading}
        micTestStatus={audio.micTestStatus}
        credMeta={settingsForm.credMeta}
        providerCredMeta={settingsForm.providerCredMeta}
        providerKeyDrafts={settingsForm.providerKeyDrafts}
        providerKeyMessage={settingsForm.providerKeyMessage}
        onToggleMicTest={audio.toggleMicTest}
        onChangeKeyDraft={(id, val) => {
          settingsForm.setProviderKeyDrafts((c) => ({ ...c, [id]: val }));
          settingsForm.setProviderKeyMessage("");
        }}
        onSaveProviderKey={settingsForm.onSaveProviderKey}
        onSaveOpenRouterKey={settingsForm.onSaveKey}
        onSelectLocalOllama={() => {
          stream.switchLlmProvider("ollama");
          settingsForm.setProviderKeyMessage("Local Ollama selected.");
        }}
        onAskSample={(q) => void stream.runPipeline(q)}
        onComplete={() => settingsForm.patchSettings({ onboardingCompleted: true })}
      />
    </div>
  );
}
