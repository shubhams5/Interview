from __future__ import annotations

import json
import logging
import os
import threading
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Literal, Optional

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.config import Settings, get_settings
from app.runtime_settings import RuntimeSettingsStore
from app.core.answer_generator import AnswerGenerator
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine
from app.embeddings.embedding_service import EmbeddingService
from app.embeddings.indexing import EmbeddingIndexReport, EmbeddingIndexer
from app.llm.provider_config import ProviderConfigStore
from app.llm.providers.ollama import OllamaProvider
from app.llm.providers.openrouter import OpenRouterProvider
from app.llm.providers.orchestrator import LlmOrchestrator
from app.schemas.knowledge import (
    EmbeddingIndexStats,
    ImportReport,
    KnowledgeRecordIn,
    KnowledgeStats,
    ReindexRequest,
    ReindexResponse,
)
from app.schemas.retrieval import AskRequest, AskResponse, SearchRequest
from app.security import set_token_getter, verify_token
from app.speech.stt.engine import SttEngine, build_kb_stt_vocab
from app.speech.stt.routes import bind as bind_stt_routes
from app.speech.stt.routes import router as stt_router
from app.speech.stt.sessions import SttSessionStore
from app.storage.database import connect, get_meta, init_db, set_meta
from app.storage.repository import KnowledgeRepository

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("rag")


class AppState:
    settings: Settings
    conn: Any
    repo: KnowledgeRepository
    embedder: EmbeddingService
    reranker: CrossEncoderReranker
    engine: RetrievalEngine
    answers: AnswerGenerator
    llm: LlmOrchestrator
    llm_config: ProviderConfigStore
    runtime_settings: RuntimeSettingsStore
    indexer: EmbeddingIndexer
    stt: SttEngine
    stt_sessions: SttSessionStore


state = AppState()


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    settings.assert_token_required()
    settings.assert_bind_safe()
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    runtime_store = RuntimeSettingsStore(settings.data_dir)
    runtime_store.load_into(settings)
    conn = connect(settings.db_path)
    init_db(conn)
    repo = KnowledgeRepository(conn)
    # Neural models: construct enabled flags only — do NOT try_load on startup
    embedder = EmbeddingService(settings.embed_model, enabled=settings.embed_enabled)
    reranker = CrossEncoderReranker(settings.rerank_model, enabled=settings.rerank_enabled)
    engine = RetrievalEngine(repo, settings, embedder, reranker)
    llm_config = ProviderConfigStore(settings.data_dir)
    runtime = llm_config.load()
    # Seed from Settings when file empty
    if not runtime.ollama_base_url:
        runtime.ollama_base_url = settings.llm_base_url
    if settings.llm_model and runtime.ollama_model == "qwen2.5:3b":
        runtime.ollama_model = settings.llm_model
    openrouter = OpenRouterProvider(
        api_key=runtime.openrouter_api_key,
        model=runtime.openrouter_model,
        timeout_s=min(90.0, settings.llm_timeout_s),
    )
    ollama = OllamaProvider(
        base_url=runtime.ollama_base_url or settings.llm_base_url,
        model=runtime.ollama_model,
        keep_alive=runtime.ollama_keep_alive,
        timeout_s=settings.llm_timeout_s,
    )
    from app.llm.registry import ProviderRegistry

    registry = ProviderRegistry()
    registry.set_order(list(runtime.provider_order))
    registry.update_spec("openrouter", {"model": runtime.openrouter_model})
    registry.update_spec("ollama", {"model": runtime.ollama_model, "base_url": runtime.ollama_base_url})
    registry.update_spec("groq", {"model": runtime.groq_model})
    registry.update_spec("gemini", {"model": runtime.gemini_model})
    for pid, to_cfg in runtime.provider_timeouts.items():
        registry.update_spec(pid, to_cfg)
    registry.set_key("openrouter", runtime.openrouter_api_key)
    registry.set_key("groq", runtime.groq_api_key)
    registry.set_key("gemini", runtime.gemini_api_key)
    llm = LlmOrchestrator(
        openrouter,
        ollama,
        mode=runtime.mode,  # type: ignore[arg-type]
        openrouter_model=runtime.openrouter_model,
        ollama_model=runtime.ollama_model,
        registry=registry,
    )
    answers = AnswerGenerator(engine, llm, settings)
    indexer = EmbeddingIndexer(
        repo,
        embedder,
        batch_size=settings.embed_batch_size,
        max_records=settings.embed_max_records,
    )
    stt = SttEngine(
        model_name=settings.stt_model,
        device=settings.stt_device,
        compute_type=settings.stt_compute_type,
        cpu_threads=settings.cpu_threads,
        initial_prompt=settings.stt_initial_prompt,
        hotwords=settings.stt_hotwords,
        vocab_bias_enabled=settings.stt_vocab_bias_enabled,
    )
    stt_sessions = SttSessionStore(
        max_sessions=settings.stt_max_sessions,
        ttl_s=settings.stt_session_ttl_s,
    )
    bind_stt_routes(
        stt,
        stt_sessions,
        settings.stt_max_upload_bytes,
        max_sec=settings.stt_max_audio_sec,
        window_s=settings.stt_max_window_s,
        utterance_s=settings.stt_max_utterance_s,
        partial_ms=settings.stt_partial_interval_ms,
        silence_ms=settings.stt_silence_commit_ms,
        min_speech=settings.stt_min_speech_ms,
    )

    state.settings = settings
    state.conn = conn
    state.repo = repo
    state.embedder = embedder
    state.reranker = reranker
    state.engine = engine
    state.answers = answers
    state.llm = llm
    state.llm_config = llm_config
    state.runtime_settings = runtime_store
    state.indexer = indexer
    state.stt = stt
    state.stt_sessions = stt_sessions
    set_token_getter(lambda: state.settings.token)

    total_records = repo.stats(str(settings.db_path), None, False, False).total
    bundled_path = _find_bundled_kb_path()
    bundled_sig = _bundled_kb_sig(bundled_path) if bundled_path else ""
    if total_records == 0 or (bundled_sig and get_meta(conn, "bundled_sig") != bundled_sig):
        seeded = _seed_bundled(repo, bundled_path=bundled_path, bundled_sig=bundled_sig)
        if seeded or total_records == 0:
            log.info("Synced bundled KB records: added=%s", seeded)

    if not os.environ.get("RAG_STT_INITIAL_PROMPT") and not os.environ.get("RAG_STT_HOTWORDS"):
        kb_prompt, kb_hotwords = build_kb_stt_vocab(repo.list_active(), max_terms=16)
        stt.configure_vocab(initial_prompt=kb_prompt, hotwords=kb_hotwords)

    # Hermetic CI / e2e_smoke only — never enable in production
    if os.environ.get("RAG_E2E_FAKE", "").strip().lower() in ("1", "true", "yes"):
        from app.e2e_fakes import install_fakes

        install_fakes(state)
        stt = state.stt

    # Background preload — /api/v1/ready must not wait on STT
    if settings.stt_preload and not (
        os.environ.get("RAG_E2E_FAKE", "").strip().lower() in ("1", "true", "yes")
    ):
        log.info("Preloading STT model in background…")

        def _stt_preload() -> None:
            ok = stt.preload()
            log.info(
                "STT preload done state=%s loaded=%s ok=%s",
                stt.state,
                stt.loaded,
                ok,
            )

        threading.Thread(target=_stt_preload, name="stt-preload", daemon=True).start()

    log.info(
        "Backend ready db=%s schema=v2 stt_model=%s state=%s",
        settings.db_path,
        settings.stt_model,
        stt.state,
    )
    yield
    conn.close()


