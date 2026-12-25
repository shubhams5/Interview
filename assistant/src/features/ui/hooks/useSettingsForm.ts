import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadKbStore } from "../../kb/store";
import {
  clearOpenRouterKey,
  clearProviderKey,
  credentialStatus,
  providerCredentialStatus,
  saveOpenRouterKey,
  saveProviderKey,
  syncOpenRouterKeyToBackend,
  type CredentialSource,
  type ManagedProviderId,
} from "../../llm/credentials";
import { mark } from "../../metrics/pipelineMarks";
import {
  fetchBackendLlmProviders,
  fetchBackendRetrievalSettings,
  fetchBackendSttSettings,
  syncLlmSettingsToBackend,
  syncProviderTimeoutsToBackend,
  syncRetrievalSettingsToBackend,
  syncSttSettingsToBackend,
  type BackendLlmProviderSpec,
  type BackendRetrievalSettings,
  type BackendSttSettings,
} from "../../rag/localSidecar";
import { loadSettings, saveSettings } from "../../settings/storage";
import { collectSetupStatusAsync, type SetupItem } from "../../setup/status";
import { applyThemeToDom, watchSystemTheme } from "../../theme/theme";
import { resolveTranscriptionStatus, type TranscriptionStatus } from "../../transcription";
import { summarizeSttTimings } from "../../transcription/timings";
import { applyOverlayOpacity } from "../../window/opacity";
import { applyWindowLayout, applyWindowPosition, setGhostMode } from "../../window/overlay";
import type { OverlaySettings } from "../../../types";
import type { BackendTimeoutsMap } from "../settings/ProviderCards";
import { getDirtySettingsTabs, validateSettings } from "../settings/settingsValidation";
import type { SettingsTab } from "../Toolbar";

export interface UseSettingsFormOptions {
  inTauri: boolean;
  isSettingsOpen: boolean;
  onError: (message: string) => void;
}

