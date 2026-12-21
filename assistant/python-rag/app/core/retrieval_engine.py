from __future__ import annotations

import logging
import re
import time
from typing import Any, Optional

import numpy as np

from app.config import Settings
from app.core.normalize import fingerprint_question, normalize_transcript
from app.core.query_analyzer import QueryAnalysis, analyze_query
from app.core.reranker import CrossEncoderReranker
from app.core.rrf import reciprocal_rank_fusion
from app.core.spoken_terms import abbreviation_variants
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
        qfps = {fp for v in abbreviation_variants(question) if (fp := fingerprint_question(v))}
        if not qfps:
            return None, None
        for rid, rec in active.items():
            if fingerprint_question(rec.get("question") or "") in qfps:
                return rid, "canonical"
        for rid, rec in active.items():
            for alias in rec.get("aliases") or []:
                if fingerprint_question(str(alias)) in qfps:
                    return rid, "alias"
        return None, None

    def search(self, question: str) -> RetrievalDiagnostics:
        t0 = time.perf_counter()
        analysis = analyze_query(question)
        search_question = analysis.normalized_transcript or analysis.original
        active = {r["id"]: r for r in self.repo.list_active()}

        exact_id, exact_kind = self.resolve_exact(search_question, active)
        if exact_id is None:
            parts = [p.strip() for p in re.split(r"(?<=[?.!])\s+", search_question) if p.strip()]
            if len(parts) >= 2 and len(parts[-1].split()) >= 3:
                exact_id, exact_kind = self.resolve_exact(parts[-1], active)

        query_variants = abbreviation_variants(search_question) or [search_question]
        fts_scores: dict[str, float] = {}
        fts_ids: list[str] = []
        seen_fts: set[str] = set()
        for qv in query_variants:
            for rid, score in self.repo.fts_search(qv, limit=self.settings.retrieval_limit):
                if rid not in seen_fts:
                    seen_fts.add(rid)
                    fts_ids.append(rid)
                fts_scores[rid] = max(fts_scores.get(rid, 0.0), score)

        concept_lists: list[list[str]] = []
        concept_scores: dict[str, float] = {}
        for concept in analysis.concepts:
            concept_queries: list[str] = []
            for cv in abbreviation_variants(concept) or [concept]:
                if analysis.qualifiers:
                    qual_prefix = " ".join(analysis.qualifiers)
                    if qual_prefix.lower() not in cv.lower():
                        concept_queries.append(f"{qual_prefix} {cv}")
                concept_queries.append(cv)
            for cq in concept_queries:
                hits = self.repo.fts_search(cq, limit=10)
                concept_lists.append([i for i, _ in hits])
                for i, s in hits:
                    concept_scores[i] = max(concept_scores.get(i, 0.0), s)

        # Exact fingerprint equality only — no substring false positives
        alias_ids: list[str] = []
        qfps = {fp for qv in query_variants if (fp := fingerprint_question(qv))}
        if analysis.fingerprint:
            qfps.add(analysis.fingerprint)
        for rid, rec in active.items():
            texts = [rec.get("question") or "", *(rec.get("aliases") or [])]
            if any(fingerprint_question(str(t)) in qfps for t in texts if t):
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
                    aliases=list(rec.get("aliases") or []),
                    tags=list(rec.get("tags") or []),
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
                    aliases=list(rec.get("aliases") or []),
                    tags=list(rec.get("tags") or []),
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
            normalized_transcript=analysis.normalized_transcript or analysis.original,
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
            matched_aliases=list(analysis.matched_aliases or []),
            selected_evidence_ids=[c.id for c in [*primary, *supporting]],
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


BARE_TECH_NAMES = frozenset(
    {
        "next.js",
        "node.js",
        "express.js",
        "nestjs",
        "react",
        "vue.js",
        "nuxt.js",
        "typescript",
        "javascript",
        "mongodb",
        "postgresql",
        "kubernetes",
        "docker",
        "python",
        "sql",
        "nosql",
        "graphql",
        "redis",
    }
)

