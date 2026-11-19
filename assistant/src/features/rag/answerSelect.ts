/**
 * Multi-concept query analysis + answer-record selection.
 * Deterministic — no LLM rewriting.
 */

import type { RetrievedHit } from "../../types";
import {
  morphVariants,
  normalizeQuery,
  stripQuestionPrefixes,
  tokenizeRaw,
} from "./queryNormalize";

const COMPARE_RE =
  /\b(difference|differences|differ|vs\.?|versus|compare|comparison|between)\b/i;
const CONJ_RE = /\b(and|also|plus|as well as)\b/i;

/** Short technical tokens that must stay as concepts (normally under key-term length). */
const SHORT_TECH = new Set([
  "var",
  "let",
  "const",
  "map",
  "set",
  "sql",
  "api",
  "dom",
  "css",
  "html",
  "json",
  "tcp",
  "udp",
  "orm",
  "jwt",
  "lru",
  "dfs",
  "bfs",
  "cdn",
  "ci",
  "cd",
  "ui",
  "ux",
  "gc",
  "io",
  "rpc",
  "sse",
  "xhr",
  "npm",
  "git",
]);

const FILLER = new Set([
  "practical",
  "their",
  "its",
  "the",
  "a",
  "an",
  "some",
  "any",
  "main",
  "basic",
  "common",
  "typical",
  "important",
]);

export type QueryIntent = "single" | "comparison" | "conjunction" | "multi";

export interface QueryConceptAnalysis {
  original: string;
  intent: QueryIntent;
  concepts: string[];
  needsSynthesis: boolean;
  reason: string;
}

export interface SelectionDecision {
  retrieved: RetrievedHit[];
  selected: RetrievedHit[];
  used: RetrievedHit[];
  rejected: RetrievedHit[];
  conceptCoverage: number;
  coveredConcepts: string[];
  missingConcepts: string[];
  answerRoute: "direct-kb" | "llm-context" | "llm-fallback";
  composedAnswer: string | null;
  confidenceBand: "high" | "medium" | "low" | "none";
  confidence: number;
  notes: string[];
}

