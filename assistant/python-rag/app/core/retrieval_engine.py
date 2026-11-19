from __future__ import annotations

import logging
import re
import time
from typing import Any

import numpy as np

from app.config import Settings
from app.core.query_analyzer import QueryAnalysis, analyze_query
from app.core.reranker import CrossEncoderReranker
from app.core.rrf import reciprocal_rank_fusion
from app.embeddings.embedding_service import EmbeddingService, unpack_vector
from app.embeddings.indexing import embed_content_hash
from app.schemas.retrieval import Candidate, RetrievalDiagnostics
from app.storage.repository import KnowledgeRepository

log = logging.getLogger("rag.retrieval")

# Too generic alone — do not count as concept coverage
_GENERIC_TOKENS = frozenset(
    {
        "a",
        "an",
        "the",
        "and",
        "or",
        "of",
        "to",
        "in",
        "for",
        "on",
        "with",
        "is",
        "are",
        "be",
        "as",
        "by",
        "from",
        "system",
        "systems",
        "data",
        "application",
        "applications",
        "service",
        "services",
        "component",
        "components",
        "process",
        "processes",
        "using",
        "use",
        "used",
        "type",
        "types",
        "way",
        "ways",
        "thing",
        "things",
        "how",
        "what",
        "why",
        "when",
        "where",
        "which",
        "difference",
        "differences",
        "vs",
        "versus",
        "between",
        "compare",
        "comparison",
        "design",
        "architecture",
    }
)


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

        fts_hits = self.repo.fts_search(question, limit=self.settings.retrieval_limit)
        fts_ids = [i for i, _ in fts_hits]
        fts_scores = {i: s for i, s in fts_hits}

        concept_lists: list[list[str]] = []
        concept_scores: dict[str, float] = {}
        for concept in analysis.concepts:
            hits = self.repo.fts_search(concept, limit=10)
            concept_lists.append([i for i, _ in hits])
            for i, s in hits:
                concept_scores[i] = max(concept_scores.get(i, 0.0), s)

        alias_ids: list[str] = []
        qn = analysis.normalized
        for rid, rec in active.items():
            aliases = [rec["question"].lower(), *(a.lower() for a in rec.get("aliases") or [])]
            if any(qn == a or qn in a or a in qn for a in aliases if a):
                alias_ids.append(rid)

        dense_ids: list[str] = []
        dense_scores: dict[str, float] = {}
        dense_diag: dict[str, int] = {}
        try:
            dense_ids, dense_scores, dense_diag = self._dense_search(question, active)
        except Exception as e:  # noqa: BLE001
            log.error("Dense retrieval failed — continuing with lexical: %s", e)
            dense_ids, dense_scores, dense_diag = [], {}, {"error": 1}

        lists = [fts_ids, alias_ids, dense_ids]
        weights = [1.0, 1.2, 1.0]
        for cl in concept_lists:
            lists.append(cl)
            weights.append(0.9)

        fused = reciprocal_rank_fusion(lists, k=self.settings.rrf_k, weights=weights)
        fused = [(i, s) for i, s in fused if i in active][: self.settings.rerank_candidates]
        rrf_scores = {i: float(s) for i, s in fused}

        t_r0 = time.perf_counter()
        docs = [
            (rid, f"{active[rid]['question']}\n{active[rid]['answer'][:1200]}")
            for rid, _ in fused
        ]
        reranked = self.reranker.rerank(question, docs, top_k=min(20, len(docs)))
        rerank_ms = (time.perf_counter() - t_r0) * 1000
        rerank_map: dict[str, float] = {}
        if reranked:
            order = reranked
            rerank_map = {i: float(s) for i, s in reranked}
        else:
            order = [(i, s) for i, s in fused]

        candidates: list[Candidate] = []
        seen = set()
        for rid, score in order:
            if rid in seen or rid not in active:
                continue
            seen.add(rid)
            rec = active[rid]
            covered = [c for c in analysis.concepts if covers_concept(rec, c)]
            rrf = rrf_scores.get(rid, 0.0)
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
                        "rrf": rrf,
                        "rerank": rerank_map.get(rid, 0.0),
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
            "stale_embeddings_skipped": dense_diag.get("stale", 0),
            "bad_embeddings_skipped": dense_diag.get("bad", 0),
            "rerank_applied": 1 if reranked else 0,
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
    ) -> tuple[list[str], dict[str, float], dict[str, int]]:
        diag = {"stale": 0, "bad": 0, "scored": 0}
        if not self.embedder.enabled:
            return [], {}, diag
        if not self.embedder.try_load():
            log.warning("Dense search skipped: %s", self.embedder.error)
            return [], {}, diag

        rows = self.repo.list_embeddings_for_search(self.embedder.model_name)
        if not rows:
            return [], {}, diag

        qv = self.embedder.embed([question])
        if qv is None or len(qv) == 0:
            return [], {}, diag
        q = np.asarray(qv[0], dtype=np.float32)
        qn = float(np.linalg.norm(q)) or 1.0
        q = q / qn
        expected_dim = int(self.embedder.dim)

        scored: list[tuple[str, float]] = []
        for r in rows:
            rid = r["record_id"]
            if rid not in active:
                continue
            if r["model"] != self.embedder.model_name:
                continue
            dim = int(r["dim"] or 0)
            if dim != expected_dim:
                diag["bad"] += 1
                continue
            rec = active[rid]
            expected_hash = embed_content_hash(rec)
            if (r["content_hash"] or "") != expected_hash:
                diag["stale"] += 1
                continue
            try:
                v = unpack_vector(r["vector"], dim)
            except Exception as e:  # noqa: BLE001
                log.warning("Bad embedding blob for %s: %s", rid, e)
                diag["bad"] += 1
                continue
            vn = float(np.linalg.norm(v)) or 1.0
            v = v / vn
            scored.append((rid, float(np.dot(q, v))))
            diag["scored"] += 1

        scored.sort(key=lambda x: x[1], reverse=True)
        top = scored[: self.settings.retrieval_limit]
        return [i for i, _ in top], {i: s for i, s in top}, diag


