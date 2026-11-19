//! Generic local Python backend supervisor (Phase 6).
//! Spawns `python -m app.main` under assistant/python-rag.
//! Binds 127.0.0.1 only. Per-install auth token. Crash restart with backoff.

use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

const DEFAULT_PORT: u16 = 8787;
const MAX_BACKOFF_SECS: u64 = 30;

#[derive(Default)]
pub struct RagSidecarState {
    inner: Mutex<Option<SidecarInner>>,
    meta: SupervisorMeta,
}

#[derive(Default)]
struct SupervisorMeta {
    restarts: AtomicU32,
    watching: AtomicBool,
    last_error: Mutex<Option<String>>,
    stop_watch: Arc<AtomicBool>,
}

struct SidecarInner {
    /// None when attached to an already-running backend (not owned by us).
    child: Option<Child>,
    owned: bool,
    port: u16,
    token: String,
    base_url: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RagSidecarStatus {
    pub running: bool,
    pub base_url: Option<String>,
    pub port: Option<u16>,
    pub token: Option<String>,
    pub pid: Option<u32>,
    pub error: Option<String>,
    pub restarts: u32,
    pub watching: bool,
}

fn set_err(meta: &SupervisorMeta, msg: impl Into<String>) {
    if let Ok(mut g) = meta.last_error.lock() {
        *g = Some(msg.into());
    }
}

fn clear_err(meta: &SupervisorMeta) {
    if let Ok(mut g) = meta.last_error.lock() {
        *g = None;
    }
}

fn python_candidates(rag_dir: &Path) -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Ok(p) = std::env::var("RAG_PYTHON") {
        out.push(PathBuf::from(p));
    }
    #[cfg(windows)]
    {
        out.push(rag_dir.join(".venv").join("Scripts").join("python.exe"));
        out.push(rag_dir.join("venv").join("Scripts").join("python.exe"));
    }
    #[cfg(not(windows))]
    {
        out.push(rag_dir.join(".venv").join("bin").join("python"));
        out.push(rag_dir.join("venv").join("bin").join("python"));
    }
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        out.push(
            PathBuf::from(&local)
                .join("Programs")
                .join("Python")
                .join("Python312")
                .join("python.exe"),
        );
        out.push(
            PathBuf::from(&local)
                .join("Programs")
                .join("Python")
                .join("Python311")
                .join("python.exe"),
        );
    }
    out.push(PathBuf::from("python"));
    out.push(PathBuf::from("python3"));
    out
}

fn resolve_python(rag_dir: &Path) -> Result<PathBuf, String> {
    for c in python_candidates(rag_dir) {
        if c.as_os_str().is_empty() {
            continue;
        }
        if c.is_absolute() && !c.exists() {
            continue;
        }
        let ok = Command::new(&c)
            .arg("--version")
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .map(|s| s.success())
            .unwrap_or(false);
        if ok {
            return Ok(c);
        }
    }
    Err("No Python found. Set RAG_PYTHON or create python-rag/.venv".into())
}

fn resolve_rag_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(p) = std::env::var("RAG_SIDECAR_DIR") {
        let pb = PathBuf::from(p);
        if pb.is_dir() {
            return Ok(pb);
        }
    }
    // Packaged: resource_dir/python-rag (Phase 9 bundle)
    if let Ok(res) = app.path().resource_dir() {
        for cand in [
            res.join("python-rag"),
            res.join("resources").join("python-rag"),
        ] {
            if cand.is_dir() && cand.join("app").is_dir() {
                return Ok(cand);
            }
        }
        // Dev: target/debug → ../../../python-rag
        let cand2 = res
            .join("..")
            .join("..")
            .join("..")
            .join("python-rag")
            .canonicalize()
            .ok();
        if let Some(p) = cand2 {
            if p.is_dir() {
                return Ok(p);
            }
        }
    }
    // Next to executable (portable layouts)
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            for cand in [
                dir.join("python-rag"),
                dir.join("resources").join("python-rag"),
            ] {
                if cand.is_dir() && cand.join("app").is_dir() {
                    return Ok(cand);
                }
            }
        }
    }
    let cwd = std::env::current_dir().map_err(|e| e.to_string())?;
    for rel in [
        PathBuf::from("python-rag"),
        PathBuf::from("assistant").join("python-rag"),
        cwd.join("python-rag"),
    ] {
        let p = if rel.is_absolute() {
            rel
        } else {
            cwd.join(&rel)
        };
        if p.is_dir() && p.join("app").is_dir() {
            return Ok(p);
        }
    }
    Err("python-rag directory not found. Set RAG_SIDECAR_DIR or run npm run package:prepare.".into())
}

