/**
 * File / Markdown / JSON(L) / GitHub text ingestion.
 * Never executes imported scripts. Binary rejected. Licence gating for GitHub.
 */

import {
  isCodingExercisePath,
  parseCodingExerciseMarkdown,
  parseMarkdownQaDetailed,
} from "./markdownQa";
import { makeId, validateRecord } from "./normalize";
import {
  KB_FORMAT_VERSION,
  type FileExtractDiag,
  type ImportReport,
  type KbRecord,
  type KbSource,
} from "./types";

export { parseMarkdownQa, parseMarkdownQaDetailed, parseCodingExerciseMarkdown } from "./markdownQa";

const TEXT_EXT = /\.(md|markdown|txt|json|jsonl)$/i;

export function isAllowedImportPath(name: string): boolean {
  return TEXT_EXT.test(name);
}

function baseSource(partial?: Partial<KbSource>): KbSource {
  return {
    importedAt: new Date().toISOString(),
    licenseVerified: false,
    ...partial,
  };
}

function emptyReport(): ImportReport {
  return {
    ok: false,
    added: 0,
    updated: 0,
    skippedDuplicate: 0,
    skippedMalformed: 0,
    needsLicenceReview: 0,
    errors: [],
    preview: [],
    filesProcessed: 0,
    questionsDiscovered: 0,
    validRecords: 0,
    skippedContent: 0,
    warnings: [],
    diagnostics: [],
  };
}

function parseMarkdownFile(
  text: string,
  opts: { topic?: string; source?: Partial<KbSource>; filePath?: string }
): { records: KbRecord[]; diag: FileExtractDiag } {
  const path = opts.filePath || opts.source?.file || "file.md";
  if (isCodingExercisePath(path) && !/javascript\.md$/i.test(path)) {
    return parseCodingExerciseMarkdown(text, { ...opts, filePath: path });
  }
  return parseMarkdownQaDetailed(text, { ...opts, filePath: path });
}

export function parseJsonPayload(text: string, source?: Partial<KbSource>): KbRecord[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    const arr = JSON.parse(trimmed) as unknown[];
    return arr
      .map((row) => {
        if (row && typeof row === "object" && "question" in row) {
          const o = row as Record<string, unknown>;
          const topic = String(o.topic || "Imported");
          const question = String(o.question || "");
          const answer = String(o.answer || "");
          const id = String(o.id || makeId(topic, question));
          const v = validateRecord({
            ...o,
            id,
            topic,
            question,
            answer,
            version: KB_FORMAT_VERSION,
            status: "active",
            source: baseSource(source),
          });
          return v.ok ? v.record : null;
        }
        return null;
      })
      .filter((r): r is KbRecord => Boolean(r));
  }
  const out: KbRecord[] = [];
  for (const line of trimmed.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    try {
      const v = validateRecord({
        ...JSON.parse(t),
        version: KB_FORMAT_VERSION,
        source: baseSource(source),
      });
      if (v.ok) out.push(v.record);
    } catch {
      /* skip */
    }
  }
  return out;
}

export function parsePlainTextQa(
  text: string,
  opts: { topic?: string; source?: Partial<KbSource> } = {}
): KbRecord[] {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n(?=Q:)/i);
  const topic = opts.topic || "Imported";
  const out: KbRecord[] = [];
  for (const b of blocks) {
    const qm = /Q:\s*([\s\S]*?)(?:\nA:|$)/i.exec(b);
    const am = /A:\s*([\s\S]*)$/i.exec(b);
    if (!qm || !am) continue;
    const question = qm[1].trim();
    const answer = am[1].trim();
    if (!question || !answer) continue;
    out.push({
      id: makeId(topic, question),
      question,
      answer,
      topic,
      version: KB_FORMAT_VERSION,
      status: "active",
      tags: [],
      aliases: [],
      source: baseSource(opts.source),
    });
  }
  return out;
}

export async function ingestLocalFile(file: File, topic?: string): Promise<ImportReport> {
  const report = emptyReport();
  report.filesProcessed = 1;
  if (!isAllowedImportPath(file.name)) {
    report.errors.push(`Unsupported file type: ${file.name}`);
    return report;
  }
  const text = await file.text();
  const source = { file: file.name, title: file.name };
  let parsed: KbRecord[] = [];
  try {
    if (/\.jsonl?$/i.test(file.name)) {
      parsed = parseJsonPayload(text, source);
      report.diagnostics = [
        {
          file: file.name,
          totalLines: text.split(/\r?\n/).length,
          headingsDetected: 0,
          candidates: parsed.length,
          parsed: parsed.length,
          rejected: [],
          warnings: [],
          unsupportedPatterns: [],
          skippedContent: 0,
        },
      ];
    } else if (/\.(md|markdown)$/i.test(file.name)) {
      const { records, diag } = parseMarkdownFile(text, {
        topic,
        source,
        filePath: file.name,
      });
      parsed = records;
      report.diagnostics = [diag];
      report.warnings = [...diag.warnings];
      report.questionsDiscovered = diag.headingsDetected;
      report.skippedContent = diag.skippedContent + diag.rejected.length;
      report.skippedMalformed = diag.rejected.length;
      if (diag.warnings.some((w) => /suspiciously low/i.test(w))) {
        report.ok = false;
        report.errors.push(diag.warnings.find((w) => /suspiciously low/i.test(w))!);
      }
    } else {
      parsed = parsePlainTextQa(text, { topic, source });
    }
  } catch (err) {
    report.errors.push(err instanceof Error ? err.message : String(err));
    return report;
  }

  report.validRecords = parsed.length;
  report.preview = parsed;
  report.added = parsed.length;
  report.questionsDiscovered = report.questionsDiscovered ?? parsed.length;

  if (!parsed.length) {
    report.errors.push("No Q&A records extracted");
    report.ok = false;
    return report;
  }

  if (report.errors.length === 0) report.ok = true;
  else if (parsed.length > 0 && !report.errors.some((e) => /suspiciously low/i.test(e))) {
    report.ok = true;
  }
  return report;
}

