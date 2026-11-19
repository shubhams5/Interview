//! Local FastAPI RAG sidecar lifecycle.
//! Spawns `python -m app.main` under assistant/python-rag when available.
//! Binds 127.0.0.1 only. Auth token shared with frontend via invoke.

use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

const DEFAULT_PORT: u16 = 8787;
const DEFAULT_TOKEN: &str = "dev-token-change-me";

#[derive(Default)]
pub struct RagSidecarState {
    inner: Mutex<Option<SidecarInner>>,
}

struct SidecarInner {
    child: Child,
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
}

fn python_candidates() -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Ok(p) = std::env::var("RAG_PYTHON") {
        out.push(PathBuf::from(p));
    }
    // Common Windows install
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        out.push(
            PathBuf::from(local)
                .join("Programs")
                .join("Python")
                .join("Python312")
                .join("python.exe"),
        );
        out.push(
            PathBuf::from(std::env::var("LOCALAPPDATA").unwrap_or_default())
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

fn resolve_python() -> Result<PathBuf, String> {
    for c in python_candidates() {
        if c.as_os_str().is_empty() {
            continue;
        }
        if c.is_absolute() && !c.exists() {
            continue;
        }
        // Try --version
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
    Err("No Python found. Set RAG_PYTHON or install Python 3.11+".into())
}

fn resolve_rag_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(p) = std::env::var("RAG_SIDECAR_DIR") {
        let pb = PathBuf::from(p);
        if pb.is_dir() {
            return Ok(pb);
        }
    }
    // Dev: resource_dir/../python-rag or cwd-relative
    if let Ok(res) = app.path().resource_dir() {
        let cand = res.join("python-rag");
        if cand.is_dir() {
            return Ok(cand);
        }
        // tauri target/debug → ../../python-rag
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
        if p.is_dir() {
            return Ok(p);
        }
    }
    Err("python-rag directory not found. Set RAG_SIDECAR_DIR.".into())
}

fn data_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("rag")
}

fn wait_healthy(port: u16, timeout: Duration) -> Result<(), String> {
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
                "GET /api/v1/health HTTP/1.0\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n"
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
        "RAG sidecar health timeout after {timeout:?} (http://{addr}/api/v1/health)"
    ))
}

#[tauri::command]
pub fn rag_sidecar_status(state: State<'_, RagSidecarState>) -> RagSidecarStatus {
    let guard = state.inner.lock().unwrap();
    match &*guard {
        Some(s) => RagSidecarStatus {
            running: true,
            base_url: Some(s.base_url.clone()),
            port: Some(s.port),
            token: Some(s.token.clone()),
            pid: Some(s.child.id()),
            error: None,
        },
        None => RagSidecarStatus {
            running: false,
            base_url: None,
            port: None,
            token: None,
            pid: None,
            error: None,
        },
    }
}

#[tauri::command]
pub fn rag_sidecar_start(app: AppHandle, state: State<'_, RagSidecarState>) -> Result<RagSidecarStatus, String> {
    {
        let guard = state.inner.lock().unwrap();
        if guard.is_some() {
            drop(guard);
            return Ok(rag_sidecar_status(state));
        }
    }

    let py = resolve_python()?;
    let rag_dir = resolve_rag_dir(&app)?;
    let data = data_dir(&app);
    std::fs::create_dir_all(&data).map_err(|e| e.to_string())?;

    let port: u16 = std::env::var("RAG_PORT")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(DEFAULT_PORT);
    let token = std::env::var("RAG_TOKEN").unwrap_or_else(|_| DEFAULT_TOKEN.to_string());
    let base_url = format!("http://127.0.0.1:{port}");

    let mut cmd = Command::new(&py);
    cmd.current_dir(&rag_dir)
        .arg("-m")
        .arg("app.main")
        .env("RAG_HOST", "127.0.0.1")
        .env("RAG_PORT", port.to_string())
        .env("RAG_TOKEN", &token)
        .env("RAG_DATA_DIR", &data)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to spawn RAG sidecar ({py:?} in {rag_dir:?}): {e}"))?;

    // Drain stderr in background so pipe not block
    if let Some(stderr) = child.stderr.take() {
        thread::spawn(move || {
            let reader = BufReader::new(stderr);
            for line in reader.lines().flatten() {
                eprintln!("[rag-sidecar] {line}");
            }
        });
    }
    if let Some(stdout) = child.stdout.take() {
        thread::spawn(move || {
            let reader = BufReader::new(stdout);
            for line in reader.lines().flatten() {
                eprintln!("[rag-sidecar] {line}");
            }
        });
    }

    wait_healthy(port, Duration::from_secs(45)).map_err(|e| {
        let _ = child.kill();
        let _ = child.wait();
        e
    })?;

    let pid = child.id();
    *state.inner.lock().unwrap() = Some(SidecarInner {
        child,
        port,
        token: token.clone(),
        base_url: base_url.clone(),
    });

    Ok(RagSidecarStatus {
        running: true,
        base_url: Some(base_url),
        port: Some(port),
        token: Some(token),
        pid: Some(pid),
        error: None,
    })
}

#[tauri::command]
pub fn rag_sidecar_stop(state: State<'_, RagSidecarState>) -> Result<RagSidecarStatus, String> {
    let mut guard = state.inner.lock().unwrap();
    if let Some(mut inner) = guard.take() {
        let _ = inner.child.kill();
        let _ = inner.child.wait();
    }
    Ok(RagSidecarStatus {
        running: false,
        base_url: None,
        port: None,
        token: None,
        pid: None,
        error: None,
    })
}

/// Stop sidecar on app quit (best-effort).
pub fn shutdown(state: &RagSidecarState) {
    if let Ok(mut guard) = state.inner.lock() {
        if let Some(mut inner) = guard.take() {
            let _ = inner.child.kill();
            let _ = inner.child.wait();
        }
    }
}
