/**
 * Pure single-source-of-truth helpers for Knowledge Base overview counts
 * and browser-vs-backend out-of-sync detection.
 */

export interface BrowserKbSummary {
  total: number;
  active: number;
  disabled: number;
  bundled: number;
  imported: number;
  topicsCount: number;
}

export interface BackendKbSummary {
  total: number;
  active: number;
  disabled: number;
  bundled: number;
  imported: number;
  topics: number;
  fts_docs: number;
  embedding_docs: number;
}

export interface OverviewCounts {
  source: "backend" | "browser";
  sourceLabel: string;
  total: number;
  active: number;
  disabled: number;
  bundled: number;
  imported: number;
  topics: number;
  ftsDocs: number | null;
  embeddingDocs: number | null;
  embeddingsOff: boolean;
  headerSummary: string;
}

export interface KbSyncMismatch {
  browserActive: number;
  browserTotal: number;
  backendActive: number;
  backendTotal: number;
  message: string;
}

export function computeOverviewCounts(
  browser: BrowserKbSummary,
  backend: BackendKbSummary | null
): OverviewCounts {
  if (backend) {
    const headerSummary = `${backend.active.toLocaleString()} active · ${backend.total.toLocaleString()} total · ${backend.topics.toLocaleString()} topics`;
    return {
      source: "backend",
      sourceLabel: "Backend SQLite (used for answers)",
      total: backend.total,
      active: backend.active,
      disabled: backend.disabled,
      bundled: backend.bundled,
      imported: backend.imported,
      topics: backend.topics,
      ftsDocs: backend.fts_docs,
      embeddingDocs: backend.embedding_docs,
      embeddingsOff: backend.embedding_docs === 0,
      headerSummary,
    };
  }
  const headerSummary = `${browser.active.toLocaleString()} active · ${browser.total.toLocaleString()} total · ${browser.topicsCount.toLocaleString()} topics`;
  return {
    source: "browser",
    sourceLabel: "Local browser backup (backend offline)",
    total: browser.total,
    active: browser.active,
    disabled: browser.disabled,
    bundled: browser.bundled,
    imported: browser.imported,
    topics: browser.topicsCount,
    ftsDocs: null,
    embeddingDocs: null,
    embeddingsOff: false,
    headerSummary,
  };
}

export function detectKbSyncMismatch(
  browser: BrowserKbSummary,
  backend: BackendKbSummary | null
): KbSyncMismatch | null {
  if (!backend) return null;
  if (browser.total === backend.total && browser.active === backend.active) {
    return null;
  }
  return {
    browserActive: browser.active,
    browserTotal: browser.total,
    backendActive: backend.active,
    backendTotal: backend.total,
    message: `Browser copy has ${browser.active.toLocaleString()} active items, backend has ${backend.active.toLocaleString()}. The assistant uses the backend database for answers.`,
  };
}