def comparison_sides(text: str) -> list[str]:
    """Extract normalized compared sides from a comparison question, or [] if not one."""
    t_norm = normalize_transcript(text or "").lower().strip()
    if not t_norm or not re.search(
        r"\b(vs\.?|versus|compare|difference|differences|differ)\b", t_norm
    ):
        return []
    chunk = re.sub(
        r"^(?:what(?:'s|\s+is|\s+are)\s+(?:the\s+)?|how\s+do(?:es)?\s+|when\s+(?:do\s+you\s+)?use\s+)",
        "",
        t_norm,
    )
    chunk = re.sub(r"^(?:compare\s+|differences?\s+between\s+)", "", chunk)
    chunk = _HEAD_IN_QUAL_RE.sub("", chunk.strip(" ?.")).strip()
    chunk = re.sub(r"\b(?:differ|used|work)\b[?.!]*$", "", chunk).strip(" ?.")
    return [
        s.strip(" ?.")
        for s in re.split(r"\bvs\.?\b|\bversus\b|\bdiffer\s+from\b|\band\b|,", chunk)
        if s.strip(" ?.")
    ]


def comparison_record_covers(
    question: str, aliases: list[str], concept_l: str
) -> Optional[bool]:
    """
    If `question` is a comparison ('A vs B'), return True/False strictly based on
    whether `concept_l` matches a compared side or alias; return None if not a comparison.
    Prevents a subtopic comparison ('page router vs app router in nextjs') from
    matching an unrelated concept ('next.js react') via tags/topic/qualifier.
    """
    sides = comparison_sides(question)
    if not sides:
        return None
    cfp = fingerprint_question(concept_l)
    for text in (question, *aliases):
        tl = normalize_transcript(str(text or "")).lower().strip()
        if tl == concept_l or (cfp and fingerprint_question(tl) == cfp):
            return True
    variants = [v.lower() for v in abbreviation_variants(concept_l) if v.strip()]
    meaningful = _meaningful_tokens(concept_l)
    non_tech = [t for t in meaningful if t not in BARE_TECH_NAMES]
    for side in sides:
        sfp = fingerprint_question(side)
        if side == concept_l or (cfp and sfp == cfp):
            return True
        if any(v == side or (fingerprint_question(v) and fingerprint_question(v) == sfp) for v in variants):
            return True
        side_toks = set(_tokens(side))
        if meaningful and concept_l not in BARE_TECH_NAMES:
            if all(_soft_present(m, side_toks, side) for m in meaningful):
                return True
            # e.g. "Node.js cluster" vs "Cluster vs Worker Threads?" (topic=Node.js):
            # let normal title/tag matching verify the tech qualifier if core tokens match a side.
            if non_tech and all(_soft_present(m, side_toks, side) for m in non_tech):
                return None
    return False


def bare_tech_covered(question: str, aliases: list[str], concept_l: str) -> bool:
    """
    For bare technology concepts (e.g. 'next.js', 'react'), require the record
    to define/overview/compare that technology in its question or aliases —
    never match merely from topic/tags or a subtopic question.
    """
    cfp = fingerprint_question(concept_l)
    if cfp and fingerprint_question(question) == cfp:
        return True
    for a in aliases:
        if a and (a.strip().lower() == concept_l or (cfp and fingerprint_question(a) == cfp)):
            return True

    q_norm = normalize_transcript(question).lower().strip()

    # Overview / selection questions whose subject is the technology itself
    if re.fullmatch(
        rf"(?:why(?:\s+use)?|when\s+(?:do\s+you\s+)?choose|what\s+is)\s+"
        rf"{re.escape(concept_l)}(?:\s+(?:for|used\s+for)\s+[\w\s-]+)?[?.!]*",
        q_norm,
    ):
        return True

    # Comparison questions where the technology itself is one of the compared sides
    for text in (question, *aliases):
        for side in comparison_sides(text or ""):
            if side == concept_l or (cfp and fingerprint_question(side) == cfp):
                return True

    return False


def _compact_token(tok: str) -> str:
    return re.sub(r"[.\-_/\s]+", "", (tok or "").lower())


