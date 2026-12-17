#!/usr/bin/env python3
"""
Quick retrieval benchmark on frozen regression fixture.
Reports latency + top-hit id accuracy with embeddings off (default) and on (if loadable).

Usage (from assistant/python-rag):
  python scripts/bench_retrieval.py
  RAG_EMBED_ENABLED=1 python scripts/bench_retrieval.py
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.config import Settings
from app.core.answer_generator import AnswerGenerator
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine
from app.embeddings.embedding_service import EmbeddingService
from app.llm.providers.base import ProviderResult
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest
from app.storage.database import connect, init_db
from app.storage.repository import KnowledgeRepository

FROZEN = ROOT / "tests" / "fixtures" / "kb_frozen.jsonl"
# Sample questions with expected top id (from frozen KB / regression)
CASES = [
    ("What is a closure?", None),  # any hit ok for latency
    ("Explain the event loop", "javascript-event-loop"),
    ("What is useMemo?", None),
    ("Props vs State?", "react-react-core-1t5a7kt"),
    ("Cluster vs Worker Threads?", "node-js-node-runtime-1kd2gl7"),
]


class NoLlm:
    async def complete(self, *a, **k):
        return ProviderResult(text="", error="bench-no-llm", provider="none")

    async def stream(self, *a, **k):
        if False:
            yield ""
        return


def _load_repo(path: Path, settings: Settings) -> KnowledgeRepository:
    conn = connect(settings.db_path)
    init_db(conn)
    repo = KnowledgeRepository(conn)
    rows = []
    with path.open(encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            obj = json.loads(line)
            rows.append(KnowledgeRecordIn(**{k: v for k, v in obj.items() if k in KnowledgeRecordIn.model_fields}))
    repo.upsert_many(rows)
    repo.rebuild_fts()
    return repo


def _run(label: str, embed_on: bool) -> dict:
    settings = Settings(
        data_dir=ROOT / "data" / f"bench_{'emb' if embed_on else 'lex'}",
        embed_enabled=embed_on,
        rerank_enabled=False,
        rerank_candidates=12,
    )
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    repo = _load_repo(FROZEN, settings)
    embedder = EmbeddingService(settings.embed_model, enabled=embed_on)
    if embed_on:
        ok = embedder.try_load()
        if not ok:
            return {"label": label, "error": embedder.error or "embed load failed", "cases": []}
    engine = RetrievalEngine(
        repo,
        settings,
        embedder,
        CrossEncoderReranker(settings.rerank_model, enabled=False),
    )
    gen = AnswerGenerator(engine, NoLlm(), settings)
    rows = []
    for q, expect_id in CASES:
        t0 = time.perf_counter()
        plan = gen.plan(AskRequest(question=q))
        ms = (time.perf_counter() - t0) * 1000
        top = plan.evidence[0].id if plan.evidence else None
        hit = None if expect_id is None else top == expect_id
        rows.append(
            {
                "q": q,
                "ms": round(ms, 1),
                "decision": plan.decision,
                "top_id": top,
                "expect_id": expect_id,
                "top_ok": hit,
            }
        )
    known = [r for r in rows if r["top_ok"] is not None]
    acc = (
        sum(1 for r in known if r["top_ok"]) / len(known) if known else None
    )
    return {
        "label": label,
        "embed_enabled": embed_on,
        "n": len(rows),
        "avg_ms": round(sum(r["ms"] for r in rows) / max(1, len(rows)), 1),
        "top_hit_accuracy": acc,
        "cases": rows,
    }


def main(argv: list[str] | None = None) -> int:
    argv = list(argv or sys.argv[1:])
    with_embed = "--with-embed" in argv
    if not FROZEN.is_file():
        print(f"missing fixture {FROZEN}", file=sys.stderr)
        return 1
    reports = [_run("lexical (embed off)", False)]
    if with_embed:
        # Optional — downloads ~130MB if missing; fails soft when offline
        reports.append(_run("semantic (embed on)", True))
    else:
        reports.append(
            {
                "label": "semantic (embed on)",
                "skipped": True,
                "hint": "pass --with-embed to run BGE-small pass",
            }
        )
    print(json.dumps(reports, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
