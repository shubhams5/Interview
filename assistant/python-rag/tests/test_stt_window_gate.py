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
    fake = SlowFakeEngine(delay_s=0.0)
    store = SttSessionStore(max_sessions=8, ttl_s=60.0)
    stt_routes.bind(fake, store, upload_limit=8_000_000, max_sec=60.0, window_s=8.0, utterance_s=60.0)
    main_mod.state.stt = fake
    set_token_getter(lambda: TOKEN)

    sid = "win-1"
    # 10s of audio with preview window 8s: partial bounds each transcribe call to <= 8s
    # while keeping all 10s in the session store for finalization.
    r = client.post(
        f"/session/{sid}/audio?final=0",
        content=_pcm_bytes(10.0),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r.status_code == 200
    assert fake.calls >= 1
    assert all(sz <= 8 * 16000 for sz in fake.sizes)
    stored = store.get_concat(sid)
    assert stored is not None and stored.shape[0] == 10 * 16000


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


class SliceTrackingFake(SttEngine):
    """Fake transcriber that emits deterministic token-tagged words proportional to slice samples."""

    def __init__(self, words_per_call: list[str] | None = None):
        super().__init__(model_name="fake.en", device="cpu", compute_type="int8")
        self._model = object()
        self._state = "ready"
        self.sizes: list[int] = []
        self.total_samples_seen = 0
        self._script = list(words_per_call or [])

    def try_load(self) -> bool:
        return True

    def transcribe(self, pcm, *, language: str = "en"):
        n = int(pcm.size)
        self.sizes.append(n)
        self.total_samples_seen += n
        if n < 100:
            return "", 0.5
        if self._script:
            return self._script.pop(0), 5.0
        # Include exact sample-derived marker + overlap test word to check full coverage
        sec = round(n / 16000.0, 2)
        return f"seg-{len(self.sizes)}-{sec}s", 5.0


def _speech_with_pauses(seconds: float, pause_every_s: float = 4.0, sr: int = 16000) -> bytes:
    """Synthesize speech-level sine bursts separated by quiet 200ms pauses."""
    n = int(sr * seconds)
    t = np.linspace(0, seconds, n, dtype=np.float32)
    pcm = (0.12 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
    pause_len = int(sr * 0.2)
    pos = int(sr * pause_every_s)
    while pos + pause_len < n:
        pcm[pos : pos + pause_len] = 0.0
        pos += int(sr * pause_every_s)
    return struct.pack("<" + "f" * n, *pcm.tolist())


def test_long_25s_and_55s_utterances_preserve_full_audio_and_bound_partials(stt_app):
    """Regression: 25s and 55s utterances transcribe all audio while keeping partial slices <= 8s."""
    client, main_mod, stt_routes, set_token_getter = stt_app
    set_token_getter(lambda: TOKEN)

    for duration_s, sid in [(25, "long-25s"), (55, "long-55s")]:
        fake = SliceTrackingFake()
        store = SttSessionStore(max_sessions=8, ttl_s=60.0)
        stt_routes.bind(fake, store, upload_limit=8_000_000, max_sec=60.0, window_s=8.0, utterance_s=60.0)
        main_mod.state.stt = fake

        # Stream in 2.5s chunks (simulating periodic partial uploads) + final 0s tail flush
        chunk_s = 2.5
        sent_s = 0.0
        partial_sizes: list[int] = []
        while sent_s < duration_s:
            step = min(chunk_s, duration_s - sent_s)
            before = len(fake.sizes)
            r = client.post(
                f"/session/{sid}/audio?final=0&max_sec=8",
                content=_speech_with_pauses(step),
                headers={**AUTH, "X-Sample-Rate": "16000"},
            )
            assert r.status_code == 200
            partial_sizes.extend(fake.sizes[before:])
            sent_s += step

        # Partial transcribe slices never grow past the 8s preview window
        assert partial_sizes
        assert all(sz <= 8 * 16000 for sz in partial_sizes)

        # Stored audio was never trimmed away
        stored = store.get_concat(sid)
        assert stored is not None
        assert stored.shape[0] == duration_s * 16000

        # Finalize with max_sec=60 (up to stt_max_utterance_s)
        r_fin = client.post(
            f"/session/{sid}/audio?final=1&max_sec=60",
            content=b"",
            headers={**AUTH, "X-Sample-Rate": "16000"},
        )
        assert r_fin.status_code == 200
        final_text = r_fin.json()["text"]
        committed_calls = [s for s in final_text.split() if s.startswith("seg-")]
        # Multiple committed chunks + final tail all present (never truncated to last 8s)
        assert len(committed_calls) >= (duration_s // 8) + 1
        assert fake.sizes[-1] <= 8 * 16000


def test_join_transcript_chunks_dedupes_overlap_and_final_skips_partial_cache_on_long_audio(stt_app):
    from app.speech.stt.routes import _quietest_cut_index, join_transcript_chunks

    assert join_transcript_chunks("Suppose you are building", "are building a distributed cache") == (
        "Suppose you are building a distributed cache"
    )
    assert join_transcript_chunks("hello world,", "world how are you") == "hello world, how are you"
    assert join_transcript_chunks("first part", "second part") == "first part second part"

    # Quietest cut picks inside the silent gap
    sr = 16000
    pcm = np.full(sr * 6, 0.2, dtype=np.float32)
    pcm[int(sr * 3.5) : int(sr * 3.8)] = 0.0001
    cut = _quietest_cut_index(pcm, int(sr * 2.5), int(sr * 5.0), sr)
    assert int(sr * 3.4) <= cut <= int(sr * 3.9)

    # Final must NOT reuse a cached partial when chunk commitment occurred (does not cover full buffer alone)
    client, main_mod, stt_routes, set_token_getter = stt_app
    fake = SliceTrackingFake(
        words_per_call=[
            "Suppose you are building",
            "are building a service",
            "a service with queues",
        ]
    )
    store = SttSessionStore(max_sessions=8, ttl_s=60.0)
    stt_routes.bind(fake, store, upload_limit=8_000_000, max_sec=60.0, window_s=8.0, utterance_s=60.0)
    main_mod.state.stt = fake
    set_token_getter(lambda: TOKEN)

    sid = "join-1"
    r_p = client.post(
        f"/session/{sid}/audio?final=0&max_sec=8",
        content=_speech_with_pauses(10.0),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r_p.status_code == 200
    assert r_p.json()["text"] == "Suppose you are building a service"
    calls_after_partial = len(fake.sizes)

    # Final with pure silence tail still transcribes final tail when covers_full_buffer is False, or joins cleanly
    r_f = client.post(
        f"/session/{sid}/audio?final=1&max_sec=60",
        content=_pcm_bytes(1.0),
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert r_f.status_code == 200
    assert len(fake.sizes) == calls_after_partial + 1
    assert r_f.json()["text"] == "Suppose you are building a service with queues"


def test_frontend_stt_limits_defaults_do_not_drift_from_backend_config():
    import re
    from pathlib import Path
    from app.config import Settings

    s = Settings()
    ts_path = (
        Path(__file__).resolve().parents[2]
        / "src"
        / "features"
        / "transcription"
        / "sttLimits.ts"
    )
    src = ts_path.read_text(encoding="utf-8")

    def _num(field: str) -> float:
        m = re.search(rf"\b{field}\s*:\s*(\d+(?:\.\d+)?)", src)
        assert m is not None, f"Missing {field} in sttLimits.ts"
        return float(m.group(1))

    assert _num("chunkMs") == float(s.stt_partial_interval_ms)
    assert _num("silenceCommitMs") == float(s.stt_silence_commit_ms)
    assert _num("minSpeechMs") == float(s.stt_min_speech_ms)
    assert _num("maxWindowSec") == float(s.stt_max_window_s)
    assert _num("maxUtteranceSec") == float(s.stt_max_utterance_s)
