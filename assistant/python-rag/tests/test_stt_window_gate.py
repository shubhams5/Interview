"""Step 4 — window cap, finalize clears buffer, latest-wins partials (fake engine)."""

from __future__ import annotations

import struct
import threading
import time

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.speech.stt.engine import SttEngine
from app.speech.stt.infer_gate import SessionInferGate
from app.speech.stt.sessions import SttSessionStore

TOKEN = "test-token-secret"
AUTH = {"Authorization": f"Bearer {TOKEN}"}


class SlowFakeEngine(SttEngine):
    def __init__(self, delay_s: float = 0.15):
        super().__init__(model_name="fake.en", device="cpu", compute_type="int8")
        self._model = object()
        self._state = "ready"
        self.delay_s = delay_s
        self.calls = 0
        self.concurrent = 0
        self.max_concurrent = 0
        self._lock = threading.Lock()
        self.sizes: list[int] = []

    def try_load(self) -> bool:
        return True

    def transcribe(self, pcm, *, language: str = "en"):
        with self._lock:
            self.concurrent += 1
            self.max_concurrent = max(self.max_concurrent, self.concurrent)
            self.calls += 1
            self.sizes.append(int(pcm.size))
        time.sleep(self.delay_s)
        with self._lock:
            self.concurrent -= 1
        if pcm.size < 100:
            return "", 1.0
        return f"words-{pcm.size}", 12.5


class InstantFake(SttEngine):
    def __init__(self):
        super().__init__(model_name="fake.en", device="cpu", compute_type="int8")
        self._model = object()
        self._state = "ready"
        self.calls = 0
        self.last_size = 0

    def try_load(self) -> bool:
        return True

    def transcribe(self, pcm, *, language: str = "en"):
        self.calls += 1
        self.last_size = int(pcm.size)
        if pcm.size < 100:
            return "", 0.5
        return "hello world", 5.0


