import type { KbItem, RetrievedHit, RetrievalMatchType } from "../../types";
import { getKbRecords } from "../kb/store";
import type { KbRecord } from "../kb/types";
import { Bm25Index } from "./bm25";
import {
  createEmbeddingProvider,
  EmbeddingIndex,
  NGRAM_INDEX_VERSION,
  type EmbeddingProviderId,
} from "./embeddings";
import {
  analyzeQueryConcepts,
  selectAnswerRecords,
  type QueryConceptAnalysis,
} from "./answerSelect";
import { retrieve } from "./fastPath";
import {
  fingerprintQuestion,
  keyContentTokens,
  morphVariants,
  normalizeQuery,
  questionTokenCoverage,
  type NormalizedQuery,
} from "./queryNormalize";
import { reciprocalRankFusion } from "./rrf";

export type ConfidenceBand = "high" | "medium" | "low" | "none";
export type AnswerRoute = "direct-kb" | "llm-context" | "llm-fallback";
export type { QueryConceptAnalysis };

export interface RetrievalConfig {
  minKeywordScore?: number;
  fastPathThreshold?: number;
  hybridCacheThreshold?: number;
  /** Min n-gram cosine to enter RRF (lexical channel, not neural). */
  minNgramScore?: number;
  highConfidenceMin?: number;
  mediumConfidenceMin?: number;
  embeddingProvider?: EmbeddingProviderId;
  limit?: number;
  /** When true, skip n-gram channel entirely. */
  disableNgram?: boolean;
}

export interface RetrievalResult {
  hits: RetrievedHit[];
  /** Records chosen as answer context (subset of hits). */
  selectedHits: RetrievedHit[];
  /** Records that contribute to the returned / generated answer. */
  usedHits: RetrievedHit[];
  exact: RetrievedHit | null;
  cached: RetrievedHit | null;
  /** Direct-KB composed text when multi-record stitch or single answer. */
  composedAnswer?: string | null;
  mode: "exact" | "alias" | "keyword" | "ngram" | "hybrid" | "none";
  confidence: number;
  confidenceBand: ConfidenceBand;
  answerRoute: AnswerRoute;
  retrievalMs: number;
  normalizedQuery?: NormalizedQuery;
  queryAnalysis?: QueryConceptAnalysis;
  conceptCoverage?: number;
  coveredConcepts?: string[];
  missingConcepts?: string[];
  likelyUnrelated?: boolean;
  log?: {
    bm25Top?: string[];
    ngramTop?: string[];
    rrfTop?: string[];
    warnings?: string[];
    selectionNotes?: string[];
  };
}

export interface IndexStats {
  kbTotal: number;
  kbActive: number;
  keywordDocs: number;
  bm25Docs: number;
  ngramDocs: number;
  ngramProvider: string;
  ngramVersion: string;
  lastRebuild: string | null;
  neuralEmbeddings: false;
}

const DEFAULTS: Required<RetrievalConfig> = {
  minKeywordScore: 2,
  fastPathThreshold: 12,
  hybridCacheThreshold: 0.72,
  minNgramScore: 0.42,
  highConfidenceMin: 0.78,
  mediumConfidenceMin: 0.45,
  embeddingProvider: "ngram-hash",
  limit: 5,
  disableNgram: false,
};

let sharedIndex: EmbeddingIndex | null = null;
let bm25: Bm25Index | null = null;
let bm25Key = "";
let bm25Count = 0;
let lastRebuildAt: string | null = null;
let keywordCount = 0;

function getIndex(providerId: EmbeddingProviderId, kb: KbItem[]): EmbeddingIndex | null {
  const provider = createEmbeddingProvider(providerId);
  if (!provider) return null;
  if (!sharedIndex || sharedIndex.providerId !== providerId) {
    sharedIndex = new EmbeddingIndex(provider);
  }
  sharedIndex.ensureKb(kb);
  lastRebuildAt = sharedIndex.lastBuiltAt || lastRebuildAt;
  return sharedIndex;
}

