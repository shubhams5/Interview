/** Rolling STT stage timings for Settings > Diagnostics. */

export interface SttStageTiming {
  stage: string;
  ms: number;
  at: number;
  detail?: string;
}

const MAX = 40;
const log: SttStageTiming[] = [];

export function recordSttTiming(stage: string, ms: number, detail?: string): void {
  log.push({ stage, ms, at: Date.now(), detail });
  if (log.length > MAX) log.splice(0, log.length - MAX);
}

export function getSttTimings(): SttStageTiming[] {
  return [...log];
}

export function clearSttTimings(): void {
  log.length = 0;
}

export function summarizeSttTimings(): string {
  if (!log.length) return "No STT timings yet.";
  const byStage = new Map<string, number[]>();
  for (const t of log) {
    const arr = byStage.get(t.stage) || [];
    arr.push(t.ms);
    byStage.set(t.stage, arr);
  }
  return [...byStage.entries()]
    .map(([stage, vals]) => {
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const last = vals[vals.length - 1];
      return `${stage}: last ${Math.round(last)}ms · avg ${Math.round(avg)}ms (n=${vals.length})`;
    })
    .join("\n");
}
