"""
Step 10 — hermetic FastAPI e2e (fake STT + fake LLM). No mic / models / network.
"""

from __future__ import annotations

import json
import struct
from types import SimpleNamespace

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.core.answer_generator import AnswerGenerator
from app.core.latency import assert_latency_keys
from app.llm.providers.base import ProviderResult
from app.llm.providers.ollama import OllamaProvider
from app.llm.providers.openrouter import OpenRouterProvider
from app.llm.providers.orchestrator import LlmOrchestrator
from app.llm.registry import ProviderRegistry
from app.speech.stt.engine import SttEngine
from app.speech.stt.sessions import SttSessionStore

TOKEN = "e2e-hermetic-token"
AUTH = {"Authorization": f"Bearer {TOKEN}"}


class FakeStt(SttEngine):
    def __init__(self):
        super().__init__(model_name="fake.en", device="cpu", compute_type="int8")
        self._model = object()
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


class FakeLlm:
    def __init__(self):
        self.complete_calls = 0
        self.stream_calls = 0
        self.last_meta = None

    async def complete(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
        self.complete_calls += 1
        return ProviderResult(text="fake-llm-answer", provider="fake", model="fake")

    async def stream(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
        self.stream_calls += 1
        yield "tok-a "
        yield "tok-b"


def _pcm_bytes(seconds: float = 1.0, sr: int = 16000) -> bytes:
    n = int(sr * seconds)
    t = np.linspace(0, seconds, n, dtype=np.float32)
    pcm = (0.1 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
    return struct.pack("<" + "f" * n, *pcm.tolist())


def _parse_sse(text: str) -> list[dict]:
    events = []
    for block in text.split("\n\n"):
        line = block.strip()
        if not line.startswith("data:"):
            continue
        payload = line[5:].strip()
        if payload == "[DONE]":
            continue
        try:
            events.append(json.loads(payload))
        except json.JSONDecodeError:
            continue
    return events


@pytest.fixture
def e2e(tmp_path, monkeypatch):
    monkeypatch.setenv("RAG_DATA_DIR", str(tmp_path / "ragdata"))
    monkeypatch.setenv("RAG_TOKEN", TOKEN)
    monkeypatch.setenv("RAG_EMBED_ENABLED", "0")
    monkeypatch.setenv("RAG_RERANK_ENABLED", "0")
    monkeypatch.setenv("RAG_STT_PRELOAD", "0")
    monkeypatch.setenv("RAG_HOST", "127.0.0.1")
    monkeypatch.delenv("RAG_E2E_FAKE", raising=False)

    from app import main as main_mod
    from app.speech.stt import routes as stt_routes
    from app.security import set_token_getter

    with TestClient(main_mod.app) as client:
        fake_stt = FakeStt()
        store = SttSessionStore(max_sessions=8, ttl_s=60.0)
        stt_routes.bind(fake_stt, store, upload_limit=1_000_000, max_sec=60.0, window_s=8.0)
        main_mod.state.stt = fake_stt
        main_mod.state.stt_sessions = store
        fake_llm = FakeLlm()
        main_mod.state.answers = AnswerGenerator(
            main_mod.state.engine, fake_llm, main_mod.state.settings
        )
        set_token_getter(lambda: TOKEN)

        # Seed exact KB row via API
        r = client.post(
            "/api/v1/knowledge/import",
            headers=AUTH,
            json={
                "records": [
                    {
                        "id": "e2e-closure-1",
                        "question": "What is a closure?",
                        "answer": "A function that captures its lexical scope.",
                        "topic": "JavaScript",
                        "aliases": ["closure"],
                    }
                ]
            },
        )
        assert r.status_code == 200, r.text
        yield SimpleNamespace(client=client, stt=fake_stt, llm=fake_llm, main=main_mod)


def test_ready_and_health(e2e):
    c = e2e.client
    h = c.get("/api/v1/health")
    assert h.status_code == 200
    assert h.json()["ok"] is True
    ready = c.get("/api/v1/ready")
    assert ready.status_code == 200
    body = ready.json()
    assert body["ready"] is True
    assert body["app_id"] == "interview-assistant"


def test_reject_missing_and_wrong_token(e2e):
    c = e2e.client
    assert c.post("/api/v1/assistant/ask", json={"question": "x"}).status_code == 401
    bad = c.post(
        "/api/v1/assistant/ask",
        json={"question": "x"},
        headers={"Authorization": "Bearer wrong"},
    )
    assert bad.status_code == 401


def test_stt_happy_path(e2e):
    c = e2e.client
    sid = "e2e-stt"
    long = _pcm_bytes(1.0)
    r = c.post(
        f"/session/{sid}/audio?final=0&max_sec=12",
        content=long,
        headers={**AUTH, "X-Sample-Rate": "16000", "Content-Type": "application/octet-stream"},
    )
    assert r.status_code == 200
    assert r.json()["text"] == "hello world"
    assert e2e.stt.calls >= 1
    fin = c.post(
        f"/session/{sid}/audio?final=1&max_sec=12",
        content=b"",
        headers={**AUTH, "X-Sample-Rate": "16000"},
    )
    assert fin.status_code == 200
    assert fin.json()["type"] == "final"


def test_exact_kb_bypasses_llm(e2e):
    c = e2e.client
    before = e2e.llm.complete_calls
    r = c.post(
        "/api/v1/assistant/ask",
        headers=AUTH,
        json={"question": "What is a closure?", "answer_length": "quick"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["answer_type"] == "kb_grounded"
    assert "lexical" in body["answer"].lower() or "function" in body["answer"].lower()
    assert e2e.llm.complete_calls == before
    assert body.get("request_id")
    assert body.get("latency")
    assert assert_latency_keys(body["latency"]) == []


def test_provider_fallback_after_429(e2e, monkeypatch):
    """Wire real orchestrator; first provider 429 → second succeeds."""
    main_mod = e2e.main
    reg = ProviderRegistry()
    reg.set_key("groq", "k")
    reg.set_key("gemini", "k")
    reg.set_order(["groq", "gemini"])
    for pid in ("openrouter", "ollama"):
        reg.update_spec(pid, {"enabled": False})
    orch = LlmOrchestrator(
        OpenRouterProvider(api_key="x"),
        OllamaProvider(),
        mode="chain",
        registry=reg,
    )

    async def fake_complete_with_retry(self, prov, messages, *, model, max_tokens, temperature):
        if prov.name == "groq":
            return ProviderResult(
                error="rate limited",
                provider="groq",
                meta={"http_status": 429, "retry_after_s": 5.0},
            )
        return ProviderResult(text="from-gemini-after-429", provider="gemini", model=model)

    monkeypatch.setattr(LlmOrchestrator, "_complete_with_retry", fake_complete_with_retry)
    main_mod.state.llm = orch
    main_mod.state.answers = AnswerGenerator(main_mod.state.engine, orch, main_mod.state.settings)

    r = e2e.client.post(
        "/api/v1/assistant/ask",
        headers=AUTH,
        json={
            "question": "Totally unknown xyzzy quantum photosynthesis?",
            "answer_length": "quick",
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert "from-gemini-after-429" in (body.get("answer") or "")
    assert body.get("llm_provider") == "gemini"
    assert body.get("llm_used_fallback") is True
    assert reg.cooldown.is_cooling("groq")


def test_stream_completes_with_timing(e2e):
    c = e2e.client
    # KB exact stream — no LLM; still emits done + latency
    with c.stream(
        "POST",
        "/api/v1/assistant/stream",
        headers=AUTH,
        json={"question": "What is a closure?", "answer_length": "quick"},
    ) as resp:
        assert resp.status_code == 200
        text = "".join(resp.iter_text())
    events = _parse_sse(text)
    assert events
    assert events[0].get("event") == "meta"
    done = next(e for e in events if e.get("event") == "done")
    assert done.get("request_id")
    assert done.get("latency")
    assert assert_latency_keys(done["latency"]) == []
    assert "answer_complete" in done["latency"]["stages_ms"]

    # LLM stream path (unknown question)
    with c.stream(
        "POST",
        "/api/v1/assistant/stream",
        headers=AUTH,
        json={"question": "What is xyzzy-e2e-unique-topic?", "answer_length": "quick"},
    ) as resp2:
        assert resp2.status_code == 200
        text2 = "".join(resp2.iter_text())
    events2 = _parse_sse(text2)
    tokens = [e for e in events2 if e.get("event") == "token"]
    done2 = next(e for e in events2 if e.get("event") == "done")
    assert tokens  # FakeLlm yielded tokens
    assert assert_latency_keys(done2["latency"]) == []
    assert "first_token" in done2["latency"]["stages_ms"] or "answer_complete" in done2[
        "latency"
    ]["stages_ms"]
