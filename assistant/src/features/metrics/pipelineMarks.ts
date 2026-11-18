/**
 * Named pipeline marks (performance.now()) for Settings → Diagnostics.
 * Durations stored independently per listen cycle.
 */

export type PipelineMark =
  | "app_start"
  | "audio_initialization_started"
  | "audio_initialization_completed"
  | "device_enumeration_started"
  | "device_enumeration_completed"
  | "microphone_preparation_started"
  | "microphone_preparation_completed"
  | "system_audio_preparation_started"
  | "system_audio_preparation_completed"
  | "stt_health_check_started"
  | "stt_health_check_completed"
  | "stt_model_ready"
  | "mic_button_clicked"
  | "capture_activation_started"
  | "audio_capture_started"
  | "first_audio_sample_received"
  | "first_non_silent_audio_received"
  | "first_audio_chunk_ready"
  | "first_audio_post_started"
  | "first_audio_post_completed"
  | "first_transcript_received";

export interface MarkSample {
  name: PipelineMark | string;
  at: number;
  detail?: string;
}

export interface CycleStats {
  clickToCaptureMs?: number;
  clickToFirstSampleMs?: number;
  clickToFirstPostMs?: number;
  clickToFirstTranscriptMs?: number;
  prepTotalMs?: number;
}

const marks: MarkSample[] = [];
const cycles: CycleStats[] = [];
let cycleStart: number | null = null;
const onceThisCycle = new Set<string>();

export function mark(name: PipelineMark | string, detail?: string): number {
  const at = performance.now();
  marks.push({ name, at, detail });
  if (marks.length > 200) marks.splice(0, marks.length - 200);
  return at;
}

export function markOnce(name: PipelineMark | string, detail?: string): number | null {
  if (onceThisCycle.has(name)) return null;
  onceThisCycle.add(name);
  return mark(name, detail);
}

export function beginListenCycle(): void {
  onceThisCycle.clear();
  cycleStart = performance.now();
  mark("mic_button_clicked");
}

export function endListenCycleFromMarks(): CycleStats {
  const click = lastAt("mic_button_clicked") ?? cycleStart;
  const stats: CycleStats = {};
  if (click == null) return stats;
  const capture = lastAt("audio_capture_started");
  const sample = lastAt("first_audio_sample_received");
  const post = lastAt("first_audio_post_completed");
  const transcript = lastAt("first_transcript_received");
  const prepStart = lastAt("audio_initialization_started");
  const prepEnd = lastAt("audio_initialization_completed");
  if (capture != null) stats.clickToCaptureMs = capture - click;
  if (sample != null) stats.clickToFirstSampleMs = sample - click;
  if (post != null) stats.clickToFirstPostMs = post - click;
  if (transcript != null) stats.clickToFirstTranscriptMs = transcript - click;
  if (prepStart != null && prepEnd != null) stats.prepTotalMs = prepEnd - prepStart;
  cycles.push(stats);
  if (cycles.length > 30) cycles.splice(0, cycles.length - 30);
  return stats;
}

export function lastAt(name: string): number | undefined {
  for (let i = marks.length - 1; i >= 0; i -= 1) {
    if (marks[i].name === name) return marks[i].at;
  }
  return undefined;
}

export function getMarks(): MarkSample[] {
  return [...marks];
}

export function getCycles(): CycleStats[] {
  return [...cycles];
}

function pct(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

export function summarizePipelineMarks(): string {
  const lines: string[] = [];
  if (cycles.length) {
    const keys: (keyof CycleStats)[] = [
      "clickToCaptureMs",
      "clickToFirstSampleMs",
      "clickToFirstPostMs",
      "clickToFirstTranscriptMs",
    ];
    for (const k of keys) {
      const vals = cycles.map((c) => c[k]).filter((v): v is number => typeof v === "number");
      if (!vals.length) continue;
      const sorted = [...vals].sort((a, b) => a - b);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const mid = sorted[Math.floor(sorted.length / 2)];
      lines.push(
        `${k}: n=${vals.length} avg ${Math.round(avg)}ms · med ${Math.round(mid)}ms · p95 ${Math.round(pct(sorted, 95))}ms`
      );
    }
  }
  const recent = marks.slice(-24);
  if (recent.length) {
    lines.push("--- recent marks ---");
    const t0 = recent[0].at;
    for (const m of recent) {
      lines.push(`+${Math.round(m.at - t0)}ms ${m.name}${m.detail ? ` (${m.detail})` : ""}`);
    }
  }
  return lines.join("\n") || "No pipeline marks yet. Start mic once.";
}