def _pcm_bytes(seconds: float = 1.0, sr: int = 16000) -> bytes:
    n = int(sr * seconds)
    t = np.linspace(0, seconds, n, dtype=np.float32)
    pcm = (0.1 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
    return struct.pack("<" + "f" * n, *pcm.tolist())


@pytest.fixture
def stt_app(tmp_path, monkeypatch):
    monkeypatch.setenv("RAG_DATA_DIR", str(tmp_path / "ragdata"))
    monkeypatch.setenv("RAG_TOKEN", TOKEN)
    monkeypatch.setenv("RAG_EMBED_ENABLED", "0")
    monkeypatch.setenv("RAG_RERANK_ENABLED", "0")
    monkeypatch.setenv("RAG_STT_PRELOAD", "0")
    monkeypatch.setenv("RAG_STT_MAX_WINDOW_S", "8")

    from app import main as main_mod
    from app.speech.stt import routes as stt_routes
    from app.security import set_token_getter

    with TestClient(main_mod.app) as client:
        yield client, main_mod, stt_routes, set_token_getter


def test_infer_gate_latest_wins_unit():
    gate = SessionInferGate()
    assert gate.begin_partial("s1") == "run"
    assert gate.begin_partial("s1") == "skip"
    assert gate.begin_partial("s1") == "skip"
    assert gate.after_partial("s1") is True  # dirty → re-run
    assert gate.after_partial("s1") is False  # clean exit


def test_window_cap_respected(stt_app):
    client, main_mod, stt_routes, set_token_getter = stt_app
    fake = InstantFake()
    store = SttSessionStore(max_sessions=8, ttl_s=60.0)
    stt_routes.bind(fake, store, upload_limit=8_000_000, max_sec=60.0, window_s=8.0)
    main_mod.state.stt = fake
    set_token_getter(lambda: TOKEN)

    sid = "win-1"
    # 10s of audio with default window 8s → trimmed to <= 8s * 16000
    r = client.post(
        f"/session/{sid}/audio?final=0",
        content=_pcm_bytes(10.0),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r.status_code == 200
    assert fake.calls == 1
    assert fake.last_size <= 8 * 16000
    assert fake.last_size >= int(7.5 * 16000)


def test_buffer_cleared_on_finalize(stt_app):
    client, main_mod, stt_routes, set_token_getter = stt_app
    fake = InstantFake()
    store = SttSessionStore(max_sessions=8, ttl_s=60.0)
    stt_routes.bind(fake, store, upload_limit=8_000_000, max_sec=60.0, window_s=8.0)
    main_mod.state.stt = fake
    set_token_getter(lambda: TOKEN)

    sid = "fin-1"
    client.post(
        f"/session/{sid}/audio?final=1",
        content=_pcm_bytes(1.0),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert store.get_concat(sid) is None or store.get_concat(sid).size == 0
    # Next partial starts from empty — short chunk alone should not call with old audio
    calls_before = fake.calls
    client.post(
        f"/session/{sid}/audio?final=0",
        content=_pcm_bytes(0.2),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    # short < 0.5s → no new transcribe (or empty)
    assert fake.calls == calls_before


def test_no_overlapping_partials_latest_wins(stt_app):
    """TestClient is sync — simulate in-flight via gate, assert skip + dirty re-run."""
    client, main_mod, stt_routes, set_token_getter = stt_app
    fake = InstantFake()
    store = SttSessionStore(max_sessions=8, ttl_s=60.0)
    gate = SessionInferGate()
    stt_routes.bind(
        fake, store, upload_limit=8_000_000, max_sec=60.0, window_s=8.0, gate=gate
    )
    main_mod.state.stt = fake
    set_token_getter(lambda: TOKEN)

    sid = "ov-1"
    pcm = _pcm_bytes(1.0)

    assert gate.begin_partial(sid) == "run"
    # Newer partial while busy → skip, mark dirty (audio still appended)
    r_skip = client.post(
        f"/session/{sid}/audio?final=0",
        content=pcm,
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r_skip.status_code == 200
    body = r_skip.json()
    assert body.get("skipped") is True
    assert body.get("text") == ""
    assert fake.calls == 0  # did not start a second infer

    # Release active + dirty → next real partial may run
    assert gate.after_partial(sid) is True  # dirty from skip
    assert gate.after_partial(sid) is False

    r_run = client.post(
        f"/session/{sid}/audio?final=0",
        content=pcm,
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r_run.status_code == 200
    assert r_run.json().get("skipped") is not True
    assert fake.calls >= 1
    assert r_run.json().get("text") == "hello world"


def test_health_reports_state(stt_app):
    client, main_mod, stt_routes, set_token_getter = stt_app
    fake = InstantFake()
    store = SttSessionStore(max_sessions=4, ttl_s=60.0)
    stt_routes.bind(fake, store, upload_limit=1_000_000, max_sec=60.0, window_s=8.0)
    main_mod.state.stt = fake
    set_token_getter(lambda: TOKEN)

    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["state"] == "ready"
    assert body["max_window_s"] == 8.0
    assert body["partial_interval_ms"] == 600

    ready = client.get("/api/v1/ready")
    assert ready.status_code == 200
    assert "stt_loaded" in ready.json()


def _silence_bytes(seconds: float = 1.0, sr: int = 16000) -> bytes:
    n = int(sr * seconds)
    return b"\x00\x00\x00\x00" * n


def test_silence_skipped_and_final_reuses_fresh_partial(stt_app):
    client, main_mod, stt_routes, set_token_getter = stt_app
    fake = InstantFake()
    store = SttSessionStore(max_sessions=8, ttl_s=60.0)
    stt_routes.bind(fake, store, upload_limit=8_000_000, max_sec=60.0, window_s=8.0)
    main_mod.state.stt = fake
    set_token_getter(lambda: TOKEN)

    sid = "opt-1"
    # Pure silence partial should not call Whisper
    r_sil = client.post(
        f"/session/{sid}/audio?final=0",
        content=_silence_bytes(1.0),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r_sil.status_code == 200
    assert r_sil.json()["text"] == ""
    assert fake.calls == 0

    # Leading silence + 1.0s speech -> leading silence trimmed before transcribe
    r_sp = client.post(
        f"/session/{sid}/audio?final=0",
        content=_silence_bytes(2.0) + _pcm_bytes(1.0),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r_sp.status_code == 200
    assert r_sp.json()["text"] == "hello world"
    assert fake.calls == 1
    assert fake.last_size <= int(1.3 * 16000)

    # Final with no new speech reuses cached partial with 0 extra transcribe calls
    r_fin = client.post(
        f"/session/{sid}/audio?final=1",
        content=_silence_bytes(0.5),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r_fin.status_code == 200
    assert r_fin.json()["text"] == "hello world"
    assert r_fin.json()["infer_ms"] == 0.0
    assert fake.calls == 1

    # Final with new speech DOES re-run transcribe
    r_new = client.post(
        f"/session/{sid}/audio?final=1",
        content=_pcm_bytes(1.0),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r_new.status_code == 200
    assert r_new.json()["text"] == "hello world"
    assert fake.calls == 2
