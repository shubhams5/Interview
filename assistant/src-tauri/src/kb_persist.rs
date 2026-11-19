//! Durable KB file under the OS app data directory.
//! Browser IndexedDB is a different origin — not shared with Tauri.

use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager};

const REL_DIR: &str = "interview-assistant";
const REL_FILE: &str = "kb-store.json";

fn store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir: {e}"))?;
    let folder = dir.join(REL_DIR);
    fs::create_dir_all(&folder).map_err(|e| format!("create_dir: {e}"))?;
    Ok(folder.join(REL_FILE))
}

#[tauri::command]
pub fn kb_store_path(app: AppHandle) -> Result<String, String> {
    Ok(store_path(&app)?.to_string_lossy().into_owned())
}

/// Returns JSON text, or empty string when file missing.
#[tauri::command]
pub fn kb_load_store(app: AppHandle) -> Result<String, String> {
    let path = store_path(&app)?;
    if !path.exists() {
        return Ok(String::new());
    }
    fs::read_to_string(&path).map_err(|e| format!("kb_load_store: {e}"))
}

/// Atomic-ish write: write temp then rename.
#[tauri::command]
pub fn kb_save_store(app: AppHandle, payload: String) -> Result<(), String> {
    if payload.trim().is_empty() {
        return Err("kb_save_store: empty payload refused".into());
    }
    let path = store_path(&app)?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, payload.as_bytes()).map_err(|e| format!("kb_save_store write: {e}"))?;
    if let Err(e) = fs::rename(&tmp, &path) {
        // Windows: rename over existing may fail — remove then rename
        let _ = fs::remove_file(&path);
        fs::rename(&tmp, &path).map_err(|e2| format!("kb_save_store rename: {e} / {e2}"))?;
    }
    Ok(())
}
