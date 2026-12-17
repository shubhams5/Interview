from __future__ import annotations

import logging
import re
import time
from typing import Any, Optional

import numpy as np

from app.config import Settings
from app.core.normalize import fingerprint_question
from app.core.query_analyzer import QueryAnalysis, analyze_query
from app.core.reranker import CrossEncoderReranker
from app.core.rrf import reciprocal_rank_fusion
from app.embeddings.embedding_service import EmbeddingService, unpack_vector
from app.embeddings.indexing import embed_content_hash
from app.schemas.retrieval import Candidate, RetrievalDiagnostics
from app.storage.repository import KnowledgeRepository

log = logging.getLogger("rag.retrieval")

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
        "does",
        "do",
        "code",
        "execute",
        "executes",
    }
)

# Single-token answer hits that are too common to count as concept evidence
_WEAK_ANSWER_CONCEPTS = frozenset(
    {
        "observability",
        "scalability",
        "reliability",
        "availability",
        "monitoring",
        "security",
        "caching",
        "performance",
        "optimization",
        "troubleshooting",
        "microservices",
        "distributed",
        "horizontal scaling",
        "system design",
        "api design",
        "payment processing",
        "garbage collection",
    }
)

# Evidence caps — capacity alone never admits a candidate
PRIMARY_CAP = 3
SUPPORTING_CAP = 5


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

    def resolve_exact(
        self, question: str, active: dict[str, dict[str, Any]]
    ) -> tuple[Optional[str], Optional[str]]:
        """Return (record_id, kind) where kind is canonical|alias. Canonical wins."""
        qfp = fingerprint_question(question)
        if not qfp:
            return None, None
        for rid, rec in active.items():
            if fingerprint_question(rec.get("question") or "") == qfp:
                return rid, "canonical"
        for rid, rec in active.items():
            for alias in rec.get("aliases") or []:
                if fingerprint_question(str(alias)) == qfp:
                    return rid, "alias"
        return None, None

    def search(self, question: str) -> RetrievalDiagnostics:
        t0 = time.perf_counter()
        analysis = analyze_query(question)
        search_question = analysis.original
        active = {r["id"]: r for r in self.repo.list_active()}

        exact_id, exact_kind = self.resolve_exact(search_question, active)

        fts_hits = self.repo.fts_search(search_question, limit=self.settings.retrieval_limit)
        fts_ids = [i for i, _ in fts_hits]
        fts_scores = {i: s for i, s in fts_hits}

        concept_lists: list[list[str]] = []
        concept_scores: dict[str, float] = {}
        for concept in analysis.concepts:
            hits = self.repo.fts_search(concept, limit=10)
            concept_lists.append([i for i, _ in hits])
            for i, s in hits:
                concept_scores[i] = max(concept_scores.get(i, 0.0), s)

        # Exact fingerprint equality only — no substring false positives
        alias_ids: list[str] = []
        qfp = analysis.fingerprint or fingerprint_question(question)
        for rid, rec in active.items():
            texts = [rec.get("question") or "", *(rec.get("aliases") or [])]
            if any(fingerprint_question(str(t)) == qfp for t in texts if t):
                alias_ids.append(rid)

        dense_ids: list[str] = []
        dense_scores: dict[str, float] = {}
        dense_diag: dict[str, int] = {}
        try:
            dense_ids, dense_scores, dense_diag = self._dense_search(search_question, active)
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

        # Ensure exact match is present for rerank/candidate build
        if exact_id and exact_id in active and exact_id not in {i for i, _ in fused}:
            fused = [(exact_id, 1.0)] + fused
            rrf_scores[exact_id] = max(rrf_scores.get(exact_id, 0.0), 1.0)

        t_r0 = time.perf_counter()
        docs = [
            (rid, f"{active[rid]['question']}\n{active[rid]['answer'][:1200]}")
            for rid, _ in fused
        ]
        reranked = self.reranker.rerank(search_question, docs, top_k=min(20, len(docs)))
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
            method = "hybrid"
            extra_scores: dict[str, float] = {
                "fts": fts_scores.get(rid, 0.0),
                "dense": dense_scores.get(rid, 0.0),
                "concept": concept_scores.get(rid, 0.0),
                "rrf": rrf,
                "rerank": rerank_map.get(rid, 0.0),
            }
            if exact_id and rid == exact_id:
                method = "exact"
                extra_scores["exact"] = 1.0
                extra_scores["exact_kind"] = 1.0 if exact_kind == "canonical" else 0.5
            candidates.append(
                Candidate(
                    id=rid,
                    question=rec["question"],
                    answer=rec["answer"],
                    topic=rec["topic"],
                    score=float(score),
                    method=method,
                    scores=extra_scores,
                    concepts_covered=covered,
                )
            )

        if exact_id and exact_id in active:
            exact_cand = next((c for c in candidates if c.id == exact_id), None)
            if exact_cand is None:
                rec = active[exact_id]
                exact_cand = Candidate(
                    id=exact_id,
                    question=rec["question"],
                    answer=rec["answer"],
                    topic=rec["topic"],
                    score=1.0,
                    method="exact",
                    scores={"exact": 1.0, "fts": fts_scores.get(exact_id, 0.0)},
                    concepts_covered=[
                        c for c in analysis.concepts if covers_concept(rec, c)
                    ],
                )
                candidates.insert(0, exact_cand)
            # Exact keeps primary; complementary still selected (no sole-source override)
            _p, supporting, rejected = select_evidence(analysis, candidates)
            primary = [exact_cand]
            supporting = [c for c in supporting if c.id != exact_cand.id]
            # Re-park non-supporting non-primary as rejected
            keep = {exact_cand.id, *(c.id for c in supporting)}
            rejected = [c for c in candidates if c.id not in keep]
            for c in rejected:
                if not c.role or c.role in ("primary", "complementary", "supporting"):
                    c.role = "related"
                    c.reason = c.reason or "Not selected as complementary"
            exact_cand.role = "primary"
            exact_cand.reason = f"Exact {exact_kind} match"
        else:
            primary, supporting, rejected = select_evidence(analysis, candidates)

        methods = {
            "fts": len(fts_ids),
            "alias": len(alias_ids),
            "dense": len(dense_ids),
            "concepts": sum(len(x) for x in concept_lists),
            "stale_embeddings_skipped": dense_diag.get("stale", 0),
            "bad_embeddings_skipped": dense_diag.get("bad", 0),
            "rerank_applied": 1 if reranked else 0,
            "exact_match": 1 if exact_id else 0,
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
            exact_match_id=exact_id,
            exact_match_kind=exact_kind,
            needs_synthesis=analysis.needs_synthesis,
            qualifiers=list(analysis.qualifiers or []),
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
    return [t for t in _tokens(concept) if t not in _GENERIC_TOKENS and len(t) > 1]


def _token_variants(tok: str) -> set[str]:
    """Light singular/plural variants — no NLP stemmer."""
    out = {tok}
    if tok.endswith("ies") and len(tok) > 4:
        out.add(tok[:-3] + "y")
    if tok.endswith("es") and len(tok) > 3:
        out.add(tok[:-2])
    if tok.endswith("s") and len(tok) > 2:
        out.add(tok[:-1])
    else:
        out.add(tok + "s")
        out.add(tok + "es")
    return {t for t in out if t}


def _soft_present(tok: str, hay_tokens: set[str], hay: str) -> bool:
    for v in _token_variants(tok):
        if v in hay_tokens or v in hay:
            return True
    # Prefix overlap: tracking ~ track, retries ~ retry
    if len(tok) >= 4:
        for t in hay_tokens:
            if len(t) >= 4 and (tok.startswith(t) or t.startswith(tok)):
                return True
    return False


def covers_concept(rec: dict[str, Any], concept: str) -> bool:
    """Require phrase or title-field token coverage — not scattered answer words."""
    concept_l = (concept or "").strip().lower()
    if not concept_l:
        return False
    meaningful = _meaningful_tokens(concept_l)
    if not meaningful:
        return False

    aliases = [str(a).lower() for a in (rec.get("aliases") or [])]
    subtopics = [str(s).lower() for s in (rec.get("subtopics") or [])]
    tags = [str(t).lower() for t in (rec.get("tags") or [])]
    question = (rec.get("question") or "").lower()
    topic = (rec.get("topic") or "").lower()
    answer = ((rec.get("answer") or "")[:800]).lower()

    title_parts = [question, topic, " ".join(aliases), " ".join(subtopics), " ".join(tags)]
    title_hay = " ".join(title_parts)
    title_tokens = set(_tokens(title_hay))

    if concept_l in title_hay:
        return True
    for a in aliases + subtopics + tags:
        if concept_l == a:
            return True
        cfp = fingerprint_question(concept_l)
        if cfp and fingerprint_question(a) == cfp:
            return True

    # "database indexes" ↔ title about indexes / EXPLAIN / optimize SQL
    if "index" in concept_l and re.search(r"\bindex", title_hay):
        return True
    if "sql query optimization" in concept_l and (
        re.search(r"\b(sql|index|explain)\b", title_hay)
    ):
        return True
    # TDZ↔hoisting bridge is definition-only (see aggregator) — not comparison sides
    if concept_l == "component state" and re.search(
        r"\b(state|props|context)\b", title_hay
    ):
        return True
    if "concurrency" in concept_l and re.search(
        r"\b(node|concurrent|non-blocking|backend)\b", title_hay
    ):
        return True
    if "jwt authentication" in concept_l and re.search(r"\bjwt\b", title_hay):
        return True
    if concept_l in ("javascript execution", "javascript execute code") and re.search(
        r"\bexecute\b", title_hay
    ):
        return True
    if concept_l == "notification service" and re.search(
        r"\b(notification|queue|message)\b", title_hay
    ):
        return True
    if concept_l == "delivery tracking" and re.search(
        r"\b(delivery|track)\b", title_hay
    ):
        return True
    if concept_l == "retries" and re.search(r"\bretr", title_hay):
        return True
    if concept_l in ("react rendering", "react re-render") and re.search(
        r"\b(react\.memo|re-?render|memo|usecallback|usememo)\b", title_hay
    ):
        return True
    if "kubernetes" in concept_l and "schedul" in concept_l:
        # Prefer pod rows — not Docker-vs-K8s marketing
        if re.search(r"\bpod\b", title_hay):
            return True
        return False
    if "kubernetes" in concept_l and re.search(
        r"\b(pod|kubernetes|k8s)\b", title_hay
    ):
        return True
    # Sync/async comparison sides both live on JS execution row
    if concept_l in ("synchronous", "asynchronous", "asynchronous execution", "synchronous execution"):
        if re.search(r"\b(execute|synchronous|asynchronous|event loop)\b", title_hay):
            return True
    if concept_l == "call stack" and re.search(
        r"\b(call stack|event loop|execute)\b", title_hay
    ):
        return True

    if all(_soft_present(m, title_tokens, title_hay) for m in meaningful):
        return True

    # Famous short concepts: title only (answer incidental hits are common false positives)
    if concept_l in {"event loop", "call stack", "libuv", "hoisting"}:
        return False

    # Answer: contiguous phrase only — no scattered soft tokens (stops HR/ETL false hits)
    if concept_l in answer:
        if concept_l in _WEAK_ANSWER_CONCEPTS:
            return False
        if len(meaningful) == 1 and meaningful[0] in _WEAK_ANSWER_CONCEPTS:
            return False
        return True
    return False


def _has_independent_signal(c: Candidate) -> bool:
    """Relevance without treating CrossEncoder score as calibrated confidence."""
    scores = c.scores or {}
    if scores.get("exact", 0) > 0:
        return True
    if c.method == "exact":
        return True
    # Rank-based FTS: 1/(1+rank) — top two ranks are >= 0.5
    if float(scores.get("fts", 0.0)) >= 0.5:
        return True
    if float(scores.get("concept", 0.0)) >= 0.5:
        return True
    # Dense cosine — only when fairly high
    if float(scores.get("dense", 0.0)) >= 0.72:
        return True
    if c.concepts_covered:
        return True
    return False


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
                take(
                    c,
                    role,
                    f"Covers: {', '.join(gained)}",
                    primary if role == "primary" else supporting,
                )
                for g in gained:
                    uncovered.discard(g)
            elif not primary and _has_independent_signal(c):
                take(c, "primary", "Best comparison match with retrieval signal", primary)
            else:
                take(c, "related", "No new comparison coverage", rejected)
            continue

        if analysis.intent in ("scenario", "troubleshooting"):
            # Concept gain preferred; strong signal OK for primary seat
            if gained:
                role = "primary" if not primary else "complementary"
                take(
                    c,
                    role,
                    f"{analysis.intent} covers: {', '.join(gained)}",
                    primary if role == "primary" else supporting,
                )
                for g in gained:
                    uncovered.discard(g)
            elif not primary and _has_independent_signal(c):
                take(c, "primary", f"Primary {analysis.intent} evidence", primary)
                for g in c.concepts_covered:
                    uncovered.discard(g)
            else:
                take(
                    c,
                    "related",
                    f"No {analysis.intent} concept contribution",
                    rejected,
                )
            continue

        # definition / general — never fill by capacity alone
        if not primary and _has_independent_signal(c):
            take(c, "primary", "Best match", primary)
            for g in c.concepts_covered:
                uncovered.discard(g)
        elif gained:
            take(c, "complementary", f"Adds coverage: {', '.join(gained)}", supporting)
            for g in gained:
                uncovered.discard(g)
        elif _has_independent_signal(c) and len(supporting) < SUPPORTING_CAP and primary:
            # Strong independent signal only — still not capacity-only
            take(c, "supporting", "Independent retrieval signal", supporting)
        else:
            take(c, "related", "Insufficient relevance signal", rejected)

    if analysis.intent in ("comparison", "scenario") and analysis.concepts:
        for concept in analysis.concepts:
            if concept not in uncovered:
                continue
            for c in candidates:
                if c.id in selected_ids:
                    continue
                if concept in c.concepts_covered:
                    # Move out of rejected if previously parked there
                    rejected[:] = [r for r in rejected if r.id != c.id]
                    take(
                        c,
                        "complementary",
                        f"Forced complementary for missing concept: {concept}",
                        supporting,
                    )
                    uncovered.discard(concept)
                    break

    return primary[:PRIMARY_CAP], supporting[:SUPPORTING_CAP], rejected
