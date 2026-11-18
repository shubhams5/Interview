#!/usr/bin/env python3
"""
Local STT HTTP server for Interview Assistant (Windows-first).

Requires (user installs — not bundled):
  pip install faster-whisper flask flask-cors numpy

First run downloads a Whisper model (default: base.en) into Hugging Face cache.
Disk ~150MB+ for base.en. CPU works; GPU optional via device=cuda.

Run from repo:
  cd assistant
  python scripts/local_stt_server.py

Health: GET http://127.0.0.1:8765/health
Audio:  POST /session/<id>/audio?final=0|1  body=float32 LE PCM, header X-Sample-Rate
"""

from __future__ import annotations

import argparse
import os
import struct
import sys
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
        model = WhisperModel(model_name, device=device, compute_type=compute_type)
        print("Model ready.", flush=True)
    return model


@app.get("/health")
def health():
    return jsonify({"ok": True, "model": model_name, "device": device})


@app.post("/session/<sid>/end")
def end_session(sid: str):
    sessions.pop(sid, None)
    return jsonify({"ok": True})


@app.post("/session/<sid>/audio")
def audio(sid: str):
    raw = request.get_data()
    if not raw and request.args.get("final") != "1":
        return jsonify({"type": "partial", "text": ""})

    sample_rate = int(request.headers.get("X-Sample-Rate", "16000"))
    n = len(raw) // 4
    if n:
        pcm = np.array(struct.unpack("<" + "f" * n, raw[: n * 4]), dtype=np.float32)
        sessions.setdefault(sid, []).append(pcm)

    is_final = request.args.get("final") == "1"
    # For interim: only decode if we have ~0.8s audio to keep CPU sane
    chunks = sessions.get(sid, [])
    if not chunks:
        return jsonify({"type": "final" if is_final else "partial", "text": ""})

    total = np.concatenate(chunks)
    if not is_final and total.shape[0] < int(sample_rate * 0.8):
        return jsonify({"type": "partial", "text": ""})

    m = get_model()
    # Write temp-like buffer; faster-whisper accepts ndarray via export
    # Use float32 audio directly
    segments, _info = m.transcribe(
        total,
        language="en",
        beam_size=1,
        vad_filter=True,
    )
    text = " ".join(seg.text.strip() for seg in segments).strip()

    if is_final:
        sessions.pop(sid, None)
        return jsonify({"type": "final", "text": text})

    # Keep buffer for next pass (sliding): drop oldest half if long
    if total.shape[0] > sample_rate * 8:
        sessions[sid] = [total[sample_rate * 4 :]]
    return jsonify({"type": "partial", "text": text})


def main():
    global model_name, device, compute_type
    p = argparse.ArgumentParser(description="Local faster-whisper STT for Interview Assistant")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8765)
    p.add_argument("--model", default=os.environ.get("WHISPER_MODEL", "base.en"))
    p.add_argument("--device", default=os.environ.get("WHISPER_DEVICE", "cpu"))
    p.add_argument("--compute-type", default=os.environ.get("WHISPER_COMPUTE", "int8"))
    args = p.parse_args()
    model_name = args.model
    device = args.device
    compute_type = args.compute_type

    print(f"STT listening on http://{args.host}:{args.port} (model={model_name})")
    print("First request may download the model.")
    app.run(host=args.host, port=args.port, threaded=True)


if __name__ == "__main__":
    main()
