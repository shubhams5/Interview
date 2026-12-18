"""Measure STT final-transcription latency with and without initial_prompt + hotwords."""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.config import Settings  # noqa: E402
from app.speech.stt.engine import SttEngine  # noqa: E402


def _make_sample(seconds: float = 3.0, sr: int = 16000) -> np.ndarray:
    t = np.linspace(0, seconds, int(sr * seconds), dtype=np.float32)
    return (0.05 * np.sin(2 * np.pi * 220 * t) + 0.02 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark STT prompt/hotwords latency")
    parser.add_argument("--seconds", type=float, default=3.0, help="Fixed audio sample duration")
    parser.add_argument("--runs", type=int, default=3, help="Warm runs per mode")
    args = parser.parse_args()

    s = Settings(token="bench-token")
    eng = SttEngine(
        model_name=s.stt_model,
        device=s.stt_device,
        compute_type=s.stt_compute_type,
        cpu_threads=s.cpu_threads,
        initial_prompt=s.stt_initial_prompt,
        hotwords=s.stt_hotwords,
        vocab_bias_enabled=True,
    )
    if not eng.try_load():
        print(f"STT model not available locally: {eng.error}")
        return 1

    pcm = _make_sample(args.seconds)
    eng.warm_silence(seconds=0.5)

    no_prompt_ms: list[float] = []
    with_prompt_ms: list[float] = []
    for _ in range(args.runs):
        _, ms0 = eng.transcribe(pcm, use_vocab_bias=False)
        no_prompt_ms.append(ms0)
        _, ms1 = eng.transcribe(pcm, use_vocab_bias=True)
        with_prompt_ms.append(ms1)

    avg_off = sum(no_prompt_ms) / len(no_prompt_ms)
    avg_on = sum(with_prompt_ms) / len(with_prompt_ms)
    delta = avg_on - avg_off
    print(
        f"model={s.stt_model} cpu_threads={s.cpu_threads} sample={args.seconds:.1f}s "
        f"without_prompt_avg={avg_off:.1f}ms with_prompt_avg={avg_on:.1f}ms delta={delta:+.1f}ms"
    )
    if delta > 100.0:
        print(f"WARN: prompt+hotwords added {delta:.1f}ms (>100ms threshold)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
