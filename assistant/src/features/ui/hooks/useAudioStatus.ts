import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { getAudioPrep, retryAudioPrep, subscribeAudioPrep, type AudioPrepSnapshot } from "../../audio/audioPrep";
import {
  classifyMicError,
  createLevelPump,
  levelToPercent,
  SPEECH_LEVEL_THRESHOLD_PERCENT,
  startMicLevelTest,
  startSystemLevelTest,
  type LevelReading,
  type MicTestHandle,
  type SysTestHandle,
} from "../../audio/levels";
import type { MicTestStatus } from "../settings/MicTestControl";
import { MultiSourceSttProvider } from "../../audio/multiSourceProvider";
import type { AudioDeviceInfo } from "../../audio/types";
import { beginListenCycle, endListenCycleFromMarks, summarizePipelineMarks } from "../../metrics/pipelineMarks";
import { activeQuestionLatency } from "../../metrics/questionLatency";
import { nowMs } from "../../metrics/timing";
import {
  applyBeginListen,
  applyFinalizing,
  applyFinalUtterance,
  applyPartial,
  combineFinalizedUtterances,
  combineUtteranceParts,
  type SessionState,
} from "../../session/lifecycle";
import { cleanQuestionTranscript } from "../../session/questionDetector";
import { createTranscriptionProvider, type TranscriptionProvider, type TranscriptionStatus } from "../../transcription";
import type { OverlaySettings } from "../../../types";

export interface UseAudioStatusOptions {
  settings: OverlaySettings;
  settingsRef: React.RefObject<OverlaySettings>;
  form: OverlaySettings;
  sessionRef: React.RefObject<SessionState>;
  setSession: Dispatch<SetStateAction<SessionState>>;
  setDraft: (value: string) => void;
  setSttStatus: (status: TranscriptionStatus | null) => void;
  setApplyMsg: (msg: { ok: boolean; text: string } | null) => void;
  debounceRef: React.RefObject<number | null>;
  speechMarkRef: React.RefObject<number | null>;
  utterancePartsRef: React.RefObject<string[]>;
  suppressAutoSubmitRef: React.RefObject<boolean>;
  scheduleSubmit: (utterance: string) => void;
  tryAutoSubmit: (utterance: string, speechFinalizeMs?: number) => boolean;
}

