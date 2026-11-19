from __future__ import annotations

import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.config import Settings, get_settings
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
from app.speech.stt.engine import SttEngine
from app.speech.stt.routes import bind as bind_stt_routes
from app.speech.stt.routes import router as stt_router
from app.speech.stt.sessions import SttSessionStore
from app.storage.database import connect, init_db, set_meta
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
    indexer: EmbeddingIndexer
    stt: SttEngine
    stt_sessions: SttSessionStore


state = AppState()


def verify_token(
    authorization: Optional[str] = Header(default=None),
    x_rag_token: Optional[str] = Header(default=None),
):
    expected = state.settings.token
    got = None
    if authorization and authorization.lower().startswith("bearer "):
        got = authorization[7:].strip()
    elif x_rag_token:
        got = x_rag_token.strip()
    if not got or got != expected:
        raise HTTPException(status_code=401, detail="Unauthorized")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    settings.data_dir.mkdir(parents=True, exist_ok=True)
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
    llm = LlmOrchestrator(
        openrouter,
        ollama,
        mode=runtime.mode,  # type: ignore[arg-type]
        openrouter_model=runtime.openrouter_model,
        ollama_model=runtime.ollama_model,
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
    )
    stt_sessions = SttSessionStore()
    bind_stt_routes(stt, stt_sessions, settings.stt_max_upload_bytes)

    state.settings = settings
    state.conn = conn
    state.repo = repo
    state.embedder = embedder
    state.reranker = reranker
    state.engine = engine
    state.answers = answers
    state.llm = llm
    state.llm_config = llm_config
    state.indexer = indexer
    state.stt = stt
    state.stt_sessions = stt_sessions

    if repo.stats(str(settings.db_path), None, False, False).total == 0:
        seeded = _seed_bundled(repo)
        log.info("Seeded bundled KB records: %s", seeded)

    if settings.stt_preload:
        log.info("Preloading STT model…")
        stt.try_load()

    log.info(
        "Backend ready db=%s schema=v2 stt_model=%s loaded=%s",
        settings.db_path,
        settings.stt_model,
        stt.loaded,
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
    allow_headers=["Authorization", "Content-Type", "X-Rag-Token", "X-Sample-Rate"],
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


def _seed_bundled(repo: KnowledgeRepository) -> int:
    candidates = [
        Path(os.environ.get("RAG_BUNDLED_KB", "")),
        Path(__file__).resolve().parents[3] / "data" / "questions.v2.json",
        Path(__file__).resolve().parents[2] / ".." / ".." / "data" / "questions.v2.json",
    ]
    path = next((p for p in candidates if p and p.is_file()), None)
    if not path:
        return 0
    raw = json.loads(path.read_text(encoding="utf-8"))
    rows: list[KnowledgeRecordIn] = []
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
    report = repo.upsert_many(rows, replace_duplicates=False)
    repo.rebuild_fts()
    set_meta(repo.conn, "bundled_seeded", "1")
    # Seed happens before state.indexer may be fully assigned in edge cases —
    # only index if embedder already enabled (rare on cold start).
    try:
        if state.embedder.enabled and report.changed_ids:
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
        "rag": True,
        "records": st.total,
        "db": st.db_path,
        "schema_version": st.schema_version,
        "embed_ready": state.embedder.ready,
        "rerank_ready": state.reranker.ready,
        "stt_loaded": state.stt.loaded,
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
    return {"ok": True, **state.stt.status()}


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
    return cfg.public_dict()


class LlmKeyBody(BaseModel):
    api_key: str = ""


@app.put("/api/v1/llm/openrouter-key")
async def llm_set_key(body: LlmKeyBody, _: None = Depends(verify_token)):
    """Store OpenRouter key on backend. Never echoed back in full."""
    state.llm_config.set_openrouter_key(body.api_key)
    state.llm.configure(openrouter_api_key=state.llm_config.cfg.openrouter_api_key)
    return {
        "ok": True,
        "openrouter_key_configured": bool(state.llm_config.cfg.openrouter_api_key),
        "openrouter_key_masked": state.llm_config.cfg.public_dict()["openrouter_key_masked"],
    }


@app.delete("/api/v1/llm/openrouter-key")
async def llm_clear_key(_: None = Depends(verify_token)):
    state.llm_config.clear_openrouter_key()
    state.llm.configure(openrouter_api_key="")
    return {"ok": True, "openrouter_key_configured": False}


@app.get("/api/v1/llm/health")
async def llm_health(_: None = Depends(verify_token)):
    return await state.llm.health()


@app.get("/api/v1/llm/ollama/models")
async def llm_ollama_models(_: None = Depends(verify_token)):
    models = await state.llm.ollama.list_models()
    return {"ok": True, "models": models}


@app.post("/api/v1/llm/test")
async def llm_test(_: None = Depends(verify_token)):
    """Connectivity probe for configured providers (no long generation)."""
    return await state.llm.health()


class ConsentBody(BaseModel):
    embed: bool = False
    rerank: bool = False


@app.post("/api/v1/models/activate")
async def activate_models(body: ConsentBody, _: None = Depends(verify_token)):
    if body.embed:
        state.settings.embed_enabled = True
        state.embedder.enabled = True
        state.embedder.try_load()
    if body.rerank:
        state.settings.rerank_enabled = True
        state.reranker.enabled = True
        state.reranker.try_load()
    return await models()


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
