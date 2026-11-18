export type AudioInputMode = "microphone" | "system" | "both";

export type AudioSourceId = "mic" | "system";

export interface AudioDeviceInfo {
  id: string;
  name: string;
  kind: "input" | "output" | string;
  is_default: boolean;
}

export interface SystemCaptureStatus {
  running: boolean;
  device_name: string | null;
  source_sample_rate: number | null;
  source_channels: number | null;
  level_rms: number;
}

export interface SystemAudioChunk {
  source: string;
  sample_rate: number;
  samples: number[];
  rms: number;
  device_name: string;
}

export interface SourcedTranscript {
  source: AudioSourceId;
  text: string;
}