export function useSettingsForm({
  inTauri,
  isSettingsOpen,
  onError,
}: UseSettingsFormOptions) {
  const [settings, setSettings] = useState<OverlaySettings>(() => loadSettings());
  const [draftSettings, setDraftSettings] = useState<OverlaySettings | null>(null);
  const [applyMsg, setApplyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [applying, setApplying] = useState(false);

  const [setupItems, setSetupItems] = useState<SetupItem[]>([]);
  const [sttStatus, setSttStatus] = useState<TranscriptionStatus | null>(null);
  const [sttDiag, setSttDiag] = useState("");
  const [credMeta, setCredMeta] = useState<CredentialSource | null>(null);
  const [providerCredMeta, setProviderCredMeta] = useState<
    Record<ManagedProviderId, CredentialSource | null>
  >({ groq: null, gemini: null });
  const [providerKeyDrafts, setProviderKeyDrafts] = useState<
    Record<ManagedProviderId | "openrouter", string>
  >({ groq: "", gemini: "", openrouter: "" });
  const [providerKeyMessage, setProviderKeyMessage] = useState("");

  const [ollamaStatus, setOllamaStatus] = useState<string>("");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaTesting, setOllamaTesting] = useState(false);

  const [backendStt, setBackendStt] = useState<BackendSttSettings | null>(null);
  const [effectiveBackendStt, setEffectiveBackendStt] = useState<BackendSttSettings | null>(null);
  const [backendRetrieval, setBackendRetrieval] = useState<BackendRetrievalSettings | null>(null);
  const [effectiveBackendRetrieval, setEffectiveBackendRetrieval] = useState<BackendRetrievalSettings | null>(null);
  const [backendTimeouts, setBackendTimeouts] = useState<BackendTimeoutsMap>({});
  const [effectiveBackendTimeouts, setEffectiveBackendTimeouts] = useState<BackendTimeoutsMap>({});
  const [backendSettingsLoaded, setBackendSettingsLoaded] = useState(false);

  const settingsRef = useRef(settings);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  /** Settings form binds to draft while open; else live settings */
  const form = draftSettings ?? settings;

  const dirtyTabs = useMemo(
    () =>
      isSettingsOpen && draftSettings
        ? getDirtySettingsTabs({
            live: settings,
            draft: draftSettings,
            backendSttLive: effectiveBackendStt,
            backendSttDraft: backendStt,
            backendRetLive: effectiveBackendRetrieval,
            backendRetDraft: backendRetrieval,
            backendToLive: effectiveBackendTimeouts,
            backendToDraft: backendTimeouts,
          })
        : new Set<SettingsTab>(),
    [
      isSettingsOpen,
      draftSettings,
      settings,
      effectiveBackendStt,
      backendStt,
      effectiveBackendRetrieval,
      backendRetrieval,
      effectiveBackendTimeouts,
      backendTimeouts,
    ]
  );

  const settingsErrors = useMemo(
    () =>
      isSettingsOpen
        ? validateSettings(form, backendStt, backendRetrieval, backendTimeouts)
        : {},
    [isSettingsOpen, form, backendStt, backendRetrieval, backendTimeouts]
  );
  const validationErrorCount = Object.keys(settingsErrors).length;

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeTheme = isSettingsOpen ? form.themePreference : settings.themePreference;

  useEffect(() => {
    applyThemeToDom(activeTheme);
    if (activeTheme !== "system") return;
    return watchSystemTheme(() => applyThemeToDom("system"));
  }, [activeTheme]);

  useEffect(() => {
    if (!inTauri) return;
    const onResize = () => {
      void applyWindowPosition(settings).catch(() => {});
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [inTauri, settings]);

  const patchSettings = (partial: Partial<OverlaySettings>) =>
    setSettings((s) => ({ ...s, ...partial }));

  const patchForm = (partial: Partial<OverlaySettings>) => {
    setDraftSettings((d) => ({ ...(d ?? settings), ...partial }));
  };

  const refreshBackendSettings = useCallback(async () => {
    try {
      const [sttCfg, retCfg, provList] = await Promise.all([
        fetchBackendSttSettings(),
        fetchBackendRetrievalSettings(),
        fetchBackendLlmProviders(),
      ]);
      setBackendStt(sttCfg);
      setEffectiveBackendStt(sttCfg);
      setBackendRetrieval(retCfg);
      setEffectiveBackendRetrieval(retCfg);
      if (provList) {
        const nextTo: BackendTimeoutsMap = {};
        for (const p of provList) {
          nextTo[p.id] = {
            first_token_timeout_s: p.first_token_timeout_s,
            total_timeout_s: p.total_timeout_s,
          };
        }
        setBackendTimeouts(nextTo);
        setEffectiveBackendTimeouts(nextTo);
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
          if (retRes) {
            setBackendRetrieval(retRes);
            setEffectiveBackendRetrieval(retRes);
          }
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
            setEffectiveBackendStt(sttRes);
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
                const updated = {
                  first_token_timeout_s: found.first_token_timeout_s,
                  total_timeout_s: found.total_timeout_s,
                };
                setBackendTimeouts((prev) => ({ ...prev, [pid]: updated }));
                setEffectiveBackendTimeouts((prev) => ({ ...prev, [pid]: updated }));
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
      onErrorRef.current(text);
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

  const onOpacityInput = (value: number) => {
    if (isSettingsOpen) {
      patchForm({ opacity: value });
      void applyOverlayOpacity(value).catch(() => {});
    } else {
      patchSettings({ opacity: value });
      void applyOverlayOpacity(value).catch(() => {});
    }
  };

  const revertPreview = useCallback(() => {
    applyThemeToDom(settings.themePreference);
    void applyOverlayOpacity(settings.opacity).catch(() => {});
    setBackendStt(effectiveBackendStt);
    setBackendRetrieval(effectiveBackendRetrieval);
    setBackendTimeouts(effectiveBackendTimeouts);
  }, [
    settings.themePreference,
    settings.opacity,
    effectiveBackendStt,
    effectiveBackendRetrieval,
    effectiveBackendTimeouts,
  ]);

  const toggleGhostMode = async () => {
    const next = !(isSettingsOpen ? form.ghostMode : settings.ghostMode);
    patchSettings({ ghostMode: next });
    if (draftSettings) {
      setDraftSettings((d) => (d ? { ...d, ghostMode: next } : d));
    }
    try {
      await setGhostMode(next);
    } catch (err) {
      onErrorRef.current(err instanceof Error ? err.message : String(err));
    }
  };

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

  return {
    settings,
    setSettings,
    settingsRef,
    draftSettings,
    setDraftSettings,
    form,
    dirtyTabs,
    settingsErrors,
    validationErrorCount,
    applyMsg,
    setApplyMsg,
    applying,
    setupItems,
    sttStatus,
    setSttStatus,
    sttDiag,
    credMeta,
    providerCredMeta,
    providerKeyDrafts,
    setProviderKeyDrafts,
    providerKeyMessage,
    setProviderKeyMessage,
    ollamaStatus,
    setOllamaStatus,
    ollamaModels,
    setOllamaModels,
    ollamaTesting,
    setOllamaTesting,
    backendStt,
    setBackendStt,
    effectiveBackendStt,
    backendRetrieval,
    setBackendRetrieval,
    effectiveBackendRetrieval,
    backendTimeouts,
    setBackendTimeouts,
    effectiveBackendTimeouts,
    revertPreview,
    refreshSetup,
    refreshBackendSettings,
    patchSettings,
    patchForm,
    applySettings,
    onOpacityInput,
    toggleGhostMode,
    onSaveKey,
    onClearKey,
    onSaveProviderKey,
    onClearProviderKey,
  };
}
