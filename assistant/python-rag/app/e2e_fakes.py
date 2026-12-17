"""Hermetic fakes for CI / e2e_smoke. Enabled only when RAG_E2E_FAKE=1."""

from __future__ import annotations

import logging
from typing import Any, AsyncIterator

from app.core.answer_generator import AnswerGenerator
from app.llm.providers.base import ProviderResult
from app.schemas.knowledge import KnowledgeRecordIn
from app.speech.stt.engine import SttEngine
from app.speech.stt.routes import bind as bind_stt_routes
from app.speech.stt.sessions import SttSessionStore

log = logging.getLogger("rag.e2e")


class FakeSttEngine(SttEngine):
    def __init__(self) -> None:
        super().__init__(model_name="fake.en", device="cpu", compute_type="int8")
        self._model = object()
        self._state = "ready"
        self.calls = 0

    def try_load(self) -> bool:
        self._state = "ready"
        return True

    def transcribe(self, pcm, *, language: str = "en"):
        self.calls += 1
        if getattr(pcm, "size", 0) < 100:
            return "", 1.0
        return "hello world", 12.5


class FakeLlm:
    """Deterministic LLM — no network. Supports ask + stream."""

    def __init__(self) -> None:
        self.complete_calls = 0
        self.stream_calls = 0
        self.last_meta = None

    async def complete(
        self,
        messages,
        *,
        max_tokens: int = 200,
        temperature: float = 0.2,
        mode: Any = None,
        overrides: Any = None,
    ) -> ProviderResult:
        self.complete_calls += 1
        return ProviderResult(text="fake-llm-answer", provider="fake", model="fake-e2e")

    async def stream(
        self,
        messages,
        *,
        max_tokens: int = 200,
        temperature: float = 0.2,
        mode: Any = None,
        overrides: Any = None,
    ) -> AsyncIterator[str]:
        self.stream_calls += 1
        yield "fake "
        yield "stream"


def install_fakes(state: Any, *, seed_kb: bool = True) -> FakeSttEngine:
    """Replace live STT/LLM on AppState. Never log secrets."""
    fake_stt = FakeSttEngine()
    store = state.stt_sessions or SttSessionStore(max_sessions=8, ttl_s=600.0)
    settings = state.settings
    bind_stt_routes(
        fake_stt,
        store,
        getattr(settings, "stt_max_upload_bytes", 8_000_000),
        max_sec=getattr(settings, "stt_max_audio_sec", 60.0),
        window_s=getattr(settings, "stt_max_window_s", 8.0),
        partial_ms=getattr(settings, "stt_partial_interval_ms", 1000),
        silence_ms=getattr(settings, "stt_silence_commit_ms", 900),
        min_speech=getattr(settings, "stt_min_speech_ms", 400),
    )
    state.stt = fake_stt
    state.stt_sessions = store

    fake_llm = FakeLlm()
    state.answers = AnswerGenerator(state.engine, fake_llm, settings)
    # Keep state.llm reference for health probes; answers use FakeLlm

    if seed_kb:
        total = state.repo.stats(str(settings.db_path), None, False, False).total
        if total == 0:
            state.repo.upsert_many(
                [
                    KnowledgeRecordIn(
                        id="e2e-closure-1",
                        question="What is a closure?",
                        answer="A function that captures its lexical scope.",
                        topic="JavaScript",
                        aliases=["closure"],
                    )
                ]
            )
            state.repo.rebuild_fts()
            log.info("E2E seeded KB record e2e-closure-1")

    log.info("E2E fakes installed (STT + LLM)")
    return fake_stt
