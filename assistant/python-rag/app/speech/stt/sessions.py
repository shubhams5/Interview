from __future__ import annotations

import threading
import time
from typing import Optional

import numpy as np


class SttSessionStore:
    """In-memory PCM buffers per session id. Thread-safe with TTL + capacity."""

    def __init__(
        self,
        *,
        max_sessions: int = 32,
        ttl_s: float = 600.0,
    ) -> None:
        self._sessions: dict[str, list[np.ndarray]] = {}
        self._touched: dict[str, float] = {}
        self._last_partial: dict[str, str] = {}
        self._partial_full_buffer: dict[str, bool] = {}
        self._dirty_speech: dict[str, bool] = {}
        self._committed_samples: dict[str, int] = {}
        self._committed_text: dict[str, str] = {}
        self._lock = threading.Lock()
        self.max_sessions = max_sessions
        self.ttl_s = ttl_s

    def _drop_unlocked(self, sid: str) -> None:
        self._sessions.pop(sid, None)
        self._touched.pop(sid, None)
        self._last_partial.pop(sid, None)
        self._partial_full_buffer.pop(sid, None)
        self._dirty_speech.pop(sid, None)
        self._committed_samples.pop(sid, None)
        self._committed_text.pop(sid, None)

    def _purge_unlocked(self, now: Optional[float] = None) -> int:
        now = time.monotonic() if now is None else now
        dead = [
            sid
            for sid, ts in self._touched.items()
            if (now - ts) > self.ttl_s
        ]
        for sid in dead:
            self._drop_unlocked(sid)
        return len(dead)

    def cleanup_abandoned(self) -> int:
        with self._lock:
            return self._purge_unlocked()

    def append(self, sid: str, pcm: np.ndarray) -> None:
        if pcm.size == 0:
            return
        arr = np.asarray(pcm, dtype=np.float32)
        has_speech = bool(np.max(np.abs(arr)) >= 0.002)
        with self._lock:
            self._purge_unlocked()
            if sid not in self._sessions and len(self._sessions) >= self.max_sessions:
                # Evict oldest abandoned-ish session
                oldest = min(self._touched, key=self._touched.get) if self._touched else None
                if oldest:
                    self._drop_unlocked(oldest)
            self._sessions.setdefault(sid, []).append(arr)
            if has_speech:
                self._dirty_speech[sid] = True
                self._partial_full_buffer[sid] = False
            self._touched[sid] = time.monotonic()

    def set_partial_result(
        self, sid: str, text: str, *, covers_full_buffer: bool = False
    ) -> None:
        with self._lock:
            self._last_partial[sid] = text
            self._partial_full_buffer[sid] = bool(covers_full_buffer)
            self._dirty_speech[sid] = False

    def get_fresh_partial(self, sid: str) -> Optional[str]:
        with self._lock:
            if sid not in self._last_partial:
                return None
            if not self._partial_full_buffer.get(sid, False):
                return None
            if self._dirty_speech.get(sid, True):
                return None
            return self._last_partial[sid]

    def get_committed(self, sid: str) -> tuple[int, str]:
        with self._lock:
            return self._committed_samples.get(sid, 0), self._committed_text.get(sid, "")

    def set_committed(self, sid: str, samples: int, text: str) -> None:
        with self._lock:
            self._committed_samples[sid] = max(0, int(samples))
            self._committed_text[sid] = text
            self._partial_full_buffer[sid] = False
            self._touched[sid] = time.monotonic()

    def get_concat(self, sid: str) -> Optional[np.ndarray]:
        with self._lock:
            self._purge_unlocked()
            chunks = self._sessions.get(sid)
            if not chunks:
                return None
            self._touched[sid] = time.monotonic()
            return np.concatenate(chunks)

    def clear(self, sid: str) -> None:
        with self._lock:
            self._sessions[sid] = []
            self._last_partial.pop(sid, None)
            self._partial_full_buffer.pop(sid, None)
            self._dirty_speech.pop(sid, None)
            self._committed_samples.pop(sid, None)
            self._committed_text.pop(sid, None)
            self._touched[sid] = time.monotonic()

    def end(self, sid: str) -> None:
        with self._lock:
            self._drop_unlocked(sid)

    def active_count(self) -> int:
        with self._lock:
            self._purge_unlocked()
            return len(self._sessions)
