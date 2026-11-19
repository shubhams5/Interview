from __future__ import annotations

import threading
from typing import Optional

import numpy as np


class SttSessionStore:
    """In-memory PCM buffers per session id. Thread-safe."""

    def __init__(self) -> None:
        self._sessions: dict[str, list[np.ndarray]] = {}
        self._lock = threading.Lock()

    def append(self, sid: str, pcm: np.ndarray) -> None:
        if pcm.size == 0:
            return
        with self._lock:
            self._sessions.setdefault(sid, []).append(np.asarray(pcm, dtype=np.float32))

    def get_concat(self, sid: str) -> Optional[np.ndarray]:
        with self._lock:
            chunks = self._sessions.get(sid)
            if not chunks:
                return None
            return np.concatenate(chunks)

    def trim_and_replace(self, sid: str, pcm: np.ndarray) -> None:
        with self._lock:
            self._sessions[sid] = [np.asarray(pcm, dtype=np.float32)]

    def clear(self, sid: str) -> None:
        with self._lock:
            self._sessions[sid] = []

    def end(self, sid: str) -> None:
        with self._lock:
            self._sessions.pop(sid, None)

    def active_count(self) -> int:
        with self._lock:
            return len(self._sessions)