def _edit_distance_le1(a: str, b: str) -> bool:
    """True if Levenshtein distance <= 1 for tokens of length >= 6."""
    if len(a) < 6 or len(b) < 6:
        return False
    if abs(len(a) - len(b)) > 1:
        return False
    if a == b:
        return True
    if len(a) == len(b):
        return sum(ca != cb for ca, cb in zip(a, b)) <= 1
    if len(a) > len(b):
        a, b = b, a
    i = j = diffs = 0
    while i < len(a) and j < len(b):
        if a[i] == b[j]:
            i += 1
            j += 1
        else:
            diffs += 1
            if diffs > 1:
                return False
            j += 1
    return True


def _soft_present(
    tok: str,
    hay_tokens: set[str],
    hay: str,
    hay_token_seq: Optional[list[str]] = None,
) -> bool:
    for v in _token_variants(tok):
        if v in hay_tokens:
            return True
        if len(v) >= 5 and re.search(rf"(?<!\w){re.escape(v)}(?!\w)", hay):
            return True

    ctok = _compact_token(tok)
    if ctok:
        compact_hay = {_compact_token(h) for h in hay_tokens if h}
        if hay_token_seq:
            for t1, t2 in zip(hay_token_seq, hay_token_seq[1:]):
                compact_hay.add(_compact_token(t1) + _compact_token(t2))
        if ctok in compact_hay:
            return True
        if len(ctok) >= 6 and any(_edit_distance_le1(ctok, ch) for ch in compact_hay):
            return True

    # Prefix overlap: tracking ~ track, retries ~ retry (min 5 chars avoids nest ~ nested)
    if len(tok) >= 5:
        for t in hay_tokens:
            if len(t) >= 5 and (tok.startswith(t) or t.startswith(tok)):
                return True
    return False


def _covers_concept_title_single(rec: dict[str, Any], concept_l: str) -> bool:
    meaningful = _meaningful_tokens(concept_l)
    if not meaningful:
        return False

    aliases = [normalize_transcript(str(a)).lower() for a in (rec.get("aliases") or [])]
    subtopics = [normalize_transcript(str(s)).lower() for s in (rec.get("subtopics") or [])]
    tags = [normalize_transcript(str(t)).lower() for t in (rec.get("tags") or [])]
    question = normalize_transcript(rec.get("question") or "").lower()
    topic = normalize_transcript(rec.get("topic") or "").lower()

    if concept_l in BARE_TECH_NAMES:
        return bare_tech_covered(rec.get("question") or "", list(rec.get("aliases") or []), concept_l)

    comp_match = comparison_record_covers(
        rec.get("question") or "", list(rec.get("aliases") or []), concept_l
    )
    if comp_match is not None:
        return comp_match

    title_parts = [question, topic, " ".join(aliases), " ".join(subtopics), " ".join(tags)]
    title_hay = " ".join(title_parts)
    title_seq = _tokens(title_hay)
    title_tokens = set(title_seq)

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
        if re.search(r"\bpod\b", title_hay):
            return True
        return False
    if "kubernetes" in concept_l and re.search(
        r"\b(pod|kubernetes|k8s)\b", title_hay
    ):
        return True
    if concept_l in ("synchronous", "asynchronous", "asynchronous execution", "synchronous execution"):
        if re.search(r"\b(execute|synchronous|asynchronous|event loop)\b", title_hay):
            return True
    if concept_l == "call stack" and re.search(
        r"\b(call stack|event loop|execute)\b", title_hay
    ):
        return True

    if all(_soft_present(m, title_tokens, title_hay, title_seq) for m in meaningful):
        return True
    return False


def covers_concept_in_title(rec: dict[str, Any], concept: str) -> bool:
    """Require concept coverage in question/aliases/tags/topic — never answer-only."""
    concept_l = normalize_transcript(concept or "").strip().lower()
    if not concept_l:
        return False
    for variant in abbreviation_variants(concept_l):
        if _covers_concept_title_single(rec, variant.lower()):
            return True
    return False


