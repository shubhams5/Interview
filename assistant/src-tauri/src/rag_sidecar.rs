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
const EXPECTED_APP_ID: &str = "interview-assistant";
const KEYRING_SERVICE: &str = "com.interview.assistant";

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
    #[cfg(windows)]
    _job: Option<JobGuard>,
    owned: bool,
    port: u16,
    token: String,
    base_url: String,
}

#[cfg(windows)]
struct JobGuard(windows_sys::Win32::Foundation::HANDLE);

#[cfg(windows)]
unsafe impl Send for JobGuard {}
#[cfg(windows)]
unsafe impl Sync for JobGuard {}

#[cfg(windows)]
impl Drop for JobGuard {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe {
                windows_sys::Win32::Foundation::CloseHandle(self.0);
            }
        }
    }
}

#[cfg(windows)]
fn attach_kill_on_close_job(child: &Child) -> Option<JobGuard> {
    use std::mem::size_of;
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
        SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };

    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job.is_null() {
            return None;
        }
        let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        let ok_set = SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            &info as *const _ as *const _,
            size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        );
        if ok_set == 0 {
            let _ = CloseHandle(job);
            return None;
        }
        let proc_handle = child.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE;
        if AssignProcessToJobObject(job, proc_handle) == 0 {
            let _ = CloseHandle(job);
            return None;
        }
        Some(JobGuard(job))
    }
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

/// Strip Windows `\\?\` verbatim prefix (from `canonicalize()` / Tauri `resource_dir()`)
/// so child processes and native C++ libs (e.g. ctranslate2) receive normal paths.
fn strip_win_verbatim(p: PathBuf) -> PathBuf {
    #[cfg(windows)]
    {
        let s = p.to_string_lossy();
        if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
            return PathBuf::from(format!(r"\\{rest}"));
        }
        if let Some(rest) = s.strip_prefix(r"\\?\") {
            return PathBuf::from(rest);
        }
    }
    p
}

fn app_resource_dir(app: &AppHandle) -> Option<PathBuf> {
    app.path().resource_dir().ok().map(strip_win_verbatim)
}

/// Venv interpreter under a python-rag tree (Windows / Unix).
fn venv_python(rag_dir: &Path) -> Option<PathBuf> {
    #[cfg(windows)]
    let cands = [
        rag_dir.join(".venv").join("Scripts").join("python.exe"),
        rag_dir.join("venv").join("Scripts").join("python.exe"),
    ];
    #[cfg(not(windows))]
    let cands = [
        rag_dir.join(".venv").join("bin").join("python"),
        rag_dir.join("venv").join("bin").join("python"),
    ];
    cands.into_iter().find(|p| p.is_file())
}

fn is_rag_source_dir(p: &Path) -> bool {
    p.is_dir() && p.join("app").join("main.py").is_file()
}

fn has_venv(rag_dir: &Path) -> bool {
    venv_python(rag_dir).is_some()
}

/// Prefer dirs that already have a project venv (dev + post-install).
fn pick_rag_dir(candidates: Vec<PathBuf>) -> Option<PathBuf> {
    let valid: Vec<PathBuf> = candidates
        .into_iter()
        .filter(|p| is_rag_source_dir(p))
        .collect();
    if valid.is_empty() {
        return None;
    }
    if let Some(with_venv) = valid.iter().find(|p| has_venv(p)) {
        return Some(with_venv.clone());
    }
    Some(valid[0].clone())
}

/// Bundled standalone interpreter under `resource_dir/python-runtime`
/// (supports Tauri `resource_dir/python-runtime/python.exe` and
/// `resource_dir/resources/python-runtime/python.exe`).
fn bundled_python(resource_dir: Option<&Path>) -> Option<PathBuf> {
    let res = resource_dir?;
    #[cfg(windows)]
    let cands = [
        res.join("python-runtime").join("python.exe"),
        res.join("resources").join("python-runtime").join("python.exe"),
    ];
    #[cfg(not(windows))]
    let cands = [
        res.join("python-runtime").join("bin").join("python"),
        res.join("resources")
            .join("python-runtime")
            .join("bin")
            .join("python"),
    ];
    cands.into_iter().find(|p| p.is_file())
}

