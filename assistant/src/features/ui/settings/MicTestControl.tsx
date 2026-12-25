import type { LevelReading } from "../../audio/levels";

export interface MicTestStatus {
  state: "idle" | "testing" | "pass" | "fail";
  message: string;
  peakPercent: number;
}

export interface MicTestControlProps {
  listening: boolean;
  testingMic: boolean;
  testingSys: boolean;
  micReading: LevelReading;
  micTestStatus: MicTestStatus;
  buttonLabel?: string;
  onToggleMicTest: () => void;
}

export function MicTestControl({
  listening,
  testingMic,
  testingSys,
  micReading,
  micTestStatus,
  buttonLabel = "Test microphone",
  onToggleMicTest,
}: MicTestControlProps) {
  return (
    <div className="level-block">
      <div className="level-label-row">
        <span>Mic {Math.round(micReading.percent)}%</span>
        <button
          type="button"
          disabled={listening || testingSys}
          aria-pressed={testingMic}
          onClick={onToggleMicTest}
        >
          {testingMic ? "Stop test" : buttonLabel}
        </button>
      </div>
      <div
        className={`level-bar${micReading.available ? "" : " unavailable"}`}
        role="meter"
        aria-label="Microphone input level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(micReading.percent)}
        title={
          micReading.available
            ? `rms ${micReading.rms.toFixed(4)}`
            : "unavailable"
        }
      >
        <span style={{ width: `${micReading.percent}%` }} />
      </div>
      {micTestStatus.state !== "idle" && micTestStatus.message && (
        <p
          className={`hint mic-test-status ${micTestStatus.state}`}
          role="status"
          aria-live="polite"
        >
          {micTestStatus.state === "pass"
            ? "PASS: "
            : micTestStatus.state === "fail"
              ? "FAIL: "
              : ""}
          {micTestStatus.message}
        </p>
      )}
    </div>
  );
}