def covers_concept(rec: dict[str, Any], concept: str) -> bool:
    """Require phrase or title-field token coverage — not scattered answer words."""
    concept_l = normalize_transcript(concept or "").strip().lower()
    if not concept_l:
        return False
    comp_match = comparison_record_covers(
        rec.get("question") or "", list(rec.get("aliases") or []), concept_l
    )
    if comp_match is not None:
        return comp_match
    if covers_concept_in_title(rec, concept_l):
        return True

    meaningful = _meaningful_tokens(concept_l)
    if not meaningful:
        return False
    if concept_l in BARE_TECH_NAMES:
        return False
    if concept_l in {"event loop", "call stack", "libuv", "hoisting"}:
        return False

    answer = ((rec.get("answer") or "")[:800]).lower()
    for variant in abbreviation_variants(concept_l):
        vl = variant.lower()
        if vl in answer:
            if vl in _WEAK_ANSWER_CONCEPTS:
                return False
            v_meaningful = _meaningful_tokens(vl)
            if len(v_meaningful) == 1 and v_meaningful[0] in _WEAK_ANSWER_CONCEPTS:
                return False
            return True
    return False


_WHAT_IS_QUERY_RE = re.compile(r"^\s*(?:what(?:'s|\s+is|\s+are)|define)\s+", re.I)
_HEAD_LEAD_RE = re.compile(
    r"^(?:what(?:'s|\s+is|\s+are)|explain(?:\s+how)?|describe(?:\s+how)?|define|"
    r"how\s+does|how\s+do)\s+(?:(?:a|an|the)\s+)?",
    re.I,
)
_HEAD_IN_QUAL_RE = re.compile(
    r"\s+in\s+(?:next\.?js|nextjs|node\.?js|nodejs|express\.?js|expressjs|"
    r"java\s*script|js|type\s*script|react(?:\.?js)?|reactjs|python|"
    r"nest\.?js|nestjs|kubernetes|k8s|mongo(?:db)?|postgres(?:ql)?|sql)\s*$",
    re.I,
)
_NON_DEF_QUESTION_RE = re.compile(
    r"^(?:why|when|where)\b|\b(?:vs\.?|versus|compare|difference|differences|differ|troubleshoot)\b",
    re.I,
)


def is_what_is_query(text: str) -> bool:
    return bool(_WHAT_IS_QUERY_RE.match(normalize_transcript(text or "").strip()))


def _question_heads(text: str) -> list[str]:
    s = normalize_transcript(text or "").lower().strip(" ?.!")
    if not s or _NON_DEF_QUESTION_RE.search(s):
        return []
    s = _HEAD_LEAD_RE.sub("", s).strip()
    s = re.sub(r"\s+overview$", "", s).strip()
    s = re.sub(r"\s+work(?:\s+end-to-end)?$", "", s).strip()
    raw_head = re.sub(r"\s+", " ", s).strip(" ?.!")
    heads = [raw_head] if raw_head else []
    stripped_qual = _HEAD_IN_QUAL_RE.sub("", raw_head).strip()
    if stripped_qual and stripped_qual != raw_head:
        heads.append(stripped_qual)
    return heads


def question_head_matches_concept(
    question: str, aliases: list[str], concept: str
) -> bool:
    """
    True only when `concept` is the head subject of `question` or one of its `aliases`
    (not a comparison/rationale question or a subtopic scoped 'in <concept>').
    """
    concept_l = normalize_transcript(concept or "").strip().lower()
    if not concept_l:
        return False
    concept_variants: set[str] = set()
    concept_fps: set[str] = set()
    for v in abbreviation_variants(concept_l):
        vl = v.lower().strip()
        concept_variants.add(vl)
        concept_variants.update(_token_variants(vl))
        fp = fingerprint_question(vl)
        if fp:
            concept_fps.add(fp)

    for text in (question, *aliases):
        if not text:
            continue
        for head in _question_heads(str(text)):
            for hv in abbreviation_variants(head):
                hl = hv.lower().strip()
                if hl in concept_variants:
                    return True
                hfp = fingerprint_question(hl)
                if hfp and hfp in concept_fps:
                    return True
                htoks = _tokens(hl)
                ctoks = _tokens(concept_l)
                if (
                    len(htoks) == 1
                    and len(ctoks) == 1
                    and (htoks[0] in _token_variants(ctoks[0]) or ctoks[0] in _token_variants(htoks[0]))
                ):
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
