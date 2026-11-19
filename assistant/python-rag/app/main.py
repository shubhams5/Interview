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
from app.llm.llama_cpp_client import LocalLlmClient
from app.schemas.knowledge import (
    EmbeddingIndexStats,
    ImportReport,
    KnowledgeRecordIn,
    KnowledgeStats,
    ReindexRequest,
    ReindexResponse,
)
from app.schemas.retrieval import AskRequest, AskResponse, SearchRequest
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
    llm: LocalLlmClient
    indexer: EmbeddingIndexer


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
    llm = LocalLlmClient(
        settings.llm_base_url,
        settings.llm_model,
        api_key=settings.llm_api_key,
        timeout_s=settings.llm_timeout_s,
    )
    answers = AnswerGenerator(engine, llm, settings)
    indexer = EmbeddingIndexer(
        repo,
        embedder,
        batch_size=settings.embed_batch_size,
        max_records=settings.embed_max_records,
    )

    state.settings = settings
    state.conn = conn
    state.repo = repo
    state.embedder = embedder
    state.reranker = reranker
    state.engine = engine
    state.answers = answers
    state.llm = llm
    state.indexer = indexer

    if repo.stats(str(settings.db_path), None, False, False).total == 0:
        seeded = _seed_bundled(repo)
        log.info("Seeded bundled KB records: %s", seeded)

    log.info("RAG sidecar ready db=%s schema=%s", settings.db_path, "v2")
    yield
    conn.close()


app = FastAPI(title="Interview Assistant RAG", version="0.2.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
    llm = await state.llm.health()
    st = state.repo.stats(
        str(state.settings.db_path),
        state.embedder.model_name if state.embedder.enabled else None,
        state.embedder.ready,
        state.reranker.ready,
    )
    return {
        "ok": True,
        "db": st.db_path,
        "records": st.total,
        "embed_ready": state.embedder.ready,
        "embed_error": state.embedder.error,
        "rerank_ready": state.reranker.ready,
        "rerank_error": state.reranker.error,
        "llm": llm,
        "schema_version": st.schema_version,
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
        "llm": {
            "base_url": state.settings.llm_base_url,
            "model": state.settings.llm_model,
            "health": await state.llm.health(),
        },
    }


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
    rows: list[KnowledgeRecordIn] = []
    errors: list[str] = []
    for i, line in enumerate(body.text.splitlines()):
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
            rows.append(KnowledgeRecordIn.model_validate(obj))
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
            async for tok in state.answers.stream_ask(body):
                yield f"data: {json.dumps({'token': tok})}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:  # noqa: BLE001
            log.error("Stream error: %s", e)
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream")


def run():
    import uvicorn

    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    run()