function getBm25(kb: KbItem[]): Bm25Index {
  const key = `${kb.length}:${kb[0]?.id || ""}:${kb[kb.length - 1]?.id || ""}`;
  if (!bm25 || bm25Key !== key) {
    const next = new Bm25Index();
    next.build(
      kb.map((i) => ({
        id: i.id,
        text: `${i.question} ${i.topic} ${i.category} ${(i.tags || []).join(" ")}`,
      }))
    );
    bm25 = next;
    bm25Key = key;
    bm25Count = kb.length;
    lastRebuildAt = new Date().toISOString();
  }
  keywordCount = kb.length;
  return bm25;
}

function toHit(
  item: KbItem,
  score: number,
  extra: Partial<RetrievedHit> | undefined,
  record?: KbRecord
): RetrievedHit {
  const answer = record?.shortAnswer
    ? `${record.shortAnswer}\n\n${record.answer}`
    : item.answer;
  return {
    id: item.id,
    question: item.question,
    answer,
    topic: item.topic,
    category: item.category,
    score,
    sourceTitle: record?.source?.title || record?.source?.repository,
    sourceUrl: record?.source?.url || record?.source?.repository,
    sourceLicense: record?.source?.license,
    code: record?.code || record?.codeExamples?.[0]?.code || item.code,
    followUps: record?.followUps,
    ...extra,
  };
}

export function exactMatch(kb: KbItem[], query: string): RetrievedHit | null {
  const nq = normalizeQuery(query);
  if (!nq.canonical && !nq.normalized) return null;
  const records = getKbRecords();
  const byId = new Map(records.map((r) => [r.id, r]));
  const qFp = fingerprintQuestion(query);
  type Cand = { item: KbItem; rank: number };
  const cands: Cand[] = [];
  for (const item of kb) {
    const iq = normalizeQuery(item.question);
    const iFp = fingerprintQuestion(item.question);
    let rank = 0;
    if (iq.normalized === nq.normalized) rank = 3;
    else if (qFp && iFp === qFp) rank = 2;
    else if (nq.canonical && iq.canonical === nq.canonical && nq.tokens.length >= 2) rank = 1;
    else continue;
    cands.push({ item, rank });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => b.rank - a.rank || a.item.question.length - b.item.question.length);
  const best = cands[0]!;
  return toHit(
    best.item,
    1,
    {
      matchTypes: ["exact"],
      scores: { exact: 1 },
      contributedToAnswer: true,
    },
    byId.get(best.item.id)
  );
}

export function aliasMatch(query: string): RetrievedHit | null {
  const nq = normalizeQuery(query);
  const fp = fingerprintQuestion(query);
  if (!nq.canonical && !nq.normalized) return null;
  for (const r of getKbRecords()) {
    if (r.status !== "active") continue;
    for (const a of r.aliases || []) {
      const aq = normalizeQuery(a);
      if (
        aq.canonical === nq.canonical ||
        aq.normalized === nq.normalized ||
        fingerprintQuestion(a) === fp
      ) {
        return {
          id: r.id,
          question: r.question,
          answer: r.shortAnswer ? `${r.shortAnswer}\n\n${r.answer}` : r.answer,
          topic: r.topic,
          category: r.category || "",
          score: 0.95,
          sourceTitle: r.source?.title || r.source?.repository,
          sourceUrl: r.source?.url,
          sourceLicense: r.source?.license,
          code: r.code || r.codeExamples?.[0]?.code,
          followUps: r.followUps,
          matchTypes: ["alias"],
          scores: { alias: 0.95 },
          contributedToAnswer: true,
        };
      }
    }
  }
  return null;
}

function bandFor(confidence: number, c: Required<RetrievalConfig>): ConfidenceBand {
  if (confidence >= c.highConfidenceMin) return "high";
  if (confidence >= c.mediumConfidenceMin) return "medium";
  if (confidence > 0) return "low";
  return "none";
}

function maxScore(xs: number[]): number {
  return xs.length ? Math.max(...xs) : 0;
}

