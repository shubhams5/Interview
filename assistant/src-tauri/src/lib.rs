mod kb_persist;
mod rag_sidecar;

#[cfg(windows)]
mod wasapi_loopback;
#[cfg(not(windows))]
mod wasapi_stub;

#[cfg(windows)]
mod mic_capture;
#[cfg(not(windows))]
mod mic_capture_stub;

#[cfg(windows)]
use wasapi_loopback::{
    list_audio_devices, start_system_capture, stop_system_capture, system_capture_status,
    LoopbackManager,
};
#[cfg(not(windows))]
use wasapi_stub::{
    list_audio_devices, start_system_capture, stop_system_capture, system_capture_status,
    LoopbackManager,
};

#[cfg(windows)]
use mic_capture::{start_mic_capture, stop_mic_capture, mic_capture_status, MicManager};
#[cfg(not(windows))]
use mic_capture_stub::{start_mic_capture, stop_mic_capture, mic_capture_status, MicManager};

use std::sync::atomic::{AtomicBool, AtomicU8, Ordering};

use tauri::webview::{PermissionKind, PermissionResponse};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, WebviewWindow, WindowEvent,
};

static CLICK_THROUGH: AtomicBool = AtomicBool::new(false);
static GHOST_MODE: AtomicBool = AtomicBool::new(true);
static ALLOW_EXIT: AtomicBool = AtomicBool::new(false);
static TRAY_BUILT: AtomicBool = AtomicBool::new(false);
/// Last opacity alpha 0–255. Win32 style changes (click-through / show) drop LWA_ALPHA — restore this.
static CURRENT_ALPHA: AtomicU8 = AtomicU8::new(230); // ~0.9

const TRAY_ID: &str = "main";
const CMD_EVENT: &str = "assistant-command";

fn emit_cmd(app: &AppHandle, action: &str) {
    let _ = app.emit(CMD_EVENT, action);
}

fn apply_ghost_affinity(window: &WebviewWindow, enabled: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
        };
        let hwnd = window.hwnd().map_err(|e| e.to_string())?;
        let hwnd = hwnd.0 as windows_sys::Win32::Foundation::HWND;
        let affinity = if enabled {
            WDA_EXCLUDEFROMCAPTURE
        } else {
            WDA_NONE
        };
        let ok = unsafe { SetWindowDisplayAffinity(hwnd, affinity) };
        if ok == 0 {
            return Err("SetWindowDisplayAffinity failed".into());
        }
        return Ok(());
    }

    #[cfg(not(windows))]
    {
        window
            .set_content_protected(enabled)
            .map_err(|e| e.to_string())
    }
}

/// Re-apply stored layered alpha + ghost capture affinity after WS_EX_* changes.
fn reapply_opacity(window: &WebviewWindow) {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetLayeredWindowAttributes, SetWindowLongPtrW, GWL_EXSTYLE,
            LWA_ALPHA, WS_EX_LAYERED,
        };
        let Ok(hwnd_raw) = window.hwnd() else {
            return;
        };
        let hwnd = hwnd_raw.0 as windows_sys::Win32::Foundation::HWND;
        let alpha = CURRENT_ALPHA.load(Ordering::SeqCst);
        unsafe {
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED as isize);
            let _ = SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA);
        }
        let _ = apply_ghost_affinity(window, GHOST_MODE.load(Ordering::SeqCst));
    }
    #[cfg(not(windows))]
    {
        let _ = apply_ghost_affinity(window, GHOST_MODE.load(Ordering::SeqCst));
    }
}

fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
        reapply_opacity(&window);
    }
}

fn hide_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

fn quit_app(app: &AppHandle) {
    ALLOW_EXIT.store(true, Ordering::SeqCst);
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_visible(false);
    }
    // Stop click-through so OS not left with transparent ghost
    if let Some(window) = app.get_webview_window("main") {
        let _ = set_click_through(window, false);
    }
    // Release WASAPI loopback / CPAL mic if running
    if let Some(state) = app.try_state::<LoopbackManager>() {
        state.stop();
    }
    if let Some(state) = app.try_state::<MicManager>() {
        state.stop();
    }
    if let Some(rag) = app.try_state::<rag_sidecar::RagSidecarState>() {
        rag_sidecar::shutdown(&rag);
    }
    app.exit(0);
}