def _tokens(text: str) -> list[str]:
    return re.findall(r"[a-z0-9+#.\-]+", (text or "").lower())


def _meaningful_tokens(concept: str) -> list[str]:
    toks = [t for t in _tokens(concept) if t not in _GENERIC_TOKENS and len(t) > 1]
    return toks


def covers_concept(rec: dict[str, Any], concept: str) -> bool:
    """Supporting coverage signal — not an absolute relevance gate."""
    concept_l = (concept or "").strip().lower()
    if not concept_l:
        return False
    meaningful = _meaningful_tokens(concept_l)
    if not meaningful:
        return False

    aliases = [str(a).lower() for a in (rec.get("aliases") or [])]
    subtopics = [str(s).lower() for s in (rec.get("subtopics") or [])]
    tags = [str(t).lower() for t in (rec.get("tags") or [])]
    hay_parts = [
        rec.get("question") or "",
        (rec.get("answer") or "")[:800],
        rec.get("topic") or "",
        " ".join(aliases),
        " ".join(subtopics),
        " ".join(tags),
    ]
    hay = " ".join(hay_parts).lower()
    hay_tokens = set(_tokens(hay))

    # Phrase match (concept as contiguous string)
    if concept_l in hay:
        return True
    # Alias / subtopic exact-ish
    for a in aliases + subtopics + tags:
        if concept_l == a or concept_l in a or a in concept_l:
            if any(m in a for m in meaningful):
                return True

    # All meaningful tokens present (substring OR token)
    for m in meaningful:
        if m in hay_tokens or m in hay:
            continue
        return False
    return True


def select_evidence(
    analysis: QueryAnalysis, candidates: list[Candidate]
) -> tuple[list[Candidate], list[Candidate], list[Candidate]]:
    primary: list[Candidate] = []
    supporting: list[Candidate] = []
    rejected: list[Candidate] = []
    uncovered = set(analysis.concepts)
    selected_ids: set[str] = set()

    def take(c: Candidate, role: str, reason: str, bucket: list[Candidate]) -> None:
        c.role = role  # type: ignore[assignment]
        c.reason = reason
        bucket.append(c)
        selected_ids.add(c.id)

    for c in candidates:
        if c.id in selected_ids:
            continue
        gained = [x for x in c.concepts_covered if x in uncovered] if uncovered else []

        if analysis.intent == "comparison":
            if gained:
                role = "primary" if not primary else "complementary"
                take(c, role, f"Covers: {', '.join(gained)}", primary if role == "primary" else supporting)
                for g in gained:
                    uncovered.discard(g)
            elif not primary:
                take(c, "primary", "Best comparison match", primary)
            elif len(supporting) < 4:
                take(c, "supporting", "Supporting comparison evidence", supporting)
            else:
                take(c, "related", "Related but unused — budget filled", rejected)
            continue

        if analysis.intent == "scenario":
            if not primary:
                take(c, "primary", "Primary scenario evidence", primary)
                for g in c.concepts_covered:
                    uncovered.discard(g)
            elif gained or len(supporting) < 5:
                reason = (
                    f"Complementary scenario: {', '.join(gained)}"
                    if gained
                    else "Complementary scenario evidence"
                )
                take(c, "complementary", reason, supporting)
                for g in gained:
                    uncovered.discard(g)
            else:
                take(c, "related", "Scenario budget filled", rejected)
            continue

        # definition / general
        if not primary:
            take(c, "primary", "Best match", primary)
            for g in c.concepts_covered:
                uncovered.discard(g)
        elif gained:
            take(c, "complementary", f"Adds coverage: {', '.join(gained)}", supporting)
            for g in gained:
                uncovered.discard(g)
        elif len(supporting) < 3 and c.score > 0:
            take(c, "supporting", "Supporting evidence", supporting)
        else:
            take(c, "related", "No new concept coverage", rejected)

    # Comparison: pull missing concept sides if present in candidates
    if analysis.intent == "comparison" and len(analysis.concepts) >= 2:
        for concept in analysis.concepts:
            if concept not in uncovered:
                continue
            for c in candidates:
                if c.id in selected_ids:
                    continue
                if concept in c.concepts_covered:
                    take(
                        c,
                        "complementary",
                        f"Forced complementary for missing side: {concept}",
                        supporting,
                    )
                    uncovered.discard(concept)
                    break

    return primary[:3], supporting[:5], rejected
