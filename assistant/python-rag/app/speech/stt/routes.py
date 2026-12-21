from __future__ import annotations

import logging
import struct
from typing import Optional

import numpy as np
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from app.security import verify_token
from app.speech.stt.engine import SttEngine
from app.speech.stt.infer_gate import SessionInferGate
from app.speech.stt.sessions import SttSessionStore

log = logging.getLogger("rag.stt.routes")

router = APIRouter(tags=["stt"])

# Set from main lifespan
engine: Optional[SttEngine] = None
sessions: Optional[SttSessionStore] = None
infer_gate: SessionInferGate = SessionInferGate()
max_upload_bytes: int = 8_000_000
max_audio_sec: float = 60.0
max_utterance_s: float = 60.0
default_window_s: float = 8.0
partial_interval_ms: int = 600
silence_commit_ms: int = 900
min_speech_ms: int = 400


def bind(
    stt_engine: SttEngine,
    store: SttSessionStore,
    upload_limit: int = 8_000_000,
    max_sec: float = 60.0,
    *,
    window_s: float = 8.0,
    utterance_s: Optional[float] = None,
    partial_ms: int = 600,
    silence_ms: int = 900,
    min_speech: int = 400,
    gate: Optional[SessionInferGate] = None,
) -> None:
    global engine, sessions, infer_gate, max_upload_bytes, max_audio_sec, max_utterance_s
    global default_window_s, partial_interval_ms, silence_commit_ms, min_speech_ms
    engine = stt_engine
    sessions = store
    max_upload_bytes = upload_limit
    max_audio_sec = max_sec
    max_utterance_s = float(utterance_s if utterance_s is not None else max_sec)
    default_window_s = window_s
    partial_interval_ms = partial_ms
    silence_commit_ms = silence_ms
    min_speech_ms = min_speech
    if gate is not None:
        infer_gate = gate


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


def _client_hints() -> dict:
    return {
        "max_window_s": default_window_s,
        "max_utterance_s": max_utterance_s,
        "partial_interval_ms": partial_interval_ms,
        "silence_commit_ms": silence_commit_ms,
        "min_speech_ms": min_speech_ms,
    }


@router.get("/health")
async def stt_health():
    """Process health for STT clients — reports loading/ready/failed accurately."""
    eng, store = _require()
    store.cleanup_abandoned()
    st = eng.status()
    return {
        "ok": True,
        "model": st["model"],
        "device": st["device"],
        "loaded": st["loaded"],
        "state": st["state"],
        "error": st["error"],
        "sessions": store.active_count(),
        "service": "fastapi-stt",
        **_client_hints(),
    }


@router.get("/ready")
async def stt_ready():
    eng, _ = _require()
    st = eng.status()
    loaded = bool(st["loaded"])
    return {
        "ready": loaded,
        "loaded": loaded,
        "state": st["state"],
        "model": st["model"],
        "device": st["device"],
        "error": st["error"],
    }


@router.post("/warmup", dependencies=[Depends(verify_token)])
async def stt_warmup():
    eng, _ = _require()
    ok = eng.preload() if not eng.loaded else eng.warm_silence(seconds=1.0)
    st = eng.status()
    if not ok and not eng.loaded:
        raise HTTPException(status_code=503, detail=st["error"] or "STT model load failed")
    return {
        "ok": True,
        "loaded": eng.loaded,
        "state": st["state"],
        "model": st["model"],
        "device": st["device"],
        "load_ms": st["last_load_ms"],
        "warmup_ms": st["last_warmup_ms"],
    }


@router.post("/session/{sid}/end", dependencies=[Depends(verify_token)])
async def end_session(sid: str):
    _, store = _require()
    infer_gate.end_session(sid)
    store.end(sid)
    return {"ok": True}


def _norm_join_token(word: str) -> str:
    return "".join(ch for ch in word.lower() if ch.isalnum())