app = FastAPI(title="Interview Assistant Backend", version="0.3.0", lifespan=lifespan)

# Phase 6: explicit origins only — never wildcard + credentials.
_cors = get_settings().cors_origin_list()
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "X-Audio-Source",
        "X-Rag-Token",
        "X-Sample-Rate",
    ],
)
app.include_router(stt_router)


def _index_report_to_stats(r: EmbeddingIndexReport) -> EmbeddingIndexStats:
    return EmbeddingIndexStats(
        total_active=r.total_active,
        processed=r.processed,
        inserted=r.inserted,
        updated=r.updated,
        skipped=r.skipped,
        failed=r.failed,
        duration_ms=r.duration_ms,
        model=r.model,
        dim=r.dim,
        errors=list(r.errors),
        purged_orphans=r.purged_orphans,
        purged_disabled=r.purged_disabled,
    )


def _maybe_index_changed(changed_ids: list[str]) -> Optional[EmbeddingIndexStats]:
    """Best-effort incremental embed after import. Never fails the import."""
    if not changed_ids:
        return None
    if not state.embedder.enabled:
        return None
    ok, err = state.indexer.available()
    if not ok:
        log.warning("Skip post-import embedding index: %s", err)
        return EmbeddingIndexStats(
            model=state.embedder.model_name,
            dim=int(state.embedder.dim),
            errors=[err],
        )
    try:
        report = state.indexer.reindex(force=False, record_ids=changed_ids, purge=False)
        if report.failed or report.errors:
            log.error(
                "Post-import embedding index partial failure failed=%s errors=%s",
                report.failed,
                report.errors,
            )
        return _index_report_to_stats(report)
    except Exception as e:  # noqa: BLE001
        log.error("Post-import embedding index crashed: %s", e)
        return EmbeddingIndexStats(
            model=state.embedder.model_name,
            dim=int(state.embedder.dim),
            errors=[str(e)],
            failed=len(changed_ids),
        )


