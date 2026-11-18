import type { KbItem, RetrievedHit } from "../../types";
import {
  createEmbeddingProvider,
  EmbeddingIndex,
  type EmbeddingProviderId,
} from "./embeddings";
import { retrieve, scoreMatch, tokenize } from "./fastPath";

export interface RetrievalConfig {
  /** Min keyword score to keep a hit (filters weak keyword-only noise) */
  minKeywordScore?: number;
  /** Fast-path threshold for cached answer (keyword / exact) */
  fastPathThreshold?: number;
  /** Min hybrid score to accept cached answer without LLM */
  hybridCacheThreshold?: number;
  /** Min semantic cosine to blend (0-1) */
  minSemanticScore?: number;
  embeddingProvider?: EmbeddingProviderId;
  limit?: number;
}

export interface RetrievalResult {
  hits: RetrievedHit[];
  exact: RetrievedHit | null;
  cached: RetrievedHit | null;
  mode: "exact" | "keyword" | "semantic" | "hybrid" | "none";
  confidence: number;
  retrievalMs: number;
}

const DEFAULTS: Required<RetrievalConfig> = {
  minKeywordScore: 3,
  fastPathThreshold: 12,
  hybridCacheThreshold: 0.72,
  minSemanticScore: 0.35,
  embeddingProvider: "ngram-hash",
  limit: 5,
};

let sharedIndex: EmbeddingIndex | null = null;

function getIndex(providerId: EmbeddingProviderId, kb: KbItem[]): EmbeddingIndex | null {
  const provider = createEmbeddingProvider(providerId);
  if (!provider) return null;
  if (!sharedIndex || sharedIndex.providerId !== providerId) {
    sharedIndex = new EmbeddingIndex(provider);
  }
  sharedIndex.ensureKb(kb);
  return sharedIndex;
}

function normalizeQuestion(q: string): string {
  return q
    .toLowerCase()
    .replace(/[?.!,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function exactMatch(kb: KbItem[], query: string): RetrievedHit | null {
  const nq = normalizeQuestion(query);
  if (!nq) return null;
  for (const item of kb) {
    if (normalizeQuestion(item.question) === nq) {
      return {
        id: item.id,
        question: item.question,
        answer: item.answer,
        topic: item.topic,
        category: item.category,
        score: 100,
      };
    }
  }
  return null;
}

function toHit(item: KbItem, score: number): RetrievedHit {
  return {
    id: item.id,
    question: item.question,
    answer: item.answer,
    topic: item.topic,
    category: item.category,
    score,
  };
}

/**
 * Pipeline: exact → keyword → semantic → hybrid rank → confidence for cache vs LLM.
 * Keyword-only high scores that disagree with semantic are down-ranked when semantic available.
 */
export function retrievePipeline(kb: KbItem[], query: string, cfg: RetrievalConfig = {}): RetrievalResult {
  const c = { ...DEFAULTS, ...cfg };
  const t0 = performance.now();
  const byId = new Map(kb.map((i) => [i.id, i]));

  const exact = exactMatch(kb, query);
  if (exact) {
    return {
      hits: [exact],
      exact,
      cached: exact,
      mode: "exact",
      confidence: 1,
      retrievalMs: performance.now() - t0,
    };
  }

  const keywordHits = retrieve(kb, query, c.limit * 2).filter((h) => h.score >= c.minKeywordScore);
  const index = getIndex(c.embeddingProvider, kb);
  const semanticRaw = index ? index.query(query, c.limit * 2) : [];

  const hybridMap = new Map<string, { keyword: number; semantic: number }>();
  for (const h of keywordHits) {
    hybridMap.set(h.id, { keyword: h.score, semantic: 0 });
  }
  for (const s of semanticRaw) {
    const cur = hybridMap.get(s.id) || { keyword: 0, semantic: 0 };
    cur.semantic = s.score;
    hybridMap.set(s.id, cur);
  }

  const maxKw = Math.max(1, ...[...hybridMap.values()].map((v) => v.keyword));
  const scored: RetrievedHit[] = [];
  for (const [id, v] of hybridMap) {
    const item = byId.get(id);
    if (!item) continue;
    const kwNorm = v.keyword / maxKw;
    const sem = v.semantic;
    // Avoid accepting unrelated KB answer on keyword alone when semantic is weak
    if (v.keyword > 0 && sem > 0 && sem < c.minSemanticScore && kwNorm < 0.85) {
      continue;
    }
    if (v.keyword === 0 && sem < c.minSemanticScore) continue;

    const hybrid =
      index != null
        ? 0.55 * kwNorm + 0.45 * Math.max(0, sem)
        : kwNorm;

    // Display score: keep interpretable 0-100ish
    const displayScore = Math.round(hybrid * 100) / 100;
    scored.push(toHit(item, displayScore));
  }

  scored.sort((a, b) => b.score - a.score);
  const hits = scored.slice(0, c.limit);

  let mode: RetrievalResult["mode"] = "none";
  if (hits.length) {
    const top = hits[0];
    const meta = hybridMap.get(top.id);
    if (meta && meta.keyword > 0 && meta.semantic > 0) mode = "hybrid";
    else if (meta && meta.semantic > 0 && meta.keyword === 0) mode = "semantic";
    else mode = "keyword";
  }

  const top = hits[0] || null;
  const confidence = top ? top.score : 0;

  // Cached answer decision
  let cached: RetrievedHit | null = null;
  if (top) {
    const rawKw = scoreMatch(query, byId.get(top.id)!);
    if (rawKw >= c.fastPathThreshold && (!index || (hybridMap.get(top.id)?.semantic ?? 1) >= c.minSemanticScore * 0.8)) {
      cached = { ...top, score: rawKw };
    } else if (confidence >= c.hybridCacheThreshold && tokenize(query).length >= 3) {
      cached = top;
    }
  }

  return {
    hits,
    exact: null,
    cached,
    mode,
    confidence,
    retrievalMs: performance.now() - t0,
  };
}

/** Test helper: reset singleton index between suites */
export function resetEmbeddingIndex(): void {
  sharedIndex = null;
}