export function useAudioStatus({
  settings,
  settingsRef,
  form,
  sessionRef,
  setSession,
  setDraft,
  setSttStatus,
  setApplyMsg,
  debounceRef,
  speechMarkRef,
  utterancePartsRef,
  suppressAutoSubmitRef,
  scheduleSubmit,
  tryAutoSubmit,
}: UseAudioStatusOptions) {
  const [listening, setListening] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [audioPrep, setAudioPrep] = useState<AudioPrepSnapshot>(() => getAudioPrep());
  const [audioDevices, setAudioDevices] = useState<AudioDeviceInfo[]>([]);
  const [pipelineDiag, setPipelineDiag] = useState("");
  const [testingMic, setTestingMic] = useState(false);
  const [testingSys, setTestingSys] = useState(false);
  const [micTestStatus, setMicTestStatus] = useState<MicTestStatus>({
    state: "idle",
    message: "",
    peakPercent: 0,
  });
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

  const speechRef = useRef<TranscriptionProvider | null>(null);
  const providerKeyRef = useRef("");
  const micTestRef = useRef<MicTestHandle | null>(null);
  const sysTestRef = useRef<SysTestHandle | null>(null);
  const micPumpRef = useRef(createLevelPump(setMicReading));
  const sysPumpRef = useRef(createLevelPump(setSysReading));
  const micPeakRef = useRef(0);
  const listeningRef = useRef(false);
  const toggleListenRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    return subscribeAudioPrep(setAudioPrep);
  }, []);

  useEffect(() => {
    void retryAudioPrep({
      localSttUrl: settings.localSttUrl,
      audioInputMode: settings.audioInputMode,
      warmupModel: true,
    }).then((snap) => setAudioDevices(snap.devices));
  }, [settings.localSttUrl, settings.audioInputMode]);

  useEffect(() => {
    const micPump = micPumpRef.current;
    const sysPump = sysPumpRef.current;
    return () => {
      void micTestRef.current?.stop();
      void sysTestRef.current?.stop();
      micPump.stop();
      sysPump.stop();
    };
  }, []);

  useEffect(() => {
    return () => {
      void speechRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    listeningRef.current = listening;
  }, [listening]);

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

  const toggleMicTest = useCallback(() => {
    void (async () => {
      if (testingMic) {
        await micTestRef.current?.stop();
        micTestRef.current = null;
        setTestingMic(false);
        micPumpRef.current.stop();
        const peak = Math.round(micPeakRef.current);
        if (peak >= SPEECH_LEVEL_THRESHOLD_PERCENT) {
          setMicTestStatus({
            state: "pass",
            message: `Microphone detected speech (peak ${peak}%).`,
            peakPercent: peak,
          });
        } else if (peak === 0) {
          setMicTestStatus({
            state: "fail",
            message:
              "No signal detected — check that your microphone is connected, unmuted, and selected as default input.",
            peakPercent: 0,
          });
        } else {
          setMicTestStatus({
            state: "fail",
            message: `Very low signal (peak ${peak}%) — move closer to the mic or raise input volume.`,
            peakPercent: peak,
          });
        }
        return;
      }
      try {
        micPeakRef.current = 0;
        setTestingMic(true);
        setMicTestStatus({
          state: "testing",
          message: "Speak normally to test your microphone…",
          peakPercent: 0,
        });
        micTestRef.current = await startMicLevelTest((r) => {
          micPumpRef.current.push(r);
          if (r.percent > micPeakRef.current) {
            micPeakRef.current = r.percent;
            if (r.percent >= SPEECH_LEVEL_THRESHOLD_PERCENT) {
              const peak = Math.round(r.percent);
              setMicTestStatus({
                state: "pass",
                message: `Microphone detected speech (peak ${peak}%).`,
                peakPercent: peak,
              });
            }
          }
        });
      } catch (err) {
        setTestingMic(false);
        const detail = classifyMicError(err);
        setMicReading({
          rms: 0,
          peak: 0,
          percent: 0,
          available: false,
        });
        setMicTestStatus({
          state: "fail",
          message: detail,
          peakPercent: 0,
        });
        setApplyMsg({
          ok: false,
          text: detail,
        });
      }
    })();
  }, [testingMic, setApplyMsg]);

  const toggleSysTest = useCallback(() => {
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
  }, [testingSys, form.playbackDeviceId, setApplyMsg]);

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
        const tStt = nowMs();
        const fromProvider = provider ? await provider.finalizeStop() : "";
        const sttFinalizeMs = nowMs() - tStt;
        speechRef.current = null;
        const live = sessionRef.current.livePartial;
        const combined = cleanQuestionTranscript(
          combineFinalizedUtterances(
            utterancePartsRef.current,
            fromProvider,
            live
          )
        );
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

        setSession((s) => applyFinalUtterance(s, combined));
        setDraft(combined);
        // Mic stop: gate by questionTriggerMode (manual → draft only)
        if (!tryAutoSubmit(combined, sttFinalizeMs)) {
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
    activeQuestionLatency.resetListen();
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
          if (text.trim() && debounceRef.current) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
          }
          setSession((s) => applyPartial(s, text));
        });
        provider.onFinal((utterance) => {
          const cleaned = cleanQuestionTranscript(utterance);
          if (!cleaned) return;
          utterancePartsRef.current.push(cleaned);
          const joined = cleanQuestionTranscript(
            combineUtteranceParts(utterancePartsRef.current)
          );
          speechMarkRef.current = nowMs();
          setSession((s) => applyFinalUtterance(s, cleaned));
          setDraft(joined);
          if (settingsRef.current.autoSubmitOnSilence) {
            scheduleSubmit(joined);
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
    scheduleSubmit,
    tryAutoSubmit,
    settings.audioInputMode,
    settings.autoSubmitOnSilence,
    settings.localSttUrl,
    settings.playbackDeviceId,
    settings.sttProvider,
    settingsRef,
    sessionRef,
    setSession,
    setDraft,
    setSttStatus,
    debounceRef,
    speechMarkRef,
    utterancePartsRef,
    suppressAutoSubmitRef,
  ]);

  useEffect(() => {
    toggleListenRef.current = toggleListen;
  }, [toggleListen]);

  return {
    listening,
    finalizing,
    starting,
    listeningRef,
    toggleListenRef,
    audioPrep,
    prepBadge,
    audioDevices,
    setAudioDevices,
    pipelineDiag,
    setPipelineDiag,
    testingMic,
    testingSys,
    micTestStatus,
    micReading,
    sysReading,
    stopLevelTests,
    toggleMicTest,
    toggleSysTest,
    toggleListen,
  };
}
