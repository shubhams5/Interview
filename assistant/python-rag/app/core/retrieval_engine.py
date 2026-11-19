from __future__ import annotations

import re
import time
from typing import Any

from app.config import Settings
from app.core.query_analyzer import QueryAnalysis, analyze_query
from app.core.reranker import CrossEncoderReranker
from app.core.rrf import reciprocal_rank_fusion
from app.embeddings.embedding_service import EmbeddingService
from app.schemas.retrieval import Candidate, RetrievalDiagnostics
from app.storage.repository import KnowledgeRepository


class RetrievalEngine:
    def __init__(
        self,
        repo: KnowledgeRepository,
        settings: Settings,
        embedder: EmbeddingService,
        reranker: CrossEncoderReranker,
    ):
        self.repo = repo
        self.settings = settings
        self.embedder = embedder
        self.reranker = reranker

    def search(self, question: str) -> RetrievalDiagnostics:
        t0 = time.perf_counter()
        analysis = analyze_query(question)
        active = {r["id"]: r for r in self.repo.list_active()}

        # Branch A: FTS/BM25
        fts_hits = self.repo.fts_search(question, limit=self.settings.retrieval_limit)
        fts_ids = [i for i, _ in fts_hits]
        fts_scores = {i: s for i, s in fts_hits}

        # Branch B: per-concept FTS
        concept_lists: list[list[str]] = []
        concept_scores: dict[str, float] = {}
        for concept in analysis.concepts:
            hits = self.repo.fts_search(concept, limit=10)
            concept_lists.append([i for i, _ in hits])
            for i, s in hits:
                concept_scores[i] = max(concept_scores.get(i, 0.0), s)

        # Branch C: alias / exact-ish
        alias_ids: list[str] = []
        qn = analysis.normalized
        for rid, rec in active.items():
            aliases = [rec["question"].lower(), *(a.lower() for a in rec.get("aliases") or [])]
            if any(qn == a or qn in a or a in qn for a in aliases if a):
                alias_ids.append(rid)

        # Branch D: dense (optional)
        dense_ids: list[str] = []
        dense_scores: dict[str, float] = {}
        # Dense index build is separate; here we only search if embeddings table populated
        dense_ids, dense_scores = self._dense_search(question, active)

        lists = [fts_ids, alias_ids, dense_ids]
        weights = [1.0, 1.2, 1.0]
        for cl in concept_lists:
            lists.append(cl)
            weights.append(0.9)

        fused = reciprocal_rank_fusion(lists, k=self.settings.rrf_k, weights=weights)
        fused = [(i, s) for i, s in fused if i in active][: self.settings.rerank_candidates]

        # Rerank
        t_r0 = time.perf_counter()
        docs = [
            (rid, f"{active[rid]['question']}\n{active[rid]['answer'][:1200]}")
            for rid, _ in fused
        ]
        reranked = self.reranker.rerank(question, docs, top_k=min(20, len(docs)))
        rerank_ms = (time.perf_counter() - t_r0) * 1000

        # Merge scores
        candidates: list[Candidate] = []
        seen = set()
        order = reranked if reranked else [(i, s) for i, s in fused]
        for rid, score in order:
            if rid in seen or rid not in active:
                continue
            seen.add(rid)
            rec = active[rid]
            covered = [c for c in analysis.concepts if _covers(rec, c)]
            candidates.append(
                Candidate(
                    id=rid,
                    question=rec["question"],
                    answer=rec["answer"],
                    topic=rec["topic"],
                    score=float(score),
                    method="hybrid",
                    scores={
                        "fts": fts_scores.get(rid, 0.0),
                        "dense": dense_scores.get(rid, 0.0),
                        "concept": concept_scores.get(rid, 0.0),
                        "rerank": float(score),
                    },
                    concepts_covered=covered,
                )
            )

        primary, supporting, rejected = select_evidence(analysis, candidates)

        methods = {
            "fts": len(fts_ids),
            "alias": len(alias_ids),
            "dense": len(dense_ids),
            "concepts": sum(len(x) for x in concept_lists),
        }
        return RetrievalDiagnostics(
            original=analysis.original,
            normalized=analysis.normalized,
            intent=analysis.intent,
            concepts=analysis.concepts,
            candidates=candidates,
            primary=primary,
            supporting=supporting,
            rejected=rejected,
            retrieval_ms=(time.perf_counter() - t0) * 1000,
            rerank_ms=rerank_ms,
            methods=methods,
        )

    def _dense_search(
        self, question: str, active: dict[str, dict[str, Any]]
    ) -> tuple[list[str], dict[str, float]]:
        if not self.embedder.enabled:
            return [], {}
        rows = self.repo.conn.execute(
            "SELECT record_id, dim, vector FROM embeddings WHERE model = ?",
            (self.embedder.model_name,),
        ).fetchall()
        if not rows:
            return [], {}
        qv = self.embedder.embed([question])
        if qv is None:
            return [], {}
        import numpy as np
        from app.embeddings.embedding_service import unpack_vector

        q = qv[0]
        scored: list[tuple[str, float]] = []
        for r in rows:
            if r["record_id"] not in active:
                continue
            v = unpack_vector(r["vector"], int(r["dim"]))
            scored.append((r["record_id"], float(np.dot(q, v))))
        scored.sort(key=lambda x: x[1], reverse=True)
        top = scored[: self.settings.retrieval_limit]
        return [i for i, _ in top], {i: s for i, s in top}