export interface GithubImportPlan {
  owner: string;
  repo: string;
  branch: string;
  license: string | null;
  licenseVerified: boolean;
  requiresApproval: boolean;
  files: Array<{ path: string; downloadUrl: string }>;
  detail: string;
}

/** Resolve repo metadata + licence. Does not download content until approved. */
export async function planGithubImport(repoUrl: string): Promise<GithubImportPlan> {
  const m = /github\.com[/:]([^/]+)\/([^/#?]+)/i.exec(repoUrl);
  if (!m) throw new Error("Not a GitHub repository URL");
  const owner = m[1];
  const repo = m[2].replace(/\.git$/, "");
  const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!repoRes.ok) throw new Error(`GitHub repo ${repoRes.status}`);
  const repoJson = (await repoRes.json()) as {
    default_branch?: string;
    license?: { spdx_id?: string; name?: string } | null;
  };
  const branch = repoJson.default_branch || "main";
  const license =
    repoJson.license?.spdx_id && repoJson.license.spdx_id !== "NOASSERTION"
      ? repoJson.license.spdx_id
      : repoJson.license?.name || null;
  const permissive = new Set([
    "MIT",
    "Apache-2.0",
    "BSD-2-Clause",
    "BSD-3-Clause",
    "ISC",
    "CC0-1.0",
    "Unlicense",
  ]);
  const licenseVerified = Boolean(license && permissive.has(license));
  const requiresApproval = !licenseVerified;

  const treeRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
    { headers: { Accept: "application/vnd.github+json" } }
  );
  if (!treeRes.ok) throw new Error(`GitHub tree ${treeRes.status}`);
  const treeJson = (await treeRes.json()) as {
    tree?: Array<{ path?: string; type?: string }>;
  };
  const files = (treeJson.tree || [])
    .filter((t) => t.type === "blob" && t.path && isAllowedImportPath(t.path))
    .slice(0, 200)
    .map((t) => ({
      path: t.path!,
      downloadUrl: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${t.path}`,
    }));

  return {
    owner,
    repo,
    branch,
    license,
    licenseVerified,
    requiresApproval,
    files,
    detail: licenseVerified
      ? `Licence ${license} OK for local import`
      : `Licence ${license || "unknown/missing"} — explicit approval required before import`,
  };
}

export interface GithubFetchResult {
  records: KbRecord[];
  report: ImportReport;
}

export async function fetchGithubFiles(
  plan: GithubImportPlan,
  selectedPaths: string[],
  approvedDespiteLicence: boolean
): Promise<KbRecord[]> {
  const { records } = await fetchGithubFilesDetailed(
    plan,
    selectedPaths,
    approvedDespiteLicence
  );
  return records;
}

export async function fetchGithubFilesDetailed(
  plan: GithubImportPlan,
  selectedPaths: string[],
  approvedDespiteLicence: boolean
): Promise<GithubFetchResult> {
  if (plan.requiresApproval && !approvedDespiteLicence) {
    throw new Error(plan.detail);
  }
  const report = emptyReport();
  const out: KbRecord[] = [];
  const pick = plan.files.filter((f) => selectedPaths.includes(f.path));
  report.filesProcessed = pick.length;

  for (const f of pick) {
    const res = await fetch(f.downloadUrl);
    if (!res.ok) {
      report.errors.push(`Fetch failed ${f.path}: HTTP ${res.status}`);
      continue;
    }
    const text = await res.text();
    const source = {
      repository: `https://github.com/${plan.owner}/${plan.repo}`,
      url: f.downloadUrl,
      file: f.path,
      license: plan.license || undefined,
      licenseVerified: plan.licenseVerified,
    };
    const topic = `${plan.owner}/${plan.repo}`;
    let parsed: KbRecord[] = [];
    if (/\.jsonl?$/i.test(f.path)) {
      parsed = parseJsonPayload(text, source);
    } else if (/\.(md|markdown)$/i.test(f.path)) {
      const { records, diag } = parseMarkdownFile(text, {
        topic,
        source,
        filePath: f.path,
      });
      parsed = records;
      report.diagnostics!.push(diag);
      report.warnings!.push(...diag.warnings.map((w) => `${f.path}: ${w}`));
      report.questionsDiscovered =
        (report.questionsDiscovered || 0) + diag.headingsDetected;
      report.skippedMalformed += diag.rejected.length;
      report.skippedContent =
        (report.skippedContent || 0) + diag.skippedContent + diag.rejected.length;
    } else {
      parsed = parsePlainTextQa(text, { topic, source });
    }
    for (const r of parsed) {
      if (plan.requiresApproval) r.status = "needs_licence_review";
      out.push(r);
    }
  }

  report.preview = out;
  report.added = out.length;
  report.validRecords = out.length;
  report.ok = out.length > 0 && !report.warnings!.some((w) => /suspiciously low/i.test(w));
  if (!out.length) report.errors.push("No Q&A records extracted from selected files");
  return { records: out, report };
}
