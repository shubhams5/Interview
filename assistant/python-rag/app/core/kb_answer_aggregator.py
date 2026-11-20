"""Deterministic KB answer aggregation — no LLM, no invented content."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Optional

from app.core.normalize import fingerprint_question
from app.schemas.retrieval import Candidate, RetrievalDiagnostics

_NODE_MARKERS = re.compile(
    r"\b(node\.?js|libuv|nexttick|setimmediate|uv_)\b",
    re.I,
)


@dataclass
class AggregationResult:
    answer: str = ""
    source_ids: list[str] = field(default_factory=list)
    source_questions: list[str] = field(default_factory=list)
    primary_source_id: str = ""
    supporting_source_ids: list[str] = field(default_factory=list)
    coverage: dict[str, Any] = field(default_factory=dict)
    is_sufficient: bool = False
    reason: str = ""
    rejection_reason: str = ""
    selected: list[Candidate] = field(default_factory=list)


def _answer_fp(text: str) -> str:
    s = re.sub(r"\s+", " ", (text or "").strip().lower())
    return s[:240]


def _record_blob(c: Candidate) -> str:
    return f"{c.question}\n{c.answer}\n{c.topic}"


def _is_node_specific(c: Candidate) -> bool:
    return bool(_NODE_MARKERS.search(_record_blob(c)))


def _has_node_qualifier(diag: RetrievalDiagnostics) -> bool:
    for q in diag.qualifiers or []:
        low = (q or "").lower().replace(" ", "")
        if low in ("node.js", "nodejs") or low == "node":
            return True
    return bool(re.search(r"\bnode\.?js\b", (diag.original or "").lower()))


def _relevance_key(c: Candidate) -> tuple:
    scores = c.scores or {}
    exact = float(scores.get("exact", 0.0))
    fts = float(scores.get("fts", 0.0))
    concept = float(scores.get("concept", 0.0))
    rrf = float(scores.get("rrf", 0.0))
    cov_n = len(c.concepts_covered or [])
    return (exact, fts, concept, cov_n, rrf, float(c.score or 0.0))


def _covers_concept_soft(c: Candidate, concept: str) -> bool:
    if concept in (c.concepts_covered or []):
        return True
    concept_l = (concept or "").strip().lower()
    if not concept_l:
        return False
    blob = _record_blob(c).lower()
    if concept_l in blob:
        return True
    # Token-ish: all meaningful pieces present
    toks = [t for t in re.findall(r"[a-z0-9+#.\-]+", concept_l) if len(t) > 2]
    if toks and all(t in blob for t in toks):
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


def _pick_selected(
    diag: RetrievalDiagnostics, candidates: list[Candidate]
) -> tuple[Optional[Candidate], list[Candidate]]:
    """Primary + complementary set after dedupe/rank — capacity never forces junk."""
    ranked = sorted(candidates, key=_relevance_key, reverse=True)
    ranked = _dedupe(ranked)
    if not ranked:
        return None, []

    # Prefer exact-match id when present
    primary: Optional[Candidate] = None
    if diag.exact_match_id:
        primary = next((c for c in ranked if c.id == diag.exact_match_id), None)

    # Node-qualified: pair dedicated concept record + Node-specific record when both exist
    if primary is None and _has_node_qualifier(diag) and diag.concepts:
        concept_generic = next(
            (
                c
                for c in ranked
                if any(_covers_concept_soft(c, x) for x in diag.concepts)
                and not _is_node_specific(c)
            ),
            None,
        )
        node_hit = next((c for c in ranked if _is_node_specific(c)), None)
        if concept_generic and node_hit:
            primary = concept_generic
            selected = [concept_generic, node_hit]
            selected_ids = {concept_generic.id, node_hit.id}
            # Optional extra Node complementary (e.g. nextTick)
            for c in ranked:
                if c.id in selected_ids:
                    continue
                if _is_node_specific(c):
                    selected.append(c)
                    selected_ids.add(c.id)
                    break
            return primary, selected
        if node_hit:
            primary = node_hit

    if primary is None:
        # Prefer concept coverage on main concept(s)
        if diag.concepts:
            covered = [
                c for c in ranked if any(_covers_concept_soft(c, x) for x in diag.concepts)
            ]
            if covered:
                primary = covered[0]
        if primary is None:
            primary = ranked[0]

    selected = [primary]
    selected_ids = {primary.id}
    uncovered = set(diag.concepts or [])
    for g in list(uncovered):
        if _covers_concept_soft(primary, g):
            uncovered.discard(g)

    for c in ranked:
        if c.id in selected_ids:
            continue
        gains = [x for x in uncovered if _covers_concept_soft(c, x)]
        node_gain = _has_node_qualifier(diag) and _is_node_specific(c) and not any(
            _is_node_specific(s) for s in selected
        )
        # Complementary only when it adds concept coverage or required Node detail
        if gains or node_gain:
            selected.append(c)
            selected_ids.add(c.id)
            for g in gains:
                uncovered.discard(g)
        if len(selected) >= 4:
            break

    # Comparison: force-pull missing concept sides when present in ranked pool
    if diag.intent == "comparison" and diag.concepts:
        for concept in diag.concepts:
            if any(_covers_concept_soft(s, concept) for s in selected):
                continue
            for c in ranked:
                if c.id in selected_ids:
                    continue
                if _covers_concept_soft(c, concept):
                    selected.append(c)
                    selected_ids.add(c.id)
                    break

    return primary, selected


def _build_answer(primary: Candidate, supporting: list[Candidate]) -> str:
    parts: list[str] = []
    # Primary answer only — no invented framing beyond source labels when multi
    if not supporting:
        return (primary.answer or "").strip()

    parts.append((primary.answer or "").strip())
    for c in supporting:
        ans = (c.answer or "").strip()
        if not ans:
            continue
        # Label with source question so reader knows origin; content unchanged
        q = (c.question or "").strip()
        if q:
            parts.append(f"{q}\n{ans}")
        else:
            parts.append(ans)
    return "\n\n".join(p for p in parts if p)


def _assess_sufficiency(
    diag: RetrievalDiagnostics,
    primary: Candidate,
    selected: list[Candidate],
) -> tuple[bool, str, dict[str, Any]]:
    concepts = list(diag.concepts or [])
    covered = [c for c in concepts if any(_covers_concept_soft(s, c) for s in selected)]
    missing = [c for c in concepts if c not in covered]
    node_q = _has_node_qualifier(diag)
    node_ev = any(_is_node_specific(s) for s in selected)
    coverage = {
        "concepts": concepts,
        "covered": covered,
        "missing": missing,
        "node_qualified": node_q,
        "node_evidence": node_ev,
        "n_selected": len(selected),
        "exact": bool(diag.exact_match_id),
    }

    if not (primary.answer or "").strip():
        return False, "empty primary answer", coverage

    # Exact / verified alias — strongest KB path
    if diag.exact_match_id:
        if node_q and not node_ev:
            return False, "exact match but Node.js detail missing from KB set", coverage
        return True, "exact or verified alias match", coverage

    if diag.intent == "comparison":
        if missing:
            return False, f"comparison missing: {', '.join(missing)}", coverage
        if not covered:
            return False, "comparison concepts not covered", coverage
        return True, "comparison concepts covered by KB", coverage

    if diag.intent == "scenario":
        if not concepts:
            return False, "scenario without concepts", coverage
        ratio = len(covered) / max(1, len(concepts))
        coverage["coverage_ratio"] = ratio
        if ratio >= 0.5 and len(selected) >= 1:
            # Still prefer multi-evidence for scenarios when available
            return True, "scenario concept coverage sufficient", coverage
        return False, "scenario coverage insufficient", coverage

    # Node-qualified definition: need Node-specific KB, not only generic JS
    if node_q:
        if not node_ev:
            return False, "Node.js-qualified query without Node-specific KB evidence", coverage
        # Prefer also covering main concept (event loop etc.)
        if concepts and missing and not any(_covers_concept_soft(s, concepts[0]) for s in selected):
            return False, "Node evidence present but main concept missing", coverage
        return True, "Node.js-qualified with Node KB evidence", coverage

    # Definition / general — require concept coverage when analyzer produced concepts
    scores = primary.scores or {}
    if float(scores.get("exact", 0.0)) > 0 or primary.method == "exact":
        return True, "exact-scored primary", coverage

    if concepts and missing:
        return False, f"incomplete concept coverage: {', '.join(missing)}", coverage

    if concepts and not missing:
        if (
            float(scores.get("fts", 0.0)) >= 0.5
            or float(scores.get("concept", 0.0)) >= 0.5
            or primary.concepts_covered
            or len(selected) > 1
        ):
            return True, "definition concept coverage with retrieval signal", coverage
        return False, "concepts covered but weak retrieval signal", coverage

    # No analyzed concepts — fall back to retrieval strength only
    weak = (
        float(scores.get("fts", 0.0)) < 0.5
        and float(scores.get("dense", 0.0)) < 0.72
        and not primary.concepts_covered
        and primary.method != "exact"
    )
    if weak:
        return False, "weak / insufficient single candidate", coverage
    if float(scores.get("fts", 0.0)) >= 0.5 or primary.concepts_covered:
        return True, "single relevant KB record", coverage
    return False, "insufficient relevance signals", coverage


def aggregate_kb_answer(
    diagnostics: RetrievalDiagnostics,
    candidates: list[Candidate],
) -> AggregationResult:
    """
    Rank → dedupe → group complementary → assess sufficiency → build KB text.
    Never invents content beyond source records.
    """
    usable = [c for c in candidates if (c.answer or "").strip()]
    if not usable:
        return AggregationResult(
            is_sufficient=False,
            rejection_reason="no relevant evidence",
            coverage={"concepts": list(diagnostics.concepts or []), "covered": [], "missing": list(diagnostics.concepts or [])},
        )

    primary, selected = _pick_selected(diagnostics, usable)
    if primary is None or not selected:
        return AggregationResult(
            is_sufficient=False,
            rejection_reason="no selectable evidence",
        )

    supporting = [c for c in selected if c.id != primary.id]
    ok, reason, coverage = _assess_sufficiency(diagnostics, primary, selected)
    answer = _build_answer(primary, supporting) if ok or selected else ""

    # Even when insufficient, keep a draft KB text for hybrid fallback / context
    if not answer:
        answer = _build_answer(primary, supporting)

    return AggregationResult(
        answer=answer,
        source_ids=[c.id for c in selected],
        source_questions=[c.question for c in selected],
        primary_source_id=primary.id,
        supporting_source_ids=[c.id for c in supporting],
        coverage=coverage,
        is_sufficient=ok,
        reason=reason,
        rejection_reason="" if ok else reason,
        selected=selected,
    )
