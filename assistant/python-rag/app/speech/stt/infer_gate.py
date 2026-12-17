"""Per-session infer gate: one in-flight partial, latest-wins, finals exclusive."""

from __future__ import annotations

import threading
from typing import Literal


Action = Literal["run", "skip"]


class SessionInferGate:
    """
    At most one partial transcription per session.
    Newer partials while busy mark dirty and skip (never queue).
    After an infer finishes, dirty → re-run once with latest buffer.
    Finals wait for the active partial, then run exclusively.
    """

    def __init__(self) -> None:
        self._meta = threading.Lock()
        self._partial_active: set[str] = set()
        self._dirty: set[str] = set()
        self._final_held: set[str] = set()
        self._wake: dict[str, threading.Event] = {}

    def _event(self, sid: str) -> threading.Event:
        ev = self._wake.get(sid)
        if ev is None:
            ev = threading.Event()
            self._wake[sid] = ev
        return ev

    def begin_partial(self, sid: str) -> Action:
        with self._meta:
            if sid in self._final_held:
                return "skip"
            if sid in self._partial_active:
                self._dirty.add(sid)
                return "skip"
            self._partial_active.add(sid)
            return "run"

    def after_partial(self, sid: str) -> bool:
        """True → caller should re-infer with latest buffer (latest-wins)."""
        with self._meta:
            if sid in self._dirty and sid not in self._final_held:
                self._dirty.discard(sid)
                return True
            self._partial_active.discard(sid)
            self._dirty.discard(sid)
            self._event(sid).set()
            return False

    def abandon_partial(self, sid: str) -> None:
        with self._meta:
            self._partial_active.discard(sid)
            self._dirty.discard(sid)
            self._event(sid).set()

    def begin_final(self, sid: str, *, wait_s: float = 30.0) -> None:
        """Wait until no partial active, then mark final held."""
        deadline = wait_s
        step = 0.05
        elapsed = 0.0
        while True:
            with self._meta:
                if sid not in self._partial_active:
                    self._dirty.discard(sid)
                    self._final_held.add(sid)
                    self._event(sid).clear()
                    return
                ev = self._event(sid)
                ev.clear()
            if elapsed >= deadline:
                with self._meta:
                    self._partial_active.discard(sid)
                    self._dirty.discard(sid)
                    self._final_held.add(sid)
                return
            ev.wait(timeout=step)
            elapsed += step

    def end_final(self, sid: str) -> None:
        with self._meta:
            self._final_held.discard(sid)
            self._dirty.discard(sid)
            self._partial_active.discard(sid)
            self._event(sid).set()

    def end_session(self, sid: str) -> None:
        with self._meta:
            self._partial_active.discard(sid)
            self._dirty.discard(sid)
            self._final_held.discard(sid)
            ev = self._wake.pop(sid, None)
            if ev is not None:
                ev.set()
