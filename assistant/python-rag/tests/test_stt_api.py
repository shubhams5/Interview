from __future__ import annotations

import struct

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.speech.stt.engine import SttEngine
from app.speech.stt.sessions import SttSessionStore

TOKEN = "test-token-secret"
AUTH = {"Authorization": f"Bearer {TOKEN}"}


class FakeEngine(SttEngine):
    def __init__(self):
        super().__init__(model_name="fake.en", device="cpu", compute_type="int8")
        self._model = object()  # mark loaded
        self._state = "ready"
        self.calls = 0

    def try_load(self) -> bool:
        self._state = "ready"
        return True

    def transcribe(self, pcm, *, language: str = "en"):
        self.calls += 1
        if pcm.size < 100:
            return "", 1.0
        return "hello world", 12.5


@pytest.fixture
def stt_client(tmp_path, monkeypatch):
    monkeypatch.setenv("RAG_DATA_DIR", str(tmp_path / "ragdata"))
    monkeypatch.setenv("RAG_TOKEN", TOKEN)
    monkeypatch.setenv("RAG_EMBED_ENABLED", "0")
    monkeypatch.setenv("RAG_RERANK_ENABLED", "0")
    monkeypatch.setenv("RAG_STT_PRELOAD", "0")

    from app import main as main_mod
    from app.speech.stt import routes as stt_routes
    from app.security import set_token_getter

    with TestClient(main_mod.app) as client:
        fake = FakeEngine()
        store = SttSessionStore(max_sessions=8, ttl_s=2.0)
        stt_routes.bind(fake, store, upload_limit=1_000_000, max_sec=60.0)
        main_mod.state.stt = fake
        main_mod.state.stt_sessions = store
        set_token_getter(lambda: TOKEN)
        yield client, fake


def _pcm_bytes(seconds: float = 1.0, sr: int = 16000) -> bytes:
    n = int(sr * seconds)
    t = np.linspace(0, seconds, n, dtype=np.float32)
    pcm = (0.1 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
    return struct.pack("<" + "f" * n, *pcm.tolist())


def test_stt_health_and_ready(stt_client):
    client, fake = stt_client
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["loaded"] is True
    assert body["service"] == "fastapi-stt"

    ready = client.get("/ready")
    assert ready.status_code == 200
    assert ready.json()["ready"] is True


def test_warmup_requires_auth(stt_client):
    client, _ = stt_client
    assert client.post("/warmup").status_code == 401
    r = client.post("/warmup", headers=AUTH)
    assert r.status_code == 200
    assert r.json()["loaded"] is True


def test_audio_preflight_allows_capture_source_header(stt_client):
    client, _ = stt_client
    response = client.options(
        "/session/mic-test/audio?final=0&max_sec=8",
        headers={
            "Origin": "tauri://localhost",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": (
                "authorization,content-type,x-audio-source,x-sample-rate"
            ),
        },
    )
    assert response.status_code == 200


def test_partial_and_final_audio(stt_client):
    client, fake = stt_client
    sid = "test-sess-1"
    short = _pcm_bytes(0.2)
    r = client.post(
        f"/session/{sid}/audio?final=0&max_sec=12",
        content=short,
        headers={**AUTH, "X-Sample-Rate": "16000", "Content-Type": "application/octet-stream"},
    )
    assert r.status_code == 200
    assert r.json()["type"] == "partial"
    assert r.json()["text"] == ""
    assert fake.calls == 0

    long = _pcm_bytes(1.0)
    r2 = client.post(
        f"/session/{sid}/audio?final=0&max_sec=12",
        content=long,
        headers={**AUTH, "X-Sample-Rate": "16000", "Content-Type": "application/octet-stream"},
    )
    assert r2.status_code == 200
    assert r2.json()["type"] == "partial"
    assert r2.json()["text"] == "hello world"
    assert fake.calls == 1

    r3 = client.post(
        f"/session/{sid}/audio?final=1&max_sec=12",
        content=b"",
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r3.status_code == 200
    assert r3.json()["type"] == "final"
    assert r3.json()["text"] == "hello world"

    end = client.post(f"/session/{sid}/end", headers=AUTH)
    assert end.status_code == 200


def test_audio_unauthenticated_401(stt_client):
    client, _ = stt_client
    r = client.post(
        "/session/x/audio?final=0",
        content=_pcm_bytes(0.5),
        headers={"X-Sample-Rate": "16000"},
    )
    assert r.status_code == 401


def test_upload_too_large(stt_client):
    client, _ = stt_client
    huge = b"\x00" * 1_000_004
    r = client.post(
        "/session/big/audio?final=0",
        content=huge,
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r.status_code == 413


def test_invalid_pcm_alignment(stt_client):
    client, _ = stt_client
    r = client.post(
        "/session/bad/audio?final=0",
        content=b"\x00\x01\x02",
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r.status_code == 400
    assert "multiple of 4" in r.json()["detail"]


def test_excessive_max_sec_rejected(stt_client):
    client, _ = stt_client
    r = client.post(
        "/session/s/audio?final=0&max_sec=999",
        content=_pcm_bytes(0.2),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r.status_code == 400


def test_abandoned_session_cleanup(stt_client):
    client, _ = stt_client
    from app.speech.stt import routes as stt_routes
    import time

    store = stt_routes.sessions
    assert store is not None
    store.ttl_s = 0.05
    client.post(
        "/session/old/audio?final=0",
        content=_pcm_bytes(0.2),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert store.active_count() >= 1
    time.sleep(0.08)
    n = store.cleanup_abandoned()
    assert n >= 1
    assert store.active_count() == 0


def test_multiple_sessions_isolated(stt_client):
    client, fake = stt_client
    pcm = _pcm_bytes(1.0)
    client.post(
        "/session/a/audio?final=0",
        content=pcm,
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    client.post(
        "/session/b/audio?final=0",
        content=pcm,
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert fake.calls == 2
    client.post("/session/a/end", headers=AUTH)
    client.post("/session/b/end", headers=AUTH)


def test_api_v1_health_stt_endpoint(stt_client):
    client, _ = stt_client
    assert client.get("/api/v1/health").json()["alive"] is True
    r = client.get("/api/v1/health/stt")
    assert r.status_code == 200
    assert r.json()["model"] == "fake.en"
