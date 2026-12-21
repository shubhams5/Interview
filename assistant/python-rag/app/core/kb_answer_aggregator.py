"""Deterministic KB answer aggregation — no LLM, no invented content."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Optional

from app.core.normalize import fingerprint_question, normalize_transcript
from app.core.retrieval_engine import (
    BARE_TECH_NAMES,
    bare_tech_covered,
    comparison_record_covers,
    covers_concept_in_title,
    is_what_is_query,
    question_head_matches_concept,
)
from app.core.spoken_terms import abbreviation_variants
from app.schemas.retrieval import Candidate, RetrievalDiagnostics

_NODE_MARKERS = re.compile(
    r"\b(node\.?js|libuv|nexttick|setimmediate|uv_)\b",
    re.I,
)

# Multi-part asks where a single exact/alias hit may still be incomplete
_MULTI_PART = re.compile(
    r"\b("
    r"and\s+how|how\s+it\s+works|end-to-end|from\s+login|"
    r"including|data\s+models?|use\s+cases?|walkthrough"
    r")\b",
    re.I,
)

_TOPIC_HINTS: dict[str, tuple[str, ...]] = {
    "Next.js": ("next.js", "next js", "nextjs"),
    "Express.js": ("express.js", "express js", "expressjs"),
    "Vue.js": ("vue.js", "vue js", "vuejs"),
    "Nuxt.js": ("nuxt.js", "nuxt js", "nuxtjs"),
    "React": ("react",),
    "Node.js": ("node", "libuv"),
    "NestJS": ("nest",),
    "JavaScript": ("javascript", "js "),
    "TypeScript": ("typescript",),
    "Kubernetes": ("kubernetes", "k8s", "devops"),
    "MongoDB": ("mongo",),
    "PostgreSQL": ("postgres", "sql"),
    "SQL": ("sql", "postgres"),
}

# Concept family → required topic/question markers (reject off-family evidence)
_CONCEPT_FAMILY: list[tuple[re.Pattern[str], tuple[str, ...]]] = [
    (
        re.compile(r"sql|index|explain\s+analyze", re.I),
        ("sql", "mongo", "postgres", "index", "explain", "database"),
    ),
    (
        re.compile(r"react|component state|re-?render|rendering repeatedly", re.I),
        ("react",),
    ),
    (
        re.compile(r"kubernetes|pod", re.I),
        ("kubernetes", "k8s", "devops", "pod", "docker"),
    ),
    (
        re.compile(r"jwt|authentication", re.I),
        ("jwt", "auth", "token", "nest", "node", "secure"),
    ),
    (
        re.compile(r"event loop|libuv|nexttick|concurrency", re.I),
        ("event loop", "libuv", "node", "javascript", "nexttick", "setimmediate"),
    ),
    (
        re.compile(r"distributed tracing|observability|payment processing|garbage collection", re.I),
        (),  # empty = no family match unless title carries concept — handled below
    ),
]


@dataclass
class AggregationResult:
    answer: str = ""
    source_ids: list[str] = field(default_factory=list)
    source_questions: list[str] = field(default_factory=list)
    primary_source_id: str = ""
    supporting_source_ids: list[str] = field(default_factory=list)
    coverage: dict[str, Any] = field(default_factory=dict)
    is_sufficient: bool = False
    partial_coverage: bool = False
    reason: str = ""
    rejection_reason: str = ""
    selected: list[Candidate] = field(default_factory=list)


def _answer_fp(text: str) -> str:
    s = re.sub(r"\s+", " ", (text or "").strip().lower())
    return s[:240]


def _record_blob(c: Candidate) -> str:
    tags = " ".join(c.tags or [])
    aliases = " ".join(c.aliases or [])
    return f"{c.question}\n{c.answer}\n{c.topic}\n{aliases}\n{tags}"


def _title_blob(c: Candidate) -> str:
    tags = " ".join(c.tags or [])
    aliases = " ".join(c.aliases or [])
    return normalize_transcript(f"{c.question}\n{c.topic}\n{aliases}\n{tags}").lower()


def _cand_as_rec(c: Candidate) -> dict[str, Any]:
    return {
        "question": c.question,
        "answer": c.answer,
        "topic": c.topic,
        "aliases": list(c.aliases or []),
        "tags": list(c.tags or []),
    }


def _diag_query(diag: RetrievalDiagnostics) -> str:
    return diag.normalized_transcript or diag.original or ""


def _is_node_specific(c: Candidate) -> bool:
    return bool(_NODE_MARKERS.search(_record_blob(c)))


def _has_node_qualifier(diag: RetrievalDiagnostics) -> bool:
    for q in diag.qualifiers or []:
        low = (q or "").lower().replace(" ", "")
        if low in ("node.js", "nodejs") or low == "node":
            return True
    return bool(re.search(r"\bnode\.?js\b", _diag_query(diag).lower()))


def _aligned_with_qualifiers(diag: RetrievalDiagnostics, c: Candidate) -> bool:
    """Reject clear topic clashes (e.g. React components vs HTTP stateful APIs)."""
    quals = list(diag.qualifiers or [])
    if not quals and re.search(r"\breact\b", _diag_query(diag), re.I):
        quals = ["React"]
    if not quals:
        return True
    blob = _record_blob(c).lower()
    topic = (c.topic or "").lower()
    norm_topic = normalize_transcript(c.topic or "").lower()
    for q in quals:
        hints = _TOPIC_HINTS.get(q, (q.lower(),))
        if any(h in topic or h in norm_topic or h in blob for h in hints):
            return True
        # Node-qualified event-loop asks may use generic JS event-loop rows as base
        if q == "Node.js" and (
            "javascript" in topic
            or "event loop" in blob
            or "call stack" in blob
        ):
            return True
        if q == "JavaScript" and ("javascript" in topic or "js" in topic):
            return True
    return False


def _aligned_with_concept_family(diag: RetrievalDiagnostics, c: Candidate) -> bool:
    """Drop unrelated families (LB for SQL troubleshoot, ETL for tracing, etc.)."""
    concepts = list(diag.concepts or [])
    if not concepts:
        return True
    title = _title_blob(c)
    blob = _record_blob(c).lower()
    for concept in concepts:
        for pat, markers in _CONCEPT_FAMILY:
            if not pat.search(concept):
                continue
            if not markers:
                # Strict: concept phrase (or key tokens) must appear in title
                cl = concept.lower()
                if cl in title:
                    return True
                toks = [t for t in re.findall(r"[a-z0-9+#.\-]+", cl) if len(t) > 3]
                if toks and all(t in title for t in toks):
                    return True
                return False
            if any(m in title or m in blob for m in markers):
                return True
            return False
    return True


def _title_concept_hits(c: Candidate, concepts: list[str]) -> int:
    title = _title_blob(c)
    n = 0
    for concept in concepts:
        for variant in abbreviation_variants(concept or ""):
            cl = variant.lower()
            if not cl:
                continue
            if cl in title:
                n += 2
                break
            toks = [t for t in re.findall(r"[a-z0-9+#.\-]+", cl) if len(t) > 2]
            if toks and sum(1 for t in toks if t in title) >= max(1, len(toks) - 1):
                n += 1
                break
    return n


def _relevance_key(c: Candidate, concepts: list[str] | None = None) -> tuple:
    scores = c.scores or {}
    exact = float(scores.get("exact", 0.0))
    fts = float(scores.get("fts", 0.0))
    concept = float(scores.get("concept", 0.0))
    rrf = float(scores.get("rrf", 0.0))
    cov_n = len(c.concepts_covered or [])
    title_n = _title_concept_hits(c, concepts or [])
    # Prefer focused title hits over broad system-design mentions
    return (exact, title_n, fts, concept, cov_n, rrf, float(c.score or 0.0))


def _covers_concept_soft(
    c: Candidate, concept: str, *, intent: str = ""
) -> bool:
    """Prefer title/topic match; answer-only only for full non-weak phrase."""
    if concept in (c.concepts_covered or []):
        return True
    concept_l = normalize_transcript(concept or "").strip().lower()
    if not concept_l:
        return False
    if concept_l in BARE_TECH_NAMES:
        return bare_tech_covered(c.question, list(c.aliases or []), concept_l)
    comp_match = comparison_record_covers(c.question, list(c.aliases or []), concept_l)
    if comp_match is not None:
        return comp_match
    if covers_concept_in_title(_cand_as_rec(c), concept_l):
        return True
    title = _title_blob(c)
    blob = _record_blob(c).lower()
    if concept_l in title:
        return True
    toks = [t for t in re.findall(r"[a-z0-9+#.\-]+", concept_l) if len(t) > 2]
    if toks and all(
        re.search(
            rf"(?<!\w){re.escape(t[:-1] if len(t) > 4 and t.endswith('s') else t)}",
            title,
        )
        for t in toks
    ):
        return True
    if "index" in concept_l and re.search(r"\bindex", title):
        return True
    if "sql query optimization" in concept_l and re.search(
        r"\b(sql|index|explain)\b", title
    ):
        return True
    # Definition-only: TDZ discussed inside Hoisting answer
    if (
        intent == "definition"
        and concept_l in ("temporal dead zone", "tdz")
        and "hoisting" in title
    ):
        return True
    if concept_l == "component state" and re.search(
        r"\b(state|props|context)\b", title
    ):
        return True
    if "concurrency" in concept_l and re.search(
        r"\b(node|concurrent|event loop)\b", title
    ):
        return True
    if "jwt authentication" in concept_l and re.search(r"\bjwt\b", title):
        return True
    if concept_l in ("javascript execution", "javascript execute code") and re.search(
        r"\bexecute\b", title
    ):
        return True
    if concept_l == "notification service" and re.search(
        r"\b(notification|queue|message)\b", title
    ):
        return True
    if concept_l == "delivery tracking" and re.search(
        r"\b(delivery|track)\b", title
    ):
        return True
    if concept_l == "retries" and re.search(r"\bretr", title):
        return True
    if concept_l in ("react rendering", "react re-render") and re.search(
        r"\b(react\.memo|re-?render|memo)\b", title
    ):
        return True
    if "kubernetes" in concept_l and "schedul" in concept_l:
        return bool(re.search(r"\bpod\b", title))
    if "kubernetes" in concept_l and re.search(r"\b(pod|kubernetes|k8s)\b", title):
        return True
    if concept_l in (
        "synchronous",
        "asynchronous",
        "asynchronous execution",
        "synchronous execution",
    ) and re.search(r"\b(execute|synchronous|asynchronous|event loop)\b", title):
        return True
    if concept_l == "call stack" and re.search(
        r"\b(call stack|event loop|execute)\b", title
    ):
        return True
    if concept_l in {"event loop", "libuv", "hoisting"}:
        return concept_l in title
    # Answer contiguous phrase — not weak abstract singles
    if concept_l in blob and len(concept_l) >= 8 and " " in concept_l:
        return True
    return False


def _dedupe(candidates: list[Candidate]) -> list[Candidate]:
    out: list[Candidate] = []
    seen_ids: set[str] = set()
    seen_ans: set[str] = set()
    seen_qfp: set[str] = set()
    for c in candidates:
        if not (c.answer or "").strip():
            continue
        if c.id in seen_ids:
            continue
        afp = _answer_fp(c.answer)
        qfp = fingerprint_question(c.question)
        if afp and afp in seen_ans:
            continue
        if qfp and qfp in seen_qfp:
            continue
        seen_ids.add(c.id)
        if afp:
            seen_ans.add(afp)
        if qfp:
            seen_qfp.add(qfp)
        out.append(c)
    return out


def _filter_aligned(
    diag: RetrievalDiagnostics, candidates: list[Candidate]
) -> list[Candidate]:
    out = []
    for c in candidates:
        if not _aligned_with_qualifiers(diag, c):
            continue
        if not _aligned_with_concept_family(diag, c):
            continue
        out.append(c)
    return out


def _exact_is_complete(diag: RetrievalDiagnostics, primary: Candidate) -> bool:
    """Exact/alias match kept, but multi-part asks may still need complementary."""
    q = _diag_query(diag)
    if not _MULTI_PART.search(q):
        return True
    # Dedicated concept record usually enough
    if any(_covers_concept_soft(primary, x, intent=diag.intent) for x in (diag.concepts or [])):
        blob = _record_blob(primary).lower()
        if re.search(r"\b(how|flow|steps?|process|verif|login|bearer|container)\b", blob):
            return True
        if len((primary.answer or "").split()) >= 35:
            return True
        # Multi-part still incomplete if primary is marketing blurb only
        if re.search(r"\bwhy\s+", (primary.question or ""), re.I) and _MULTI_PART.search(
            q
        ):
            return False
        return True
    return False


def _pick_selected(
    diag: RetrievalDiagnostics, candidates: list[Candidate]
) -> tuple[Optional[Candidate], list[Candidate]]:
    concepts = list(diag.concepts or [])
    ranked = sorted(
        candidates, key=lambda c: _relevance_key(c, concepts), reverse=True
    )
    ranked = _dedupe(ranked)
    ranked = _filter_aligned(diag, ranked)
    if not ranked:
        return None, []

    primary: Optional[Candidate] = None
    if diag.exact_match_id:
        primary = next((c for c in ranked if c.id == diag.exact_match_id), None)

    if primary is None and _has_node_qualifier(diag) and concepts:
        concept_generic = next(
            (
                c
                for c in ranked
                if any(_covers_concept_soft(c, x, intent=diag.intent) for x in concepts)
                and not _is_node_specific(c)
            ),
            None,
        )
        node_hit = next((c for c in ranked if _is_node_specific(c)), None)
        if concept_generic and node_hit:
            primary = concept_generic
            selected = [concept_generic, node_hit]
            selected_ids = {concept_generic.id, node_hit.id}
            for c in ranked:
                if c.id in selected_ids:
                    continue
                if _is_node_specific(c):
                    selected.append(c)
                    break
            return primary, selected
        if node_hit:
            primary = node_hit

    if primary is None:
        covered = [
            c for c in ranked if any(_covers_concept_soft(c, x, intent=diag.intent) for x in concepts)
        ] if concepts else []
        if covered:
            primary = covered[0]
        elif diag.intent in ("troubleshooting", "scenario", "comparison"):
            # No fabricated / weak primary for design, compare, troubleshoot
            return None, []
        else:
            # Definition: only if independent retrieval signal
            top = ranked[0]
            scores = top.scores or {}
            if (
                float(scores.get("fts", 0.0)) >= 0.5
                or float(scores.get("exact", 0.0)) > 0
                or top.concepts_covered
                or top.method == "exact"
            ):
                primary = top
            else:
                return None, []

    assert primary is not None
    selected = [primary]
    selected_ids = {primary.id}
    uncovered = set(concepts)
    for g in list(uncovered):
        if _covers_concept_soft(primary, g, intent=diag.intent):
            uncovered.discard(g)

    for c in ranked:
        if c.id in selected_ids:
            continue
        gains = [x for x in uncovered if _covers_concept_soft(c, x, intent=diag.intent)]
        node_gain = _has_node_qualifier(diag) and _is_node_specific(c) and not any(
            _is_node_specific(s) for s in selected
        )
        same_concept = concepts and any(
            _covers_concept_soft(c, x, intent=diag.intent) for x in concepts
        )
        richer = same_concept and float((c.scores or {}).get("fts", 0)) >= 0.5
        need_more = _MULTI_PART.search(_diag_query(diag)) and richer
        if gains or node_gain or need_more:
            selected.append(c)
            selected_ids.add(c.id)
            for g in gains:
                uncovered.discard(g)
        if len(selected) >= 4:
            break

    if diag.intent == "comparison" and concepts:
        for concept in concepts:
            if any(_covers_concept_soft(s, concept, intent=diag.intent) for s in selected):
                continue
            for c in ranked:
                if c.id in selected_ids:
                    continue
                if _covers_concept_soft(c, concept, intent=diag.intent):
                    selected.append(c)
                    selected_ids.add(c.id)
                    break

    return primary, selected


def _build_answer(primary: Candidate, supporting: list[Candidate]) -> str:
    if not supporting:
        return (primary.answer or "").strip()
    parts = [(primary.answer or "").strip()]
    for c in supporting:
        ans = (c.answer or "").strip()
        if not ans:
            continue
        q = (c.question or "").strip()
        parts.append(f"{q}\n{ans}" if q else ans)
    return "\n\n".join(p for p in parts if p)


def _assess_sufficiency(
    diag: RetrievalDiagnostics,
    primary: Candidate,
    selected: list[Candidate],
    *,
    relevance_threshold: float = 0.5,
    dense_threshold: float = 0.72,
) -> tuple[bool, bool, str, dict[str, Any]]:
    """Returns (is_sufficient, partial_coverage, reason, coverage)."""
    concepts = list(diag.concepts or [])
    covered = [c for c in concepts if any(_covers_concept_soft(s, c, intent=diag.intent) for s in selected)]
    missing = [c for c in concepts if c not in covered]
    node_q = _has_node_qualifier(diag)
    node_ev = any(_is_node_specific(s) for s in selected)
    coverage: dict[str, Any] = {
        "concepts": concepts,
        "covered": covered,
        "missing": missing,
        "node_qualified": node_q,
        "node_evidence": node_ev,
        "n_selected": len(selected),
        "exact": bool(diag.exact_match_id),
        "intent": diag.intent,
    }

    if not (primary.answer or "").strip():
        return False, False, "empty primary answer", coverage

    if not _aligned_with_qualifiers(diag, primary):
        return False, False, "primary misaligned with query qualifiers", coverage
    if not _aligned_with_concept_family(diag, primary):
        return False, False, "primary outside concept family", coverage

    # 'What is X?' style definition queries require X to be the head concept
    # of primary's question or one of its aliases — never merely inside it.
    if (
        diag.intent == "definition"
        and concepts
        and is_what_is_query(_diag_query(diag))
    ):
        if (
            not covered
            and not (diag.exact_match_id and primary.id == diag.exact_match_id)
            and not primary.concepts_covered
        ):
            return False, False, f"concepts not covered: {', '.join(missing)}", coverage

        head_candidates = list(concepts)
        for q in diag.qualifiers or []:
            ql = str(q).strip().lower()
            if not ql:
                continue
            for c in concepts:
                cl = str(c).strip().lower()
                if cl and ql not in cl:
                    head_candidates.append(f"{ql} {cl}")

        head_match = any(
            question_head_matches_concept(primary.question, list(primary.aliases or []), hc)
            for hc in head_candidates
        )
        if not head_match:
            return (
                False,
                True,
                "definition concept is not head of evidence question/aliases — LLM synthesis",
                coverage,
            )

    # Exact / alias — keep match, do not override completeness
    if diag.exact_match_id and primary.id == diag.exact_match_id:
        if node_q and not node_ev:
            return False, True, "exact match but Node.js detail missing", coverage
        if not _exact_is_complete(diag, primary):
            if len(selected) > 1:
                return True, False, "exact match completed by complementary KB", coverage
            return False, True, "exact match incomplete for asked detail", coverage
        return True, False, "exact or verified alias match", coverage

    if diag.intent == "comparison":
        if not covered:
            return False, False, "comparison concepts not covered", coverage
        if missing:
            return False, True, f"comparison missing: {', '.join(missing)}", coverage
        return True, False, "comparison concepts covered by KB", coverage

    if diag.intent in ("troubleshooting", "scenario"):
        if not concepts:
            return False, False, f"{diag.intent} without concepts", coverage
        ratio = len(covered) / max(1, len(concepts))
        coverage["coverage_ratio"] = ratio
        scores = primary.scores or {}
        strong = (
            float(scores.get("fts", 0.0)) >= relevance_threshold
            or float(scores.get("concept", 0.0)) >= relevance_threshold
            or primary.method == "exact"
            or bool(primary.concepts_covered)
        )
        if not strong or not covered:
            return False, False, f"{diag.intent} coverage insufficient", coverage
        # Explicit partial-coverage path for compare-like design/troubleshoot
        if ratio < 1.0 or diag.intent == "troubleshooting":
            return False, True, f"{diag.intent} partial — need LLM synthesis", coverage
        if diag.intent == "scenario":
            return False, True, "scenario partial — need LLM synthesis", coverage
        return True, False, f"{diag.intent} coverage sufficient", coverage

    if node_q:
        if not node_ev:
            return False, True, "Node.js-qualified without Node-specific KB", coverage
        if concepts and missing and not any(
            _covers_concept_soft(s, concepts[0], intent=diag.intent) for s in selected
        ):
            return False, True, "Node evidence present but main concept missing", coverage
        return True, False, "Node.js-qualified with Node KB evidence", coverage

    scores = primary.scores or {}
    if float(scores.get("exact", 0.0)) > 0 or primary.method == "exact":
        if not _exact_is_complete(diag, primary):
            return False, True, "exact-scored primary incomplete", coverage
        return True, False, "exact-scored primary", coverage

    if concepts and missing:
        if not covered:
            # No contributing concept hit — do not ship unrelated top-FTS as evidence
            return False, False, f"concepts not covered: {', '.join(missing)}", coverage
        return False, True, f"incomplete concept coverage: {', '.join(missing)}", coverage

    if concepts and not missing:
        if diag.intent == "definition":
            title_covered = all(
                any(covers_concept_in_title(_cand_as_rec(s), c) for s in selected)
                for c in concepts
            )
            if not title_covered:
                return (
                    False,
                    True,
                    "definition concept found in answer only — LLM synthesis",
                    coverage,
                )
        if (
            float(scores.get("fts", 0.0)) >= relevance_threshold
            or float(scores.get("concept", 0.0)) >= relevance_threshold
            or primary.concepts_covered
            or len(selected) > 1
            or _title_concept_hits(primary, concepts) > 0
        ):
            return True, False, "definition concept coverage with retrieval signal", coverage
        return False, False, "concepts covered but weak retrieval signal", coverage

    weak = (
        float(scores.get("fts", 0.0)) < relevance_threshold
        and float(scores.get("dense", 0.0)) < dense_threshold
        and not primary.concepts_covered
        and primary.method != "exact"
    )
    if weak:
        return False, False, "weak / insufficient single candidate", coverage
    if float(scores.get("fts", 0.0)) >= relevance_threshold or primary.concepts_covered:
        return True, False, "single relevant KB record", coverage
    return False, False, "insufficient relevance signals", coverage


def aggregate_kb_answer(
    diagnostics: RetrievalDiagnostics,
    candidates: list[Candidate],
    *,
    relevance_threshold: float = 0.5,
    dense_threshold: float = 0.72,
) -> AggregationResult:
    usable = [c for c in candidates if (c.answer or "").strip()]
    if not usable:
        return AggregationResult(
            is_sufficient=False,
            rejection_reason="no relevant evidence",
            reason="no relevant evidence",
            coverage={
                "concepts": list(diagnostics.concepts or []),
                "covered": [],
                "missing": list(diagnostics.concepts or []),
            },
        )

    primary, selected = _pick_selected(diagnostics, usable)
    if primary is None or not selected:
        return AggregationResult(
            is_sufficient=False,
            rejection_reason="no selectable aligned evidence",
            reason="no selectable aligned evidence",
        )

    supporting = [c for c in selected if c.id != primary.id]
    ok, partial, reason, coverage = _assess_sufficiency(
        diagnostics,
        primary,
        selected,
        relevance_threshold=relevance_threshold,
        dense_threshold=dense_threshold,
    )
    coverage["relevance_threshold"] = relevance_threshold
    coverage["dense_threshold"] = dense_threshold
    answer = _build_answer(primary, supporting) if (ok or partial) else ""

    # Partial keeps contributing evidence; hard reject clears sources
    if not ok and not partial:
        return AggregationResult(
            is_sufficient=False,
            partial_coverage=False,
            rejection_reason=reason,
            reason=reason,
            coverage=coverage,
        )

    return AggregationResult(
        answer=answer,
        source_ids=[c.id for c in selected],
        source_questions=[c.question for c in selected],
        primary_source_id=primary.id,
        supporting_source_ids=[c.id for c in supporting],
        coverage=coverage,
        is_sufficient=ok,
        partial_coverage=partial,
        reason=reason,
        rejection_reason="" if ok else reason,
        selected=selected,
    )
