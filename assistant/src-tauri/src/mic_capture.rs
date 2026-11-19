//! Microphone capture via cpal (input device).
//! Output to STT: mono f32 @ 16_000 Hz — same as WASAPI loopback path.
//!
//! `cpal::Stream` is !Send — owned on a dedicated capture thread.

#![cfg(windows)]

use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Duration;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{Sample, SampleFormat, StreamConfig};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

pub const TARGET_SR: u32 = 16_000;
pub const MIC_AUDIO_EVENT: &str = "assistant-mic-audio";

#[derive(Debug, Clone, Serialize)]
pub struct MicAudioChunk {
    pub source: String,
    pub sample_rate: u32,
    pub samples: Vec<f32>,
    pub rms: f32,
    pub device_name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct MicCaptureStatus {
    pub running: bool,
    pub device_name: Option<String>,
    pub source_sample_rate: Option<u32>,
    pub source_channels: Option<u16>,
    pub level_rms: f32,
}

pub struct MicManager {
    running: AtomicBool,
    buffer: Arc<Mutex<Vec<f32>>>,
    level_bits: Arc<AtomicU32>,
    device_name: Mutex<Option<String>>,
    source_sr: AtomicU32,
    source_ch: AtomicU32,
    emit_stop: Arc<AtomicBool>,
    worker: Mutex<Option<JoinHandle<()>>>,
}

impl Default for MicManager {
    fn default() -> Self {
        Self {
            running: AtomicBool::new(false),
            buffer: Arc::new(Mutex::new(Vec::with_capacity(TARGET_SR as usize))),
            level_bits: Arc::new(AtomicU32::new(0)),
            device_name: Mutex::new(None),
            source_sr: AtomicU32::new(0),
            source_ch: AtomicU32::new(0),
            emit_stop: Arc::new(AtomicBool::new(true)),
            worker: Mutex::new(None),
        }
    }
}

impl MicManager {
    pub fn stop(&self) {
        self.running.store(false, Ordering::SeqCst);
        self.emit_stop.store(true, Ordering::SeqCst);
        if let Ok(mut slot) = self.worker.lock() {
            if let Some(handle) = slot.take() {
                let _ = handle.join();
            }
        }
        if let Ok(mut name) = self.device_name.lock() {
            *name = None;
        }
        if let Ok(mut buf) = self.buffer.lock() {
            buf.clear();
        }
        self.level_bits.store(0, Ordering::SeqCst);
        self.source_sr.store(0, Ordering::SeqCst);
        self.source_ch.store(0, Ordering::SeqCst);
    }
}

fn find_input_device(device_id: Option<&str>) -> Result<cpal::Device, String> {
    let host = cpal::default_host();
    let default = host
        .default_input_device()
        .ok_or_else(|| "No default microphone (input device)".to_string())?;

    if let Some(id) = device_id {
        if id.is_empty() || id == "default" {
            return Ok(default);
        }
        for d in host
            .input_devices()
            .map_err(|e| format!("input_devices: {e}"))?
        {
            let name = d.name().unwrap_or_default();
            if name == id || format!("in:{name}") == id {
                return Ok(d);
            }
        }
        return Err(format!("Microphone not found: {id}"));
    }
    Ok(default)
}

fn rms(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    let sum: f32 = samples.iter().map(|s| s * s).sum();
    (sum / samples.len() as f32).sqrt()
}

fn to_mono_16k(interleaved: &[f32], channels: usize, from_sr: u32) -> Vec<f32> {
    if interleaved.is_empty() || channels == 0 {
        return Vec::new();
    }
    let frames = interleaved.len() / channels;
    let mut mono = Vec::with_capacity(frames);
    for i in 0..frames {
        let mut acc = 0.0f32;
        for c in 0..channels {
            acc += interleaved[i * channels + c];
        }
        mono.push(acc / channels as f32);
    }
    if from_sr == TARGET_SR || mono.len() < 2 {
        return mono;
    }
    let out_len = ((mono.len() as u64 * TARGET_SR as u64) / from_sr as u64).max(1) as usize;
    let mut out = vec![0.0f32; out_len];
    let ratio = (mono.len() - 1) as f32 / (out_len - 1).max(1) as f32;
    for i in 0..out_len {
        let src = i as f32 * ratio;
        let i0 = src.floor() as usize;
        let i1 = (i0 + 1).min(mono.len() - 1);
        let t = src - i0 as f32;
        out[i] = mono[i0] * (1.0 - t) + mono[i1] * t;
    }
    out
}

fn push_samples(buf: &Arc<Mutex<Vec<f32>>>, level: &AtomicU32, samples: &[f32]) {
    if samples.is_empty() {
        return;
    }
    level.store(rms(samples).to_bits(), Ordering::Relaxed);
    if let Ok(mut b) = buf.lock() {
        b.extend_from_slice(samples);
        let max = TARGET_SR as usize * 3;
        if b.len() > max {
            let drain = b.len() - max;
            b.drain(0..drain);
        }
    }
}

fn build_mic_stream(
    device: &cpal::Device,
    stream_config: &StreamConfig,
    sample_format: SampleFormat,
    channels: usize,
    sample_rate: u32,
    buf: Arc<Mutex<Vec<f32>>>,
    level: Arc<AtomicU32>,
) -> Result<cpal::Stream, String> {
    let err_fn = |e| eprintln!("[cpal-mic] stream error: {e}");
    match sample_format {
        SampleFormat::F32 => device
            .build_input_stream(
                stream_config,
                move |data: &[f32], _| {
                    let mono = to_mono_16k(data, channels, sample_rate);
                    push_samples(&buf, &level, &mono);
                },
                err_fn,
                None,
            )
            .map_err(|e| format!("build_input_stream f32 mic: {e}")),
        SampleFormat::I16 => device
            .build_input_stream(
                stream_config,
                move |data: &[i16], _| {
                    let f: Vec<f32> = data.iter().map(|s| (*s).to_sample::<f32>()).collect();
                    let mono = to_mono_16k(&f, channels, sample_rate);
                    push_samples(&buf, &level, &mono);
                },
                err_fn,
                None,
            )
            .map_err(|e| format!("build_input_stream i16 mic: {e}")),
        SampleFormat::U16 => device
            .build_input_stream(
                stream_config,
                move |data: &[u16], _| {
                    let f: Vec<f32> = data.iter().map(|s| (*s).to_sample::<f32>()).collect();
                    let mono = to_mono_16k(&f, channels, sample_rate);
                    push_samples(&buf, &level, &mono);
                },
                err_fn,
                None,
            )
            .map_err(|e| format!("build_input_stream u16 mic: {e}")),
        other => Err(format!(
            "Unsupported mic sample format: {other:?}. Need f32/i16/u16."
        )),
    }
}

pub fn start_capture(
    app: AppHandle,
    state: &MicManager,
    device_id: Option<String>,
) -> Result<MicCaptureStatus, String> {
    state.stop();

    let (device_name, sample_format, channels, sample_rate, stream_config) = {
        let device = find_input_device(device_id.as_deref())?;
        let device_name = device.name().unwrap_or_else(|_| "Microphone".into());
        let config = device
            .default_input_config()
            .map_err(|e| format!("default_input_config: {e}"))?;
        let stream_config = StreamConfig {
            channels: config.channels(),
            sample_rate: config.sample_rate(),
            buffer_size: cpal::BufferSize::Default,
        };
        (
            device_name,
            config.sample_format(),
            config.channels() as usize,
            config.sample_rate().0,
            stream_config,
        )
    };

    let buf = state.buffer.clone();
    let level = state.level_bits.clone();
    let stop = state.emit_stop.clone();
    let name_for_emit = device_name.clone();
    let (ready_tx, ready_rx) = std::sync::mpsc::channel::<Result<(), String>>();

    stop.store(false, Ordering::SeqCst);
    let handle = std::thread::spawn(move || {
        let device = match find_input_device(device_id.as_deref()) {
            Ok(d) => d,
            Err(e) => {
                let _ = ready_tx.send(Err(e));
                return;
            }
        };
        let stream = match build_mic_stream(
            &device,
            &stream_config,
            sample_format,
            channels,
            sample_rate,
            buf.clone(),
            level,
        ) {
            Ok(s) => s,
            Err(e) => {
                let _ = ready_tx.send(Err(e));
                return;
            }
        };
        if let Err(e) = stream.play() {
            let _ = ready_tx.send(Err(format!("mic stream play: {e}")));
            return;
        }
        let _ = ready_tx.send(Ok(()));

        while !stop.load(Ordering::SeqCst) {
            std::thread::sleep(Duration::from_millis(100));
            let chunk: Vec<f32> = {
                let Ok(mut b) = buf.lock() else {
                    continue;
                };
                if b.is_empty() {
                    continue;
                }
                std::mem::take(&mut *b)
            };
            let r = rms(&chunk);
            let payload = MicAudioChunk {
                source: "mic".into(),
                sample_rate: TARGET_SR,
                samples: chunk,
                rms: r,
                device_name: name_for_emit.clone(),
            };
            let _ = app.emit(MIC_AUDIO_EVENT, payload);
        }
        drop(stream);
    });

    match ready_rx.recv_timeout(Duration::from_secs(5)) {
        Ok(Ok(())) => {}
        Ok(Err(e)) => {
            let _ = handle.join();
            return Err(e);
        }
        Err(_) => {
            state.emit_stop.store(true, Ordering::SeqCst);
            let _ = handle.join();
            return Err("Microphone capture start timed out".to_string());
        }
    }

    *state.worker.lock().map_err(|e| e.to_string())? = Some(handle);
    *state.device_name.lock().map_err(|e| e.to_string())? = Some(device_name.clone());
    state.source_sr.store(sample_rate, Ordering::SeqCst);
    state.source_ch.store(channels as u32, Ordering::SeqCst);
    state.running.store(true, Ordering::SeqCst);

    Ok(MicCaptureStatus {
        running: true,
        device_name: Some(device_name),
        source_sample_rate: Some(sample_rate),
        source_channels: Some(channels as u16),
        level_rms: 0.0,
    })
}

pub fn status(state: &MicManager) -> MicCaptureStatus {
    MicCaptureStatus {
        running: state.running.load(Ordering::SeqCst),
        device_name: state.device_name.lock().ok().and_then(|g| g.clone()),
        source_sample_rate: {
            let v = state.source_sr.load(Ordering::SeqCst);
            if v == 0 {
                None
            } else {
                Some(v)
            }
        },
        source_channels: {
            let v = state.source_ch.load(Ordering::SeqCst);
            if v == 0 {
                None
            } else {
                Some(v as u16)
            }
        },
        level_rms: f32::from_bits(state.level_bits.load(Ordering::Relaxed)),
    }
}

#[tauri::command]
pub fn start_mic_capture(
    app: AppHandle,
    state: State<'_, MicManager>,
    device_id: Option<String>,
) -> Result<MicCaptureStatus, String> {
    start_capture(app, &state, device_id)
}

#[tauri::command]
pub fn stop_mic_capture(state: State<'_, MicManager>) -> Result<(), String> {
    state.stop();
    Ok(())
}

#[tauri::command]
pub fn mic_capture_status(state: State<'_, MicManager>) -> MicCaptureStatus {
    status(&state)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mono_passthrough_at_16k() {
        let samples = vec![0.1f32, -0.2, 0.3];
        let out = to_mono_16k(&samples, 1, TARGET_SR);
        assert_eq!(out.len(), 3);
        assert!((out[0] - 0.1).abs() < 1e-6);
    }

    #[test]
    fn stereo_to_mono_averages() {
        // L=1, R=3 → mono 2; then same rate
        let interleaved = vec![1.0f32, 3.0, 0.0, 2.0];
        let out = to_mono_16k(&interleaved, 2, TARGET_SR);
        assert_eq!(out.len(), 2);
        assert!((out[0] - 2.0).abs() < 1e-6);
        assert!((out[1] - 1.0).abs() < 1e-6);
    }

    #[test]
    fn downsample_halves_length() {
        let samples: Vec<f32> = (0..8).map(|i| i as f32).collect();
        let out = to_mono_16k(&samples, 1, TARGET_SR * 2);
        assert_eq!(out.len(), 4);
    }
}
