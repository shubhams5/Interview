"""Per-request latency stages — no transcript/answer text in logs or snapshots."""

from __future__ import annotations

import logging
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Optional

log = logging.getLogger("rag.latency")

# Canonical backend stages (ms from request start unless noted)
BACKEND_STAGES = (
    "retrieval_done",
    "llm_request_sent",
    "first_token",
    "answer_complete",
)


@dataclass
class RequestLatency:
    """One coherent latency record per assistant ask/stream."""

    request_id: str = field(default_factory=lambda: uuid.uuid4().hex[:16])
    t0: float = field(default_factory=time.perf_counter)
    _marks: dict[str, float] = field(default_factory=dict)
    _durations: dict[str, float] = field(default_factory=dict)

    def mark(self, stage: str) -> None:
        """Record stage at most once (absolute elapsed ms from t0)."""
        if stage in self._marks:
            return
        self._marks[stage] = (time.perf_counter() - self.t0) * 1000

    def set_duration(self, name: str, ms: float) -> None:
        """Store a measured duration (e.g. retrieval_ms) without overwriting."""
        if name in self._durations:
            return
        self._durations[name] = float(ms)

    def elapsed_ms(self) -> float:
        return (time.perf_counter() - self.t0) * 1000

    def snapshot(self) -> dict[str, Any]:
        """API-safe latency object — numbers only, no question/answer text."""
        out: dict[str, Any] = {
            "request_id": self.request_id,
            "stages_ms": {k: round(v, 2) for k, v in self._marks.items()},
            "durations_ms": {k: round(v, 2) for k, v in self._durations.items()},
            "total_ms": round(self.elapsed_ms(), 2),
        }
        return out

    def log_structured(
        self,
        *,
        decision: str = "",
        answer_type: str = "",
        use_llm: bool = False,
        provider: str = "",
        model: str = "",
    ) -> None:
        """One line per request — never includes transcript or answer text."""
        stages = " ".join(f"{k}={v:.0f}" for k, v in sorted(self._marks.items()))
        durs = " ".join(f"{k}={v:.0f}" for k, v in sorted(self._durations.items()))
        log.info(
            "latency request_id=%s decision=%s answer_type=%s use_llm=%s "
            "provider=%s model=%s total_ms=%.0f %s %s",
            self.request_id,
            decision or "-",
            answer_type or "-",
            int(use_llm),
            provider or "-",
            model or "-",
            self.elapsed_ms(),
            stages,
            durs,
        )


def new_request_latency() -> RequestLatency:
    return RequestLatency()


def assert_latency_keys(payload: dict[str, Any]) -> list[str]:
    """Return missing required keys (for tests)."""
    required = ["request_id", "stages_ms", "durations_ms", "total_ms"]
    return [k for k in required if k not in payload]