function calibrateConfidence(input: {
  keyword: number;
  bm25: number;
  ngram: number;
  rrfNorm: number;
  margin: number;
  exactish: boolean;
  maxKw: number;
  maxBm25: number;
  c: Required<RetrievalConfig>;
}): number {
  const kwNorm = Math.min(1, input.keyword / Math.max(input.c.fastPathThreshold, input.maxKw, 1));
  const bmNorm = Math.min(1, input.bm25 / Math.max(input.maxBm25, 1e-6));
  const ng = Math.max(0, input.ngram);
  // N-gram is weak lexical — never let it dominate confidence
  const ngClamped = ng >= input.c.minNgramScore ? Math.min(1, (ng - 0.2) / 0.6) : 0;
  let conf =
    0.5 * kwNorm + 0.25 * bmNorm + 0.1 * ngClamped + 0.15 * Math.min(1, input.rrfNorm);
  if (input.exactish) conf = Math.max(conf, 0.92);
  // Margin: top vs second
  conf *= 0.75 + 0.25 * Math.min(1, Math.max(0, input.margin) * 4);
  if (input.keyword >= input.c.fastPathThreshold && input.margin > 0.05) {
    conf = Math.max(conf, 0.8);
  }
  if (input.keyword >= input.c.minKeywordScore * 2 && kwNorm >= 0.45 && input.margin > 0.02) {
    conf = Math.max(conf, input.c.mediumConfidenceMin);
  }
  return Math.min(1, Math.round(conf * 1000) / 1000);
}

function dedupeByFingerprint(hits: RetrievedHit[]): RetrievedHit[] {
  const seen = new Set<string>();
  const out: RetrievedHit[] = [];
  for (const h of hits) {
    const fp = fingerprintQuestion(h.question) || h.id;
    if (seen.has(fp)) continue;
    seen.add(fp);
    out.push(h);
  }
  return out;
}

/**
 * Hybrid: exact → alias → keyword + BM25 + n-gram (lexical) → RRF → calibrated confidence.
 * N-gram hash is NOT neural semantic search.
 */