def _find_bundled_kb_path() -> Optional[Path]:
    env_p = (os.environ.get("RAG_BUNDLED_KB") or "").strip()
    candidates = [
        Path(env_p) if env_p else None,
        Path(__file__).resolve().parents[3] / "data" / "kb" / "records.jsonl",
        Path(__file__).resolve().parents[2] / "public" / "kb" / "records.jsonl",
        Path(__file__).resolve().parents[3] / "data" / "questions.v2.json",
        Path(__file__).resolve().parents[2] / ".." / ".." / "data" / "questions.v2.json",
    ]
    return next((p for p in candidates if p and p.is_file()), None)


def _bundled_kb_sig(path: Path) -> str:
    import hashlib

    return hashlib.sha256(path.read_bytes()).hexdigest()[:16]


def _seed_bundled(
    repo: KnowledgeRepository,
    *,
    bundled_path: Optional[Path] = None,
    bundled_sig: str = "",
) -> int:
    path = bundled_path or _find_bundled_kb_path()
    if not path:
        return 0
    rows: list[KnowledgeRecordIn] = []
    if path.suffix.lower() == ".jsonl":
        from app.storage.frontend_adapt import coerce_frontend_record

        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line:
                continue
            item = json.loads(line)
            if not isinstance(item, dict):
                continue
            q = (item.get("question") or "").strip()
            a = (item.get("answer") or item.get("shortAnswer") or "").strip()
            if not q or not a:
                continue
            rec = coerce_frontend_record(item)
            rec.origin = "bundled"
            rec.status = "active"
            rows.append(rec)
    else:
        raw = json.loads(path.read_text(encoding="utf-8"))
        for item in raw if isinstance(raw, list) else []:
            q = (item.get("question") or "").strip()
            a = (item.get("answer") or item.get("shortAnswer") or "").strip()
            if not q or not a:
                continue
            rows.append(
                KnowledgeRecordIn(
                    id=str(item.get("id") or ""),
                    question=q,
                    answer=a,
                    topic=str(item.get("topic") or item.get("category") or "Imported"),
                    aliases=list(item.get("aliases") or []),
                    tags=list(item.get("tags") or []),
                    status="active",
                    origin="bundled",
                    code=item.get("code"),
                )
            )
    if rows:
        valid_bundled_ids = {r.id for r in rows if r.id}
        existing_bundled_ids = [
            row[0]
            for row in repo.conn.execute(
                "SELECT id FROM knowledge_records WHERE origin = 'bundled'"
            ).fetchall()
        ]
        stale_ids = [rid for rid in existing_bundled_ids if rid not in valid_bundled_ids]
        for rid in stale_ids:
            repo.conn.execute("DELETE FROM knowledge_records WHERE id = ?", (rid,))
    report = repo.upsert_many(rows, replace_duplicates=False)
    repo.rebuild_fts()
    set_meta(repo.conn, "bundled_seeded", "1")
    sig = bundled_sig or _bundled_kb_sig(path)
    if sig:
        set_meta(repo.conn, "bundled_sig", sig)
    repo.conn.commit()
    # Seed happens before state.indexer may be fully assigned in edge cases —
    # only index if embedder already enabled (rare on cold start).
    try:
        embedder = getattr(state, "embedder", None)
        if embedder is not None and embedder.enabled and report.changed_ids:
            _maybe_index_changed(report.changed_ids)
    except Exception as e:  # noqa: BLE001
        log.warning("Seed-time embedding index skipped: %s", e)
    return report.added


@app.get("/api/v1/health")
async def health():
    """Liveness: process up. Does not probe LLM (slow/flaky providers must not mark dead)."""
    return {"ok": True, "alive": True}


@app.get("/api/v1/ready")
async def ready():
    """Readiness: KB/RAG storage usable. LLM/STT optional — 503 only if DB broken."""
    try:
        st = state.repo.stats(
            str(state.settings.db_path),
            state.embedder.model_name if state.embedder.enabled else None,
            state.embedder.ready,
            state.reranker.ready,
        )
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=503, detail=f"not ready: {e}") from e
    return {
        "ready": True,
        "ok": True,
        "app_id": state.settings.app_id,
        "backend_version": app.version,
        "rag": True,
        "records": st.total,
        "db": st.db_path,
        "schema_version": st.schema_version,
        "embed_ready": state.embedder.ready,
        "rerank_ready": state.reranker.ready,
        "stt_loaded": state.stt.loaded,
    }


@app.get("/api/v1/identity")
async def identity(_: None = Depends(verify_token)):
    """Authenticated identity for attach-mode verification. Never returns the token."""
    return {
        "ok": True,
        "app_id": state.settings.app_id,
        "service": "interview-assistant-backend",
    }


@app.get("/api/v1/health/rag")
async def health_rag():
    st = state.repo.stats(
        str(state.settings.db_path),
        state.embedder.model_name if state.embedder.enabled else None,
        state.embedder.ready,
        state.reranker.ready,
    )
    return {
        "ok": True,
        "records": st.total,
        "fts_docs": st.fts_docs,
        "embedding_docs": st.embedding_docs,
        "db": st.db_path,
        "embed_ready": state.embedder.ready,
        "embed_error": state.embedder.error,
        "rerank_ready": state.reranker.ready,
        "rerank_error": state.reranker.error,
    }


