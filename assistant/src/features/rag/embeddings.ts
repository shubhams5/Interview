/**
 * Lexical character n-gram hash vectors — NOT neural semantic embeddings.
 * Useful as a weak paraphrase / typo channel only.
 */

import type { KbItem } from "../../types";
import { canonicalizeEmbedText, tokenize } from "./queryNormalize";

const CACHE_KEY = "interview-assistant:embed-cache-v2";
const DIM = 256;
export const NGRAM_INDEX_VERSION = "ngram-hash-v2";

export type EmbeddingProviderId = "ngram-hash" | "none";

export interface EmbeddingProvider {
  readonly id: EmbeddingProviderId;
  readonly label: string;
  readonly version: string;
  embed(text: string): Float32Array;
}

/** Offline hashing n-gram — lexical similarity only, not semantic understanding. */
export class NgramHashEmbeddingProvider implements EmbeddingProvider {
  readonly id = "ngram-hash" as const;
  readonly label = "Character n-gram hash (lexical, not neural)";
  readonly version = NGRAM_INDEX_VERSION;

  embed(text: string): Float32Array {
    const vec = new Float32Array(DIM);
    const prepared = canonicalizeEmbedText(text);
    const tokens = tokenize(prepared);
    const padded = tokens.length ? tokens : prepared.split(/\s+/).filter(Boolean);
    for (const tok of padded) {
      addHash(vec, tok, 1);
      if (tok.length >= 3) {
        for (let i = 0; i < tok.length - 2; i += 1) {
          addHash(vec, tok.slice(i, i + 3), 0.5);
        }
      }
    }
    for (let i = 0; i < padded.length - 1; i += 1) {
      addHash(vec, `${padded[i]}_${padded[i + 1]}`, 1.2);
    }
    return l2normalize(vec);
  }
}

function addHash(vec: Float32Array, key: string, weight: number): void {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const idx = (h >>> 0) % DIM;
  const sign = h & 0x80000000 ? -1 : 1;
  vec[idx] += sign * weight;
}

function l2normalize(vec: Float32Array): Float32Array {
  let sum = 0;
  for (let i = 0; i < vec.length; i += 1) sum += vec[i] * vec[i];
  const norm = Math.sqrt(sum) || 1;
  for (let i = 0; i < vec.length; i += 1) vec[i] /= norm;
  return vec;
}

export function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i += 1) dot += a[i] * b[i];
  return dot;
}

interface CacheFile {
  provider: string;
  version: string;
  dim: number;
  vectors: Record<string, number[]>;
}

export class EmbeddingIndex {
  private provider: EmbeddingProvider;
  private vectors = new Map<string, Float32Array>();
  private dirty = false;
  private builtAt: string | null = null;
  private kbFingerprint = "";

  constructor(provider: EmbeddingProvider) {
    this.provider = provider;
    this.loadCache();
  }

  get providerId(): EmbeddingProviderId {
    return this.provider.id;
  }

  get version(): string {
    return this.provider.version;
  }

  get size(): number {
    return this.vectors.size;
  }

  get lastBuiltAt(): string | null {
    return this.builtAt;
  }

  /**
   * Atomic rebuild when KB membership or provider version changes.
   * Never leaves a half-built index as the live map.
   */
  ensureKb(kb: KbItem[], force = false): void {
    const fp = `${this.provider.version}:${kb.length}:${kb[0]?.id || ""}:${kb[kb.length - 1]?.id || ""}`;
    const ids = new Set(kb.map((i) => i.id));
    const stale =
      force ||
      this.kbFingerprint !== fp ||
      this.vectors.size !== kb.length ||
      [...this.vectors.keys()].some((id) => !ids.has(id));

    if (!stale) {
      // Fill any missing (shouldn't happen if fp matches)
      let missing = 0;
      for (const item of kb) {
        if (this.vectors.has(item.id)) continue;
        missing += 1;
      }
      if (!missing) return;
    }

    const next = new Map<string, Float32Array>();
    for (const item of kb) {
      const cached = !stale ? this.vectors.get(item.id) : undefined;
      if (cached) {
        next.set(item.id, cached);
        continue;
      }
      const text = `${item.question} ${(item.tags || []).join(" ")} ${item.topic} ${item.category}`;
      next.set(item.id, this.provider.embed(text));
    }
    this.vectors = next;
    this.kbFingerprint = fp;
    this.builtAt = new Date().toISOString();
    this.dirty = true;
    this.persist();
  }

  query(text: string, limit: number): Array<{ id: string; score: number }> {
    const q = this.provider.embed(canonicalizeEmbedText(text));
    const scored: Array<{ id: string; score: number }> = [];
    for (const [id, vec] of this.vectors) {
      scored.push({ id, score: cosine(q, vec) });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }

  clear(): void {
    this.vectors = new Map();
    this.kbFingerprint = "";
    this.builtAt = null;
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {
      /* ignore */
    }
  }

  private loadCache(): void {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as CacheFile;
      if (
        parsed.provider !== this.provider.id ||
        parsed.version !== this.provider.version ||
        parsed.dim !== DIM
      ) {
        return;
      }
      for (const [id, arr] of Object.entries(parsed.vectors || {})) {
        this.vectors.set(id, Float32Array.from(arr));
      }
    } catch {
      /* ignore corrupt cache */
    }
  }

  private persist(): void {
    if (!this.dirty) return;
    try {
      const vectors: Record<string, number[]> = {};
      for (const [id, vec] of this.vectors) {
        vectors[id] = Array.from(vec);
      }
      const payload: CacheFile = {
        provider: this.provider.id,
        version: this.provider.version,
        dim: DIM,
        vectors,
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
      this.dirty = false;
    } catch {
      /* quota — skip */
    }
  }
}

export function createEmbeddingProvider(id: EmbeddingProviderId): EmbeddingProvider | null {
  if (id === "none") return null;
  if (id === "ngram-hash") return new NgramHashEmbeddingProvider();
  return null;
}
