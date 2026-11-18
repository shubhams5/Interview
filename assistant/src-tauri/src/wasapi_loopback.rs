//! Windows WASAPI loopback capture via cpal.
//!
//! Microsoft: Loopback Recording
//! https://learn.microsoft.com/en-us/windows/win32/coreaudio/loopback-recording
//!
//! cpal WASAPI host sets `AUDCLNT_STREAMFLAGS_LOOPBACK` when an *input* stream
//! is opened on a *render* (playback) device. That is system audio, not mic.
//!
//! Output to STT: mono f32 @ 16_000 Hz.

#![cfg(windows)]

use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{Sample, SampleFormat, StreamConfig};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

pub const TARGET_SR: u32 = 16_000;
pub const AUDIO_EVENT: &str = "assistant-system-audio";

#[derive(Debug, Clone, Serialize)]
pub struct AudioDeviceInfo {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub is_default: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct SystemAudioChunk {
    pub source: String,
    pub sample_rate: u32,
    pub samples: Vec<f32>,
    pub rms: f32,
    pub device_name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct SystemCaptureStatus {
    pub running: bool,
    pub device_name: Option<String>,
    pub source_sample_rate: Option<u32>,
    pub source_channels: Option<u16>,
    pub level_rms: f32,
}

pub struct LoopbackManager {
    running: AtomicBool,
    buffer: Arc<Mutex<Vec<f32>>>,
    level_bits: Arc<AtomicU32>,
    device_name: Mutex<Option<String>>,
    source_sr: AtomicU32,
    source_ch: AtomicU32,
    stream: Mutex<Option<cpal::Stream>>,
    emit_stop: Arc<AtomicBool>,
}

impl Default for LoopbackManager {
    fn default() -> Self {
        Self {
            running: AtomicBool::new(false),
            buffer: Arc::new(Mutex::new(Vec::with_capacity(TARGET_SR as usize))),
            level_bits: Arc::new(AtomicU32::new(0)),
            device_name: Mutex::new(None),
            source_sr: AtomicU32::new(0),
            source_ch: AtomicU32::new(0),
            stream: Mutex::new(None),
            emit_stop: Arc::new(AtomicBool::new(true)),
        }
    }
}

impl LoopbackManager {
    pub fn stop(&self) {
        self.running.store(false, Ordering::SeqCst);
        self.emit_stop.store(true, Ordering::SeqCst);
        if let Ok(mut slot) = self.stream.lock() {
            *slot = None;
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

fn find_output_device(device_id: Option<&str>) -> Result<cpal::Device, String> {
    let host = cpal::default_host();
    let default = host
        .default_output_device()
        .ok_or_else(|| "No default playback device (WASAPI render endpoint)".to_string())?;

    if let Some(id) = device_id {
        if id.is_empty() || id == "default" {
            return Ok(default);
        }
        for d in host
            .output_devices()
            .map_err(|e| format!("output_devices: {e}"))?
        {
            let name = d.name().unwrap_or_default();
            if name == id || format!("out:{name}") == id {
                return Ok(d);
            }
        }
        return Err(format!("Playback device not found: {id}"));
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

pub fn list_devices() -> Result<Vec<AudioDeviceInfo>, String> {
    let host = cpal::default_host();
    let mut out = Vec::new();
    let default_in = host.default_input_device().and_then(|d| d.name().ok());
    let default_out = host.default_output_device().and_then(|d| d.name().ok());

    if let Ok(devices) = host.input_devices() {
        for d in devices {
            let name = d.name().unwrap_or_else(|_| "Unknown input".into());
            let is_default = default_in.as_ref() == Some(&name);
            out.push(AudioDeviceInfo {
                id: format!("in:{name}"),
                name,
                kind: "input".into(),
                is_default,
            });
        }
    }
    if let Ok(devices) = host.output_devices() {
        for d in devices {
            let name = d.name().unwrap_or_else(|_| "Unknown output".into());
            let is_default = default_out.as_ref() == Some(&name);
            out.push(AudioDeviceInfo {
                id: format!("out:{name}"),
                name,
                kind: "output".into(),
                is_default,
            });
        }
    }
    Ok(out)
}

pub fn start_capture(
    app: AppHandle,
    state: &LoopbackManager,
    device_id: Option<String>,
) -> Result<SystemCaptureStatus, String> {
    state.stop();

    let device = find_output_device(device_id.as_deref())?;
    let device_name = device.name().unwrap_or_else(|_| "Playback device".into());
    let config = device
        .default_output_config()
        .map_err(|e| format!("default_output_config (render endpoint): {e}"))?;

    let sample_format = config.sample_format();
    let channels = config.channels() as usize;
    let sample_rate = config.sample_rate().0;
    let stream_config = StreamConfig {
        channels: config.channels(),
        sample_rate: config.sample_rate(),
        buffer_size: cpal::BufferSize::Default,
    };

    let buf = state.buffer.clone();
    let level = state.level_bits.clone();
    let err_fn = |e| eprintln!("[wasapi-loopback] stream error: {e}");

    let stream = match sample_format {
        SampleFormat::F32 => {
            let buf = buf.clone();
            let level = level.clone();
            device
                .build_input_stream(
                    &stream_config,
                    move |data: &[f32], _| {
                        let mono = to_mono_16k(data, channels, sample_rate);
                        push_samples(&buf, &level, &mono);
                    },
                    err_fn,
                    None,
                )
                .map_err(|e| format!("build_input_stream f32 loopback: {e}"))?
        }
        SampleFormat::I16 => {
            let buf = buf.clone();
            let level = level.clone();
            device
                .build_input_stream(
                    &stream_config,
                    move |data: &[i16], _| {
                        let f: Vec<f32> = data.iter().map(|s| (*s).to_sample::<f32>()).collect();
                        let mono = to_mono_16k(&f, channels, sample_rate);
                        push_samples(&buf, &level, &mono);
                    },
                    err_fn,
                    None,
                )
                .map_err(|e| format!("build_input_stream i16 loopback: {e}"))?
        }
        SampleFormat::U16 => {
            let buf = buf.clone();
            let level = level.clone();
            device
                .build_input_stream(
                    &stream_config,
                    move |data: &[u16], _| {
                        let f: Vec<f32> = data.iter().map(|s| (*s).to_sample::<f32>()).collect();
                        let mono = to_mono_16k(&f, channels, sample_rate);
                        push_samples(&buf, &level, &mono);
                    },
                    err_fn,
                    None,
                )
                .map_err(|e| format!("build_input_stream u16 loopback: {e}"))?
        }
        other => {
            return Err(format!(
                "Unsupported loopback sample format: {other:?}. Need f32/i16/u16."
            ));
        }
    };

    stream
        .play()
        .map_err(|e| format!("loopback stream play: {e}"))?;

    *state.stream.lock().map_err(|e| e.to_string())? = Some(stream);
    *state.device_name.lock().map_err(|e| e.to_string())? = Some(device_name.clone());
    state.source_sr.store(sample_rate, Ordering::SeqCst);
    state.source_ch.store(channels as u32, Ordering::SeqCst);
    state.running.store(true, Ordering::SeqCst);
    state.emit_stop.store(false, Ordering::SeqCst);

    let buf = state.buffer.clone();
    let stop = state.emit_stop.clone();
    let name_for_emit = device_name.clone();
    let app2 = app;
    std::thread::spawn(move || {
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
            let payload = SystemAudioChunk {
                source: "system".into(),
                sample_rate: TARGET_SR,
                samples: chunk,
                rms: r,
                device_name: name_for_emit.clone(),
            };
            let _ = app2.emit(AUDIO_EVENT, payload);
        }
    });

    Ok(SystemCaptureStatus {
        running: true,
        device_name: Some(device_name),
        source_sample_rate: Some(sample_rate),
        source_channels: Some(channels as u16),
        level_rms: 0.0,
    })
}

pub fn status(state: &LoopbackManager) -> SystemCaptureStatus {
    SystemCaptureStatus {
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
pub fn list_audio_devices() -> Result<Vec<AudioDeviceInfo>, String> {
    list_devices()
}

#[tauri::command]
pub fn start_system_capture(
    app: AppHandle,
    state: State<'_, LoopbackManager>,
    device_id: Option<String>,
) -> Result<SystemCaptureStatus, String> {
    start_capture(app, &state, device_id)
}

#[tauri::command]
pub fn stop_system_capture(state: State<'_, LoopbackManager>) -> Result<(), String> {
    state.stop();
    Ok(())
}

#[tauri::command]
pub fn system_capture_status(state: State<'_, LoopbackManager>) -> SystemCaptureStatus {
    status(&state)
}