@app.get("/api/v1/health/stt")
async def health_stt():
    st = state.stt.status()
    return {
        "ok": True,
        **st,
        "max_window_s": state.settings.stt_max_window_s,
        "max_utterance_s": state.settings.stt_max_utterance_s,
        "partial_interval_ms": state.settings.stt_partial_interval_ms,
        "silence_commit_ms": state.settings.stt_silence_commit_ms,
        "min_speech_ms": state.settings.stt_min_speech_ms,
    }


@app.get("/api/v1/health/detail")
async def health_detail():
    """Full snapshot including LLM probe (may be slow). Prefer /ready for gates."""
    llm_h = await state.llm.health()
    st = state.repo.stats(
        str(state.settings.db_path),
        state.embedder.model_name if state.embedder.enabled else None,
        state.embedder.ready,
        state.reranker.ready,
    )
    return {
        "ok": True,
        "alive": True,
        "db": st.db_path,
        "records": st.total,
        "embed_ready": state.embedder.ready,
        "embed_error": state.embedder.error,
        "rerank_ready": state.reranker.ready,
        "rerank_error": state.reranker.error,
        "llm": llm_h,
        "schema_version": st.schema_version,
        "stt": state.stt.status(),
        "rag": {"ok": True, "records": st.total, "fts_docs": st.fts_docs},
    }


@app.get("/api/v1/models")
async def models(_: None = Depends(verify_token)):
    return {
        "embed": {
            "name": state.settings.embed_model,
            "enabled": state.settings.embed_enabled,
            "ready": state.embedder.ready,
            "error": state.embedder.error,
            "approx_size": "~130MB (sentence-transformers BGE-small)",
        },
        "rerank": {
            "name": state.settings.rerank_model,
            "enabled": state.settings.rerank_enabled,
            "ready": state.reranker.ready,
            "error": state.reranker.error,
            "approx_size": "~80MB (MiniLM cross-encoder)",
        },
        "llm": await state.llm.health(),
        "llm_settings": state.llm_config.cfg.public_dict(),
    }


@app.get("/api/v1/llm/settings")
async def llm_settings_get(_: None = Depends(verify_token)):
    return state.llm_config.cfg.public_dict()


class LlmSettingsBody(BaseModel):
    mode: Optional[str] = None
    openrouter_model: Optional[str] = None
    openrouter_fallback_model: Optional[str] = None
    ollama_base_url: Optional[str] = None
    ollama_model: Optional[str] = None
    ollama_keep_alive: Optional[str] = None
    groq_model: Optional[str] = None
    gemini_model: Optional[str] = None
    provider_order: Optional[list[str]] = None


def _sync_registry_from_cfg() -> None:
    cfg = state.llm_config.cfg
    reg = state.llm.registry
    reg.set_order(list(cfg.provider_order))
    reg.update_spec("openrouter", {"model": cfg.openrouter_model})
    reg.update_spec("ollama", {"model": cfg.ollama_model, "base_url": cfg.ollama_base_url})
    reg.update_spec("groq", {"model": cfg.groq_model})
    reg.update_spec("gemini", {"model": cfg.gemini_model})
    for pid, to_cfg in cfg.provider_timeouts.items():
        reg.update_spec(pid, to_cfg)
    reg.set_key("openrouter", cfg.openrouter_api_key)
    reg.set_key("groq", cfg.groq_api_key)
    reg.set_key("gemini", cfg.gemini_api_key)


@app.put("/api/v1/llm/settings")
async def llm_settings_put(body: LlmSettingsBody, _: None = Depends(verify_token)):
    patch = body.model_dump(exclude_none=True)
    cfg = state.llm_config.save_settings(patch)
    state.llm.configure(
        mode=cfg.mode,  # type: ignore[arg-type]
        openrouter_model=cfg.openrouter_model,
        ollama_base_url=cfg.ollama_base_url,
        ollama_model=cfg.ollama_model,
        ollama_keep_alive=cfg.ollama_keep_alive,
        openrouter_api_key=cfg.openrouter_api_key,
    )
    _sync_registry_from_cfg()
    out = cfg.public_dict()
    out["registry"] = state.llm.registry.public_list()
    return out


class LlmKeyBody(BaseModel):
    api_key: str = ""


@app.put("/api/v1/llm/openrouter-key")
async def llm_set_key(body: LlmKeyBody, _: None = Depends(verify_token)):
    """Store OpenRouter key on backend. Never echoed back in full."""
    state.llm_config.set_openrouter_key(body.api_key)
    state.llm.configure(openrouter_api_key=state.llm_config.cfg.openrouter_api_key)
    state.llm.registry.set_key("openrouter", state.llm_config.cfg.openrouter_api_key)
    return {
        "ok": True,
        "openrouter_key_configured": bool(state.llm_config.cfg.openrouter_api_key),
        "openrouter_key_masked": state.llm_config.cfg.public_dict()["openrouter_key_masked"],
    }