export function retrievePipeline(
  kb: KbItem[],
  query: string,
  cfg: RetrievalConfig = {}
): RetrievalResult {
  const c = { ...DEFAULTS, ...cfg };
  const t0 = performance.now();
  const nq = normalizeQuery(query);
  const byId = new Map(kb.map((i) => [i.id, i]));
  const records = getKbRecords().filter((r) => r.status === "active");
  const recById = new Map(records.map((r) => [r.id, r]));
  const warnings: string[] = [];

  const queryAnalysis = analyzeQueryConcepts(query);

  const exact = exactMatch(kb, query);
  if (exact && queryAnalysis.intent === "single") {
    const used = [
      {
        ...exact,
        selectionRole: "used" as const,
        selectionReason: "Exact normalized match — Direct KB",
        contributedToAnswer: true,
      },
    ];
    return {
      hits: used,
      selectedHits: used,
      usedHits: used,
      exact,
      cached: exact,
      composedAnswer: exact.answer,
      mode: "exact",
      confidence: 1,
      confidenceBand: "high",
      answerRoute: "direct-kb",
      retrievalMs: performance.now() - t0,
      normalizedQuery: nq,
      queryAnalysis,
      conceptCoverage: 1,
      coveredConcepts: queryAnalysis.concepts,
      missingConcepts: [],
      likelyUnrelated: false,
    };
  }

  const alias = aliasMatch(query);
  if (alias && queryAnalysis.intent === "single") {
    const used = [
      {
        ...alias,
        selectionRole: "used" as const,
        selectionReason: "Alias match — Direct KB",
        contributedToAnswer: true,
      },
    ];
    return {
      hits: used,
      selectedHits: used,
      usedHits: used,
      exact: null,
      cached: alias,
      composedAnswer: alias.answer,
      mode: "alias",
      confidence: 0.95,
      confidenceBand: "high",
      answerRoute: "direct-kb",
      retrievalMs: performance.now() - t0,
      normalizedQuery: nq,
      queryAnalysis,
      conceptCoverage: 1,
      coveredConcepts: queryAnalysis.concepts,
      missingConcepts: [],
      likelyUnrelated: false,
    };
  }

  const searchQ = nq.canonical || nq.normalized || query;
  const keywordHits = retrieve(kb, searchQ, c.limit * 4).filter(
    (h) => h.score >= c.minKeywordScore
  );
  const bm25Hits = getBm25(kb).search(searchQ, c.limit * 4);

  let ngramRaw: Array<{ id: string; score: number }> = [];
  if (!c.disableNgram && c.embeddingProvider !== "none") {
    const index = getIndex(c.embeddingProvider, kb);
    ngramRaw = index
      ? index.query(searchQ, c.limit * 4).filter((s) => s.score >= c.minNgramScore)
      : [];
  }

  // RRF: keyword + BM25 always; n-gram only if it cleared the floor (avoids noise flooding)
  const lists: Array<Array<{ id: string }>> = [
    keywordHits.map((h) => ({ id: h.id })),
    bm25Hits.map((h) => ({ id: h.id })),
  ];
  if (ngramRaw.length) lists.push(ngramRaw.map((s) => ({ id: s.id })));

  const rrf = reciprocalRankFusion(lists);
  const maxRrf = Math.max(1e-9, rrf[0]?.score || 0);
  const maxKw = Math.max(1, maxScore(keywordHits.map((h) => h.score)));
  const maxBm25 = Math.max(1e-6, maxScore(bm25Hits.map((h) => h.score)));

  const scored: RetrievedHit[] = [];
  const seen = new Set<string>();

  // Prefer strong keyword hits even if absent from weak n-gram
  const seedIds = [
    ...keywordHits.map((h) => h.id),
    ...rrf.map((r) => r.id),
  ];

  for (const id of seedIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const item = byId.get(id);
    if (!item) continue;

    const kw = keywordHits.find((h) => h.id === id)?.score ?? 0;
    const bm = bm25Hits.find((h) => h.id === id)?.score ?? 0;
    const ng = ngramRaw.find((s) => s.id === id)?.score ?? 0;
    const rrfRow = rrf.find((r) => r.id === id);

    // Drop pure n-gram noise with no lexical support
    if (kw < c.minKeywordScore && bm <= 0 && ng > 0) {
      continue;
    }
    if (kw <= 0 && bm <= 0 && ng < c.minNgramScore) continue;

    const matchTypes: RetrievalMatchType[] = [];
    if (kw > 0) matchTypes.push("keyword");
    if (bm > 0) matchTypes.push("bm25");
    if (ng >= c.minNgramScore) matchTypes.push("ngram");
    if (matchTypes.length > 1) matchTypes.push("hybrid");

    scored.push(
      toHit(
        item,
        0, // filled after margin known
        {
          matchTypes,
          scores: {
            keyword: kw || undefined,
            bm25: bm || undefined,
            ngram: ng || undefined,
            rrf: rrfRow?.score,
          },
        },
        recById.get(id)
      )
    );
    if (scored.length >= c.limit * 2) break;
  }

  // Fill confidence with pairwise margin
  for (let i = 0; i < scored.length; i += 1) {
    const h = scored[i]!;
    const kw = h.scores?.keyword ?? 0;
    const bm = h.scores?.bm25 ?? 0;
    const ng = h.scores?.ngram ?? 0;
    const rrfNorm = (h.scores?.rrf ?? 0) / maxRrf;
    const nextKw = scored[i + 1]?.scores?.keyword ?? 0;
    const margin =
      maxKw > 0 ? (kw - nextKw) / maxKw : rrfNorm > 0 ? 0.2 : 0;
    const exactish =
      normalizeQuery(h.question).canonical === nq.canonical && Boolean(nq.canonical);
    h.score = calibrateConfidence({
      keyword: kw,
      bm25: bm,
      ngram: ng,
      rrfNorm,
      margin,
      exactish,
      maxKw,
      maxBm25,
      c,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  let hits = dedupeByFingerprint(scored).slice(0, c.limit);

  const top = hits[0] || null;
  let confidence = top ? top.score : 0;
  let confidenceBand = bandFor(confidence, c);

  // Coverage / missing key-term guard (stops "rolling update" stealing Kubernetes+Istio queries)
  const topKw = top?.scores?.keyword ?? 0;
  if (top) {
    const coverage = questionTokenCoverage(nq.tokens, top.question);
    const keys = keyContentTokens(nq.tokens);
    const missingKeys = keys.filter(
      (t) => !morphVariants(t).some((v) => top.question.toLowerCase().includes(v))
    );
    if (keys.length >= 2 && missingKeys.length >= 2) {
      confidence = Math.min(confidence, 0.35);
      confidenceBand = bandFor(confidence, c);
      top.likelyUnrelated = true;
      warnings.push(
        `Missing key terms in top hit: ${missingKeys.slice(0, 4).join(", ")}`
      );
    } else if (nq.tokens.length >= 2 && coverage < 0.4) {
      confidence = Math.min(confidence, c.mediumConfidenceMin - 0.05);
      confidenceBand = bandFor(confidence, c);
      top.likelyUnrelated = true;
      warnings.push("Low question-token coverage — likely unrelated");
    } else if (topKw < c.minKeywordScore && (top.scores?.ngram ?? 0) < 0.55) {
      confidence = Math.min(confidence, c.mediumConfidenceMin - 0.01);
      confidenceBand = bandFor(confidence, c);
      top.likelyUnrelated = true;
      warnings.push("Top hit lacks keyword support — likely unrelated");
    }
  }

  let mode: RetrievalResult["mode"] = "none";
  if (top) {
    const types = top.matchTypes || [];
    if (types.includes("hybrid") || (types.includes("keyword") && types.includes("bm25"))) {
      mode = "hybrid";
    } else if (types.includes("keyword") || types.includes("bm25")) mode = "keyword";
    else if (types.includes("ngram")) mode = "ngram";
  }

  if (mode === "ngram") {
    warnings.push(
      "Top result driven by n-gram hash only (lexical, not neural semantic)"
    );
  }

  // Multi-concept selection — do not Direct-KB on score alone
  const decision = selectAnswerRecords(hits, queryAnalysis, {
    minHitScore: Math.min(0.28, c.mediumConfidenceMin - 0.1),
    maxSelected: Math.min(5, c.limit),
    topConfidence: confidence,
  });
  warnings.push(...decision.notes);

  hits = decision.retrieved;
  confidence = decision.confidence;
  confidenceBand = decision.confidenceBand;
  const answerRoute = decision.answerRoute;
  const cached =
    answerRoute === "direct-kb" && decision.used[0]
      ? decision.used[0]
      : null;

  const likelyUnrelated =
    Boolean(top?.likelyUnrelated) ||
    (answerRoute === "llm-fallback" && decision.used.length === 0);

  return {
    hits,
    selectedHits: decision.selected,
    usedHits: decision.used,
    exact: null,
    cached,
    composedAnswer: decision.composedAnswer,
    mode,
    confidence,
    confidenceBand,
    answerRoute,
    retrievalMs: performance.now() - t0,
    normalizedQuery: nq,
    queryAnalysis,
    conceptCoverage: decision.conceptCoverage,
    coveredConcepts: decision.coveredConcepts,
    missingConcepts: decision.missingConcepts,
    likelyUnrelated,
    log: {
      bm25Top: bm25Hits.slice(0, 5).map((h) => h.id),
      ngramTop: ngramRaw.slice(0, 5).map((s) => s.id),
      rrfTop: rrf.slice(0, 5).map((r) => r.id),
      warnings: warnings.length ? warnings : undefined,
      selectionNotes: decision.notes,
    },
  };
}

export function resetEmbeddingIndex(): void {
  sharedIndex?.clear();
  sharedIndex = null;
  bm25 = null;
  bm25Key = "";
  bm25Count = 0;
  keywordCount = 0;
  lastRebuildAt = null;
}

/** Force atomic rebuild of BM25 + n-gram indexes from current KB items. */
export function rebuildIndexes(kb: KbItem[], provider: EmbeddingProviderId = "ngram-hash"): IndexStats {
  resetEmbeddingIndex();
  getBm25(kb);
  if (provider !== "none") getIndex(provider, kb);
  lastRebuildAt = new Date().toISOString();
  return getIndexStats(kb, provider);
}

export function getIndexStats(
  kb: KbItem[],
  provider: EmbeddingProviderId = "ngram-hash"
): IndexStats {
  const records = getKbRecords();
  const active = records.filter((r) => r.status === "active");
  // Ensure counts reflect live indexes
  if (kb.length) {
    getBm25(kb);
    if (provider !== "none") getIndex(provider, kb);
  }
  return {
    kbTotal: records.length,
    kbActive: active.length || kb.length,
    keywordDocs: keywordCount || kb.length,
    bm25Docs: bm25Count || kb.length,
    ngramDocs: sharedIndex?.size ?? 0,
    ngramProvider: provider === "none" ? "none" : "ngram-hash",
    ngramVersion: NGRAM_INDEX_VERSION,
    lastRebuild: lastRebuildAt || sharedIndex?.lastBuiltAt || null,
    neuralEmbeddings: false,
  };
}
