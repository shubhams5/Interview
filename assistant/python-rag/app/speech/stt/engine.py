from __future__ import annotations

import logging
import threading
import time
from typing import Any, Literal, Optional

import numpy as np


log = logging.getLogger("rag.stt")

SttLoadState = Literal["idle", "loading", "ready", "failed"]


class SttEngine:
    """Lazy Faster-Whisper loader. CPU/int8 by default. Load once, reuse."""

    def __init__(
        self,
        model_name: str = "base.en",
        device: str = "cpu",
        compute_type: str = "int8",
    ):
        self.model_name = model_name
        self.device = device
        self.compute_type = compute_type
        self._model: Any = None
        self._lock = threading.Lock()
        self.error: Optional[str] = None
        self.last_load_ms: float = 0.0
        self.last_warmup_ms: float = 0.0
        self._state: SttLoadState = "idle"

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
                self._model = WhisperModel(
                    self.model_name,
                    device=self.device,
                    compute_type=self.compute_type,
                )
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

    def transcribe(self, pcm: np.ndarray, *, language: str = "en") -> tuple[str, float]:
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
        segments, _info = self._model.transcribe(
            audio,
            language=language,
            beam_size=1,
            vad_filter=True,
            condition_on_previous_text=False,
        )
        text = " ".join(seg.text.strip() for seg in segments).strip()
        infer_ms = (time.perf_counter() - t0) * 1000.0
        return text, infer_ms

    def status(self) -> dict[str, Any]:
        return {
            "model": self.model_name,
            "device": self.device,
            "compute_type": self.compute_type,
            "loaded": self.loaded,
            "state": self._state,
            "error": self.error,
            "last_load_ms": round(self.last_load_ms, 1) if self.last_load_ms else None,
            "last_warmup_ms": round(self.last_warmup_ms, 1) if self.last_warmup_ms else None,
        }