@app.delete("/api/v1/llm/openrouter-key")
async def llm_clear_key(_: None = Depends(verify_token)):
    state.llm_config.clear_openrouter_key()
    state.llm.configure(openrouter_api_key="")
    state.llm.registry.set_key("openrouter", "")
    return {"ok": True, "openrouter_key_configured": False}


class ProviderKeyBody(BaseModel):
    provider_id: str
    api_key: str = ""


@app.put("/api/v1/llm/provider-key")
async def llm_set_provider_key(body: ProviderKeyBody, _: None = Depends(verify_token)):
    """Store groq/gemini/openrouter key. Never echoed in full."""
    pid = (body.provider_id or "").strip().lower()
    if pid not in ("openrouter", "groq", "gemini"):
        raise HTTPException(status_code=400, detail="unsupported provider_id")
    state.llm_config.set_provider_key(pid, body.api_key)
    _sync_registry_from_cfg()
    if pid == "openrouter":
        state.llm.configure(openrouter_api_key=state.llm_config.cfg.openrouter_api_key)
    pub = state.llm_config.cfg.public_dict()
    return {
        "ok": True,
        "provider_id": pid,
        "key_configured": bool(state.llm.registry.has_key(pid)),
        "key_masked": pub.get(f"{pid}_key_masked", ""),
    }


class ProviderPatchBody(BaseModel):
    provider_id: str
    enabled: Optional[bool] = None
    model: Optional[str] = None
    first_token_timeout_s: Optional[float] = Field(default=None, ge=1.0, le=120.0)
    total_timeout_s: Optional[float] = Field(default=None, ge=2.0, le=300.0)


@app.put("/api/v1/llm/providers")
async def llm_patch_provider(body: ProviderPatchBody, _: None = Depends(verify_token)):
    pid = (body.provider_id or "").strip().lower()
    if pid not in state.llm.registry.specs:
        raise HTTPException(status_code=404, detail="unknown provider")
    spec = state.llm.registry.specs[pid]
    eff_first = (
        float(body.first_token_timeout_s)
        if body.first_token_timeout_s is not None
        else spec.first_token_timeout_s
    )
    eff_total = (
        float(body.total_timeout_s)
        if body.total_timeout_s is not None
        else spec.total_timeout_s
    )
    if eff_total < eff_first:
        raise HTTPException(
            status_code=422,
            detail="total_timeout_s must be >= first_token_timeout_s",
        )
    patch: dict[str, Any] = {}
    if body.enabled is not None:
        patch["enabled"] = body.enabled
    if body.model is not None:
        patch["model"] = body.model
        # persist model into settings file
        key = f"{pid}_model" if pid in ("groq", "gemini") else (
            "openrouter_model" if pid == "openrouter" else "ollama_model"
        )
        state.llm_config.save_settings({key: body.model})
    if body.first_token_timeout_s is not None or body.total_timeout_s is not None:
        patch["first_token_timeout_s"] = eff_first
        patch["total_timeout_s"] = eff_total
        timeouts = {
            k: dict(v) for k, v in state.llm_config.cfg.provider_timeouts.items()
        }
        timeouts[pid] = {
            "first_token_timeout_s": eff_first,
            "total_timeout_s": eff_total,
        }
        state.llm_config.save_settings({"provider_timeouts": timeouts})
    state.llm.registry.update_spec(pid, patch)
    return {"ok": True, "registry": state.llm.registry.public_list()}


class ProviderOrderBody(BaseModel):
    order: list[str]


@app.put("/api/v1/llm/provider-order")
async def llm_set_provider_order(body: ProviderOrderBody, _: None = Depends(verify_token)):
    state.llm.registry.set_order(list(body.order or []))
    state.llm_config.save_settings({"provider_order": list(state.llm.registry.order)})
    return {"ok": True, "order": list(state.llm.registry.order)}


@app.get("/api/v1/llm/providers")
async def llm_list_providers(_: None = Depends(verify_token)):
    return {"providers": state.llm.registry.public_list(), "order": list(state.llm.registry.order)}


@app.get("/api/v1/llm/health")
async def llm_health(_: None = Depends(verify_token)):
    return await state.llm.health()


@app.get("/api/v1/llm/ollama/models")
async def llm_ollama_models(_: None = Depends(verify_token)):
    models = await state.llm.ollama.list_models()
    return {"ok": True, "models": models}


class LlmTestBody(BaseModel):
    provider_id: Optional[str] = None


@app.post("/api/v1/llm/test")
async def llm_test(
    body: Optional[LlmTestBody] = None,
    _: None = Depends(verify_token),
):
    """Connectivity probe for one provider or all configured providers (no long generation)."""
    if body and body.provider_id:
        return await state.llm.test_provider(body.provider_id)
    return await state.llm.health()


