#!/usr/bin/env python3
"""
Local STT HTTP server for Interview Assistant (Windows-first).

Requires:
  pip install faster-whisper flask flask-cors numpy

Run:
  cd assistant
  python scripts/local_stt_server.py

Health: GET http://127.0.0.1:8765/health
Audio:  POST /session/<id>/audio?final=0|1&max_sec=12
        body=float32 LE PCM, header X-Sample-Rate

Latency notes:
  - First request loads model (can be seconds).
  - Subsequent infer time returned as infer_ms.
  - Client should silence-commit; server trims buffer to max_sec.
"""

from __future__ import annotations

import argparse
import os
import struct
import sys
import time
from typing import Dict, List

try:
    import numpy as np
    from flask import Flask, jsonify, request
    from flask_cors import CORS
except ImportError:
    print(
        "Missing deps. Install:\n  pip install faster-whisper flask flask-cors numpy",
        file=sys.stderr,
    )
    sys.exit(1)

app = Flask(__name__)
CORS(app)

sessions: Dict[str, List[np.ndarray]] = {}
model = None
model_name = "base.en"
device = "cpu"
compute_type = "int8"


def get_model():
    global model
    if model is None:
        from faster_whisper import WhisperModel

        print(f"Loading faster-whisper model={model_name} device={device}…", flush=True)
        t0 = time.perf_counter()
        model = WhisperModel(model_name, device=device, compute_type=compute_type)
        print(f"Model ready in {time.perf_counter() - t0:.2f}s.", flush=True)
    return model


@app.get("/health")
def health():
    return jsonify({"ok": True, "model": model_name, "device": device, "loaded": model is not None})


@app.get("/ready")
def ready():
    """Model readiness — distinct from process up (/health)."""
    loaded = model is not None
    return jsonify(
        {
            "ready": loaded,
            "loaded": loaded,
            "model": model_name,
            "device": device,
        }
    )


@app.post("/warmup")
def warmup():
    """Load Whisper weights once. Safe to call repeatedly."""
    t0 = time.perf_counter()
    get_model()
    load_ms = (time.perf_counter() - t0) * 1000.0
    return jsonify(
        {
            "ok": True,
            "loaded": True,
            "model": model_name,
            "device": device,
            "load_ms": round(load_ms, 1),
        }
    )


@app.post("/session/<sid>/end")
def end_session(sid: str):
    sessions.pop(sid, None)
    return jsonify({"ok": True})


@app.post("/session/<sid>/audio")
def audio(sid: str):
    raw = request.get_data()
    sample_rate = int(request.headers.get("X-Sample-Rate", "16000"))
    max_sec = float(request.args.get("max_sec", "12"))
    is_final = request.args.get("final") == "1"

    n = len(raw) // 4
    if n:
        pcm = np.array(struct.unpack("<" + "f" * n, raw[: n * 4]), dtype=np.float32)
        sessions.setdefault(sid, []).append(pcm)

    chunks = sessions.get(sid, [])
    if not chunks:
        return jsonify({"type": "final" if is_final else "partial", "text": "", "infer_ms": 0})

    total = np.concatenate(chunks)
    max_samples = int(sample_rate * max_sec)
    if total.shape[0] > max_samples:
        total = total[-max_samples:]
        sessions[sid] = [total]

    # Skip interim decode if less than ~0.5s new buffer total
    if not is_final and total.shape[0] < int(sample_rate * 0.5):
        return jsonify({"type": "partial", "text": "", "infer_ms": 0})

    m = get_model()
    t0 = time.perf_counter()
    segments, _info = m.transcribe(
        total,
        language="en",
        beam_size=1,
        vad_filter=True,
        condition_on_previous_text=False,
    )
    text = " ".join(seg.text.strip() for seg in segments).strip()
    infer_ms = (time.perf_counter() - t0) * 1000.0

    if is_final:
        # Reset buffer after commit so next utterance is fresh
        sessions[sid] = []
        return jsonify({"type": "final", "text": text, "infer_ms": round(infer_ms, 1)})

    return jsonify({"type": "partial", "text": text, "infer_ms": round(infer_ms, 1)})


def main():
    global model_name, device, compute_type
    p = argparse.ArgumentParser(description="Local faster-whisper STT for Interview Assistant")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8765)
    p.add_argument("--model", default=os.environ.get("WHISPER_MODEL", "base.en"))
    p.add_argument("--device", default=os.environ.get("WHISPER_DEVICE", "cpu"))
    p.add_argument("--compute-type", default=os.environ.get("WHISPER_COMPUTE", "int8"))
    p.add_argument("--preload", action="store_true", help="Load model at startup")
    args = p.parse_args()
    model_name = args.model
    device = args.device
    compute_type = args.compute_type

    if args.preload:
        get_model()

    print(f"STT listening on http://{args.host}:{args.port} (model={model_name})")
    print("Tip: --preload to avoid first-utterance model load delay.")
    app.run(host=args.host, port=args.port, threaded=True)


if __name__ == "__main__":
    main()
