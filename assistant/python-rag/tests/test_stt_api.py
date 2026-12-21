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


def test_stt_prompt_and_hotwords_passthrough_and_fallback():
    from app.speech.stt.engine import build_kb_stt_vocab

    class Seg:
        def __init__(self, text: str):
            self.text = text

    class ModelWithHotwords:
        def __init__(self):
            self.calls: list[dict] = []

        def transcribe(
            self,
            audio,
            *,
            language=None,
            beam_size=5,
            best_of=5,
            without_timestamps=False,
            vad_filter=False,
            condition_on_previous_text=True,
            initial_prompt=None,
            hotwords=None,
        ):
            self.calls.append(
                {
                    "initial_prompt": initial_prompt,
                    "hotwords": hotwords,
                    "language": language,
                }
            )
            return [Seg("Next.js test")], None

    class LegacyModelNoHotwords:
        def __init__(self):
            self.calls: list[dict] = []

        def transcribe(
            self,
            audio,
            *,
            language=None,
            beam_size=5,
            best_of=5,
            without_timestamps=False,
            vad_filter=False,
            condition_on_previous_text=True,
            initial_prompt=None,
        ):
            self.calls.append({"initial_prompt": initial_prompt})
            return [Seg("legacy ok")], None

    pcm = np.ones(1600, dtype=np.float32) * 0.1
    m = ModelWithHotwords()
    eng = SttEngine(
        initial_prompt="Interview: Next.js, Node.js",
        hotwords="Next.js, Node.js",
        vocab_bias_enabled=True,
    )
    eng._model = m
    eng._state = "ready"

    text, _ = eng.transcribe(pcm)
    assert text == "Next.js test"
    assert m.calls[-1]["initial_prompt"] == "Interview: Next.js, Node.js"
    assert m.calls[-1]["hotwords"] == "Next.js, Node.js"

    # Turn off setting -> neither passed
    eng.configure_vocab(enabled=False)
    eng.transcribe(pcm)
    assert m.calls[-1]["initial_prompt"] is None
    assert m.calls[-1]["hotwords"] is None

    # Empty strings -> neither passed even if enabled
    eng.configure_vocab(enabled=True, initial_prompt="", hotwords="   ")
    eng.transcribe(pcm)
    assert m.calls[-1]["initial_prompt"] is None
    assert m.calls[-1]["hotwords"] is None

    # Unsupported hotwords in older transcriber -> clean fallback
    legacy = LegacyModelNoHotwords()
    eng2 = SttEngine(
        initial_prompt="Interview: Next.js",
        hotwords="Next.js",
        vocab_bias_enabled=True,
    )
    eng2._model = legacy
    eng2._state = "ready"
    text2, _ = eng2.transcribe(pcm)
    assert text2 == "legacy ok"
    assert legacy.calls[-1]["initial_prompt"] == "Interview: Next.js"

    # KB vocabulary builder caps terms cleanly
    prompt, hw = build_kb_stt_vocab(
        [{"topic": "Next js", "tags": ["App Router", "SSR"]}, {"topic": "Docker", "tags": ["Compose"]}],
        max_terms=14,
    )
    assert "Next.js" in prompt and "Docker" in hw
    assert len(hw.split(",")) <= 14


def test_stt_settings_api_requires_auth_and_updates_engine(stt_client):
    client, fake = stt_client
    assert client.put("/api/v1/stt/settings", json={"vocab_bias_enabled": False}).status_code == 401
    r = client.put(
        "/api/v1/stt/settings",
        headers=AUTH,
        json={
            "vocab_bias_enabled": True,
            "initial_prompt": "Custom prompt",
            "hotwords": "Next.js, Redis",
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert body["vocab_bias_enabled"] is True
    assert body["initial_prompt"] == "Custom prompt"
    assert body["hotwords"] == "Next.js, Redis"
    assert fake.initial_prompt == "Custom prompt"
    assert fake.hotwords == "Next.js, Redis"

    r_off = client.put(
        "/api/v1/stt/settings",
        headers=AUTH,
        json={"vocab_bias_enabled": False},
    )
    assert r_off.status_code == 200
    assert fake.vocab_bias_enabled is False

    r_get = client.get("/api/v1/stt/settings", headers=AUTH)
    assert r_get.status_code == 200
    gbody = r_get.json()
    assert gbody["max_window_s"] == 8.0
    assert gbody["max_utterance_s"] == 60.0
    assert gbody["partial_interval_ms"] == 600
    assert gbody["silence_commit_ms"] == 900
    assert gbody["min_speech_ms"] == 400
    assert gbody["sample_rate"] == 16000


def test_stt_engine_prefers_bundled_model_dir_and_falls_back_to_hf(tmp_path, monkeypatch):
    import sys
    from types import ModuleType
    from app.speech.stt.engine import SttEngine

    models_root = tmp_path / "models"
    bundled = models_root / "faster-whisper-base.en"
    bundled.mkdir(parents=True)
    (bundled / "model.bin").write_bytes(b"weights")

    # 1. Bundled directory present via RAG_STT_MODEL_DIR -> resolves local + local_files_only=True
    monkeypatch.setenv("RAG_STT_MODEL_DIR", str(models_root))
    captured: list[tuple[str, dict]] = []

    class FakeWhisperModel:
        def __init__(self, model_size_or_path, **kwargs):
            captured.append((model_size_or_path, kwargs))

    fake_fw = ModuleType("faster_whisper")
    fake_fw.WhisperModel = FakeWhisperModel  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "faster_whisper", fake_fw)

    eng = SttEngine(model_name="base.en")
    assert eng.resolve_model_source() == (str(bundled), True)
    assert eng.try_load() is True
    assert captured[-1][0] == str(bundled)
    assert captured[-1][1]["local_files_only"] is True

    # 2. Bundled folder missing -> falls back cleanly to model id for HF download
    empty_models = tmp_path / "empty-models"
    empty_models.mkdir()
    monkeypatch.setenv("RAG_STT_MODEL_DIR", str(empty_models))
    eng2 = SttEngine(model_name="tiny.en")
    assert eng2.resolve_model_source(models_dir=empty_models) == ("tiny.en", False)
    assert eng2.try_load() is True
    assert captured[-1][0] == "tiny.en"
    assert "local_files_only" not in captured[-1][1]


def test_stt_engine_strips_windows_verbatim_prefix(tmp_path, monkeypatch):
    import os
    from pathlib import Path
    from app.speech.stt.engine import _strip_win_verbatim, SttEngine

    assert str(_strip_win_verbatim(Path(r"\\?\D:\models\faster-whisper-base.en"))) == r"D:\models\faster-whisper-base.en"
    assert str(_strip_win_verbatim(Path(r"\\?\UNC\srv\share\models"))) == r"\\srv\share\models"

    if os.name == "nt":
        models_root = tmp_path / "models"
        bundled = models_root / "faster-whisper-base.en"
        bundled.mkdir(parents=True)
        (bundled / "model.bin").write_bytes(b"weights")
        monkeypatch.setenv("RAG_STT_MODEL_DIR", f"\\\\?\\{models_root.resolve()}")
        eng = SttEngine(model_name="base.en")
        src, is_local = eng.resolve_model_source()
        assert is_local is True
        assert not src.startswith("\\\\?\\")
        assert src == str(bundled.resolve())
