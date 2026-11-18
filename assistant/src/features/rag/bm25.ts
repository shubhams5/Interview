/**
 * In-memory BM25 (Okapi). Stand-in for SQLite FTS5 ranking without new native deps.
 * ponytail: ceiling ~10k docs; upgrade path = sql.js / rusqlite FTS5 same scoring API.
 */

import { tokenize } from "./fastPath";

export interface Bm25Doc {
  id: string;
  text: string;
}

export class Bm25Index {
  private docs: Bm25Doc[] = [];
  private df = new Map<string, number>();
  private tf = new Map<string, Map<string, number>>();
  private docLen = new Map<string, number>();
  private avgdl = 0;
  private readonly k1: number;
  private readonly b: number;

  constructor(k1 = 1.2, b = 0.75) {
    this.k1 = k1;
    this.b = b;
  }

  build(docs: Bm25Doc[]): void {
    this.docs = docs;
    this.df.clear();
    this.tf.clear();
    this.docLen.clear();
    let totalLen = 0;
    for (const d of docs) {
      const tokens = tokenize(d.text);
      this.docLen.set(d.id, tokens.length);
      totalLen += tokens.length;
      const counts = new Map<string, number>();
      for (const t of tokens) counts.set(t, (counts.get(t) || 0) + 1);
      this.tf.set(d.id, counts);
      for (const t of counts.keys()) {
        this.df.set(t, (this.df.get(t) || 0) + 1);
      }
    }
    this.avgdl = docs.length ? totalLen / docs.length : 0;
  }

  search(query: string, limit = 10): Array<{ id: string; score: number }> {
    const qTokens = [...new Set(tokenize(query))];
    if (!qTokens.length || !this.docs.length) return [];
    const N = this.docs.length;
    const scored: Array<{ id: string; score: number }> = [];
    for (const d of this.docs) {
      const dl = this.docLen.get(d.id) || 0;
      const tfs = this.tf.get(d.id) || new Map();
      let score = 0;
      for (const term of qTokens) {
        const f = tfs.get(term) || 0;
        if (!f) continue;
        const df = this.df.get(term) || 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const denom = f + this.k1 * (1 - this.b + (this.b * dl) / (this.avgdl || 1));
        score += idf * ((f * (this.k1 + 1)) / denom);
      }
      if (score > 0) scored.push({ id: d.id, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }
}