fn apply_no_window(_cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        _cmd.creation_flags(CREATE_NO_WINDOW);
    }
}

/// Verify selected interpreter can import FastAPI before spawn.
fn verify_fastapi(py: &Path) -> Result<(), String> {
    let mut cmd = Command::new(py);
    cmd.args(["-c", "import fastapi; print(fastapi.__version__)"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    apply_no_window(&mut cmd);
    let out = cmd
        .output()
        .map_err(|e| format!("Failed to probe interpreter {py:?}: {e}"))?;
    if out.status.success() {
        let ver = String::from_utf8_lossy(&out.stdout).trim().to_string();
        eprintln!("[backend] fastapi OK ({ver}) via {py:?}");
        return Ok(());
    }
    let err = String::from_utf8_lossy(&out.stderr);
    let tip = python_missing_deps_hint(py);
    Err(format!(
        "Interpreter {py:?} cannot import fastapi.\n{err}\n{tip}"
    ))
}

fn python_missing_deps_hint(py: &Path) -> String {
    let py_disp = py.display().to_string();
    format!(
        "Fix (Git Bash):\n  \"{py_disp}\" -m pip install -r requirements.txt\n  \"{py_disp}\" -m pip install faster-whisper\nOr rebuild resources/python-runtime (see docs/PACKAGING.md)."
    )
}

fn missing_python_error(rag_dir: &Path) -> String {
    #[cfg(windows)]
    let venv_py = rag_dir.join(".venv").join("Scripts").join("python.exe");
    #[cfg(not(windows))]
    let venv_py = rag_dir.join(".venv").join("bin").join("python");
    format!(
        "No usable Python for backend at {rag_dir:?}.\n\
         Do not use bare system Python — bundle python-runtime, create a project venv, or set RAG_PYTHON.\n\
         Packaged build: run `node scripts/build-python-runtime.mjs` before `tauri build`.\n\
         Dev / fallback (Git Bash):\n\
           cd \"{rag}\"\n\
           python -m venv .venv\n\
           \"{venv}\" -m pip install -r requirements.txt\n\
           \"{venv}\" -m pip install faster-whisper\n\
         Override: RAG_PYTHON=C:/path/to/python.exe  RAG_SIDECAR_DIR=C:/path/to/python-rag",
        rag = rag_dir.display(),
        venv = venv_py.display(),
    )
}

/// Resolve interpreter precedence:
///   1. `RAG_PYTHON` (explicit override)
///   2. Bundled `resource_dir/python-runtime/python.exe`
///   3. Dev `{rag_dir}/.venv`
/// Never silent-fallback to PATH / Installer Python.
fn resolve_python(rag_dir: &Path, resource_dir: Option<&Path>) -> Result<PathBuf, String> {
    if let Ok(p) = std::env::var("RAG_PYTHON") {
        let pb = strip_win_verbatim(PathBuf::from(p.trim()));
        if pb.as_os_str().is_empty() {
            return Err("RAG_PYTHON is empty".into());
        }
        if !pb.exists() {
            return Err(format!(
                "RAG_PYTHON points to missing file: {pb:?}\n{}",
                missing_python_error(rag_dir)
            ));
        }
        eprintln!("[backend] interpreter (RAG_PYTHON): {}", pb.display());
        return Ok(pb);
    }

    if let Some(bundled) = bundled_python(resource_dir) {
        eprintln!(
            "[backend] interpreter (bundled python-runtime): {}",
            bundled.display()
        );
        return Ok(bundled);
    }

    if let Some(venv) = venv_python(rag_dir) {
        eprintln!("[backend] interpreter (project .venv): {}", venv.display());
        return Ok(venv);
    }

    Err(missing_python_error(rag_dir))
}

fn resolve_rag_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(p) = std::env::var("RAG_SIDECAR_DIR") {
        let pb = strip_win_verbatim(PathBuf::from(p));
        if is_rag_source_dir(&pb) {
            eprintln!("[backend] rag_dir (RAG_SIDECAR_DIR): {}", pb.display());
            return Ok(pb);
        }
        return Err(format!(
            "RAG_SIDECAR_DIR is not a python-rag tree (need app/main.py): {pb:?}"
        ));
    }

    let mut cands: Vec<PathBuf> = Vec::new();

    // Dev first: source tree with .venv (avoid resources/ copy that has no venv)
    if cfg!(debug_assertions) {
        if let Ok(cwd) = std::env::current_dir() {
            cands.push(cwd.join("python-rag"));
            cands.push(cwd.join("assistant").join("python-rag"));
        }
        if let Some(res) = app_resource_dir(app) {
            // target/debug → ../../../python-rag (sibling of src-tauri)
            if let Ok(p) = res
                .join("..")
                .join("..")
                .join("..")
                .join("python-rag")
                .canonicalize()
            {
                cands.push(strip_win_verbatim(p));
            }
            // resource_dir often = src-tauri → ../python-rag
            if let Ok(p) = res.join("..").join("python-rag").canonicalize() {
                cands.push(strip_win_verbatim(p));
            }
        }
    }

    // Packaged / prepared resources (may lack .venv until operator creates one)
    if let Some(res) = app_resource_dir(app) {
        cands.push(res.join("python-rag"));
        cands.push(res.join("resources").join("python-rag"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            cands.push(dir.join("python-rag"));
            cands.push(dir.join("resources").join("python-rag"));
        }
    }
    // Release cwd fallbacks last
    if !cfg!(debug_assertions) {
        if let Ok(cwd) = std::env::current_dir() {
            cands.push(cwd.join("python-rag"));
            cands.push(cwd.join("assistant").join("python-rag"));
        }
    }

    let chosen = pick_rag_dir(cands).ok_or_else(|| {
        "python-rag directory not found. Set RAG_SIDECAR_DIR or run npm run package:prepare."
            .to_string()
    })?;
    eprintln!("[backend] rag_dir: {}", chosen.display());
    Ok(chosen)
}

/// Bundled KB seed path for empty SQLite (questions.v2.json or records.jsonl).
fn resolve_bundled_kb(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(p) = std::env::var("RAG_BUNDLED_KB") {
        let pb = strip_win_verbatim(PathBuf::from(p));
        if pb.is_file() {
            return Some(pb);
        }
    }
    let mut cands: Vec<PathBuf> = Vec::new();
    if let Some(res) = app_resource_dir(app) {
        cands.push(res.join("data").join("records.jsonl"));
        cands.push(res.join("resources").join("data").join("records.jsonl"));
        cands.push(res.join("data").join("questions.v2.json"));
        cands.push(res.join("resources").join("data").join("questions.v2.json"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            cands.push(dir.join("resources").join("data").join("records.jsonl"));
            cands.push(dir.join("data").join("records.jsonl"));
            cands.push(dir.join("resources").join("data").join("questions.v2.json"));
            cands.push(dir.join("data").join("questions.v2.json"));
        }
    }
    cands.push(PathBuf::from("../data/kb/records.jsonl"));
    cands.push(PathBuf::from("../../data/kb/records.jsonl"));
    cands.push(PathBuf::from("../data/questions.v2.json"));
    cands.push(PathBuf::from("../../data/questions.v2.json"));
    cands.into_iter().find(|p| p.is_file())
}

/// Bundled models folder containing e.g. `faster-whisper-base.en/model.bin`.
fn resolve_bundled_models(resource_dir: Option<&Path>) -> Option<PathBuf> {
    if let Ok(p) = std::env::var("RAG_STT_MODEL_DIR") {
        let pb = strip_win_verbatim(PathBuf::from(p.trim()));
        if pb.is_dir() {
            return Some(pb);
        }
    }
    let mut cands: Vec<PathBuf> = Vec::new();
    if let Some(res) = resource_dir {
        cands.push(res.join("models"));
        cands.push(res.join("resources").join("models"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            cands.push(dir.join("models"));
            cands.push(dir.join("resources").join("models"));
        }
    }
    cands
        .into_iter()
        .find(|p| p.is_dir())
        .map(strip_win_verbatim)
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

fn http_exchange(port: u16, path: &str, bearer: Option<&str>) -> Result<(u16, String), String> {
    use std::io::{Read, Write};
    let addr = format!("127.0.0.1:{port}");
    let mut stream = std::net::TcpStream::connect_timeout(
        &addr
            .parse()
            .map_err(|e: std::net::AddrParseError| e.to_string())?,
        Duration::from_millis(800),
    )
    .map_err(|e| format!("connect {addr}: {e}"))?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
    let auth = match bearer {
        Some(t) => format!("Authorization: Bearer {t}\r\n"),
        None => String::new(),
    };
    write!(
        stream,
        "GET {path} HTTP/1.0\r\nHost: 127.0.0.1\r\n{auth}Connection: close\r\n\r\n"
    )
    .map_err(|e| e.to_string())?;
    let mut buf = String::new();
    stream
        .read_to_string(&mut buf)
        .map_err(|e| format!("read {addr}: {e}"))?;
    let mut parts = buf.splitn(2, "\r\n\r\n");
    let head = parts.next().unwrap_or("");
    let body = parts.next().unwrap_or("").to_string();
    let status_line = head.lines().next().unwrap_or("");
    let code = status_line
        .split_whitespace()
        .nth(1)
        .and_then(|s| s.parse::<u16>().ok())
        .unwrap_or(0);
    Ok((code, body))
}

fn wait_ready(port: u16, timeout: Duration) -> Result<(), String> {
    let start = Instant::now();
    let addr = format!("127.0.0.1:{port}");
    while start.elapsed() < timeout {
        if let Ok((code, _)) = http_exchange(port, "/api/v1/ready", None) {
            if code == 200 {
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

/// Attach only after Bearer auth + app_id match. Wrong token / foreign process → refuse.
fn verify_attach(port: u16, token: &str) -> Result<(), String> {
    let (code, body) = http_exchange(port, "/api/v1/identity", Some(token)).map_err(|e| {
        format!("Attach auth request failed on port {port}: {e}. Refusing attach.")
    })?;
    if code == 401 || code == 403 {
        return Err(format!(
            "Attach refused: auth failed (HTTP {code}) on port {port}. \
             Wrong RAG_TOKEN or process is not this app."
        ));
    }
    if code != 200 {
        return Err(format!(
            "Attach refused: identity endpoint HTTP {code} on port {port}."
        ));
    }
    let v: serde_json::Value = serde_json::from_str(&body).map_err(|e| {
        format!("Attach refused: identity JSON parse failed on port {port}: {e}")
    })?;
    let app_id = v
        .get("app_id")
        .and_then(|x| x.as_str())
        .unwrap_or("");
    if app_id != EXPECTED_APP_ID {
        return Err(format!(
            "Attach refused: identity mismatch (got {app_id:?}, expected {EXPECTED_APP_ID})."
        ));
    }
    Ok(())
}

fn keyring_get(account: &str) -> Option<String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, account).ok()?;
    match entry.get_password() {
        Ok(s) if !s.trim().is_empty() => Some(s),
        _ => None,
    }
}

fn keyring_set(account: &str, secret: &str) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, account).map_err(|e| e.to_string())?;
    entry.set_password(secret).map_err(|e| e.to_string())
}

/// One-shot: llm_secrets.json → OS keyring, then delete plaintext file. Never log values.
fn migrate_llm_secrets_file(data: &Path) {
    let path = data.join("llm_secrets.json");
    if !path.is_file() {
        return;
    }
    let Ok(raw) = fs::read_to_string(&path) else {
        let _ = fs::remove_file(&path);
        return;
    };
    let parsed: Result<serde_json::Value, _> = serde_json::from_str(&raw);
    if let Ok(v) = parsed {
        let pairs = [
            ("openrouter_api_key", "openrouter_api_key"),
            ("groq_api_key", "groq_api_key"),
            ("gemini_api_key", "gemini_api_key"),
        ];
        for (json_key, account) in pairs {
            if let Some(s) = v
                .get(json_key)
                .and_then(|x| x.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                if keyring_get(account).is_none() {
                    let _ = keyring_set(account, s);
                }
            }
        }
    }
    match fs::remove_file(&path) {
        Ok(()) => eprintln!("[backend] migrated llm_secrets.json → OS keyring (file deleted)"),
        Err(e) => eprintln!("[backend] migrate: could not delete llm_secrets.json: {e}"),
    }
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
    bundled_models: Option<&Path>,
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
    apply_no_window(&mut cmd);
    // Inject LLM keys from OS keyring (never log values)
    if let Some(k) = keyring_get("openrouter_api_key") {
        cmd.env("RAG_OPENROUTER_API_KEY", k);
    }
    if let Some(k) = keyring_get("groq_api_key") {
        cmd.env("RAG_GROQ_API_KEY", k);
    }
    if let Some(k) = keyring_get("gemini_api_key") {
        cmd.env("RAG_GEMINI_API_KEY", k);
    }
    if let Some(kb) = bundled_kb {
        cmd.env("RAG_BUNDLED_KB", kb);
    }
    if let Some(models) = bundled_models {
        cmd.env("RAG_STT_MODEL_DIR", models);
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
    migrate_llm_secrets_file(&data);

    if port_already_serving(port) {
        if let Err(e) = verify_attach(port, &token) {
            set_err(&state.meta, e.clone());
            return Err(e);
        }
        *state.inner.lock().unwrap() = Some(SidecarInner {
            child: None,
            #[cfg(windows)]
            _job: None,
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

    let resource_dir = app_resource_dir(app);
    let py = resolve_python(&rag_dir, resource_dir.as_deref())?;
    verify_fastapi(&py)?;
    let bundled = resolve_bundled_kb(app);
    let models_dir = resolve_bundled_models(resource_dir.as_deref());
    let mut child = spawn_backend(
        &py,
        &rag_dir,
        &data,
        port,
        &token,
        bundled.as_deref(),
        models_dir.as_deref(),
    )?;
    #[cfg(windows)]
    let job = attach_kill_on_close_job(&child);

    wait_ready(port, Duration::from_secs(60)).map_err(|e| {
        let _ = child.kill();
        let _ = child.wait();
        e
    })?;

    let pid = child.id();
    *state.inner.lock().unwrap() = Some(SidecarInner {
        child: Some(child),
        #[cfg(windows)]
        _job: job,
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::sync::Mutex;

    static ENV_LOCK: Mutex<()> = Mutex::new(());

    fn touch_rag_tree(root: &Path) {
        fs::create_dir_all(root.join("app")).unwrap();
        fs::write(root.join("app").join("main.py"), b"# test\n").unwrap();
    }

    fn touch_venv(root: &Path) -> PathBuf {
        #[cfg(windows)]
        let p = root.join(".venv").join("Scripts").join("python.exe");
        #[cfg(not(windows))]
        let p = root.join(".venv").join("bin").join("python");
        fs::create_dir_all(p.parent().unwrap()).unwrap();
        fs::write(&p, b"").unwrap();
        p
    }

    fn touch_bundled_runtime(resource_dir: &Path) -> PathBuf {
        #[cfg(windows)]
        let p = resource_dir.join("python-runtime").join("python.exe");
        #[cfg(not(windows))]
        let p = resource_dir.join("python-runtime").join("bin").join("python");
        fs::create_dir_all(p.parent().unwrap()).unwrap();
        fs::write(&p, b"").unwrap();
        p
    }

    #[test]
    fn pick_rag_dir_prefers_venv() {
        let tmp = std::env::temp_dir().join(format!("ia-rag-pick-{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let bare = tmp.join("bare");
        let with = tmp.join("with-venv");
        touch_rag_tree(&bare);
        touch_rag_tree(&with);
        touch_venv(&with);
        let chosen = pick_rag_dir(vec![bare.clone(), with.clone()]).unwrap();
        assert_eq!(chosen, with);
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn pick_rag_dir_rejects_non_source() {
        let tmp = std::env::temp_dir().join(format!("ia-rag-bad-{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        assert!(pick_rag_dir(vec![tmp.clone()]).is_none());
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn venv_python_detects_layout() {
        let tmp = std::env::temp_dir().join(format!("ia-rag-venv-{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        touch_rag_tree(&tmp);
        assert!(venv_python(&tmp).is_none());
        touch_venv(&tmp);
        assert!(venv_python(&tmp).is_some());
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn resolve_python_errors_without_venv_bundled_or_env() {
        let _g = ENV_LOCK.lock().unwrap();
        let tmp = std::env::temp_dir().join(format!("ia-rag-novenv-{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        touch_rag_tree(&tmp);
        let prev = std::env::var_os("RAG_PYTHON");
        std::env::remove_var("RAG_PYTHON");
        let err = resolve_python(&tmp, Some(&tmp.join("res"))).unwrap_err();
        assert!(err.contains("No usable Python"), "{err}");
        match prev {
            Some(v) => std::env::set_var("RAG_PYTHON", v),
            None => std::env::remove_var("RAG_PYTHON"),
        }
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn missing_rag_python_env_is_explicit() {
        let _g = ENV_LOCK.lock().unwrap();
        let tmp = std::env::temp_dir().join(format!("ia-rag-misspy-{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        touch_rag_tree(&tmp);
        let prev = std::env::var_os("RAG_PYTHON");
        let missing = tmp.join("no-such-python.exe");
        std::env::set_var("RAG_PYTHON", &missing);
        let err = resolve_python(&tmp, None).unwrap_err();
        assert!(err.contains("missing file"), "{err}");
        match prev {
            Some(v) => std::env::set_var("RAG_PYTHON", v),
            None => std::env::remove_var("RAG_PYTHON"),
        }
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn resolve_python_precedence_env_then_bundled_then_venv() {
        let _g = ENV_LOCK.lock().unwrap();
        let tmp = std::env::temp_dir().join(format!("ia-rag-order-{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let rag = tmp.join("python-rag");
        let res = tmp.join("res");
        let env_py = tmp.join("custom-python.exe");
        touch_rag_tree(&rag);
        fs::write(&env_py, b"").unwrap();
        let bundled = touch_bundled_runtime(&res);
        let venv = touch_venv(&rag);

        let prev = std::env::var_os("RAG_PYTHON");

        // 1. RAG_PYTHON wins when present alongside bundled + venv
        std::env::set_var("RAG_PYTHON", &env_py);
        assert_eq!(resolve_python(&rag, Some(&res)).unwrap(), env_py);

        // 2. Without RAG_PYTHON, bundled resource_dir/python-runtime wins over venv
        std::env::remove_var("RAG_PYTHON");
        assert_eq!(resolve_python(&rag, Some(&res)).unwrap(), bundled);

        // 3. Without bundled runtime, falls back to dev .venv
        assert_eq!(resolve_python(&rag, Some(&tmp.join("empty-res"))).unwrap(), venv);
        assert_eq!(resolve_python(&rag, None).unwrap(), venv);

        match prev {
            Some(v) => std::env::set_var("RAG_PYTHON", v),
            None => std::env::remove_var("RAG_PYTHON"),
        }
        let _ = fs::remove_dir_all(&tmp);
    }

    #[cfg(windows)]
    #[test]
    fn strip_win_verbatim_normalizes_unc_prefixes() {
        assert_eq!(
            strip_win_verbatim(PathBuf::from(r"\\?\D:\Projects\models")),
            PathBuf::from(r"D:\Projects\models")
        );
        assert_eq!(
            strip_win_verbatim(PathBuf::from(r"\\?\UNC\server\share\models")),
            PathBuf::from(r"\\server\share\models")
        );
        assert_eq!(
            strip_win_verbatim(PathBuf::from(r"D:\Projects\models")),
            PathBuf::from(r"D:\Projects\models")
        );
    }

    #[cfg(windows)]
    #[test]
    fn kill_on_close_job_terminates_child_on_drop() {
        let mut child = Command::new("cmd")
            .args(["/c", "set /p _wait="])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .unwrap();
        let job = attach_kill_on_close_job(&child).expect("job object should attach");
        assert!(child.try_wait().unwrap().is_none());
        drop(job);
        let start = Instant::now();
        let exited = loop {
            if let Some(status) = child.try_wait().unwrap() {
                break Some(status);
            }
            if start.elapsed() > Duration::from_secs(3) {
                break None;
            }
            thread::sleep(Duration::from_millis(20));
        };
        if exited.is_none() {
            let _ = child.kill();
            let _ = child.wait();
        }
        assert!(exited.is_some(), "child should terminate when JobGuard drops");
    }
}