function splitConceptList(chunk: string): string[] {
  return chunk
    .replace(/\band\b/gi, ",")
    .replace(/\bvs\.?\b/gi, ",")
    .replace(/\bversus\b/gi, ",")
    .replace(/\//g, ",")
    .split(",")
    .map((s) => s.replace(/[?.!,;:]+$/g, "").trim())
    .filter((s) => s.length >= 2)
    .filter((s) => !FILLER.has(s.toLowerCase()));
}

function uniqConcepts(list: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const c of list) {
    const key = c.toLowerCase().replace(/\s+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    // Drop subsumed shorter duplicates later
    seen.add(key);
    out.push(key);
  }
  // Prefer keeping multi-word phrases; drop tokens fully inside another concept
  return out.filter(
    (c) => !out.some((o) => o !== c && o.includes(c) && o.split(" ").length > c.split(" ").length)
  );
}

export function analyzeQueryConcepts(query: string): QueryConceptAnalysis {
  const nq = normalizeQuery(query);
  const stripped = stripQuestionPrefixes(query);
  const isComparison = COMPARE_RE.test(query);
  const hasAnd = CONJ_RE.test(stripped || query);

  let concepts: string[] = [];
  let intent: QueryIntent = "single";
  let reason = "Single-concept query";

  const between = /(?:difference\s+between|differences\s+between|compare|between)\s+(.+?)(?:\?|$)/i.exec(
    query
  );
  const vs = /(.+?)\s+(?:vs\.?|versus)\s+(.+?)(?:\?|$)/i.exec(stripped || query);

  if (between) {
    concepts = splitConceptList(between[1]);
    intent = "comparison";
    reason = "Comparison / difference query — needs synthesis across concepts";
  } else if (vs) {
    concepts = uniqConcepts([vs[1].trim(), vs[2].trim()]);
    intent = "comparison";
    reason = "Versus comparison — needs synthesis";
  } else if (hasAnd) {
    // "closures and their practical uses" / "event loop and event loop phases"
    const parts = (stripped || query)
      .replace(/\btheir\b/gi, "")
      .split(/\b(?:and|as well as|plus)\b/i)
      .map((p) => p.replace(/[?.!,;:]+$/g, "").trim())
      .filter((p) => p.length >= 2);
    concepts = uniqConcepts(parts.map((p) => p.toLowerCase()));
    intent = concepts.length >= 2 ? "conjunction" : "single";
    reason =
      concepts.length >= 2
        ? "Conjunctive multi-part query — may need multiple records"
        : "Conjunction reduced to one concept";
  }

  // Always merge short tech tokens + content tokens as concept seeds
  const rawToks = tokenizeRaw(stripped || query).filter(
    (t) => SHORT_TECH.has(t) || (t.length >= 3 && nq.tokens.includes(t))
  );
  const tokenConcepts = [
    ...rawToks.filter((t) => SHORT_TECH.has(t)),
    ...nq.tokens.filter((t) => t.length >= 4 || SHORT_TECH.has(t)),
  ];

  if (!concepts.length) {
    concepts = uniqConcepts(tokenConcepts);
    intent = concepts.length >= 3 ? "multi" : "single";
    reason =
      concepts.length >= 3
        ? "Multiple content tokens treated as concepts"
        : "Single-concept query";
  } else {
    // Enrich comparison lists with any missing short tech tokens from query
    for (const t of tokenConcepts) {
      if (SHORT_TECH.has(t) && !concepts.some((c) => c.includes(t))) concepts.push(t);
    }
    concepts = uniqConcepts(concepts);
  }

  // "var let const" without commas after between —
  if (isComparison && concepts.length <= 1) {
    const after = (between?.[1] || stripped || "").trim();
    const spaced = after.split(/\s+/).filter((t) => SHORT_TECH.has(t.toLowerCase()));
    if (spaced.length >= 2) concepts = uniqConcepts(spaced);
  }

  const needsSynthesis =
    intent === "comparison" ||
    (intent === "conjunction" && concepts.length >= 2) ||
    (intent === "multi" && concepts.length >= 3);

  return {
    original: query,
    intent: concepts.length <= 1 ? "single" : intent,
    concepts: concepts.length ? concepts : nq.tokens.slice(0, 3),
    needsSynthesis: concepts.length <= 1 ? false : needsSynthesis,
    reason,
  };
}

/** Whole-token match — avoids `var` matching inside `variables`. */
function textHasToken(hay: string, token: string): boolean {
  const t = token.toLowerCase();
  if (!t) return false;
  if (t.length <= 4 || SHORT_TECH.has(t)) {
    const re = new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i");
    return re.test(hay);
  }
  return hay.includes(t);
}

function hitCoversConcept(hit: RetrievedHit, concept: string): boolean {
  const hay = `${hit.question} ${hit.answer.slice(0, 1200)} ${hit.topic}`.toLowerCase();
  const parts = concept.toLowerCase().split(/\s+/).filter(Boolean);
  if (!parts.length) return false;
  if (concept.includes(" ") && hay.includes(concept.toLowerCase())) return true;
  return parts.every((p) =>
    morphVariants(p).some((v) => textHasToken(hay, v))
  );
}

function conceptsCoveredBy(hit: RetrievedHit, concepts: string[]): string[] {
  return concepts.filter((c) => hitCoversConcept(hit, c));
}

function relevanceOk(hit: RetrievedHit, minScore: number): boolean {
  if (hit.likelyUnrelated) return false;
  if ((hit.scores?.keyword ?? 0) >= 2) return true;
  if (hit.score >= minScore) return true;
  return false;
}

/**
 * Greedy set-cover style selection over ranked hits.
 */
export function selectAnswerRecords(
  hits: RetrievedHit[],
  analysis: QueryConceptAnalysis,
  opts: {
    minHitScore?: number;
    maxSelected?: number;
    topConfidence?: number;
  } = {}
): SelectionDecision {
  const minHitScore = opts.minHitScore ?? 0.28;
  const maxSelected = opts.maxSelected ?? 4;
  const notes: string[] = [];
  const concepts = analysis.concepts.length ? analysis.concepts : [];
  notes.push(analysis.reason);

  // Preserve ranked candidates — selection never drops top hits from retrieved list
  const retrieved = hits.map((h, idx) => ({
    ...h,
    selectionRole: "retrieved" as const,
    selectionReason: h.selectionReason || `Ranked candidate #${idx + 1}`,
  }));

  const selected: RetrievedHit[] = [];
  let uncovered = new Set(concepts);

  // Pass 1: greedy cover — floor relaxed for already-ranked top hits
  const pool = [...retrieved].filter((h, idx) => {
    if (h.likelyUnrelated) return false;
    if (idx < 2 && analysis.intent === "single") return true; // keep best + second
    return relevanceOk(h, minHitScore);
  });
  while (uncovered.size > 0 && selected.length < maxSelected) {
    let best: RetrievedHit | null = null;
    let bestGain: string[] = [];
    for (const h of pool) {
      if (selected.some((s) => s.id === h.id)) continue;
      const covered = conceptsCoveredBy(h, [...uncovered]);
      if (!covered.length) continue;
      // Prefer more new concepts; break ties by score
      if (
        !best ||
        covered.length > bestGain.length ||
        (covered.length === bestGain.length && h.score > best.score)
      ) {
        best = h;
        bestGain = covered;
      }
    }
    if (!best) break;
    const gain = bestGain;
    for (const c of gain) uncovered.delete(c);
    selected.push({
      ...best,
      selectionRole: "selected",
      selectionReason: `Covers: ${gain.join(", ")}`,
      contributedToAnswer: false,
    });
  }

  // Pass 2: single-concept — keep best (+ second when available) even if low score
  if (concepts.length <= 1 && selected.length === 0) {
    const top =
      pool[0] ||
      retrieved.find((h) => !h.likelyUnrelated) ||
      retrieved[0];
    if (top) {
      selected.push({
        ...top,
        selectionRole: "selected",
        selectionReason: "Best single-concept match (score not used to discard)",
        contributedToAnswer: false,
      });
      uncovered = new Set(concepts.filter((c) => !hitCoversConcept(top, c)));
      const second = retrieved.find(
        (h) => h.id !== top.id && !h.likelyUnrelated && relevanceOk(h, Math.min(minHitScore, 0.15))
      );
      if (second && selected.length < maxSelected) {
        selected.push({
          ...second,
          selectionRole: "selected",
          selectionReason: "Supplementary single-concept context",
          contributedToAnswer: false,
        });
      }
    }
  }

  // If comparison and top hit covers only a subset, keep multi-select even when first score is high
  if (analysis.intent === "comparison" && selected.length === 1 && uncovered.size > 0) {
    for (const h of pool) {
      if (selected.some((s) => s.id === h.id)) continue;
      const covered = conceptsCoveredBy(h, [...uncovered]);
      if (!covered.length) continue;
      selected.push({
        ...h,
        selectionRole: "selected",
        selectionReason: `Adds comparison coverage: ${covered.join(", ")}`,
        contributedToAnswer: false,
      });
      for (const c of covered) uncovered.delete(c);
      if (selected.length >= maxSelected || uncovered.size === 0) break;
    }
  }

  const coveredConcepts = concepts.filter((c) => !uncovered.has(c));
  const missingConcepts = [...uncovered];
  const conceptCoverage = concepts.length
    ? coveredConcepts.length / concepts.length
    : selected.length ? 1 : 0;

  // Non-selected stay as retrieved (candidate preserved) unless genuinely unrelated
  const rejected = retrieved
    .filter((h) => !selected.some((s) => s.id === h.id))
    .map((h) => {
      if (h.likelyUnrelated) {
        return {
          ...h,
          selectionRole: "rejected" as const,
          selectionReason: "Rejected — likely unrelated",
          contributedToAnswer: false,
        };
      }
      let reason = "Candidate retained — not used in answer composition";
      if (selected.length >= maxSelected) reason = "Candidate retained — selection budget filled";
      else {
        const already = conceptsCoveredBy(h, coveredConcepts);
        if (already.length && conceptsCoveredBy(h, missingConcepts).length === 0) {
          reason = `Candidate retained — concepts already covered (${already.join(", ") || "overlap"})`;
        }
      }
      return {
        ...h,
        selectionRole: "retrieved" as const,
        selectionReason: reason,
        contributedToAnswer: false,
      };
    });

  // Routing
  const top = selected[0] || retrieved[0] || null;

  /** Question title must name the concept — answer-body overlap ≠ Direct KB for comparisons. */
  const questionCoversConcept = (hit: RetrievedHit, concept: string): boolean => {
    const q = hit.question.toLowerCase();
    return concept
      .toLowerCase()
      .split(/\s+/)
      .every((p) => morphVariants(p).some((v) => textHasToken(q, v)));
  };

  /**
   * One record's question already lists all compared concepts.
   * e.g. "Difference between debounce and throttle" — OK to Direct KB.
   * "Can I redeclare let and const" must NOT Direct-KB "var/let/const" difference.
   */
  const singleCoversAll =
    selected.length === 1 &&
    concepts.length >= 1 &&
    concepts.every((c) => questionCoversConcept(selected[0]!, c)) &&
    (top?.score ?? 0) >= 0.72;

  const singleConceptDirect =
    analysis.intent === "single" &&
    selected.length === 1 &&
    conceptCoverage >= 0.85 &&
    (top?.score ?? 0) >= 0.55 &&
    !analysis.needsSynthesis &&
    ((top?.scores?.keyword ?? 0) >= 6 || (top?.score ?? 0) >= 0.72);

  /**
   * Safe Direct-KB stitch: conjunctive query, each selected Q is a clean sub-answer,
   * no comparison/synthesis wording required.
   */
  const canStitchWithoutSynthesis =
    selected.length >= 2 &&
    analysis.intent === "conjunction" &&
    conceptCoverage >= 0.85 &&
    missingConcepts.length === 0 &&
    selected.every((h) => conceptsCoveredBy(h, concepts).length >= 1);

  let answerRoute: SelectionDecision["answerRoute"] = "llm-fallback";
  let composedAnswer: string | null = null;
  let used: RetrievedHit[] = [];
  let confidenceBand: SelectionDecision["confidenceBand"] = "none";
  let confidence = top?.score ?? 0;

  if (selected.length === 0) {
    answerRoute = "llm-fallback";
    confidenceBand = "low";
    confidence = Math.min(confidence, 0.34);
    notes.push("No selectable candidates — LLM without KB context");
  } else if (coveredConcepts.length === 0 && selected.every((h) => h.likelyUnrelated)) {
    answerRoute = "llm-fallback";
    confidenceBand = "low";
    confidence = Math.min(confidence, 0.34);
    notes.push("All candidates flagged unrelated — LLM without KB context");
  } else if (singleCoversAll) {
    // Only when the stored QUESTION already enumerates every compared concept
    answerRoute = "direct-kb";
    confidenceBand = "high";
    confidence = Math.max(confidence, 0.85);
    composedAnswer = selected[0]!.answer;
    used = [
      {
        ...selected[0]!,
        selectionRole: "used",
        selectionReason: "Single record question covers all concepts — Direct KB",
        contributedToAnswer: true,
      },
    ];
    notes.push("Direct KB: one stored answer covers the full comparison/question");
  } else if (singleConceptDirect) {
    answerRoute = "direct-kb";
    confidenceBand = "high";
    confidence = Math.max(confidence, 0.85);
    composedAnswer = selected[0]!.answer;
    used = [
      {
        ...selected[0]!,
        selectionRole: "used",
        selectionReason: "Single-concept Direct KB answer",
        contributedToAnswer: true,
      },
    ];
    notes.push("Direct KB: one stored answer is sufficient");
  } else if (analysis.intent === "comparison" && selected.length >= 1) {
    // Partial comparison hits → always synthesize via LLM; never Direct-KB top score alone
    answerRoute = "llm-context";
    confidenceBand = "medium";
    confidence = Math.min(Math.max(confidence, 0.45), 0.77);
    used = selected.map((h) => ({
      ...h,
      selectionRole: "used" as const,
      selectionReason: "Grounded context for comparison synthesis",
      contributedToAnswer: true,
    }));
    notes.push(
      `LLM + context: comparison across [${concepts.join(", ")}] — top hit alone incomplete`
    );
  } else if (canStitchWithoutSynthesis && !COMPARE_RE.test(analysis.original)) {
    answerRoute = "direct-kb";
    confidenceBand = "high";
    composedAnswer = selected
      .map((h) => {
        const src = h.sourceTitle || h.sourceUrl;
        const attr = src ? `\n\n_Source: ${src}_` : "";
        return `### ${h.question}\n\n${h.answer}${attr}`;
      })
      .join("\n\n");
    used = selected.map((h) => ({
      ...h,
      selectionRole: "used" as const,
      selectionReason: "Stitched into Direct KB answer without rewriting",
      contributedToAnswer: true,
    }));
    notes.push("Direct KB: compatible multi-record stitch with attribution");
  } else if (conceptCoverage >= 0.5 && selected.length >= 1) {
    // Comparisons / multi-concept partial sets → grounded LLM synthesis
    answerRoute = "llm-context";
    confidenceBand = "medium";
    confidence = Math.min(Math.max(confidence, 0.45), 0.77);
    used = selected.map((h) => ({
      ...h,
      selectionRole: "used" as const,
      selectionReason: "Provided as grounded LLM context",
      contributedToAnswer: true,
    }));
    notes.push(
      analysis.intent === "comparison" || analysis.needsSynthesis
        ? "LLM + context: synthesis required — do not Direct-KB a partial record"
        : "LLM + context: generate grounded answer from selected records"
    );
  } else {
    // Weak but relevant — still pass top selected to LLM (Route C)
    answerRoute = "llm-context";
    confidenceBand = "low";
    confidence = Math.min(Math.max(confidence, 0.28), 0.55);
    used = selected.slice(0, Math.min(3, maxSelected)).map((h) => ({
      ...h,
      selectionRole: "used" as const,
      selectionReason: "Weak but relevant — LLM grounded context",
      contributedToAnswer: true,
    }));
    notes.push("Weak coverage — keep highest-ranked candidates as LLM context");
  }

  // Annotate selected that aren't used
  const usedIds = new Set(used.map((u) => u.id));
  const selectedAnnotated = selected.map((h) =>
    usedIds.has(h.id)
      ? used.find((u) => u.id === h.id)!
      : {
          ...h,
          selectionRole: "selected" as const,
          contributedToAnswer: false,
        }
  );

  return {
    retrieved: retrieved.map((h) => {
      const sel = selectedAnnotated.find((s) => s.id === h.id);
      if (sel) return sel;
      const rej = rejected.find((r) => r.id === h.id);
      return rej || h;
    }),
    selected: selectedAnnotated,
    used,
    rejected,
    conceptCoverage,
    coveredConcepts,
    missingConcepts,
    answerRoute,
    composedAnswer,
    confidenceBand,
    confidence,
    notes,
  };
}

/** Test helper */
export function conceptTokensForQuery(query: string): string[] {
  return analyzeQueryConcepts(query).concepts;
}
