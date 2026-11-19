from __future__ import annotations

import hashlib
import logging
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Iterable, Optional

import numpy as np

from app.embeddings.embedding_service import EmbeddingService, pack_vector
from app.storage.repository import KnowledgeRepository

log = logging.getLogger("rag.embed.index")

# Cap answer length in embed text — semantic signal without huge tokens
_ANSWER_CAP = 1200


def build_embed_text(rec: dict[str, Any]) -> str:
    """Stable field order for embedding input."""
    parts: list[str] = []
    q = (rec.get("question") or "").strip()
    a = (rec.get("answer") or "").strip()
    topic = (rec.get("topic") or "").strip()
    if q:
        parts.append(f"Question: {q}")
    if a:
        parts.append(f"Answer: {a[:_ANSWER_CAP]}")
    if topic:
        parts.append(f"Topic: {topic}")
    subtopics = rec.get("subtopics") or []
    if subtopics:
        parts.append("Subtopics: " + ", ".join(str(s) for s in subtopics if s))
    aliases = rec.get("aliases") or []
    if aliases:
        parts.append("Aliases: " + ", ".join(str(s) for s in aliases if s))
    tags = rec.get("tags") or []
    if tags:
        parts.append("Tags: " + ", ".join(str(s) for s in tags if s))
    return "\n".join(parts)


def embed_content_hash(rec: dict[str, Any]) -> str:
    text = build_embed_text(rec)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class EmbeddingIndexReport:
    total_active: int = 0
    processed: int = 0
    inserted: int = 0
    updated: int = 0
    skipped: int = 0
    failed: int = 0
    duration_ms: float = 0.0
    model: str = ""
    dim: int = 0
    errors: list[str] = field(default_factory=list)
    purged_orphans: int = 0
    purged_disabled: int = 0


class EmbeddingIndexer:
    """Incremental embedding index over SQLite embeddings table."""

    def __init__(
        self,
        repo: KnowledgeRepository,
        embedder: EmbeddingService,
        batch_size: int = 32,
        max_records: int = 5000,
    ):
        self.repo = repo
        self.embedder = embedder
        self.batch_size = max(1, batch_size)
        self.max_records = max_records

    def available(self) -> tuple[bool, str]:
        if not self.embedder.enabled:
            return False, "Embeddings disabled (enable via RAG_EMBED_ENABLED / models/activate)"
        if not self.embedder.try_load():
            return False, self.embedder.error or "Embedding model unavailable"
        return True, ""

    def reindex(
        self,
        *,
        force: bool = False,
        record_ids: Optional[Iterable[str]] = None,
        purge: bool = True,
    ) -> EmbeddingIndexReport:
        report = EmbeddingIndexReport(
            model=self.embedder.model_name,
            dim=int(self.embedder.dim),
        )
        ok, err = self.available()
        if not ok:
            report.errors.append(err)
            return report

        t0 = time.perf_counter()
        if purge:
            report.purged_orphans = self.repo.purge_orphan_embeddings()
            report.purged_disabled = self.repo.purge_embeddings_for_disabled()

        ids_filter = set(record_ids) if record_ids is not None else None
        active = self.repo.iter_active_for_embedding(limit=self.max_records)
        if ids_filter is not None:
            active = [r for r in active if r["id"] in ids_filter]

        report.total_active = len(active)
        existing = self.repo.get_embeddings_meta(self.embedder.model_name)

        to_process: list[dict[str, Any]] = []
        for rec in active:
            rid = rec["id"]
            eh = embed_content_hash(rec)
            rec["_embed_hash"] = eh
            meta = existing.get(rid)
            if (
                not force
                and meta
                and meta.get("content_hash") == eh
                and int(meta.get("dim") or 0) == int(self.embedder.dim)
            ):
                report.skipped += 1
                continue
            to_process.append(rec)

        for i in range(0, len(to_process), self.batch_size):
            batch = to_process[i : i + self.batch_size]
            texts = [build_embed_text(r) for r in batch]
            try:
                vecs = self.embedder.embed(texts)
            except Exception as e:  # noqa: BLE001
                msg = f"batch embed failed at offset {i}: {e}"
                log.error(msg)
                report.errors.append(msg)
                report.failed += len(batch)
                continue
            if vecs is None:
                msg = f"batch embed returned None at offset {i}"
                log.error(msg)
                report.errors.append(msg)
                report.failed += len(batch)
                continue

            for j, rec in enumerate(batch):
                report.processed += 1
                try:
                    if j >= len(vecs):
                        raise RuntimeError("vector missing for record")
                    vec = np.asarray(vecs[j], dtype=np.float32)
                    if vec.ndim != 1 or vec.shape[0] != int(self.embedder.dim):
                        raise RuntimeError(
                            f"bad dim {getattr(vec, 'shape', None)} expected {self.embedder.dim}"
                        )
                    # Normalize again for safety
                    n = float(np.linalg.norm(vec)) or 1.0
                    vec = vec / n
                    blob = pack_vector(vec)
                    was_update = rec["id"] in existing
                    self.repo.upsert_embedding(
                        record_id=rec["id"],
                        model=self.embedder.model_name,
                        dim=int(self.embedder.dim),
                        vector=blob,
                        content_hash=rec["_embed_hash"],
                        updated_at=_now(),
                    )
                    if was_update:
                        report.updated += 1
                    else:
                        report.inserted += 1
                    existing[rec["id"]] = {
                        "content_hash": rec["_embed_hash"],
                        "dim": int(self.embedder.dim),
                    }
                except Exception as e:  # noqa: BLE001
                    msg = f"record {rec['id']}: {e}"
                    log.error(msg)
                    report.errors.append(msg)
                    report.failed += 1

        self.repo.conn.commit()
        report.duration_ms = (time.perf_counter() - t0) * 1000
        report.dim = int(self.embedder.dim)
        return report