/// Bundled KB seed path for empty SQLite (questions.v2.json or records.jsonl).
fn resolve_bundled_kb(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(p) = std::env::var("RAG_BUNDLED_KB") {
        let pb = PathBuf::from(p);
        if pb.is_file() {
            return Some(pb);
        }
    }
    let mut cands: Vec<PathBuf> = Vec::new();
    if let Ok(res) = app.path().resource_dir() {
        cands.push(res.join("data").join("questions.v2.json"));
        cands.push(res.join("resources").join("data").join("questions.v2.json"));
        cands.push(res.join("data").join("records.jsonl"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            cands.push(dir.join("resources").join("data").join("questions.v2.json"));
            cands.push(dir.join("data").join("questions.v2.json"));
        }
    }
    cands.push(PathBuf::from("../data/questions.v2.json"));
    cands.push(PathBuf::from("../../data/questions.v2.json"));
    cands.into_iter().find(|p| p.is_file())
}

fn data_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("rag")
}

/// Per-install token file. `RAG_TOKEN` env overrides (dev). Never log the value.
fn resolve_token(data: &Path) -> Result<String, String> {
    if let Ok(t) = std::env::var("RAG_TOKEN") {
        if !t.is_empty() {
            return Ok(t);
        }
    }
    let path = data.join("auth_token");
    if path.is_file() {
        let t = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        let t = t.trim().to_string();
        if !t.is_empty() {
            return Ok(t);
        }
    }
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let mix = nanos ^ ((std::process::id() as u128) << 64);
    let token = format!("ia-{mix:032x}");
    fs::write(&path, &token).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&path, fs::Permissions::from_mode(0o600));
    }
    Ok(token)
}

fn wait_ready(port: u16, timeout: Duration) -> Result<(), String> {
    let start = Instant::now();
    let addr = format!("127.0.0.1:{port}");
    while start.elapsed() < timeout {
        if let Ok(mut stream) = std::net::TcpStream::connect_timeout(
            &addr
                .parse()
                .map_err(|e: std::net::AddrParseError| e.to_string())?,
            Duration::from_millis(400),
        ) {
            use std::io::Write;
            let _ = write!(
                stream,
                "GET /api/v1/ready HTTP/1.0\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n"
            );
            let mut reader = BufReader::new(stream);
            let mut status = String::new();
            if reader.read_line(&mut status).is_ok() && status.contains("200") {
                return Ok(());
            }
        }
        thread::sleep(Duration::from_millis(250));
    }
    Err(format!(
        "Backend ready timeout after {timeout:?} (http://{addr}/api/v1/ready)"
    ))
}

fn port_already_serving(port: u16) -> bool {
    wait_ready(port, Duration::from_millis(600)).is_ok()
}

fn redact_line(line: &str) -> String {
    let lower = line.to_ascii_lowercase();
    if lower.contains("token")
        || lower.contains("authorization")
        || lower.contains("api_key")
        || lower.contains("api-key")
        || lower.contains("bearer ")
    {
        "<redacted log line>".into()
    } else {
        line.to_string()
    }
}