class ConsentBody(BaseModel):
    embed: bool = False
    rerank: bool = False


@app.post("/api/v1/models/activate")
async def activate_models(body: ConsentBody, _: None = Depends(verify_token)):
    """Opt-in enable only (legacy). Prefer PUT /api/v1/retrieval/settings to toggle off."""
    if body.embed:
        state.settings.embed_enabled = True
        state.embedder.enabled = True
        state.embedder.try_load()
    if body.rerank:
        state.settings.rerank_enabled = True
        state.reranker.enabled = True
        if state.settings.rerank_candidates > 12:
            state.settings.rerank_candidates = 12
        state.reranker.try_load()
    return await models()


class RetrievalSettingsBody(BaseModel):
    embed_enabled: Optional[bool] = None
    rerank_enabled: Optional[bool] = None
    rerank_candidates: Optional[int] = Field(default=None, ge=1, le=40)
    retrieval_limit: Optional[int] = Field(default=None, ge=1, le=100)
    context_limit: Optional[int] = Field(default=None, ge=1, le=20)
    kb_relevance_threshold: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    kb_dense_threshold: Optional[float] = Field(default=None, ge=0.0, le=1.0)


@app.get("/api/v1/retrieval/settings")
async def retrieval_settings_get(_: None = Depends(verify_token)):
    return {
        "embed_enabled": state.settings.embed_enabled,
        "embed_model": state.settings.embed_model,
        "embed_approx_size": "~130MB (BGE-small) + CPU for encode",
        "rerank_enabled": state.settings.rerank_enabled,
        "rerank_model": state.settings.rerank_model,
        "rerank_candidates": state.settings.rerank_candidates,
        "rerank_approx_size": "~80MB cross-encoder; 12 candidates default",
        "retrieval_limit": state.settings.retrieval_limit,
        "context_limit": state.settings.context_limit,
        "kb_relevance_threshold": state.settings.kb_relevance_threshold,
        "kb_dense_threshold": state.settings.kb_dense_threshold,
        "fe_embedding_provider": (
            "bge-small" if state.settings.embed_enabled else "ngram-hash"
        ),
    }


@app.put("/api/v1/retrieval/settings")
async def retrieval_settings_put(body: RetrievalSettingsBody, _: None = Depends(verify_token)):
    if body.embed_enabled is not None:
        state.settings.embed_enabled = bool(body.embed_enabled)
        state.embedder.enabled = bool(body.embed_enabled)
        if body.embed_enabled:
            state.embedder.try_load()
    if body.rerank_enabled is not None:
        state.settings.rerank_enabled = bool(body.rerank_enabled)
        state.reranker.enabled = bool(body.rerank_enabled)
        if body.rerank_enabled:
            if state.settings.rerank_candidates > 12 and body.rerank_candidates is None:
                state.settings.rerank_candidates = 12
            state.reranker.try_load()
    if body.rerank_candidates is not None:
        state.settings.rerank_candidates = int(body.rerank_candidates)
    if body.retrieval_limit is not None:
        state.settings.retrieval_limit = int(body.retrieval_limit)
    if body.context_limit is not None:
        state.settings.context_limit = int(body.context_limit)
    if body.kb_relevance_threshold is not None:
        state.settings.kb_relevance_threshold = float(body.kb_relevance_threshold)
    if body.kb_dense_threshold is not None:
        state.settings.kb_dense_threshold = float(body.kb_dense_threshold)
    if getattr(state, "runtime_settings", None) is not None:
        state.runtime_settings.save_from(state.settings)
    return await retrieval_settings_get()


class SttSettingsBody(BaseModel):
    vocab_bias_enabled: Optional[bool] = None
    initial_prompt: Optional[str] = None
    hotwords: Optional[str] = None
    model: Optional[str] = Field(default=None, min_length=1, max_length=120)
    device: Optional[Literal["cpu", "cuda", "auto"]] = None
    compute_type: Optional[Literal["int8", "float16", "float32", "int8_float16"]] = None
    max_window_s: Optional[float] = Field(default=None, ge=1.0, le=30.0)
    max_utterance_s: Optional[float] = Field(default=None, ge=5.0, le=300.0)
    partial_interval_ms: Optional[int] = Field(default=None, ge=100, le=5000)
    silence_commit_ms: Optional[int] = Field(default=None, ge=200, le=10000)
    min_speech_ms: Optional[int] = Field(default=None, ge=50, le=5000)


