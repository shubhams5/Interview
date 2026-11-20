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
        self._lock = threading.Lock()
        self.max_sessions = max_sessions
        self.ttl_s = ttl_s

    def _purge_unlocked(self, now: Optional[float] = None) -> int:
        now = time.monotonic() if now is None else now
        dead = [
            sid
            for sid, ts in self._touched.items()
            if (now - ts) > self.ttl_s
        ]
        for sid in dead:
            self._sessions.pop(sid, None)
            self._touched.pop(sid, None)
        return len(dead)

    def cleanup_abandoned(self) -> int:
        with self._lock:
            return self._purge_unlocked()

    def append(self, sid: str, pcm: np.ndarray) -> None:
        if pcm.size == 0:
            return
        with self._lock:
            self._purge_unlocked()
            if sid not in self._sessions and len(self._sessions) >= self.max_sessions:
                # Evict oldest abandoned-ish session
                oldest = min(self._touched, key=self._touched.get) if self._touched else None
                if oldest:
                    self._sessions.pop(oldest, None)
                    self._touched.pop(oldest, None)
            self._sessions.setdefault(sid, []).append(np.asarray(pcm, dtype=np.float32))
            self._touched[sid] = time.monotonic()

    def get_concat(self, sid: str) -> Optional[np.ndarray]:
        with self._lock:
            self._purge_unlocked()
            chunks = self._sessions.get(sid)
            if not chunks:
                return None
            self._touched[sid] = time.monotonic()
            return np.concatenate(chunks)

    def trim_and_replace(self, sid: str, pcm: np.ndarray) -> None:
        with self._lock:
            self._sessions[sid] = [np.asarray(pcm, dtype=np.float32)]
            self._touched[sid] = time.monotonic()

    def clear(self, sid: str) -> None:
        with self._lock:
            self._sessions[sid] = []
            self._touched[sid] = time.monotonic()

    def end(self, sid: str) -> None:
        with self._lock:
            self._sessions.pop(sid, None)
            self._touched.pop(sid, None)

    def active_count(self) -> int:
        with self._lock:
            self._purge_unlocked()
            return len(self._sessions)
