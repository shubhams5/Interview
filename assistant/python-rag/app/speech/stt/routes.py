from __future__ import annotations

import logging
import struct
from typing import Optional

import numpy as np
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import JSONResponse

from app.security import verify_token
from app.speech.stt.engine import SttEngine
from app.speech.stt.sessions import SttSessionStore

log = logging.getLogger("rag.stt.routes")

router = APIRouter(tags=["stt"])

# Set from main lifespan
engine: Optional[SttEngine] = None
sessions: Optional[SttSessionStore] = None
max_upload_bytes: int = 8_000_000
max_audio_sec: float = 60.0


def bind(
    stt_engine: SttEngine,
    store: SttSessionStore,
    upload_limit: int = 8_000_000,
    max_sec: float = 60.0,
) -> None:
    global engine, sessions, max_upload_bytes, max_audio_sec
    engine = stt_engine
    sessions = store
    max_upload_bytes = upload_limit
    max_audio_sec = max_sec


def _require() -> tuple[SttEngine, SttSessionStore]:
    if engine is None or sessions is None:
        raise HTTPException(status_code=503, detail="STT not initialized")
    return engine, sessions


async def _read_body_limited(request: Request, limit: int) -> bytes:
    """Enforce size while streaming — stop before buffering unbounded payload."""
    chunks: list[bytes] = []
    total = 0
    async for chunk in request.stream():
        if not chunk:
            continue
        total += len(chunk)
        if total > limit:
            raise HTTPException(
                status_code=413,
                detail=f"Audio payload too large (>{limit})",
            )
        chunks.append(chunk)
    return b"".join(chunks)


@router.get("/health")
async def stt_health():
    """Flask-compatible process health for STT clients (ok even if model not loaded)."""
    eng, store = _require()
    store.cleanup_abandoned()
    st = eng.status()
    return {
        "ok": True,
        "model": st["model"],
        "device": st["device"],
        "loaded": st["loaded"],
        "sessions": store.active_count(),
        "service": "fastapi-stt",
    }


@router.get("/ready")
async def stt_ready():
    eng, _ = _require()
    st = eng.status()
    loaded = bool(st["loaded"])
    return {
        "ready": loaded,
        "loaded": loaded,
        "model": st["model"],
        "device": st["device"],
        "error": st["error"],
    }


@router.post("/warmup", dependencies=[Depends(verify_token)])
async def stt_warmup():
    eng, _ = _require()
    ok = eng.try_load()
    st = eng.status()
    if not ok:
        raise HTTPException(status_code=503, detail=st["error"] or "STT model load failed")
    return {
        "ok": True,
        "loaded": True,
        "model": st["model"],
        "device": st["device"],
        "load_ms": st["last_load_ms"],
    }


@router.post("/session/{sid}/end", dependencies=[Depends(verify_token)])
async def end_session(sid: str):
    _, store = _require()
    store.end(sid)
    return {"ok": True}


@router.post("/session/{sid}/audio", dependencies=[Depends(verify_token)])
async def session_audio(
    sid: str,
    request: Request,
    final: str = Query(default="0"),
    max_sec: float = Query(default=12.0),
    x_sample_rate: Optional[str] = Header(default="16000", alias="X-Sample-Rate"),
):
    """
    Flask-compatible PCM upload.
    Body: little-endian float32 mono PCM.
    Query: final=0|1, max_sec=12
    """
    eng, store = _require()
    store.cleanup_abandoned()
    is_final = final == "1"
    try:
        sample_rate = int(x_sample_rate or "16000")
    except ValueError:
        sample_rate = 16000
    if sample_rate < 8000 or sample_rate > 48000:
        raise HTTPException(status_code=400, detail="Unsupported sample rate")

    if max_sec <= 0 or max_sec > max_audio_sec:
        raise HTTPException(
            status_code=400,
            detail=f"max_sec out of range (0, {max_audio_sec}]",
        )

    raw = await _read_body_limited(request, max_upload_bytes)
    if len(raw) % 4 != 0:
        raise HTTPException(status_code=400, detail="Invalid PCM: length not multiple of 4")

    n = len(raw) // 4
    if n:
        try:
            pcm = np.array(struct.unpack("<" + "f" * n, raw), dtype=np.float32)
        except struct.error as e:
            raise HTTPException(status_code=400, detail=f"Invalid PCM: {e}") from e
        store.append(sid, pcm)

    total = store.get_concat(sid)
    if total is None or total.size == 0:
        return JSONResponse(
            {"type": "final" if is_final else "partial", "text": "", "infer_ms": 0}
        )

    max_samples = int(sample_rate * max(0.5, max_sec))
    if total.shape[0] > max_samples:
        total = total[-max_samples:]
        store.trim_and_replace(sid, total)

    # Skip interim decode if less than ~0.5s
    if not is_final and total.shape[0] < int(sample_rate * 0.5):
        return JSONResponse({"type": "partial", "text": "", "infer_ms": 0})

    try:
        text, infer_ms = eng.transcribe(total, language="en")
    except Exception as e:  # noqa: BLE001
        log.error("transcribe failed sid=%s: %s", sid, e)
        raise HTTPException(status_code=503, detail=str(e)) from e

    if is_final:
        store.clear(sid)
        return JSONResponse(
            {"type": "final", "text": text, "infer_ms": round(infer_ms, 1)}
        )

    return JSONResponse(
        {"type": "partial", "text": text, "infer_ms": round(infer_ms, 1)}
    )
