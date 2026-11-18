//! Non-Windows stub — system audio capture unavailable.

#![cfg(not(windows))]

use serde::Serialize;
use tauri::{AppHandle, State};

#[derive(Debug, Clone, Serialize)]
pub struct AudioDeviceInfo {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub is_default: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct SystemCaptureStatus {
    pub running: bool,
    pub device_name: Option<String>,
    pub source_sample_rate: Option<u32>,
    pub source_channels: Option<u16>,
    pub level_rms: f32,
}

#[derive(Default)]
pub struct LoopbackManager;

impl LoopbackManager {
    pub fn stop(&self) {}
}

#[tauri::command]
pub fn list_audio_devices() -> Result<Vec<AudioDeviceInfo>, String> {
    Ok(vec![])
}

#[tauri::command]
pub fn start_system_capture(
    _app: AppHandle,
    _state: State<'_, LoopbackManager>,
    _device_id: Option<String>,
) -> Result<SystemCaptureStatus, String> {
    Err("System audio (WASAPI loopback) is Windows-only.".into())
}

#[tauri::command]
pub fn stop_system_capture(_state: State<'_, LoopbackManager>) -> Result<(), String> {
    Ok(())
}

#[tauri::command]
pub fn system_capture_status(_state: State<'_, LoopbackManager>) -> SystemCaptureStatus {
    SystemCaptureStatus {
        running: false,
        device_name: None,
        source_sample_rate: None,
        source_channels: None,
        level_rms: 0.0,
    }
}
