from __future__ import annotations

import inspect
import logging
import re
import threading
import time
from typing import Any, Iterable, Literal, Optional

import numpy as np


log = logging.getLogger("rag.stt")

SttLoadState = Literal["idle", "loading", "ready", "failed"]

DEFAULT_STT_VOCAB: tuple[str, ...] = (
    "Next.js",
    "Node.js",
    "TypeScript",
    "NestJS",
    "React",
    "PostgreSQL",
    "MongoDB",
    "Kubernetes",
    "Docker",
    "GraphQL",
    "Redis",
)

_SKIP_KB_VOCAB = frozenset(
    {
        "first round strategy",
        "first round intro",
        "current project",
        "ai experience",
        "frontend and ui",
        "system design",
        "coding",
        "hr behavioral",
        "questions to ask interviewers",
        "imported",
        "general",
    }
)


def build_kb_stt_vocab(records: Iterable[dict[str, Any]], *, max_terms: int = 16) -> tuple[str, str]:
    """Build a short initial_prompt and hotwords string from KB topics/tags."""
    terms: list[str] = []
    seen: set[str] = set()

    def _add(raw: str) -> None:
        t = re.sub(r"\s+", " ", str(raw or "")).strip()
        if not t or len(t) > 24 or t.lower() in _SKIP_KB_VOCAB:
            return
        # Canonicalize "Next js" / "Node js" topics
        if t.lower() == "next js":
            t = "Next.js"
        elif t.lower() == "node js":
            t = "Node.js"
        key = t.lower()
        if key not in seen:
            seen.add(key)
            terms.append(t)

    # Seed baseline core terms first so critical tech names are never crowded out
    for base in DEFAULT_STT_VOCAB:
        _add(base)
        if len(terms) >= max_terms:
            break

    if len(terms) < max_terms:
        for rec in records:
            _add(rec.get("topic") or "")
            for tag in rec.get("tags") or []:
                _add(str(tag))
            if len(terms) >= max_terms:
                break

    capped = terms[:max_terms]
    joined = ", ".join(capped)
    return f"Software engineering interview: {joined}.", joined


def _supported_transcribe_params(model: Any) -> frozenset[str]:
    try:
        sig = inspect.signature(model.transcribe)
    except (TypeError, ValueError):
        return frozenset()
    params = sig.parameters
    if any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values()):
        return frozenset({"initial_prompt", "hotwords", "max_new_tokens"})
    return frozenset(params.keys())


