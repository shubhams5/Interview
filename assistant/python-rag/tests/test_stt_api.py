from __future__ import annotations

import struct

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.speech.stt.engine import SttEngine
from app.speech.stt.sessions import SttSessionStore


class FakeEngine(SttEngine):
    def __init__(self):
        super().__init__(model_name="fake.en", device="cpu", compute_type="int8")
        self._model = object()  # mark loaded
        self.calls = 0

    def try_load(self) -> bool:
        return True

    def transcribe(self, pcm, *, language: str = "en"):
        self.calls += 1
        # Echo length as crude signal
        if pcm.size < 100:
            return "", 1.0
        return "hello world", 12.5


@pytest.fixture
def stt_client(tmp_path, monkeypatch):
    monkeypatch.setenv("RAG_DATA_DIR", str(tmp_path / "ragdata"))
    monkeypatch.setenv("RAG_TOKEN", "test-token-secret")
    monkeypatch.setenv("RAG_EMBED_ENABLED", "0")
    monkeypatch.setenv("RAG_RERANK_ENABLED", "0")
    monkeypatch.setenv("RAG_STT_PRELOAD", "0")

    from app import main as main_mod
    from app.config import Settings
    from app.speech.stt import routes as stt_routes

    with TestClient(main_mod.app) as client:
        # Replace real engine with fake after lifespan
        fake = FakeEngine()
        store = SttSessionStore()
        stt_routes.bind(fake, store, upload_limit=1_000_000)
        main_mod.state.stt = fake
        main_mod.state.stt_sessions = store
        yield client, fake


def _pcm_bytes(seconds: float = 1.0, sr: int = 16000) -> bytes:
    n = int(sr * seconds)
    # quiet sine-ish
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


def test_warmup(stt_client):
    client, _ = stt_client
    r = client.post("/warmup")
    assert r.status_code == 200
    assert r.json()["loaded"] is True


def test_partial_and_final_audio(stt_client):
    client, fake = stt_client
    sid = "test-sess-1"
    # Short buffer → empty partial (<0.5s)
    short = _pcm_bytes(0.2)
    r = client.post(
        f"/session/{sid}/audio?final=0&max_sec=12",
        content=short,
        headers={"X-Sample-Rate": "16000", "Content-Type": "application/octet-stream"},
    )
    assert r.status_code == 200
    assert r.json()["type"] == "partial"
    assert r.json()["text"] == ""
    assert fake.calls == 0

    # Longer → partial text
    long = _pcm_bytes(1.0)
    r2 = client.post(
        f"/session/{sid}/audio?final=0&max_sec=12",
        content=long,
        headers={"X-Sample-Rate": "16000", "Content-Type": "application/octet-stream"},
    )
    assert r2.status_code == 200
    assert r2.json()["type"] == "partial"
    assert r2.json()["text"] == "hello world"
    assert fake.calls == 1

    r3 = client.post(
        f"/session/{sid}/audio?final=1&max_sec=12",
        content=b"",
        headers={"X-Sample-Rate": "16000"},
    )
    assert r3.status_code == 200
    assert r3.json()["type"] == "final"
    assert r3.json()["text"] == "hello world"

    end = client.post(f"/session/{sid}/end")
    assert end.status_code == 200


def test_upload_too_large(stt_client):
    client, _ = stt_client
    # Bind already set 1_000_000 in fixture
    huge = b"\x00" * 1_000_004
    r = client.post(
        "/session/big/audio?final=0",
        content=huge,
        headers={"X-Sample-Rate": "16000"},
    )
    assert r.status_code == 413


def test_multiple_sessions_isolated(stt_client):
    client, fake = stt_client
    pcm = _pcm_bytes(1.0)
    client.post(
        "/session/a/audio?final=0",
        content=pcm,
        headers={"X-Sample-Rate": "16000"},
    )
    client.post(
        "/session/b/audio?final=0",
        content=pcm,
        headers={"X-Sample-Rate": "16000"},
    )
    assert fake.calls == 2
    client.post("/session/a/end")
    client.post("/session/b/end")


def test_api_v1_health_stt_endpoint(stt_client):
    client, _ = stt_client
    # Phase 6: /health is liveness-only; STT lives at /health/stt
    assert client.get("/api/v1/health").json()["alive"] is True
    r = client.get("/api/v1/health/stt")
    assert r.status_code == 200
    assert r.json()["model"] == "fake.en"
