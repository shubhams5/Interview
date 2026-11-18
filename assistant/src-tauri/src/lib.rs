use std::sync::atomic::{AtomicBool, Ordering};

use tauri::webview::{PermissionKind, PermissionResponse};
use tauri::{AppHandle, Manager, WebviewWindow};

static CLICK_THROUGH: AtomicBool = AtomicBool::new(false);

/// Fade whole HWND (title bar + webview). CSS alpha cannot punch through WebView2.
#[tauri::command]
fn set_window_opacity(window: WebviewWindow, opacity: f64) -> Result<(), String> {
    let clamped = opacity.clamp(0.25, 1.0);

    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetLayeredWindowAttributes, SetWindowLongPtrW, GWL_EXSTYLE,
            LWA_ALPHA, WS_EX_LAYERED,
        };

        let hwnd = window.hwnd().map_err(|e| e.to_string())?;
        let hwnd = hwnd.0 as windows_sys::Win32::Foundation::HWND;
        let alpha = (clamped * 255.0).round() as u8;
        unsafe {
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED as isize);
            if SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA) == 0 {
                return Err("SetLayeredWindowAttributes failed".into());
            }
        }
        return Ok(());
    }

    #[cfg(not(windows))]
    {
        let _ = (window, clamped);
        // ponytail: Windows-first overlay. macOS/Linux opacity later if needed.
        Ok(())
    }
}

#[tauri::command]
fn set_always_on_top(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    window
        .set_always_on_top(enabled)
        .map_err(|e| e.to_string())
}

/// Click-through via WS_EX_TRANSPARENT + layered. Escape: Ctrl+Shift+Space.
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
fn toggle_click_through(window: WebviewWindow) -> Result<bool, String> {
    let next = !CLICK_THROUGH.load(Ordering::SeqCst);
    set_click_through(window, next)?;
    Ok(next)
}

#[tauri::command]
fn set_overlay_visible(window: WebviewWindow, visible: bool) -> Result<(), String> {
    if visible {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
    } else {
        window.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn toggle_overlay_visible(window: WebviewWindow) -> Result<bool, String> {
    let visible = window.is_visible().map_err(|e| e.to_string())?;
    set_overlay_visible(window, !visible)?;
    Ok(!visible)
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

fn apply_initial_opacity(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = set_window_opacity(window, 0.9);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            set_window_opacity,
            set_always_on_top,
            set_click_through,
            toggle_click_through,
            set_overlay_visible,
            toggle_overlay_visible,
            secret_set,
            secret_get,
            secret_delete
        ])
        .on_permission_request(|_webview, kind| match kind {
            PermissionKind::Microphone => PermissionResponse::Allow,
            _ => PermissionResponse::Default,
        })
        .setup(|app| {
            apply_initial_opacity(app.handle());
            #[cfg(desktop)]
            {
                use tauri_plugin_global_shortcut::{
                    Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState,
                };

                let toggle_vis =
                    Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyA);
                let toggle_click =
                    Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);

                app.handle().plugin(
                    tauri_plugin_global_shortcut::Builder::new()
                        .with_handler(move |app, shortcut, event| {
                            if event.state != ShortcutState::Pressed {
                                return;
                            }
                            let Some(window) = app.get_webview_window("main") else {
                                return;
                            };
                            let vis = Shortcut::new(
                                Some(Modifiers::CONTROL | Modifiers::SHIFT),
                                Code::KeyA,
                            );
                            let click = Shortcut::new(
                                Some(Modifiers::CONTROL | Modifiers::SHIFT),
                                Code::Space,
                            );
                            if shortcut == &vis {
                                let _ = toggle_overlay_visible(window);
                            } else if shortcut == &click {
                                let _ = toggle_click_through(window);
                            }
                        })
                        .build(),
                )?;

                app.global_shortcut().register(toggle_vis)?;
                app.global_shortcut().register(toggle_click)?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