class SttEngine:
    """Lazy Faster-Whisper loader. CPU/int8 by default. Load once, reuse."""

    def __init__(
        self,
        model_name: str = "base.en",
        device: str = "cpu",
        compute_type: str = "int8",
        cpu_threads: int = 0,
        initial_prompt: str = "",
        hotwords: str = "",
        vocab_bias_enabled: bool = True,
    ):
        self.model_name = model_name
        self.device = device
        self.compute_type = compute_type
        self.cpu_threads = max(0, int(cpu_threads or 0))
        self.initial_prompt = (initial_prompt or "").strip()
        self.hotwords = (hotwords or "").strip()
        self.vocab_bias_enabled = bool(vocab_bias_enabled)
        self._model: Any = None
        self._lock = threading.Lock()
        self.error: Optional[str] = None
        self.last_load_ms: float = 0.0
        self.last_warmup_ms: float = 0.0
        self._state: SttLoadState = "idle"
        self.last_vad_ms: float = 0.0
        self.last_infer_only_ms: float = 0.0
        self.last_post_ms: float = 0.0

    @property
    def loaded(self) -> bool:
        return self._model is not None

    @property
    def state(self) -> SttLoadState:
        return self._state

    def try_load(self) -> bool:
        if self._model is not None:
            self._state = "ready"
            return True
        with self._lock:
            if self._model is not None:
                self._state = "ready"
                return True
            self._state = "loading"
            try:
                from faster_whisper import WhisperModel

                log.info(
                    "Loading faster-whisper model=%s device=%s compute=%s",
                    self.model_name,
                    self.device,
                    self.compute_type,
                )
                t0 = time.perf_counter()
                kwargs: dict[str, Any] = {
                    "device": self.device,
                    "compute_type": self.compute_type,
                }
                if self.cpu_threads > 0:
                    kwargs["cpu_threads"] = self.cpu_threads
                self._model = WhisperModel(self.model_name, **kwargs)
                self.last_load_ms = (time.perf_counter() - t0) * 1000.0
                self.error = None
                self._state = "ready"
                log.info("STT model ready in %.1fms", self.last_load_ms)
                return True
            except Exception as e:  # noqa: BLE001
                self.error = str(e)
                self._model = None
                self._state = "failed"
                log.error("STT model load failed: %s", e)
                return False

    def warm_silence(self, *, seconds: float = 1.0, sample_rate: int = 16000) -> bool:
        """Run one silent pass so first real utterance avoids cold-start latency."""
        if not self.try_load() or self._model is None:
            return False
        n = max(1, int(sample_rate * seconds))
        silence = np.zeros(n, dtype=np.float32)
        try:
            t0 = time.perf_counter()
            self.transcribe(silence, language="en")
            self.last_warmup_ms = (time.perf_counter() - t0) * 1000.0
            log.info("STT warmup silence=%.1fs in %.1fms", seconds, self.last_warmup_ms)
            return True
        except Exception as e:  # noqa: BLE001
            log.warning("STT warmup failed: %s", e)
            return False

    def preload(self) -> bool:
        """Load model + ~1s silence warm-up. Safe to call from a background thread."""
        if not self.try_load():
            return False
        return self.warm_silence(seconds=1.0)

    def configure_vocab(
        self,
        *,
        enabled: Optional[bool] = None,
        initial_prompt: Optional[str] = None,
        hotwords: Optional[str] = None,
    ) -> None:
        if enabled is not None:
            self.vocab_bias_enabled = bool(enabled)
        if initial_prompt is not None:
            self.initial_prompt = initial_prompt.strip()
        if hotwords is not None:
            self.hotwords = hotwords.strip()

    def transcribe(
        self,
        pcm: np.ndarray,
        *,
        language: str = "en",
        use_vocab_bias: Optional[bool] = None,
    ) -> tuple[str, float]:
        """
        Transcribe mono float32 PCM. Returns (text, infer_ms).
        Raises RuntimeError if model unavailable.
        """
        if not self.try_load() or self._model is None:
            raise RuntimeError(self.error or "STT model not loaded")
        if pcm.size == 0:
            return "", 0.0
        audio = np.asarray(pcm, dtype=np.float32)
        t0 = time.perf_counter()
        kwargs: dict[str, Any] = {
            "language": language,
            "beam_size": 1,
            "best_of": 1,
            "without_timestamps": True,
            "vad_filter": True,
            "condition_on_previous_text": False,
        }
        supported = _supported_transcribe_params(self._model)
        if "max_new_tokens" in supported:
            kwargs["max_new_tokens"] = 64
        bias_on = self.vocab_bias_enabled if use_vocab_bias is None else bool(use_vocab_bias)
        if bias_on:
            if self.initial_prompt and "initial_prompt" in supported:
                kwargs["initial_prompt"] = self.initial_prompt
            if self.hotwords and "hotwords" in supported:
                kwargs["hotwords"] = self.hotwords

        t_call = time.perf_counter()
        segments, _info = self._model.transcribe(audio, **kwargs)
        t_iter = time.perf_counter()
        text = " ".join(seg.text.strip() for seg in segments).strip()
        t_end = time.perf_counter()
        self.last_vad_ms = (t_iter - t_call) * 1000.0
        self.last_infer_only_ms = (t_end - t_iter) * 1000.0
        self.last_post_ms = 0.0
        infer_ms = (t_end - t0) * 1000.0
        return text, infer_ms

    def status(self) -> dict[str, Any]:
        return {
            "model": self.model_name,
            "device": self.device,
            "compute_type": self.compute_type,
            "cpu_threads": self.cpu_threads,
            "loaded": self.loaded,
            "state": self._state,
            "error": self.error,
            "vocab_bias_enabled": self.vocab_bias_enabled,
            "has_initial_prompt": bool(self.initial_prompt),
            "has_hotwords": bool(self.hotwords),
            "last_load_ms": round(self.last_load_ms, 1) if self.last_load_ms else None,
            "last_warmup_ms": round(self.last_warmup_ms, 1) if self.last_warmup_ms else None,
        }
