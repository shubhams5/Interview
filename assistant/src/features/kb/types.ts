/** Canonical KB record (JSONL v3). Compatible with legacy KbItem via adapters. */

export const KB_FORMAT_VERSION = 3 as const;

export type KbDifficulty = "basic" | "intermediate" | "advanced" | string;
export type KbStatus = "active" | "disabled" | "draft" | "needs_licence_review";

export interface KbSource {
  repository?: string;
  url?: string;
  file?: string;
  license?: string;
  licenseVerified?: boolean;
  importedAt?: string;
  title?: string;
}

export interface KbCodeExample {
  language?: string;
  code: string;
  caption?: string;
}

export interface KbFollowUp {
  question: string;
  answer: string;
}

export interface KbRecord {
  id: string;
  question: string;
  answer: string;
  shortAnswer?: string;
  topic: string;
  /** Stable topic key for matching (javascript === JavaScript). */
  topicKey?: string;
  subtopics?: string[];
  /** Legacy category kept for UI */
  category?: string;
  difficulty?: KbDifficulty;
  tags?: string[];
  aliases?: string[];
  codeExamples?: KbCodeExample[];
  /** Legacy single code field mirrored into codeExamples on migrate */
  code?: string;
  followUps?: KbFollowUp[];
  references?: Array<string | Record<string, unknown>>;
  source?: KbSource;
  /** All known sources after merges / multi-import. */
  sources?: KbSource[];
  /** bundled | imported | user */
  origin?: "bundled" | "imported" | "user";
  version: number;
  status: KbStatus;
  companies?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface FileExtractDiag {
  file: string;
  totalLines: number;
  headingsDetected: number;
  candidates: number;
  parsed: number;
  rejected: Array<{ reason: string; question?: string }>;
  warnings: string[];
  unsupportedPatterns: string[];
  skippedContent: number;
}

export interface ImportActivity {
  at: string;
  label: string;
  added: number;
  skippedDuplicate: number;
  skippedMalformed: number;
}

export interface ImportDuplicateInfo {
  kind: "exact" | "near";
  incomingQuestion: string;
  existingId: string;
  existingQuestion: string;
  existingSource?: string;
  reason: string;
}

export interface ImportReport {
  ok: boolean;
  added: number;
  updated: number;
  skippedDuplicate: number;
  skippedMalformed: number;
  needsLicenceReview: number;
  nearDuplicates?: number;
  errors: string[];
  /** Full extracted set for preview / confirm (not truncated). */
  preview: KbRecord[];
  duplicates?: ImportDuplicateInfo[];
  filesProcessed?: number;
  questionsDiscovered?: number;
  validRecords?: number;
  skippedContent?: number;
  warnings?: string[];
  diagnostics?: FileExtractDiag[];
  persisted?: boolean;
  lastSaveAt?: string | null;
}