def _stt_settings_payload(*, restarted: bool = False) -> dict[str, Any]:
    st = state.stt.status()
    return {
        "model": st["model"],
        "device": st["device"],
        "compute_type": st["compute_type"],
        "state": st["state"],
        "loaded": st["loaded"],
        "error": st["error"],
        "available_models": ["tiny.en", "base.en", "small.en", "medium.en"],
        "restarted": restarted,
        "vocab_bias_enabled": state.stt.vocab_bias_enabled,
        "initial_prompt": state.stt.initial_prompt,
        "hotwords": state.stt.hotwords,
        "cpu_threads": state.stt.cpu_threads,
        "preload": state.settings.stt_preload,
        "max_window_s": state.settings.stt_max_window_s,
        "max_utterance_s": state.settings.stt_max_utterance_s,
        "partial_interval_ms": state.settings.stt_partial_interval_ms,
        "silence_commit_ms": state.settings.stt_silence_commit_ms,
        "min_speech_ms": state.settings.stt_min_speech_ms,
        "sample_rate": 16000,
    }


@app.get("/api/v1/stt/settings")
async def stt_settings_get(_: None = Depends(verify_token)):
    return _stt_settings_payload()


@app.put("/api/v1/stt/settings")
async def stt_settings_put(body: SttSettingsBody, _: None = Depends(verify_token)):
    eff_win = (
        float(body.max_window_s)
        if body.max_window_s is not None
        else float(state.settings.stt_max_window_s)
    )
    eff_utt = (
        float(body.max_utterance_s)
        if body.max_utterance_s is not None
        else float(state.settings.stt_max_utterance_s)
    )
    if eff_utt < eff_win:
        raise HTTPException(
            status_code=422,
            detail="max_utterance_s must be >= max_window_s",
        )
    if body.model is not None and not body.model.strip():
        raise HTTPException(status_code=422, detail="model must not be empty")

    kb_prompt, kb_hotwords = build_kb_stt_vocab(state.repo.list_active(), max_terms=16)
    prompt = (
        (body.initial_prompt.strip() or kb_prompt)
        if body.initial_prompt is not None
        else None
    )
    hotwords = (
        (body.hotwords.strip() or kb_hotwords)
        if body.hotwords is not None
        else None
    )
    state.stt.configure_vocab(
        enabled=body.vocab_bias_enabled,
        initial_prompt=prompt,
        hotwords=hotwords,
    )
    if body.model is not None:
        state.settings.stt_model = body.model.strip()
    if body.device is not None:
        state.settings.stt_device = body.device
    if body.compute_type is not None:
        state.settings.stt_compute_type = body.compute_type
    state.settings.stt_max_window_s = eff_win
    state.settings.stt_max_utterance_s = eff_utt
    if body.partial_interval_ms is not None:
        state.settings.stt_partial_interval_ms = int(body.partial_interval_ms)
    if body.silence_commit_ms is not None:
        state.settings.stt_silence_commit_ms = int(body.silence_commit_ms)
    if body.min_speech_ms is not None:
        state.settings.stt_min_speech_ms = int(body.min_speech_ms)

    bind_stt_routes(
        state.stt,
        state.stt_sessions,
        state.settings.stt_max_upload_bytes,
        max_sec=max(state.settings.stt_max_audio_sec, state.settings.stt_max_utterance_s),
        window_s=state.settings.stt_max_window_s,
        utterance_s=state.settings.stt_max_utterance_s,
        partial_ms=state.settings.stt_partial_interval_ms,
        silence_ms=state.settings.stt_silence_commit_ms,
        min_speech=state.settings.stt_min_speech_ms,
    )

    restarted = state.stt.reconfigure_model(
        model_name=body.model,
        device=body.device,
        compute_type=body.compute_type,
    )
    if (
        restarted
        and state.settings.stt_preload
        and not (
            os.environ.get("RAG_E2E_FAKE", "").strip().lower()
            in ("1", "true", "yes")
        )
    ):
        threading.Thread(
            target=state.stt.preload,
            name="stt-reconfigure-preload",
            daemon=True,
        ).start()

    if getattr(state, "runtime_settings", None) is not None:
        state.runtime_settings.save_from(state.settings)
    return _stt_settings_payload(restarted=restarted)


@app.get("/api/v1/knowledge/stats", response_model=KnowledgeStats)
async def knowledge_stats(_: None = Depends(verify_token)):
    return state.repo.stats(
        str(state.settings.db_path),
        state.embedder.model_name if state.embedder.enabled else None,
        state.embedder.ready,
        state.reranker.ready,
    )


class RecordListOut(BaseModel):
    total: int
    items: list[dict]


@app.get("/api/v1/knowledge/records", response_model=RecordListOut)
async def knowledge_list(
    _: None = Depends(verify_token),
    status: Optional[str] = None,
    topic_key: Optional[str] = None,
    q: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
):
    items, total = state.repo.list_records(
        status=status, topic_key=topic_key, q=q, limit=limit, offset=offset
    )
    return RecordListOut(total=total, items=items)


@app.get("/api/v1/knowledge/records/{record_id}")
async def knowledge_get(record_id: str, _: None = Depends(verify_token)):
    row = state.repo.get(record_id)
    if not row:
        raise HTTPException(status_code=404, detail="record not found")
    return row