/// Fade whole HWND (title bar + webview). CSS alpha cannot punch through WebView2.
#[tauri::command]
fn set_window_opacity(window: WebviewWindow, opacity: f64) -> Result<(), String> {
    let clamped = opacity.clamp(0.25, 1.0);
    let alpha = (clamped * 255.0).round() as u8;
    CURRENT_ALPHA.store(alpha, Ordering::SeqCst);

    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetLayeredWindowAttributes, SetWindowLongPtrW, GWL_EXSTYLE,
            LWA_ALPHA, WS_EX_LAYERED,
        };

        let hwnd = window.hwnd().map_err(|e| e.to_string())?;
        let hwnd = hwnd.0 as windows_sys::Win32::Foundation::HWND;
        unsafe {
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED as isize);
            if SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA) == 0 {
                return Err("SetLayeredWindowAttributes failed".into());
            }
        }
        let _ = apply_ghost_affinity(&window, GHOST_MODE.load(Ordering::SeqCst));
        return Ok(());
    }

    #[cfg(not(windows))]
    {
        let _ = window;
        Ok(())
    }
}

#[tauri::command]
fn set_always_on_top(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    window
        .set_always_on_top(enabled)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn set_click_through(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    CLICK_THROUGH.store(enabled, Ordering::SeqCst);

    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_LAYERED, WS_EX_TRANSPARENT,
        };

        let hwnd = window.hwnd().map_err(|e| e.to_string())?;
        let hwnd = hwnd.0 as windows_sys::Win32::Foundation::HWND;
        unsafe {
            let mut ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            ex |= WS_EX_LAYERED as isize;
            if enabled {
                ex |= WS_EX_TRANSPARENT as isize;
            } else {
                ex &= !(WS_EX_TRANSPARENT as isize);
            }
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex);
        }
        let _ = window.set_ignore_cursor_events(enabled);
        // Changing WS_EX_* clears layered alpha — restore user opacity
        reapply_opacity(&window);
        return Ok(());
    }

    #[cfg(not(windows))]
    {
        window
            .set_ignore_cursor_events(enabled)
            .map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn toggle_click_through(app: AppHandle, window: WebviewWindow) -> Result<bool, String> {
    let next = !CLICK_THROUGH.load(Ordering::SeqCst);
    set_click_through(window, next)?;
    emit_cmd(
        &app,
        if next {
            "click-through-on"
        } else {
            "click-through-off"
        },
    );
    Ok(next)
}

#[tauri::command]
fn set_overlay_visible(window: WebviewWindow, visible: bool) -> Result<(), String> {
    if visible {
        window.show().map_err(|e| e.to_string())?;
        let _ = window.unminimize();
        let _ = window.set_focus();
        reapply_opacity(&window);
    } else {
        window.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn toggle_overlay_visible(window: WebviewWindow) -> Result<bool, String> {
    let visible = window.is_visible().map_err(|e| e.to_string())?;
    set_overlay_visible(window.clone(), !visible)?;
    Ok(!visible)
}

#[tauri::command]
fn set_skip_taskbar(window: WebviewWindow, skip: bool) -> Result<(), String> {
    window.set_skip_taskbar(skip).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_decorations(window: WebviewWindow, decorations: bool) -> Result<(), String> {
    window
        .set_decorations(decorations)
        .map_err(|e| e.to_string())?;
    reapply_opacity(&window);
    Ok(())
}

#[tauri::command]
fn set_ghost_mode(window: WebviewWindow, enabled: bool) -> Result<bool, String> {
    GHOST_MODE.store(enabled, Ordering::SeqCst);
    apply_ghost_affinity(&window, enabled)?;
    Ok(enabled)
}

/// Place teleprompter on primary/current monitor. Clamps inside work area.
#[tauri::command]
fn position_teleprompter(
    window: WebviewWindow,
    top_offset: f64,
    width: f64,
    height: f64,
    align: String,
) -> Result<(), String> {
    let monitor = window
        .current_monitor()
        .map_err(|e| e.to_string())?
        .or_else(|| window.primary_monitor().ok().flatten())
        .ok_or_else(|| "No monitor available".to_string())?;

    let scale = monitor.scale_factor();
    let work = monitor.work_area();
    let work_w = work.size.width as f64 / scale;
    let work_h = work.size.height as f64 / scale;
    let origin_x = work.position.x as f64 / scale;
    let origin_y = work.position.y as f64 / scale;

    let w = width.clamp(280.0, work_w.max(280.0));
    let h = height.clamp(120.0, work_h.max(120.0));
    let margin = 8.0;

    let x = match align.as_str() {
        "left" => origin_x + margin,
        "right" => origin_x + work_w - w - margin,
        _ => origin_x + ((work_w - w) / 2.0).max(margin),
    };
    let max_y = (origin_y + work_h - h).max(origin_y);
    let y = (origin_y + top_offset.max(0.0)).clamp(origin_y, max_y);

    window
        .set_size(LogicalSize::new(w, h))
        .map_err(|e| e.to_string())?;
    window
        .set_position(LogicalPosition::new(x, y))
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn app_quit(app: AppHandle) -> Result<(), String> {
    quit_app(&app);
    Ok(())
}

#[tauri::command]
fn secret_set(account: String, secret: String) -> Result<(), String> {
    let entry =
        keyring::Entry::new("com.interview.assistant", &account).map_err(|e| e.to_string())?;
    entry.set_password(&secret).map_err(|e| e.to_string())
}

#[tauri::command]
fn secret_get(account: String) -> Result<Option<String>, String> {
    let entry =
        keyring::Entry::new("com.interview.assistant", &account).map_err(|e| e.to_string())?;
    match entry.get_password() {
        Ok(v) => Ok(Some(v)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn secret_delete(account: String) -> Result<(), String> {
    let entry =
        keyring::Entry::new("com.interview.assistant", &account).map_err(|e| e.to_string())?;
    match entry.delete_credential() {
        Ok(()) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

fn build_tray(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    if TRAY_BUILT.swap(true, Ordering::SeqCst) {
        return Ok(());
    }
    if app.tray_by_id(TRAY_ID).is_some() {
        return Ok(());
    }

    use tauri::menu::{Menu, MenuItem};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

    let open_i = MenuItem::with_id(app, "open", "Open Teleprompter", true, None::<&str>)?;
    let hide_i = MenuItem::with_id(app, "hide", "Hide Window", true, None::<&str>)?;
    let start_i = MenuItem::with_id(app, "start_listen", "Start Listening", true, None::<&str>)?;
    let stop_i = MenuItem::with_id(app, "stop_listen", "Stop Listening", true, None::<&str>)?;
    let settings_i = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
    let exit_i = MenuItem::with_id(app, "exit", "Exit", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[&open_i, &hide_i, &start_i, &stop_i, &settings_i, &exit_i],
    )?;

    let icon = app
        .default_window_icon()
        .cloned()
        .ok_or("missing default window icon for tray")?;

    let _tray = TrayIconBuilder::with_id(TRAY_ID)
        .icon(icon)
        .tooltip("Interview Assistant — teleprompter")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => {
                show_main(app);
                emit_cmd(app, "open");
            }
            "hide" => {
                hide_main(app);
            }
            "start_listen" => {
                show_main(app);
                emit_cmd(app, "start-listen");
            }
            "stop_listen" => {
                emit_cmd(app, "stop-listen");
            }
            "settings" => {
                show_main(app);
                emit_cmd(app, "open-settings");
            }
            "exit" => quit_app(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        })
        .build(app)?;

    Ok(())
}

fn register_shortcuts(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    use tauri_plugin_global_shortcut::{
        Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState,
    };

    let mods = Modifiers::CONTROL | Modifiers::SHIFT;

    app.plugin(
        tauri_plugin_global_shortcut::Builder::new()
            .with_handler(move |app, shortcut, event| {
                if event.state != ShortcutState::Pressed {
                    return;
                }
                let mods = Modifiers::CONTROL | Modifiers::SHIFT;
                let vis = Shortcut::new(Some(mods), Code::Backslash);
                let click = Shortcut::new(Some(mods), Code::KeyT);
                let listen = Shortcut::new(Some(mods), Code::KeyL);
                let more_detail = Shortcut::new(Some(mods), Code::KeyK);
                let clear = Shortcut::new(Some(mods), Code::Backspace);
                let settings = Shortcut::new(Some(mods), Code::Semicolon);
                let scroll_up = Shortcut::new(Some(mods), Code::PageUp);
                let scroll_down = Shortcut::new(Some(mods), Code::PageDown);
                let exit = Shortcut::new(Some(mods), Code::KeyQ);

                if shortcut == &vis {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = toggle_overlay_visible(window);
                    }
                } else if shortcut == &click {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = toggle_click_through(app.clone(), window);
                    }
                } else if shortcut == &listen {
                    emit_cmd(app, "toggle-listen");
                } else if shortcut == &more_detail {
                    emit_cmd(app, "more-detail");
                } else if shortcut == &clear {
                    emit_cmd(app, "clear");
                } else if shortcut == &settings {
                    show_main(app);
                    emit_cmd(app, "open-settings");
                } else if shortcut == &scroll_up {
                    emit_cmd(app, "scroll-up");
                } else if shortcut == &scroll_down {
                    emit_cmd(app, "scroll-down");
                } else if shortcut == &exit {
                    quit_app(app);
                }
            })
            .build(),
    )?;

    let gs = app.global_shortcut();
    for code in [
        Code::Backslash,
        Code::KeyT,
        Code::KeyL,
        Code::KeyK,
        Code::Backspace,
        Code::Semicolon,
        Code::PageUp,
        Code::PageDown,
        Code::KeyQ,
    ] {
        if let Err(err) = gs.register(Shortcut::new(Some(mods), code)) {
            eprintln!("[shortcuts] failed to register {code:?}: {err}");
        }
    }

    Ok(())
}

fn apply_initial_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = set_window_opacity(window.clone(), 0.9);
        let _ = apply_ghost_affinity(&window, GHOST_MODE.load(Ordering::SeqCst));
        let _ = window.set_skip_taskbar(true);
        let _ = window.set_always_on_top(true);
        // Default teleprompter placement — frontend may refine from saved settings
        let _ = position_teleprompter(window, 48.0, 720.0, 280.0, "center".into());
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(LoopbackManager::default())
        .manage(MicManager::default())
        .manage(rag_sidecar::RagSidecarState::default())
        .invoke_handler(tauri::generate_handler![
            set_window_opacity,
            set_always_on_top,
            set_click_through,
            toggle_click_through,
            set_overlay_visible,
            toggle_overlay_visible,
            set_skip_taskbar,
            set_decorations,
            set_ghost_mode,
            position_teleprompter,
            app_quit,
            secret_set,
            secret_get,
            secret_delete,
            list_audio_devices,
            start_system_capture,
            stop_system_capture,
            system_capture_status,
            start_mic_capture,
            stop_mic_capture,
            mic_capture_status,
            kb_persist::kb_store_path,
            kb_persist::kb_load_store,
            kb_persist::kb_save_store,
            rag_sidecar::rag_sidecar_status,
            rag_sidecar::rag_sidecar_start,
            rag_sidecar::rag_sidecar_stop
        ])
        .on_permission_request(|_webview, kind| match kind {
            PermissionKind::Microphone => PermissionResponse::Allow,
            _ => PermissionResponse::Default,
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if !ALLOW_EXIT.load(Ordering::SeqCst) {
                    // Tauri 2: prevent_close (not prevent_default)
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            apply_initial_window(app.handle());
            #[cfg(desktop)]
            {
                build_tray(app.handle())?;
                register_shortcuts(app.handle())?;
                // Phase 6: auto-start Python backend (RAG_AUTO_START=0 to skip)
                rag_sidecar::auto_start(app.handle());
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
