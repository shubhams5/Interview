"""Profile STT cold and warm runs: VAD, model inference, and post-processing."""

from __future__ import annotations

import argparse
import os
import sys
import time
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.config import Settings  # noqa: E402
from app.core.normalize import normalize_transcript  # noqa: E402
from app.speech.stt.engine import SttEngine  # noqa: E402


def _load_or_make_pcm(wav_path: Path | None, seconds: float = 3.0) -> tuple[np.ndarray, int]:
    if wav_path is not None:
        with wave.open(str(wav_path), "rb") as wf:
            sr = wf.getframerate()
            raw = wf.readframes(wf.getnframes())
            sampwidth = wf.getsampwidth()
            channels = wf.getnchannels()
        if sampwidth != 2:
            raise ValueError(f"Expected 16-bit PCM WAV, got sampwidth={sampwidth}")
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        if channels > 1:
            arr = arr.reshape(-1, channels).mean(axis=1)
        return arr, sr

    sr = 16000
    n = int(sr * seconds)
    t = np.linspace(0, seconds, n, dtype=np.float32)
    # Modulated harmonic tone so Silero VAD treats middle 2.4s as active speech
    env = np.where((t >= 0.25) & (t <= seconds - 0.35), 1.0, 0.0).astype(np.float32)
    pcm = env * (0.12 * np.sin(2 * np.pi * 180 * t) + 0.06 * np.sin(2 * np.pi * 540 * t))
    return pcm.astype(np.float32), sr


def _profile_once(eng: SttEngine, pcm: np.ndarray, *, skip_vad: bool = False) -> dict[str, float]:
    t0 = time.perf_counter()
    vad_ms = 0.0
    speech_audio = pcm
    if not skip_vad:
        try:
            from faster_whisper.vad import VadOptions, collect_chunks, get_speech_timestamps

            tv0 = time.perf_counter()
            chunks = get_speech_timestamps(pcm, VadOptions())
            speech_audio = collect_chunks(pcm, chunks)[0] if chunks else pcm[:0]
            if isinstance(speech_audio, list):
                speech_audio = np.concatenate(speech_audio) if speech_audio else pcm[:0]
            vad_ms = (time.perf_counter() - tv0) * 1000.0
        except Exception:
            vad_ms = 0.0
            speech_audio = pcm

    ti0 = time.perf_counter()
    text = ""
    if speech_audio.size > 0 and eng._model is not None:
        kwargs = {
            "language": "en",
            "beam_size": 1,
            "best_of": 1,
            "without_timestamps": True,
            "vad_filter": False,  # already profiled above
            "condition_on_previous_text": False,
        }
        if eng.vocab_bias_enabled and eng.initial_prompt:
            kwargs["initial_prompt"] = eng.initial_prompt
        if eng.vocab_bias_enabled and eng.hotwords:
            kwargs["hotwords"] = eng.hotwords
        segments, _ = eng._model.transcribe(speech_audio, **kwargs)
        text = " ".join(seg.text.strip() for seg in segments).strip()
    infer_ms = (time.perf_counter() - ti0) * 1000.0

    tp0 = time.perf_counter()
    _ = normalize_transcript(text)
    post_ms = (time.perf_counter() - tp0) * 1000.0
    total_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "vad_ms": vad_ms,
        "infer_ms": infer_ms,
        "post_ms": post_ms,
        "total_ms": total_ms,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Profile Faster-Whisper STT stages (cold vs warm)")
    parser.add_argument("--wav", type=Path, default=None, help="Optional 16-bit PCM WAV file")
    parser.add_argument("--seconds", type=float, default=3.0, help="Synthetic sample length if --wav omitted")
    parser.add_argument("--warm-runs", type=int, default=3, help="Number of warm runs")
    parser.add_argument("--model", type=str, default="", help="Override STT model")
    parser.add_argument("--skip-vad", action="store_true", help="Skip Silero VAD stage")
    args = parser.parse_args()

    s = Settings(token="profile-token")
    model = args.model or s.stt_model
    pcm, sr = _load_or_make_pcm(args.wav, args.seconds)

    print(
        f"config: model={model} device={s.stt_device} compute={s.stt_compute_type} "
        f"stt_preload={s.stt_preload} cpu_threads={s.cpu_threads} logical_cpus={os.cpu_count()} "
        f"audio={pcm.size / sr:.2f}s@{sr}Hz"
    )

    eng = SttEngine(
        model_name=model,
        device=s.stt_device,
        compute_type=s.stt_compute_type,
        cpu_threads=s.cpu_threads,
        initial_prompt=s.stt_initial_prompt,
        hotwords=s.stt_hotwords,
        vocab_bias_enabled=s.stt_vocab_bias_enabled,
    )
    if not eng.try_load():
        print(f"STT model unavailable locally: {eng.error}")
        return 1
    print(f"load_ms={eng.last_load_ms:.1f}")

    cold = _profile_once(eng, pcm, skip_vad=args.skip_vad)
    print(
        f"cold: vad={cold['vad_ms']:.1f}ms infer={cold['infer_ms']:.1f}ms "
        f"post={cold['post_ms']:.2f}ms total={cold['total_ms']:.1f}ms"
    )

    warm = [_profile_once(eng, pcm, skip_vad=args.skip_vad) for _ in range(args.warm_runs)]
    avg = {k: sum(r[k] for r in warm) / len(warm) for k in warm[0]}
    print(
        f"warm_avg({args.warm_runs}): vad={avg['vad_ms']:.1f}ms infer={avg['infer_ms']:.1f}ms "
        f"post={avg['post_ms']:.2f}ms total={avg['total_ms']:.1f}ms"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
