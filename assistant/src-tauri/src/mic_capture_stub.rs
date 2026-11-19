//! Non-Windows stub — CPAL mic capture unavailable.

#![cfg(not(windows))]

use serde::Serialize;
use tauri::{AppHandle, State};

#[derive(Debug, Clone, Serialize)]
pub struct MicCaptureStatus {
    pub running: bool,
    pub device_name: Option<String>,
    pub source_sample_rate: Option<u32>,
    pub source_channels: Option<u16>,
    pub level_rms: f32,
}

#[derive(Default)]
pub struct MicManager;

impl MicManager {
    pub fn stop(&self) {}
}

#[tauri::command]
pub fn start_mic_capture(
    _app: AppHandle,
    _state: State<'_, MicManager>,
    _device_id: Option<String>,
) -> Result<MicCaptureStatus, String> {
    Err("Native microphone capture is Windows-only (cpal). Use browser getUserMedia.".into())
}

#[tauri::command]
pub fn stop_mic_capture(_state: State<'_, MicManager>) -> Result<(), String> {
    Ok(())
}

#[tauri::command]
pub fn mic_capture_status(_state: State<'_, MicManager>) -> MicCaptureStatus {
    MicCaptureStatus {
        running: false,
        device_name: None,
        source_sample_rate: None,
        source_channels: None,
        level_rms: 0.0,
    }
}