@app.post("/api/v1/knowledge/records", response_model=ImportReport)
async def knowledge_create(body: KnowledgeRecordIn, _: None = Depends(verify_token)):
    report = state.repo.upsert_many([body], replace_duplicates=False)
    state.repo.rebuild_fts()
    report.embedding_index = _maybe_index_changed(report.changed_ids)
    return report


@app.put("/api/v1/knowledge/records/{record_id}", response_model=ImportReport)
async def knowledge_update(
    record_id: str, body: KnowledgeRecordIn, _: None = Depends(verify_token)
):
    if not state.repo.get(record_id):
        raise HTTPException(status_code=404, detail="record not found")
    payload = body.model_copy(update={"id": record_id})
    report = state.repo.upsert_many([payload], replace_duplicates=True)
    state.repo.rebuild_fts()
    report.embedding_index = _maybe_index_changed(report.changed_ids)
    return report


@app.delete("/api/v1/knowledge/records/{record_id}")
async def knowledge_delete(record_id: str, _: None = Depends(verify_token)):
    if not state.repo.delete(record_id):
        raise HTTPException(status_code=404, detail="record not found")
    return {"ok": True, "id": record_id}


@app.get("/api/v1/knowledge/export/jsonl")
async def knowledge_export(
    _: None = Depends(verify_token),
    status: Optional[str] = None,
):
    from fastapi.responses import PlainTextResponse

    text = state.repo.export_jsonl(status=status)
    return PlainTextResponse(text, media_type="application/x-ndjson")


class ImportBody(BaseModel):
    records: list[KnowledgeRecordIn]
    replace_duplicates: bool = False


@app.post("/api/v1/knowledge/import", response_model=ImportReport)
async def knowledge_import(body: ImportBody, _: None = Depends(verify_token)):
    report = state.repo.upsert_many(body.records, replace_duplicates=body.replace_duplicates)
    state.repo.rebuild_fts()
    report.embedding_index = _maybe_index_changed(report.changed_ids)
    return report


class JsonlBody(BaseModel):
    text: str
    replace_duplicates: bool = False


@app.post("/api/v1/knowledge/import/jsonl", response_model=ImportReport)
async def import_jsonl(body: JsonlBody, _: None = Depends(verify_token)):
    from app.storage.frontend_adapt import coerce_frontend_record

    rows: list[KnowledgeRecordIn] = []
    errors: list[str] = []
    for i, line in enumerate(body.text.splitlines()):
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
            if not isinstance(obj, dict):
                raise ValueError("line must be a JSON object")
            rows.append(coerce_frontend_record(obj))
        except Exception as e:  # noqa: BLE001
            errors.append(f"line {i+1}: {e}")
    report = state.repo.upsert_many(rows, replace_duplicates=body.replace_duplicates)
    report.errors.extend(errors)
    state.repo.rebuild_fts()
    report.embedding_index = _maybe_index_changed(report.changed_ids)
    return report


@app.post("/api/v1/knowledge/rebuild")
async def rebuild(_: None = Depends(verify_token)):
    n = state.repo.rebuild_fts()
    return {"ok": True, "fts_docs": n}


@app.post("/api/v1/knowledge/reindex-embeddings", response_model=ReindexResponse)
async def reindex_embeddings(body: ReindexRequest, _: None = Depends(verify_token)):
    ok, err = state.indexer.available()
    if not ok:
        return ReindexResponse(
            ok=False,
            error=err,
            report=EmbeddingIndexStats(
                model=state.embedder.model_name,
                dim=int(state.embedder.dim),
                errors=[err],
            ),
        )
    report = state.indexer.reindex(
        force=body.force,
        record_ids=body.record_ids,
        purge=True,
    )
    return ReindexResponse(
        ok=report.failed == 0 and not report.errors,
        report=_index_report_to_stats(report),
        error=None if report.failed == 0 else f"{report.failed} embedding(s) failed",
    )


@app.post("/api/v1/retrieval/search")
async def retrieval_search(body: SearchRequest, _: None = Depends(verify_token)):
    return state.engine.search(body.query)


@app.post("/api/v1/assistant/ask", response_model=AskResponse)
async def assistant_ask(body: AskRequest, _: None = Depends(verify_token)):
    return await state.answers.ask(body)


@app.post("/api/v1/assistant/stream")
async def assistant_stream(body: AskRequest, _: None = Depends(verify_token)):
    async def gen():
        try:
            async for ev in state.answers.stream_events(body):
                yield f"data: {json.dumps(ev, default=str)}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:  # noqa: BLE001
            log.error("Stream error: %s", e)
            yield f"data: {json.dumps({'event': 'error', 'error': str(e)})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream")


def run():
    import uvicorn

    settings = get_settings()
    settings.assert_token_required()
    settings.assert_bind_safe()
    # Never print token
    log.info("Listening on %s:%s (CORS origins=%d)", settings.host, settings.port, len(settings.cors_origin_list()))
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    run()
