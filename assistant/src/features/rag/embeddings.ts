import type { KbItem } from "../../types";
import { tokenize } from "./fastPath";

const CACHE_KEY = "interview-assistant:embed-cache-v1";
const DIM = 256;

export type EmbeddingProviderId = "ngram-hash" | "none";

export interface EmbeddingProvider {
  readonly id: EmbeddingProviderId;
  readonly label: string;
  embed(text: string): Float32Array;
}

/** Offline hashing n-gram embeddings — no model download. Helps paraphrase overlap weakly. */
export class NgramHashEmbeddingProvider implements EmbeddingProvider {
  readonly id = "ngram-hash" as const;
  readonly label = "Local n-gram hash (no download)";

  embed(text: string): Float32Array {
    const vec = new Float32Array(DIM);
    const tokens = tokenize(text);
    const padded = tokens.length ? tokens : text.toLowerCase().split(/\s+/).filter(Boolean);
    for (const tok of padded) {
      addHash(vec, tok, 1);
      if (tok.length >= 3) {
        for (let i = 0; i < tok.length - 2; i += 1) {
          addHash(vec, tok.slice(i, i + 3), 0.5);
        }
      }
    }
    // bigrams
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
  dim: number;
  /** id -> number[] */
  vectors: Record<string, number[]>;
}

export class EmbeddingIndex {
  private provider: EmbeddingProvider;
  private vectors = new Map<string, Float32Array>();
  private dirty = false;

  constructor(provider: EmbeddingProvider) {
    this.provider = provider;
    this.loadCache();
  }

  get providerId(): EmbeddingProviderId {
    return this.provider.id;
  }

  ensureKb(kb: KbItem[]): void {
    let added = 0;
    for (const item of kb) {
      if (this.vectors.has(item.id)) continue;
      const text = `${item.question} ${(item.tags || []).join(" ")} ${item.topic} ${item.category}`;
      this.vectors.set(item.id, this.provider.embed(text));
      added += 1;
    }
    if (added) {
      this.dirty = true;
      this.persist();
    }
  }

  query(text: string, limit: number): Array<{ id: string; score: number }> {
    const q = this.provider.embed(text);
    const scored: Array<{ id: string; score: number }> = [];
    for (const [id, vec] of this.vectors) {
      scored.push({ id, score: cosine(q, vec) });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }

  private loadCache(): void {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as CacheFile;
      if (parsed.provider !== this.provider.id || parsed.dim !== DIM) return;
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
      const payload: CacheFile = { provider: this.provider.id, dim: DIM, vectors };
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