def join_transcript_chunks(prefix: str, tail: str) -> str:
    """Join committed prefix and tail without duplicating boundary overlap words."""
    p = (prefix or "").strip()
    t = (tail or "").strip()
    if not p:
        return t
    if not t:
        return p
    p_words = p.split()
    t_words = t.split()
    p_norm = [_norm_join_token(w) for w in p_words]
    t_norm = [_norm_join_token(w) for w in t_words]
    max_k = min(len(p_words), len(t_words), 6)
    overlap = 0
    for k in range(max_k, 0, -1):
        if p_norm[-k:] == t_norm[:k] and any(p_norm[-k:]):
            overlap = k
            break
    kept_tail = t_words[overlap:]
    if not kept_tail:
        return p
    return f"{p} {' '.join(kept_tail)}"


def _quietest_cut_index(
    pcm: np.ndarray, min_idx: int, max_idx: int, sample_rate: int
) -> int:
    """Pick the midpoint of the quietest 100ms window in [min_idx, max_idx]."""
    if max_idx <= min_idx:
        return max_idx
    win = max(1, int(sample_rate * 0.1))
    step = max(1, int(sample_rate * 0.02))
    if max_idx - min_idx <= win:
        return (min_idx + max_idx) // 2
    best_idx = (min_idx + max_idx) // 2
    best_energy = float("inf")
    abs_pcm = np.abs(pcm)
    for pos in range(min_idx, max_idx - win + 1, step):
        energy = float(np.mean(abs_pcm[pos : pos + win]))
        if energy < best_energy:
            best_energy = energy
            best_idx = pos + (win // 2)
    return best_idx


def _trim_edge_silence(pcm: np.ndarray, sample_rate: int) -> Optional[np.ndarray]:
    """Drop pure silence before first and after last speech (keep 0.2s roll). Returns None if silent."""
    active = np.flatnonzero(np.abs(pcm) >= 0.002)
    if active.size == 0:
        return None
    pad = int(sample_rate * 0.2)
    start = max(0, int(active[0]) - pad)
    end = min(pcm.shape[0], int(active[-1]) + 1 + pad)
    return pcm[start:end]


# Backward-compat alias for internal callers
_trim_leading_silence = _trim_edge_silence


def _transcribe_slice(
    eng: SttEngine, sid: str, pcm_slice: np.ndarray, sample_rate: int
) -> tuple[str, float]:
    trimmed = _trim_edge_silence(pcm_slice, sample_rate)
    if trimmed is None or trimmed.size == 0:
        return "", 0.0
    try:
        return eng.transcribe(trimmed, language="en")
    except Exception as e:  # noqa: BLE001
        log.error("transcribe failed sid=%s: %s", sid, e)
        raise HTTPException(status_code=503, detail=str(e)) from e


def _commit_overflow_chunks(
    eng: SttEngine,
    store: SttSessionStore,
    sid: str,
    total: np.ndarray,
    sample_rate: int,
    preview_samples: int,
) -> tuple[int, str, float]:
    """
    When uncommitted audio exceeds preview_samples, transcribe older chunks once
    (cut at a quiet pause point) and advance committed_samples so partials stay bounded.
    """
    committed_samples, committed_text = store.get_committed(sid)
    commit_ms = 0.0
    min_keep_tail = min(preview_samples // 2, int(sample_rate * 1.5))
    while total.shape[0] - committed_samples > preview_samples:
        remaining = total.shape[0] - committed_samples
        min_adv = min(max(int(sample_rate * 2.0), preview_samples // 3), preview_samples)
        max_adv = min(remaining - min_keep_tail, preview_samples)
        if max_adv <= min_adv:
            cut = committed_samples + min(preview_samples, max(1, remaining // 2))
        else:
            cut = _quietest_cut_index(
                total,
                committed_samples + min_adv,
                committed_samples + max_adv,
                sample_rate,
            )
        chunk_text, chunk_ms = _transcribe_slice(
            eng, sid, total[committed_samples:cut], sample_rate
        )
        commit_ms += chunk_ms
        committed_text = join_transcript_chunks(committed_text, chunk_text)
        committed_samples = cut
        store.set_committed(sid, committed_samples, committed_text)
    return committed_samples, committed_text, commit_ms


def _transcribe_loop(
    eng: SttEngine,
    store: SttSessionStore,
    sid: str,
    sample_rate: int,
    window_s: float,
    *,
    is_final: bool,
) -> tuple[str, float]:
    text = ""
    infer_ms = 0.0
    preview_samples = int(sample_rate * max(0.5, window_s))
    utterance_cap_samples = int(sample_rate * max(window_s, max_utterance_s))

    while True:
        total = store.get_concat(sid)
        if total is None or total.size == 0:
            text, infer_ms = "", 0.0
        elif not is_final and total.shape[0] < int(sample_rate * 0.5):
            text, infer_ms = "", 0.0
        else:
            if total.shape[0] > utterance_cap_samples:
                total = total[-utterance_cap_samples:]
            if is_final:
                committed_samples, committed_text = store.get_committed(sid)
                if committed_samples > total.shape[0]:
                    committed_samples, committed_text = 0, ""
                tail = total[committed_samples:]
                tail_text, infer_ms = _transcribe_slice(eng, sid, tail, sample_rate)
                text = join_transcript_chunks(committed_text, tail_text)
            else:
                committed_samples, committed_text, commit_ms = _commit_overflow_chunks(
                    eng, store, sid, total, sample_rate, preview_samples
                )
                tail = total[committed_samples:]
                tail_text, tail_ms = _transcribe_slice(eng, sid, tail, sample_rate)
                infer_ms = commit_ms + tail_ms
                text = join_transcript_chunks(committed_text, tail_text)
                covers_full = committed_samples == 0 and total.shape[0] <= preview_samples
                store.set_partial_result(sid, text, covers_full_buffer=covers_full)
        if is_final:
            break
        if not infer_gate.after_partial(sid):
            break
        # dirty — re-run with latest buffer only
    return text, infer_ms


@router.post("/session/{sid}/audio", dependencies=[Depends(verify_token)])
async def session_audio(
    sid: str,
    request: Request,
    final: str = Query(default="0"),
    max_sec: Optional[float] = Query(default=None),
    x_sample_rate: Optional[str] = Header(default="16000", alias="X-Sample-Rate"),
):
    """
    Flask-compatible PCM upload.
    Body: little-endian float32 mono PCM.
    Query: final=0|1, max_sec defaults to stt_max_window_s (8).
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

    effective_cap = max(max_audio_sec, max_utterance_s)
    window_s = default_window_s if max_sec is None else float(max_sec)
    if window_s <= 0 or window_s > effective_cap:
        raise HTTPException(
            status_code=400,
            detail=f"max_sec out of range (0, {effective_cap}]",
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

    if is_final:
        infer_gate.begin_final(sid)
        try:
            cached = store.get_fresh_partial(sid)
            if cached is not None:
                text, infer_ms = cached, 0.0
            else:
                text, infer_ms = await run_in_threadpool(
                    _transcribe_loop,
                    eng,
                    store,
                    sid,
                    sample_rate,
                    window_s,
                    is_final=True,
                )
            # Commit utterance: clear buffer so next starts empty
            store.clear(sid)
            return JSONResponse(
                {"type": "final", "text": text, "infer_ms": round(infer_ms, 1)}
            )
        finally:
            infer_gate.end_final(sid)

    action = infer_gate.begin_partial(sid)
    if action == "skip":
        # Latest audio already buffered; active infer will re-run if dirty
        return JSONResponse(
            {"type": "partial", "text": "", "infer_ms": 0, "skipped": True}
        )

    try:
        text, infer_ms = await run_in_threadpool(
            _transcribe_loop,
            eng,
            store,
            sid,
            sample_rate,
            window_s,
            is_final=False,
        )
    except HTTPException:
        infer_gate.abandon_partial(sid)
        raise
    except Exception:
        infer_gate.abandon_partial(sid)
        raise

    return JSONResponse(
        {"type": "partial", "text": text, "infer_ms": round(infer_ms, 1)}
    )
