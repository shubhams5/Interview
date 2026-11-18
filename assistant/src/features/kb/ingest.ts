/**
 * File / Markdown / JSON(L) / GitHub text ingestion.
 * Never executes imported scripts. Binary rejected. Licence gating for GitHub.
 */

import { makeId, validateRecord } from "./normalize";
import { KB_FORMAT_VERSION, type ImportReport, type KbRecord, type KbSource } from "./types";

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

/** Parse ## / ### Question headings with following paragraphs as answers. */
export function parseMarkdownQa(
  markdown: string,
  opts: { topic?: string; source?: Partial<KbSource> } = {}
): KbRecord[] {
  const topic = opts.topic || "Imported";
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const records: KbRecord[] = [];
  let currentQ: string | null = null;
  let buf: string[] = [];
  let codeBuf: string[] | null = null;
  let codes: Array<{ language?: string; code: string }> = [];

  const flush = () => {
    if (!currentQ) return;
    const answer = buf.join("\n").trim();
    if (!answer) {
      currentQ = null;
      buf = [];
      codes = [];
      return;
    }
    const id = makeId(topic, currentQ);
    records.push({
      id,
      question: currentQ,
      answer,
      topic,
      subtopics: [],
      difficulty: "intermediate",
      tags: [],
      aliases: [],
      codeExamples: codes.length ? codes : undefined,
      version: KB_FORMAT_VERSION,
      status: opts.source?.licenseVerified === false ? "needs_licence_review" : "active",
      source: baseSource({ title: currentQ, ...opts.source }),
    });
    currentQ = null;
    buf = [];
    codes = [];
  };

  for (const line of lines) {
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      flush();
      currentQ = h[2].trim();
      continue;
    }
    if (!currentQ) continue;
    const fence = /^```(\w*)\s*$/.exec(line);
    if (fence) {
      if (codeBuf == null) {
        codeBuf = [];
        (codeBuf as unknown as { lang?: string }).lang = fence[1] || undefined;
      } else {
        codes.push({
          language: (codeBuf as unknown as { lang?: string }).lang,
          code: codeBuf.join("\n"),
        });
        codeBuf = null;
      }
      continue;
    }
    if (codeBuf) {
      codeBuf.push(line);
      continue;
    }
    buf.push(line);
  }
  flush();
  return records;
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
  // JSONL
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
  // Q: ... / A: ... blocks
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
  const report: ImportReport = {
    ok: false,
    added: 0,
    updated: 0,
    skippedDuplicate: 0,
    skippedMalformed: 0,
    needsLicenceReview: 0,
    errors: [],
    preview: [],
  };
  if (!isAllowedImportPath(file.name)) {
    report.errors.push(`Unsupported file type: ${file.name}`);
    return report;
  }
  const text = await file.text();
  const source = { file: file.name, title: file.name };
  let parsed: KbRecord[] = [];
  try {
    if (/\.jsonl$/i.test(file.name)) parsed = parseJsonPayload(text, source);
    else if (/\.json$/i.test(file.name)) parsed = parseJsonPayload(text, source);
    else if (/\.(md|markdown)$/i.test(file.name))
      parsed = parseMarkdownQa(text, { topic, source });
    else parsed = parsePlainTextQa(text, { topic, source });
  } catch (err) {
    report.errors.push(err instanceof Error ? err.message : String(err));
    return report;
  }
  if (!parsed.length) {
    report.errors.push("No Q&A records extracted");
    return report;
  }
  report.preview = parsed.slice(0, 20);
  report.added = parsed.length;
  report.ok = true;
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

export async function fetchGithubFiles(
  plan: GithubImportPlan,
  selectedPaths: string[],
  approvedDespiteLicence: boolean
): Promise<KbRecord[]> {
  if (plan.requiresApproval && !approvedDespiteLicence) {
    throw new Error(plan.detail);
  }
  const out: KbRecord[] = [];
  const pick = plan.files.filter((f) => selectedPaths.includes(f.path));
  for (const f of pick) {
    const res = await fetch(f.downloadUrl);
    if (!res.ok) continue;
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
    if (/\.jsonl?$/i.test(f.path)) parsed = parseJsonPayload(text, source);
    else if (/\.(md|markdown)$/i.test(f.path))
      parsed = parseMarkdownQa(text, { topic, source });
    else parsed = parsePlainTextQa(text, { topic, source });
    for (const r of parsed) {
      if (plan.requiresApproval) r.status = "needs_licence_review";
      out.push(r);
    }
  }
  return out;
}