fn spawn_backend(
    py: &Path,
    rag_dir: &Path,
    data: &Path,
    port: u16,
    token: &str,
    bundled_kb: Option<&Path>,
) -> Result<Child, String> {
    let mut cmd = Command::new(py);
    cmd.current_dir(rag_dir)
        .arg("-m")
        .arg("app.main")
        .env("RAG_HOST", "127.0.0.1")
        .env("RAG_PORT", port.to_string())
        .env("RAG_TOKEN", token)
        .env("RAG_DATA_DIR", data)
        .env("RAG_ALLOW_REMOTE", "0")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    if let Some(kb) = bundled_kb {
        cmd.env("RAG_BUNDLED_KB", kb);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to spawn backend ({py:?} in {rag_dir:?}): {e}"))?;

    if let Some(stderr) = child.stderr.take() {
        thread::spawn(move || {
            let reader = BufReader::new(stderr);
            for line in reader.lines().flatten() {
                eprintln!("[backend] {}", redact_line(&line));
            }
        });
    }
    if let Some(stdout) = child.stdout.take() {
        thread::spawn(move || {
            let reader = BufReader::new(stdout);
            for line in reader.lines().flatten() {
                eprintln!("[backend] {}", redact_line(&line));
            }
        });
    }
    Ok(child)
}

fn status_from(state: &RagSidecarState) -> RagSidecarStatus {
    let restarts = state.meta.restarts.load(Ordering::SeqCst);
    let watching = state.meta.watching.load(Ordering::SeqCst);
    let err = state.meta.last_error.lock().ok().and_then(|g| g.clone());
    let guard = state.inner.lock().unwrap();
    match &*guard {
        Some(s) => RagSidecarStatus {
            running: true,
            base_url: Some(s.base_url.clone()),
            port: Some(s.port),
            token: Some(s.token.clone()),
            pid: s.child.as_ref().map(|c| c.id()),
            error: err,
            restarts,
            watching,
        },
        None => RagSidecarStatus {
            running: false,
            base_url: None,
            port: None,
            token: None,
            pid: None,
            error: err,
            restarts,
            watching,
        },
    }
}

fn ensure_watchdog(app: &AppHandle, state: &RagSidecarState) {
    if state.meta.watching.swap(true, Ordering::SeqCst) {
        return; // already watching
    }
    state.meta.stop_watch.store(false, Ordering::SeqCst);
    let app = app.clone();
    thread::spawn(move || {
        loop {
            thread::sleep(Duration::from_secs(2));
            let Some(state) = app.try_state::<RagSidecarState>() else {
                break;
            };
            if state.meta.stop_watch.load(Ordering::SeqCst) {
                state.meta.watching.store(false, Ordering::SeqCst);
                break;
            }

            let need_restart = {
                let mut guard = match state.inner.lock() {
                    Ok(g) => g,
                    Err(_) => continue,
                };
                let Some(inner) = guard.as_mut() else {
                    continue;
                };
                if !inner.owned {
                    continue; // attach-only — do not supervise
                }
                let Some(child) = inner.child.as_mut() else {
                    continue;
                };
                match child.try_wait() {
                    Ok(Some(status)) => {
                        set_err(
                            &state.meta,
                            format!("Backend exited ({status}); restarting…"),
                        );
                        true
                    }
                    Ok(None) => false,
                    Err(e) => {
                        set_err(&state.meta, format!("Backend wait error: {e}"));
                        true
                    }
                }
            };

            if !need_restart {
                continue;
            }

            let mut backoff = 1u64;
            loop {
                if state.meta.stop_watch.load(Ordering::SeqCst) {
                    break;
                }
                {
                    let mut guard = state.inner.lock().unwrap();
                    if let Some(mut dead) = guard.take() {
                        if let Some(mut c) = dead.child.take() {
                            let _ = c.kill();
                            let _ = c.wait();
                        }
                    }
                }
                thread::sleep(Duration::from_secs(backoff));
                backoff = (backoff * 2).min(MAX_BACKOFF_SECS);
                match start_inner(&app, &state, false) {
                    Ok(_) => {
                        state.meta.restarts.fetch_add(1, Ordering::SeqCst);
                        clear_err(&state.meta);
                        break;
                    }
                    Err(e) => set_err(&state.meta, format!("Restart failed: {e}")),
                }
            }
        }
    });
}

fn start_inner(
    app: &AppHandle,
    state: &RagSidecarState,
    with_watch: bool,
) -> Result<RagSidecarStatus, String> {
    {
        let guard = state.inner.lock().unwrap();
        if guard.is_some() {
            drop(guard);
            return Ok(status_from(state));
        }
    }

    let rag_dir = resolve_rag_dir(app)?;
    let data = data_dir(app);
    fs::create_dir_all(&data).map_err(|e| e.to_string())?;

    let port: u16 = std::env::var("RAG_PORT")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(DEFAULT_PORT);
    let token = resolve_token(&data)?;
    let base_url = format!("http://127.0.0.1:{port}");

    if port_already_serving(port) {
        *state.inner.lock().unwrap() = Some(SidecarInner {
            child: None,
            owned: false,
            port,
            token: token.clone(),
            base_url: base_url.clone(),
        });
        clear_err(&state.meta);
        // No watchdog for attach-only
        return Ok(RagSidecarStatus {
            running: true,
            base_url: Some(base_url),
            port: Some(port),
            token: Some(token),
            pid: None,
            error: Some("Attached to existing backend (not supervised)".into()),
            restarts: state.meta.restarts.load(Ordering::SeqCst),
            watching: state.meta.watching.load(Ordering::SeqCst),
        });
    }

    let py = resolve_python(&rag_dir)?;
    let bundled = resolve_bundled_kb(app);
    let mut child = spawn_backend(
        &py,
        &rag_dir,
        &data,
        port,
        &token,
        bundled.as_deref(),
    )?;

    wait_ready(port, Duration::from_secs(60)).map_err(|e| {
        let _ = child.kill();
        let _ = child.wait();
        e
    })?;

    let pid = child.id();
    *state.inner.lock().unwrap() = Some(SidecarInner {
        child: Some(child),
        owned: true,
        port,
        token: token.clone(),
        base_url: base_url.clone(),
    });
    clear_err(&state.meta);

    if with_watch {
        ensure_watchdog(app, state);
    }

    Ok(RagSidecarStatus {
        running: true,
        base_url: Some(base_url),
        port: Some(port),
        token: Some(token),
        pid: Some(pid),
        error: None,
        restarts: state.meta.restarts.load(Ordering::SeqCst),
        watching: state.meta.watching.load(Ordering::SeqCst),
    })
}

#[tauri::command]
pub fn rag_sidecar_status(state: State<'_, RagSidecarState>) -> RagSidecarStatus {
    status_from(&state)
}

#[tauri::command]
pub fn rag_sidecar_start(
    app: AppHandle,
    state: State<'_, RagSidecarState>,
) -> Result<RagSidecarStatus, String> {
    start_inner(&app, &state, true)
}

#[tauri::command]
pub fn rag_sidecar_stop(state: State<'_, RagSidecarState>) -> Result<RagSidecarStatus, String> {
    state.meta.stop_watch.store(true, Ordering::SeqCst);
    state.meta.watching.store(false, Ordering::SeqCst);
    let mut guard = state.inner.lock().unwrap();
    if let Some(mut inner) = guard.take() {
        if inner.owned {
            if let Some(mut c) = inner.child.take() {
                let _ = c.kill();
                let _ = c.wait();
            }
        }
        // attach-only: leave external process running
    }
    clear_err(&state.meta);
    Ok(RagSidecarStatus {
        running: false,
        base_url: None,
        port: None,
        token: None,
        pid: None,
        error: None,
        restarts: state.meta.restarts.load(Ordering::SeqCst),
        watching: false,
    })
}

pub fn shutdown(state: &RagSidecarState) {
    state.meta.stop_watch.store(true, Ordering::SeqCst);
    if let Ok(mut guard) = state.inner.lock() {
        if let Some(mut inner) = guard.take() {
            if inner.owned {
                if let Some(mut c) = inner.child.take() {
                    let _ = c.kill();
                    let _ = c.wait();
                }
            }
        }
    }
}

/// Auto-start on app launch. Set `RAG_AUTO_START=0` to skip.
pub fn auto_start(app: &AppHandle) {
    let Some(state) = app.try_state::<RagSidecarState>() else {
        return;
    };
    if std::env::var("RAG_AUTO_START")
        .map(|v| v == "0" || v.eq_ignore_ascii_case("false"))
        .unwrap_or(false)
    {
        return;
    }
    if let Err(e) = start_inner(app, &state, true) {
        set_err(&state.meta, e);
    }
}
