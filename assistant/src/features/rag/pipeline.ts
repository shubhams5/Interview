import type { KbItem, RetrievedHit } from "../../types";
import { getKbRecords } from "../kb/store";
import type { KbRecord } from "../kb/types";
import { fingerprintQuestion, normalizeQuestion } from "../kb/normalize";
import { Bm25Index } from "./bm25";
import {
  createEmbeddingProvider,
  EmbeddingIndex,
  type EmbeddingProviderId,
} from "./embeddings";
import { retrieve, scoreMatch, tokenize } from "./fastPath";
import { reciprocalRankFusion } from "./rrf";

export type ConfidenceBand = "high" | "medium" | "low" | "none";

export interface RetrievalConfig {
  minKeywordScore?: number;
  fastPathThreshold?: number;
  hybridCacheThreshold?: number;
  minSemanticScore?: number;
  /** RRF-normalized score ≥ this → HIGH (direct KB, no LLM) */
  highConfidenceMin?: number;
  /** Below high, ≥ this → MEDIUM (LLM + context) */
  mediumConfidenceMin?: number;
  embeddingProvider?: EmbeddingProviderId;
  limit?: number;
}

export interface RetrievalResult {
  hits: RetrievedHit[];
  exact: RetrievedHit | null;
  cached: RetrievedHit | null;
  mode: "exact" | "alias" | "keyword" | "semantic" | "hybrid" | "none";
  confidence: number;
  confidenceBand: ConfidenceBand;
  retrievalMs: number;
  log?: {
    bm25Top?: string[];
    semanticTop?: string[];
    rrfTop?: string[];
  };
}

const DEFAULTS: Required<RetrievalConfig> = {
  minKeywordScore: 3,
  fastPathThreshold: 12,
  hybridCacheThreshold: 0.72,
  minSemanticScore: 0.35,
  highConfidenceMin: 0.78,
  mediumConfidenceMin: 0.45,
  embeddingProvider: "ngram-hash",
  limit: 5,
};

let sharedIndex: EmbeddingIndex | null = null;
let bm25: Bm25Index | null = null;
let bm25Key = "";

function getIndex(providerId: EmbeddingProviderId, kb: KbItem[]): EmbeddingIndex | null {
  const provider = createEmbeddingProvider(providerId);
  if (!provider) return null;
  if (!sharedIndex || sharedIndex.providerId !== providerId) {
    sharedIndex = new EmbeddingIndex(provider);
  }
  sharedIndex.ensureKb(kb);
  return sharedIndex;
}

function getBm25(kb: KbItem[]): Bm25Index {
  const key = `${kb.length}:${kb[0]?.id || ""}:${kb[kb.length - 1]?.id || ""}`;
  if (!bm25 || bm25Key !== key) {
    bm25 = new Bm25Index();
    bm25.build(
      kb.map((i) => ({
        id: i.id,
        text: `${i.question} ${i.topic} ${i.category} ${(i.tags || []).join(" ")}`,
      }))
    );
    bm25Key = key;
  }
  return bm25;
}

function toHit(
  item: KbItem,
  score: number,
  extra?: Partial<RetrievedHit>,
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
  const nq = normalizeQuestion(query);
  if (!nq) return null;
  const records = getKbRecords();
  const byId = new Map(records.map((r) => [r.id, r]));
  for (const item of kb) {
    if (normalizeQuestion(item.question) === nq) {
      return toHit(item, 100, undefined, byId.get(item.id));
    }
  }
  return null;
}