def _covers(rec: dict[str, Any], concept: str) -> bool:
    hay = f"{rec['question']} {rec['answer'][:800]} {rec['topic']}".lower()
    parts = [p for p in re.split(r"\s+", concept.lower()) if p]
    return all(p in hay for p in parts) if parts else False


def select_evidence(
    analysis: QueryAnalysis, candidates: list[Candidate]
) -> tuple[list[Candidate], list[Candidate], list[Candidate]]:
    primary: list[Candidate] = []
    supporting: list[Candidate] = []
    rejected: list[Candidate] = []
    uncovered = set(analysis.concepts)

    for c in candidates:
        if not uncovered and primary:
            # already covered — keep complementary if new score high
            if len(supporting) < 3 and c.score > 0:
                c.role = "supporting"
                c.reason = "Supporting / complementary evidence"
                supporting.append(c)
            else:
                c.role = "related"
                c.reason = "Related but unused — budget filled"
                rejected.append(c)
            continue

        gained = [x for x in c.concepts_covered if x in uncovered] if uncovered else []
        if analysis.intent == "comparison" and gained:
            c.role = "primary" if not primary else "complementary"
            c.reason = f"Covers: {', '.join(gained)}"
            for g in gained:
                uncovered.discard(g)
            (primary if c.role == "primary" else supporting).append(c)
        elif analysis.intent == "scenario":
            c.role = "complementary" if primary else "primary"
            c.reason = "Scenario evidence"
            if c.role == "primary":
                primary.append(c)
            elif len(supporting) < 5:
                supporting.append(c)
            else:
                c.role = "related"
                rejected.append(c)
        elif not primary:
            c.role = "primary"
            c.reason = "Best match"
            primary.append(c)
            for g in c.concepts_covered:
                uncovered.discard(g)
        elif gained:
            c.role = "complementary"
            c.reason = f"Adds coverage: {', '.join(gained)}"
            for g in gained:
                uncovered.discard(g)
            supporting.append(c)
        else:
            c.role = "related"
            c.reason = "No new concept coverage"
            rejected.append(c)

    # Ensure multi-concept: if comparison and only one primary, pull concept-specific
    if analysis.intent == "comparison" and len(analysis.concepts) >= 2 and len(primary) + len(supporting) < 2:
        for c in candidates:
            if c.id in {p.id for p in primary + supporting}:
                continue
            if c.concepts_covered:
                c.role = "complementary"
                c.reason = "Forced complementary for comparison coverage"
                supporting.append(c)
                break

    return primary[:3], supporting[:5], rejected