export function aliasMatch(query: string): RetrievedHit | null {
  const nq = normalizeQuestion(query);
  const fp = fingerprintQuestion(query);
  if (!nq) return null;
  for (const r of getKbRecords()) {
    if (r.status !== "active") continue;
    for (const a of r.aliases || []) {
      if (normalizeQuestion(a) === nq || fingerprintQuestion(a) === fp) {
        return {
          id: r.id,
          question: r.question,
          answer: r.shortAnswer ? `${r.shortAnswer}\n\n${r.answer}` : r.answer,
          topic: r.topic,
          category: r.category || "",
          score: 95,
          sourceTitle: r.source?.title || r.source?.repository,
          sourceUrl: r.source?.url,
          sourceLicense: r.source?.license,
          code: r.code || r.codeExamples?.[0]?.code,
          followUps: r.followUps,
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

/**
 * Hybrid: exact → alias → BM25 + keyword + semantic → RRF → confidence band.
 */
export function retrievePipeline(
  kb: KbItem[],
  query: string,
  cfg: RetrievalConfig = {}
): RetrievalResult {
  const c = { ...DEFAULTS, ...cfg };
  const t0 = performance.now();
  const byId = new Map(kb.map((i) => [i.id, i]));
  const records = getKbRecords();
  const recById = new Map(records.map((r) => [r.id, r]));

  const exact = exactMatch(kb, query);
  if (exact) {
    return {
      hits: [exact],
      exact,
      cached: exact,
      mode: "exact",
      confidence: 1,
      confidenceBand: "high",
      retrievalMs: performance.now() - t0,
    };
  }

  const alias = aliasMatch(query);
  if (alias) {
    return {
      hits: [alias],
      exact: null,
      cached: alias,
      mode: "alias",
      confidence: 0.95,
      confidenceBand: "high",
      retrievalMs: performance.now() - t0,
    };
  }

  const keywordHits = retrieve(kb, query, c.limit * 3).filter(
    (h) => h.score >= c.minKeywordScore
  );
  const bm25Hits = getBm25(kb).search(query, c.limit * 3);
  const index = getIndex(c.embeddingProvider, kb);
  const semanticRaw = index ? index.query(query, c.limit * 3) : [];

  const rrf = reciprocalRankFusion([
    keywordHits.map((h) => ({ id: h.id })),
    bm25Hits.map((h) => ({ id: h.id })),
    semanticRaw.map((s) => ({ id: s.id })),
  ]);

  const maxRrf = Math.max(1e-9, rrf[0]?.score || 0);
  const maxKw = Math.max(1, ...keywordHits.map((h) => h.score), 1);
  const scored: RetrievedHit[] = [];
  const seen = new Set<string>();
  for (const row of rrf) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const item = byId.get(row.id);
    if (!item) continue;
    const sem = semanticRaw.find((s) => s.id === row.id)?.score ?? 0;
    const kw = keywordHits.find((h) => h.id === row.id)?.score ?? 0;
    // Reject weak keyword-only when semantic contradicts
    if (kw > 0 && sem > 0 && sem < c.minSemanticScore && kw < c.fastPathThreshold) {
      continue;
    }
    // Do not treat sole weak hit as confidence 1.0 just because RRF list is tiny
    const rrfNorm = row.score / maxRrf;
    const kwNorm = Math.min(1, kw / Math.max(maxKw, c.fastPathThreshold));
    const conf = Math.min(1, 0.4 * rrfNorm + 0.35 * kwNorm + 0.25 * Math.max(0, sem));
    if (conf < 0.12 && kw < c.minKeywordScore) continue;
    scored.push(toHit(item, Math.round(conf * 1000) / 1000, undefined, recById.get(row.id)));
    if (scored.length >= c.limit) break;
  }

  const top = scored[0] || null;
  const confidence = top ? top.score : 0;
  const confidenceBand = bandFor(confidence, c);

  let mode: RetrievalResult["mode"] = "none";
  if (top) {
    const hasKw = keywordHits.some((h) => h.id === top.id);
    const hasSem = semanticRaw.some((s) => s.id === top.id);
    if (hasKw && hasSem) mode = "hybrid";
    else if (hasSem) mode = "semantic";
    else mode = "keyword";
  }

  // Direct KB answer only when match is strong — short/ambiguous queries must not cache
  let cached: RetrievedHit | null = null;
  if (top) {
    const rawKw = scoreMatch(query, byId.get(top.id)!);
    const qLen = tokenize(query).length;
    if (qLen >= 2 && rawKw >= c.fastPathThreshold && confidence >= c.mediumConfidenceMin) {
      cached = top;
    } else if (
      qLen >= 4 &&
      confidenceBand === "high" &&
      confidence >= c.highConfidenceMin &&
      rawKw >= Math.max(6, c.fastPathThreshold * 0.5)
    ) {
      cached = top;
    } else if (
      qLen >= 4 &&
      confidence >= c.hybridCacheThreshold &&
      rawKw >= c.fastPathThreshold
    ) {
      cached = top;
    }
  }

  return {
    hits: scored,
    exact: null,
    cached,
    mode,
    confidence,
    confidenceBand: cached ? "high" : confidenceBand,
    retrievalMs: performance.now() - t0,
    log: {
      bm25Top: bm25Hits.slice(0, 5).map((h) => h.id),
      semanticTop: semanticRaw.slice(0, 5).map((s) => s.id),
      rrfTop: rrf.slice(0, 5).map((r) => r.id),
    },
  };
}

export function resetEmbeddingIndex(): void {
  sharedIndex = null;
  bm25 = null;
  bm25Key = "";
}
