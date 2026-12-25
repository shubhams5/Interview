import { useCallback, useEffect, useMemo, useState } from "react";
import {
  extractTextFromFile,
  personalContext,
} from "../context/store";
import type { ContextDocument } from "../context/types";
import {
  browseKb,
  cleanupTopicsAndExactDuplicates,
  deleteRecord,
  exportJsonl,
  getImportHistory,
  getKbStorageDiagnostics,
  getPersistMeta,
  importJsonlBackup,
  kbStats,
  listSources,
  listTopics,
  loadKbStore,
  markIndexUpdated,
  mergeImportedAndPersist,
  previewCleanupTopicsAndExactDuplicates,
  previewImportDuplicates,
  resetKbFromV2,
  setRecordStatus,
  updateRecord,
} from "./store";
import type { ImportDuplicateInfo, ImportReport, KbRecord } from "./types";
import {
  fetchGithubFilesDetailed,
  ingestLocalFile,
  planGithubImport,
  type GithubImportPlan,
} from "./ingest";
import {
  fetchSidecarHealth,
  sidecarSearch,
  sidecarStatus,
  startSidecar,
  stopSidecar,
  type RagSidecarStatus,
  type SidecarHealth,
} from "../rag/localSidecar";
import {
  browseKnowledgeRecords,
  deleteKnowledgeRecord,
  downloadTextFile,
  exportKnowledgeJsonl,
  fetchKnowledgeStats,
  isPythonKbReady,
  migrateKbToSidecar,
  reconcileSnapshot,
  updateKnowledgeRecord,
  type KnowledgeStatsDto,
  type KbBrowseSource,
  type ReconcileSnapshot,
} from "./kbApi";
import { fingerprintQuestion } from "./normalize";
import {
  computeOverviewCounts,
  detectKbSyncMismatch,
  type KbSyncMismatch,
  type OverviewCounts,
} from "./overviewStats";

export type KbSection = "overview" | "browse" | "import" | "rag" | "personal";

type ImportKind = "github" | "local";

const PAGE_SIZE = 25;

export function KnowledgeBasePage() {
  const [section, setSection] = useState<KbSection>("overview");
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const [pyStats, setPyStats] = useState<KnowledgeStatsDto | null>(null);
  const [pyErr, setPyErr] = useState<string | null>(null);
  const refresh = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    void loadKbStore().then(() => {
      setReady(true);
      refresh();
    });
  }, [refresh]);

  const stats = useMemo(() => kbStats(), [tick, ready]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void (async () => {
      try {
        if (!(await isPythonKbReady())) {
          if (!cancelled) {
            setPyStats(null);
            setPyErr("Python KB not ready");
          }
          return;
        }
        const s = await fetchKnowledgeStats();
        if (!cancelled) {
          setPyStats(s);
          setPyErr(null);
        }
      } catch (e) {
        if (!cancelled) {
          setPyStats(null);
          setPyErr(e instanceof Error ? e.message : String(e));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, tick, stats.total, stats.lastSaveAt]);

  const browserSummary = useMemo(
    () => ({
      total: stats.total,
      active: stats.active,
      disabled: stats.disabled,
      bundled: stats.bundled,
      imported: stats.imported,
      topicsCount: stats.topics.length,
    }),
    [stats]
  );

  const overview = useMemo(
    () => computeOverviewCounts(browserSummary, pyStats),
    [browserSummary, pyStats]
  );

  const mismatch = useMemo(
    () => detectKbSyncMismatch(browserSummary, pyStats),
    [browserSummary, pyStats]
  );

  return (
    <div className="kb-page">
      <div className="kb-page-head">
        <div>
          <p className="label">Knowledge Base</p>
          <p className="hint">
            {ready ? overview.headerSummary : "Loading…"}
          </p>
        </div>
        <nav className="kb-tabs" aria-label="Knowledge Base sections">
          {(
            [
              ["overview", "Overview"],
              ["browse", "Browse Q&A"],
              ["import", "Import"],
              ["rag", "RAG & Indexes"],
              ["personal", "Personal"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={section === id ? "kb-tab active" : "kb-tab"}
              onClick={() => setSection(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      <div className="kb-page-body">
        {!ready && <p className="hint">Loading knowledge base…</p>}
        {ready && section === "overview" && (
          <OverviewSection
            stats={stats}
            pyStats={pyStats}
            pyErr={pyErr}
            overview={overview}
            mismatch={mismatch}
            onGo={setSection}
            onRefresh={refresh}
          />
        )}
        {ready && section === "browse" && (
          <BrowseSection tick={tick} onChanged={refresh} />
        )}
        {ready && section === "import" && (
          <ImportSection onImported={refresh} />
        )}
        {ready && section === "rag" && (
          <RagSection tick={tick} onRebuilt={refresh} />
        )}
        {ready && section === "personal" && <PersonalSection />}
      </div>
    </div>
  );
}

function CopyPathRow({ label, path }: { label: string; path: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="kb-meta-line kb-path-row">
      <span>{label}:</span>
      <code title={path}>{path}</code>
      <button
        type="button"
        className="kb-copy-path-btn"
        aria-label={`Copy ${label.toLowerCase()} path`}
        onClick={() => {
          void navigator.clipboard?.writeText(path).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          }).catch(() => undefined);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function OverviewSection({
  stats,
  pyStats,
  pyErr,
  overview,
  mismatch,
  onGo,
  onRefresh,
}: {
  stats: ReturnType<typeof kbStats>;
  pyStats: KnowledgeStatsDto | null;
  pyErr: string | null;
  overview: OverviewCounts;
  mismatch: KbSyncMismatch | null;
  onGo: (s: KbSection) => void;
  onRefresh: () => void;
}) {
  const history = getImportHistory();
  const meta = getPersistMeta();
  const diag = getKbStorageDiagnostics();
  const [cleanupMsg, setCleanupMsg] = useState("");
  const [syncMsg, setSyncMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const onSync = () => {
    setBusy(true);
    setSyncMsg("Syncing…");
    void (async () => {
      try {
        const pushRep = await migrateKbToSidecar(false);
        const exported = await exportKnowledgeJsonl();
        const pullRep = await importJsonlBackup(exported);
        setSyncMsg(
          `Synced: +${pushRep.added} to backend, +${pullRep.added} to browser copy.`
        );
        onRefresh();
      } catch (e) {
        setSyncMsg(`Sync failed: ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        setBusy(false);
      }
    })();
  };

  const onExport = () => {
    const blob = new Blob([exportJsonl()], { type: "application/x-ndjson" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kb-export-${new Date().toISOString().slice(0, 10)}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onRestore = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".jsonl,.json,.txt";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      void (async () => {
        setBusy(true);
        try {
          const text = await file.text();
          if (
            !window.confirm(
              "Merge backup into current KB? Existing records kept; exact duplicates skip."
            )
          )
            return;
          const rep = await importJsonlBackup(text);
          setCleanupMsg(
            `Restore: +${rep.added} · upd ${rep.updated} · dup ${rep.skippedDuplicate} · persisted=${rep.persisted}`
          );
          onRefresh();
        } catch (e) {
          setCleanupMsg(e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      })();
    };
    input.click();
  };

  const onCleanup = () => {
    const dry = previewCleanupTopicsAndExactDuplicates();
    const preview = dry.sample
      .map((g) => `keep ${g.keptId} · drop ${g.removedIds.length} · ${g.question.slice(0, 50)}`)
      .join("\n");
    if (
      !window.confirm(
        `DRY-RUN\nTopics to rename: ${dry.topicNormalized}\nExact groups: ${dry.exactGroups}\nRecords removed on merge: ${dry.recordsToRemove}\n\n${preview || "(nothing to merge)"}\n\nApply cleanup? Near-duplicates stay.`
      )
    )
      return;
    setBusy(true);
    void cleanupTopicsAndExactDuplicates()
      .then((r) => {
        setCleanupMsg(
          `Topics fixed ${r.topicNormalized} · exact merges ${r.merged}`
        );
        markIndexUpdated();
        onRefresh();
      })
      .finally(() => setBusy(false));
  };

  return (
    <div className="kb-section">
      {(diag.error || stats.initError) && (
        <p className="error">
          Persistence error: {diag.error || stats.initError}
        </p>
      )}
      {mismatch && (
        <div className="kb-sync-banner" role="status">
          <p className="kb-sync-text">{mismatch.message}</p>
          <button type="button" className="primary" disabled={busy} onClick={onSync}>
            {busy ? "Syncing…" : "Sync"}
          </button>
        </div>
      )}
      {syncMsg && (
        <p className="hint" role="status">
          {syncMsg}
        </p>
      )}
      {!pyStats && pyErr && (
        <p className="hint">
          Backend offline ({pyErr}). Showing counts from the local browser backup.
        </p>
      )}
      <div className="kb-stat-grid">
        <StatCard
          label="Total"
          value={overview.total.toLocaleString()}
          sub={overview.sourceLabel}
        />
        <StatCard label="Active" value={overview.active.toLocaleString()} />
        <StatCard label="Disabled" value={overview.disabled.toLocaleString()} />
        <StatCard label="Bundled" value={overview.bundled.toLocaleString()} />
        <StatCard label="Imported" value={overview.imported.toLocaleString()} />
        <div className="kb-stat-card">
          <span className="kb-stat-value">{overview.topics.toLocaleString()}</span>
          <span className="kb-stat-label">Topics</span>
          {overview.ftsDocs != null && overview.embeddingDocs != null && (
            <span className="kb-stat-sub">
              <abbr title="FTS (Full-Text Search): keyword index used for fast lexical matching">
                FTS
              </abbr>{" "}
              {overview.ftsDocs.toLocaleString()} ·{" "}
              <abbr title="Emb (Embeddings): semantic vector index for meaning-based matching">
                Emb
              </abbr>{" "}
              {overview.embeddingDocs.toLocaleString()}
            </span>
          )}
        </div>
      </div>
      {overview.source === "backend" && overview.embeddingsOff && (
        <div className="kb-embed-callout" role="note">
          <strong>Semantic embeddings are off</strong> (Emb 0). Turning them on helps match paraphrased questions that do not share exact keywords with your saved Q&amp;A. Enable them under{" "}
          <strong>Settings → AI &amp; Retrieval → Embeddings</strong> (BGE-small, ~130MB download).
        </div>
      )}

      <div className="settings-section">
        <p className="label">Quick actions</p>
        <div className="settings-row">
          <button type="button" onClick={() => onGo("browse")}>
            Browse Q&A
          </button>
          <button type="button" onClick={() => onGo("import")}>
            Import
          </button>
          <button type="button" onClick={() => onGo("rag")}>
            RAG & Indexes
          </button>
          <button type="button" onClick={() => onGo("personal")}>
            Personal
          </button>
          <button type="button" onClick={() => onRefresh()}>
            Refresh
          </button>
        </div>
      </div>

      <div className="settings-section">
        <p className="label">Backup · Migrate · Cleanup</p>
        <p className="hint">
          Browser IndexedDB and Tauri app-data are separate. Export and restore JSONL to
          move imports between them.
        </p>
        <div className="settings-row">
          <button type="button" onClick={onExport} disabled={busy}>
            Export KB (.jsonl)
          </button>
          <button type="button" onClick={onRestore} disabled={busy}>
            Restore backup
          </button>
          <button type="button" onClick={onCleanup} disabled={busy}>
            Normalize topics & merge dups
          </button>
        </div>
        {cleanupMsg && <p className="hint">{cleanupMsg}</p>}
      </div>

      <details className="kb-details-box">
        <summary>
          Local backup store · {stats.total} records ({stats.exactDuplicateGroups} dup groups)
        </summary>
        <div className="kb-stat-grid">
          <StatCard
            label="Runtime"
            value={diag.runtime}
            sub={diag.initialized ? "Ready" : "Initializing…"}
          />
          <StatCard
            label="Storage"
            value={diag.backend}
            sub={diag.backend === "indexeddb" ? "IndexedDB" : "App data JSON"}
          />
          <StatCard label="Active" value={stats.active} sub={`${stats.disabled} disabled`} />
          <StatCard
            label="Bundled / Imported"
            value={`${stats.bundled} / ${stats.imported}`}
          />
          <StatCard
            label="Topics / Sources"
            value={`${stats.topicCount} / ${stats.sourceCount}`}
          />
          <StatCard
            label="Last saved"
            value={
              stats.lastSaveAt
                ? new Date(stats.lastSaveAt).toLocaleDateString()
                : meta
                  ? "Seeded"
                  : "Never"
            }
            sub={
              stats.lastSaveAt
                ? new Date(stats.lastSaveAt).toLocaleTimeString()
                : undefined
            }
          />
        </div>
        {diag.note && (
          <p className="hint" style={{ marginTop: 8, marginBottom: 0 }}>
            {diag.note}
          </p>
        )}
      </details>

      <details className="kb-details-box">
        <summary>
          Topics ({stats.topics.length}) & Import history ({history.length})
        </summary>
        {history.length === 0 ? (
          <p className="hint">No imports yet.</p>
        ) : (
          <ul className="setup-list">
            {history.slice(0, 8).map((h, i) => (
              <li key={`${h.at}-${i}`}>
                {new Date(h.at).toLocaleString()} — {h.label} · dup{" "}
                {h.skippedDuplicate} · bad {h.skippedMalformed}
              </li>
            ))}
          </ul>
        )}
        {stats.topics.length > 0 && (
          <ul className="setup-list">
            {stats.topics.slice(0, 24).map(([t, n]) => (
              <li key={t}>
                {t}: {n}
              </li>
            ))}
          </ul>
        )}
      </details>

      <details className="kb-details-box">
        <summary>Advanced paths</summary>
        <div className="kb-meta-box">
          {pyStats?.db_path && (
            <CopyPathRow label="Database" path={pyStats.db_path} />
          )}
          {diag.storePath && (
            <CopyPathRow label={`Backup (${diag.backend})`} path={diag.storePath} />
          )}
          {!pyStats?.db_path && !diag.storePath && (
            <p className="hint" style={{ margin: 0 }}>
              No local file paths reported in this runtime.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <div className="kb-stat-card">
      <span className="kb-stat-value">{value}</span>
      <span className="kb-stat-label">{label}</span>
      {sub && (
        <span className="kb-stat-sub" title={sub}>
          {sub}
        </span>
      )}
    </div>
  );
}

function BrowseSection({
  tick,
  onChanged,
}: {
  tick: number;
  onChanged: () => void;
}) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [source, setSource] = useState("");
  const [status, setStatus] = useState<
    "all" | "active" | "disabled" | "draft" | "needs_licence_review"
  >("all");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editQ, setEditQ] = useState("");
  const [editA, setEditA] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [records, setRecords] = useState<KbRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [browseSource, setBrowseSource] = useState<KbBrowseSource>("local");
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const topics = useMemo(() => listTopics(), [tick]);
  const sources = useMemo(() => listSources(), [tick]);

  useEffect(() => {
    setPage(0);
  }, [query, topic, difficulty, source, status]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoadErr(null);
      try {
        if (await isPythonKbReady()) {
          const res = await browseKnowledgeRecords({
            query,
            topic: topic || undefined,
            difficulty: difficulty || undefined,
            source: source || undefined,
            status,
            limit: PAGE_SIZE,
            offset: page * PAGE_SIZE,
          });
          if (cancelled) return;
          setRecords(res.records);
          setTotal(res.total);
          setBrowseSource("python");
          return;
        }
      } catch (e) {
        if (!cancelled) {
          setLoadErr(e instanceof Error ? e.message : String(e));
        }
      }
      if (cancelled) return;
      const local = browseKb({
        query,
        topic: topic || undefined,
        difficulty: difficulty || undefined,
        source: source || undefined,
        status,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setRecords(local.records);
      setTotal(local.total);
      setBrowseSource("local");
    })();
    return () => {
      cancelled = true;
    };
  }, [query, topic, difficulty, source, status, page, tick]);

  const selected = useMemo(
    () => records.find((r) => r.id === selectedId) || null,
    [records, selectedId]
  );

  useEffect(() => {
    if (selected) {
      setEditQ(selected.question);
      setEditA(selected.answer);
    }
  }, [selected]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const runMutate = async (fn: () => Promise<void>, okMsg: string) => {
    setBusy(true);
    try {
      await fn();
      setMsg(okMsg);
      onChanged();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="kb-section">
      <p className="hint">
        Browse source:{" "}
        {browseSource === "python"
          ? "Python SQLite (canonical)"
          : "local backup (Python not ready)"}
        {loadErr ? ` · python err: ${loadErr}` : ""}
      </p>
      <div className="kb-filters">
        <label className="field-stack">
          Search
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search question, answer, topic, tags…"
          />
        </label>
        <div className="kb-filter-grid">
          <label className="field-stack">
            Topic
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">All</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="field-stack">
            Difficulty
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option value="">All</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </label>
          <label className="field-stack">
            Source
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">All</option>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="field-stack">
            Status
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as typeof status)
              }
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
              <option value="draft">Draft</option>
              <option value="needs_licence_review">Needs licence review</option>
            </select>
          </label>
        </div>
      </div>

      <p className="hint">
        {total} match{total === 1 ? "" : "es"} · page {page + 1}/{pageCount}
      </p>

      <div className="kb-browse-layout">
        <div className="kb-table-wrap">
          {records.length === 0 ? (
            <p className="hint">No records match filters.</p>
          ) : (
            <table className="kb-table">
              <thead>
                <tr>
                  <th style={{ width: "22%" }}>Topic</th>
                  <th style={{ width: "48%" }}>Question</th>
                  <th style={{ width: "14%" }}>Diff</th>
                  <th style={{ width: "16%" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr
                    key={r.id}
                    className={selectedId === r.id ? "selected" : ""}
                    onClick={() => setSelectedId(r.id)}
                  >
                    <td>{r.topic}</td>
                    <td>
                      <div className="kb-question-clamp" title={r.question}>
                        {r.question}
                      </div>
                    </td>
                    <td>{r.difficulty || "—"}</td>
                    <td>{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="settings-row" style={{ marginTop: 8 }}>
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page + 1 >= pageCount}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>

        <div className="kb-detail">
          {!selected ? (
            <p className="hint">Select a record for details.</p>
          ) : (
            <>
              <p className="label">Detail</p>
              <p className="hint">
                id {selected.id}
                {selected.source?.license
                  ? ` · licence ${selected.source.license}`
                  : ""}
                {selected.source?.repository || selected.source?.title
                  ? ` · ${selected.source.repository || selected.source.title}`
                  : ""}
              </p>
              <label className="field-stack" style={{ marginBottom: 8 }}>
                Question
                <textarea
                  className="draft-input"
                  rows={2}
                  value={editQ}
                  onChange={(e) => setEditQ(e.target.value)}
                />
              </label>
              <label className="field-stack" style={{ marginBottom: 8 }}>
                Answer
                <textarea
                  className="draft-input"
                  rows={6}
                  value={editA}
                  onChange={(e) => setEditA(e.target.value)}
                />
              </label>
              {(selected.tags?.length || 0) > 0 && (
                <p className="hint">Tags: {selected.tags!.join(", ")}</p>
              )}
              {(selected.aliases?.length || 0) > 0 && (
                <p className="hint">Aliases: {selected.aliases!.join(", ")}</p>
              )}
              {(selected.followUps?.length || 0) > 0 && (
                <div>
                  <p className="label">Follow-ups</p>
                  <ul className="setup-list">
                    {selected.followUps!.map((f, i) => (
                      <li key={i}>
                        Q: {f.question.slice(0, 80)}
                        <br />
                        A: {f.answer.slice(0, 120)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {(selected.codeExamples?.length || 0) > 0 && (
                <div>
                  <p className="label">Code examples</p>
                  {selected.codeExamples!.map((c, i) => (
                    <pre key={i} className="kb-code">
                      {c.caption ? `// ${c.caption}\n` : ""}
                      {c.code.slice(0, 800)}
                    </pre>
                  ))}
                </div>
              )}
              <div className="settings-row">
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void runMutate(async () => {
                      if (browseSource === "python") {
                        await updateKnowledgeRecord(selected.id, {
                          question: editQ,
                          answer: editA,
                        });
                      } else {
                        updateRecord(selected.id, {
                          question: editQ,
                          answer: editA,
                        });
                      }
                    }, "Saved.")
                  }
                >
                  Save edits
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const next =
                      selected.status === "active" ? "disabled" : "active";
                    void runMutate(async () => {
                      if (browseSource === "python") {
                        await updateKnowledgeRecord(selected.id, {
                          status: next,
                        });
                      } else {
                        setRecordStatus(selected.id, next);
                      }
                    }, `Status → ${next}`);
                  }}
                >
                  {selected.status === "active" ? "Disable" : "Enable"}
                </button>
                <button
                  type="button"
                  className="danger-btn"
                  disabled={busy}
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Delete record?\n${selected.question.slice(0, 120)}`
                      )
                    )
                      return;
                    void runMutate(async () => {
                      if (browseSource === "python") {
                        await deleteKnowledgeRecord(selected.id);
                      } else {
                        deleteRecord(selected.id);
                      }
                      setSelectedId(null);
                    }, "Deleted.");
                  }}
                >
                  Delete
                </button>
              </div>
              {msg && <p className="hint">{msg}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const PREVIEW_PAGE = 20;

function ImportSection({ onImported }: { onImported: () => void }) {
  const [kind, setKind] = useState<ImportKind>("local");
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [ghUrl, setGhUrl] = useState("");
  const [ghPlan, setGhPlan] = useState<GithubImportPlan | null>(null);
  const [ghSelected, setGhSelected] = useState<string[]>([]);
  const [ghApprove, setGhApprove] = useState(false);
  const [preview, setPreview] = useState<KbRecord[] | null>(null);
  const [extractReport, setExtractReport] = useState<ImportReport | null>(null);
  const [dupPreview, setDupPreview] = useState<ImportDuplicateInfo[]>([]);
  const [previewQuery, setPreviewQuery] = useState("");
  const [previewPage, setPreviewPage] = useState(0);
  const [result, setResult] = useState<string | null>(null);

  const resetFlow = () => {
    setStep(1);
    setGhPlan(null);
    setGhSelected([]);
    setGhApprove(false);
    setPreview(null);
    setExtractReport(null);
    setDupPreview([]);
    setPreviewQuery("");
    setPreviewPage(0);
    setResult(null);
    setMsg("");
    setErr("");
  };

  const applyPreview = (records: KbRecord[], report: ImportReport) => {
    setExtractReport(report);
    setPreview(records);
    setDupPreview(previewImportDuplicates(records));
    setPreviewPage(0);
  };

  const filteredPreview = useMemo(() => {
    if (!preview) return [];
    const q = previewQuery.trim().toLowerCase();
    if (!q) return preview;
    return preview.filter(
      (r) =>
        r.question.toLowerCase().includes(q) ||
        r.answer.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q)
    );
  }, [preview, previewQuery]);

  const previewPageCount = Math.max(1, Math.ceil(filteredPreview.length / PREVIEW_PAGE));
  const previewSlice = filteredPreview.slice(
    previewPage * PREVIEW_PAGE,
    previewPage * PREVIEW_PAGE + PREVIEW_PAGE
  );

  const dupInPreview = useMemo(() => {
    if (!preview?.length) return 0;
    const seen = new Set<string>();
    let dups = 0;
    for (const r of preview) {
      const fp = fingerprintQuestion(r.question);
      if (seen.has(fp)) dups += 1;
      else seen.add(fp);
    }
    return dups;
  }, [preview]);

  const onPickLocal = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".md,.markdown,.txt,.json,.jsonl";
    input.multiple = true;
    input.onchange = async () => {
      const files = input.files ? [...input.files] : [];
      if (!files.length) return;
      setBusy(true);
      setErr("");
      setResult(null);
      try {
        const all: KbRecord[] = [];
        const notes: string[] = [];
        const merged: ImportReport = {
          ok: true,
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
        for (const file of files) {
          const report = await ingestLocalFile(file);
          merged.filesProcessed = (merged.filesProcessed || 0) + 1;
          merged.questionsDiscovered =
            (merged.questionsDiscovered || 0) + (report.questionsDiscovered || 0);
          merged.skippedMalformed += report.skippedMalformed;
          merged.skippedContent =
            (merged.skippedContent || 0) + (report.skippedContent || 0);
          merged.warnings!.push(...(report.warnings || []));
          merged.diagnostics!.push(...(report.diagnostics || []));
          merged.errors.push(...report.errors);
          if (!report.ok && report.preview.length === 0) {
            notes.push(`${file.name}: ${report.errors.join("; ") || "failed"}`);
            continue;
          }
          all.push(...report.preview);
          const diag = report.diagnostics?.[0];
          notes.push(
            `${file.name}: ${report.preview.length} valid` +
              (diag
                ? ` · ${diag.totalLines} lines · ${diag.headingsDetected} headings · ${diag.rejected.length} rejected`
                : "") +
              (report.warnings?.length ? ` · warn: ${report.warnings[0]}` : "")
          );
        }
        merged.preview = all;
        merged.validRecords = all.length;
        merged.added = all.length;
        merged.ok = all.length > 0;
        if (!all.length) {
          setExtractReport(merged);
          setErr(notes.join(" · ") || "No records extracted");
          setStep(2);
          return;
        }
        applyPreview(all, merged);
        setMsg(notes.join(" · "));
        if (merged.warnings?.some((w) => /suspiciously low/i.test(w))) {
          setErr(merged.warnings.find((w) => /suspiciously low/i.test(w)) || "");
        }
        setStep(6);
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    };
    input.click();
  };

  const onInspectGithub = async () => {
    setBusy(true);
    setErr("");
    setResult(null);
    try {
      const plan = await planGithubImport(ghUrl);
      setGhPlan(plan);
      setGhSelected(plan.files.slice(0, 10).map((f) => f.path));
      setGhApprove(false);
      setMsg(plan.detail);
      setStep(3);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const onFetchGithub = async () => {
    if (!ghPlan) return;
    setBusy(true);
    setErr("");
    try {
      const { records, report } = await fetchGithubFilesDetailed(
        ghPlan,
        ghSelected,
        ghApprove
      );
      applyPreview(records, report);
      setMsg(
        `Fetched ${records.length} records from ${report.filesProcessed} file(s) — review before merge`
      );
      if (report.warnings?.some((w) => /suspiciously low/i.test(w))) {
        setErr(report.warnings.find((w) => /suspiciously low/i.test(w)) || "");
      }
      setStep(6);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const onConfirm = () => {
    if (!preview?.length) return;
    setBusy(true);
    setErr("");
    void (async () => {
      try {
        const headings = extractReport?.questionsDiscovered ?? preview.length;
        const parsed = preview.length;
        if (headings >= 50 && parsed <= 5) {
          setErr(
            `Parser found ~${headings} headings but only ${parsed} records — import blocked as incomplete. Fix file or extraction first.`
          );
          setBusy(false);
          return;
        }
        const rep = await mergeImportedAndPersist(preview, false);
        if (!rep.persisted) {
          setErr(
            `Persistence failed — ${rep.errors.join("; ") || "records not committed"}. Existing durable KB unchanged.`
          );
        }
        setPreview(null);
        setExtractReport(null);
        setDupPreview([]);
        const near = rep.nearDuplicates || 0;
        setResult(
          `Imported: +${rep.added} · updated ${rep.updated} · exact-dup ${rep.skippedDuplicate}` +
            (near ? ` · near-dup flagged ${near}` : "") +
            ` · bad ${rep.skippedMalformed}` +
            (rep.needsLicenceReview
              ? ` · licence review ${rep.needsLicenceReview}`
              : "") +
            ` · persisted=${Boolean(rep.persisted)}`
        );
        setMsg("");
        setStep(9);
        onImported();
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    })();
  };

  return (
    <div className="kb-section">
      <p className="hint">
        Step {step}/9 · Choose source, inspect, review licence, preview, then
        confirm. Restricted content never imports silently.
      </p>

      <div className="settings-section">
        <p className="label">1. Import type</p>
        <div className="settings-row">
          <button
            type="button"
            className={kind === "local" ? "primary" : undefined}
            onClick={() => {
              setKind("local");
              resetFlow();
            }}
          >
            Local file
          </button>
          <button
            type="button"
            className={kind === "github" ? "primary" : undefined}
            onClick={() => {
              setKind("github");
              resetFlow();
            }}
          >
            GitHub
          </button>
        </div>
      </div>

      {kind === "local" && (
        <div className="settings-section">
          <p className="label">2. Select files</p>
          <div className="settings-row">
            <button type="button" disabled={busy} onClick={onPickLocal}>
              {busy ? "Reading…" : "Choose .md / .txt / .json / .jsonl"}
            </button>
          </div>
        </div>
      )}

      {kind === "github" && (
        <>
          <div className="settings-section">
            <p className="label">2. Repository URL</p>
            <label className="settings-row">
              URL
              <input
                value={ghUrl}
                onChange={(e) => setGhUrl(e.target.value)}
                placeholder="https://github.com/org/repo"
              />
            </label>
            <div className="settings-row">
              <button
                type="button"
                disabled={busy || !ghUrl.trim()}
                onClick={() => void onInspectGithub()}
              >
                {busy ? "Inspecting…" : "3. Inspect repository"}
              </button>
            </div>
          </div>

          {ghPlan && (
            <>
              <div className="settings-section">
                <p className="label">3–4. Files</p>
                <p className="hint">
                  {ghPlan.owner}/{ghPlan.repo}@{ghPlan.branch} · licence{" "}
                  {ghPlan.license || "unknown"} · {ghPlan.files.length} text
                  files
                </p>
                <ul className="setup-list kb-file-list">
                  {ghPlan.files.map((f) => (
                    <li key={f.path}>
                      <label>
                        <input
                          type="checkbox"
                          checked={ghSelected.includes(f.path)}
                          onChange={(e) => {
                            setGhSelected((prev) =>
                              e.target.checked
                                ? [...prev, f.path]
                                : prev.filter((p) => p !== f.path)
                            );
                          }}
                        />{" "}
                        {f.path}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="settings-section">
                <p className="label">5. Licence</p>
                {ghPlan.requiresApproval ? (
                  <label className="settings-row">
                    <input
                      type="checkbox"
                      checked={ghApprove}
                      onChange={(e) => setGhApprove(e.target.checked)}
                    />
                    I approve import despite unverified licence (local only)
                  </label>
                ) : (
                  <p className="hint">Licence verified — OK for local import.</p>
                )}
                <div className="settings-row">
                  <button
                    type="button"
                    disabled={
                      busy ||
                      ghSelected.length === 0 ||
                      (ghPlan.requiresApproval && !ghApprove)
                    }
                    onClick={() => void onFetchGithub()}
                  >
                    {busy ? "Fetching…" : "6. Fetch & preview"}
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {preview && preview.length > 0 && (
        <div className="settings-section">
          <p className="label">6–8. Preview & confirm</p>
          <p className="hint">
            Files {extractReport?.filesProcessed ?? "—"} · headings{" "}
            {extractReport?.questionsDiscovered ?? "—"} · valid {preview.length} ·
            in-batch dups {dupInPreview} · rejected{" "}
            {extractReport?.skippedMalformed ?? 0} · skipped content{" "}
            {extractReport?.skippedContent ?? 0}
          </p>
          {extractReport?.diagnostics?.map((d) => (
            <p key={d.file} className="hint">
              {d.file}: {d.totalLines} lines · {d.headingsDetected} headings ·{" "}
              {d.parsed} parsed · {d.rejected.length} rejected
              {d.warnings[0] ? ` · ${d.warnings[0]}` : ""}
            </p>
          ))}
          <p className="hint">
            vs existing KB: exact {dupPreview.filter((d) => d.kind === "exact").length} ·
            near {dupPreview.filter((d) => d.kind === "near").length} · in-batch dups{" "}
            {dupInPreview} (exact dups not counted as new on confirm)
          </p>
          {dupPreview.length > 0 && (
            <ul className="setup-list kb-file-list">
              {dupPreview.slice(0, 15).map((d, i) => (
                <li key={`${d.existingId}-${i}`}>
                  <strong>{d.kind}</strong> — “{d.incomingQuestion.slice(0, 70)}” ≈
                  existing “{d.existingQuestion.slice(0, 70)}”
                  {d.existingSource ? ` · ${d.existingSource}` : ""} · {d.reason}
                </li>
              ))}
            </ul>
          )}
          <label className="settings-row">
            Search preview
            <input
              value={previewQuery}
              onChange={(e) => {
                setPreviewQuery(e.target.value);
                setPreviewPage(0);
              }}
              placeholder="filter extracted questions…"
            />
          </label>
          <p className="hint">
            Showing {previewSlice.length} of {filteredPreview.length} (page{" "}
            {previewPage + 1}/{previewPageCount}) — total extracted {preview.length}
          </p>
          <ul className="setup-list kb-file-list">
            {previewSlice.map((r) => (
              <li key={r.id}>
                <strong>{r.topic}</strong> — {r.question.slice(0, 100)}
                {r.status === "needs_licence_review" ? " · needs licence review" : ""}
                {r.tags?.includes("coding-exercise") ? " · coding" : ""}
              </li>
            ))}
          </ul>
          <div className="settings-row">
            <button
              type="button"
              disabled={previewPage <= 0}
              onClick={() => setPreviewPage((p) => Math.max(0, p - 1))}
            >
              Prev
            </button>
            <button
              type="button"
              disabled={previewPage + 1 >= previewPageCount}
              onClick={() => setPreviewPage((p) => p + 1)}
            >
              Next
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={onConfirm}
            >
              8. Confirm import ({preview.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setExtractReport(null);
                setDupPreview([]);
                setStep(kind === "github" ? 4 : 2);
              }}
            >
              Cancel preview
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="settings-section">
          <p className="label">9. Result</p>
          <p className="hint ok-msg">{result}</p>
          <button type="button" onClick={resetFlow}>
            New import
          </button>
        </div>
      )}

      {msg && <p className="hint">{msg}</p>}
      {err && <p className="error">{err}</p>}
      {busy && <p className="hint">Working…</p>}
    </div>
  );
}

function RagSection({
  tick,
  onRebuilt,
}: {
  tick: number;
  onRebuilt: () => void;
}) {
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState("");
  const [sidecarHealth, setSidecarHealth] = useState<SidecarHealth | null>(null);
  const [supervisor, setSupervisor] = useState<RagSidecarStatus | null>(null);
  const [sidecarDiag, setSidecarDiag] = useState<string>("");
  const [sidecarBusy, setSidecarBusy] = useState(false);
  const [reconcile, setReconcile] = useState<ReconcileSnapshot | null>(null);

  const refreshSidecar = useCallback(async () => {
    const [h, st] = await Promise.all([fetchSidecarHealth(), sidecarStatus()]);
    setSidecarHealth(h);
    setSupervisor(st);
    setReconcile(await reconcileSnapshot());
  }, []);

  useEffect(() => {
    void refreshSidecar();
  }, [refreshSidecar, tick]);

  const runSidecarTest = async () => {
    const q = query.trim();
    if (!q) return;
    setSidecarBusy(true);
    setSidecarDiag("");
    try {
      const diag = (await sidecarSearch(q)) as {
        intent?: string;
        concepts?: string[];
        retrieval_ms?: number;
        candidates?: Array<{ question: string; score: number; role?: string; reason?: string }>;
        primary?: unknown[];
        supporting?: unknown[];
        methods?: Record<string, number>;
      };
      const lines = [
        `intent=${diag.intent || "—"} concepts=${(diag.concepts || []).join(", ") || "—"}`,
        `ms=${Math.round(diag.retrieval_ms || 0)} methods=${JSON.stringify(diag.methods || {})}`,
        `primary=${(diag.primary || []).length} supporting=${(diag.supporting || []).length} candidates=${(diag.candidates || []).length}`,
        ...(diag.candidates || []).slice(0, 8).map(
          (c, i) =>
            `${i + 1}. ${c.question.slice(0, 80)} — ${c.score.toFixed(3)} (${c.role || "—"}; ${c.reason || "—"})`
        ),
      ];
      setSidecarDiag(lines.join("\n"));
      await refreshSidecar();
    } catch (e) {
      setSidecarDiag(e instanceof Error ? e.message : String(e));
    } finally {
      setSidecarBusy(false);
    }
  };

  return (
    <div className="kb-section">
      <p className="hint">
        Retrieval and Ask run through the Python RAG backend. Local storage remains a backup.
      </p>

      <div className="settings-section">
        <p className="label">Python backend (RAG + canonical KB)</p>
        <p className="hint">
          Ready:{" "}
          {sidecarHealth?.ok
            ? `yes · records=${sidecarHealth.records ?? "?"} · embed=${sidecarHealth.embed_ready ? "on" : "off"} · stt=${sidecarHealth.stt_loaded ? "loaded" : "lazy"} · LLM separate (/llm/health)`
            : `no${sidecarHealth?.error ? ` (${sidecarHealth.error})` : ""} — Ask blocked until backend ready`}
        </p>
        {supervisor && (
          <p className="hint">
            Supervisor: {supervisor.running ? "running" : "stopped"}
            {supervisor.pid != null ? ` · pid ${supervisor.pid}` : ""}
            {supervisor.watching ? " · watchdog on" : ""}
            {supervisor.restarts ? ` · restarts ${supervisor.restarts}` : ""}
            {supervisor.error ? ` · ${supervisor.error}` : ""}
          </p>
        )}
        {reconcile && (
          <p className="hint">
            Reconcile: FE {reconcile.frontendTotal} (active {reconcile.frontendActive})
            {" · "}
            Python{" "}
            {reconcile.pythonTotal == null
              ? "—"
              : `${reconcile.pythonTotal} (active ${reconcile.pythonActive})`}
            {reconcile.delta != null
              ? ` · delta ${reconcile.delta > 0 ? "+" : ""}${reconcile.delta}`
              : ""}
            {reconcile.error ? ` · ${reconcile.error}` : ""}
          </p>
        )}
        <div className="settings-row">
          <button
            type="button"
            disabled={sidecarBusy}
            onClick={async () => {
              setSidecarBusy(true);
              try {
                const st = await startSidecar();
                setMsg(
                  st.error
                    ? st.error
                    : `Backend start ok · ${st.baseUrl || "http://127.0.0.1:8787"}`
                );
                await refreshSidecar();
              } catch (e) {
                setMsg(e instanceof Error ? e.message : String(e));
              } finally {
                setSidecarBusy(false);
              }
            }}
          >
            Start backend
          </button>
          <button
            type="button"
            disabled={sidecarBusy}
            onClick={async () => {
              setSidecarBusy(true);
              try {
                await stopSidecar();
                setMsg("Backend stopped");
                await refreshSidecar();
              } catch (e) {
                setMsg(e instanceof Error ? e.message : String(e));
              } finally {
                setSidecarBusy(false);
              }
            }}
          >
            Stop
          </button>
          <button type="button" disabled={sidecarBusy} onClick={() => void refreshSidecar()}>
            Refresh health
          </button>
          <button
            type="button"
            disabled={sidecarBusy}
            onClick={() => {
              downloadTextFile(
                `kb-backup-fe-${new Date().toISOString().slice(0, 10)}.jsonl`,
                exportJsonl()
              );
              setMsg("Downloaded FE KB backup JSONL");
            }}
          >
            Backup FE JSONL
          </button>
          <button
            type="button"
            disabled={sidecarBusy || !sidecarHealth?.ok}
            onClick={async () => {
              setSidecarBusy(true);
              try {
                const text = await exportKnowledgeJsonl();
                downloadTextFile(
                  `kb-backup-python-${new Date().toISOString().slice(0, 10)}.jsonl`,
                  text
                );
                setMsg("Downloaded Python KB export");
              } catch (e) {
                setMsg(e instanceof Error ? e.message : String(e));
              } finally {
                setSidecarBusy(false);
              }
            }}
          >
            Backup Python JSONL
          </button>
          <button
            type="button"
            disabled={sidecarBusy || !sidecarHealth?.ok}
            onClick={async () => {
              setSidecarBusy(true);
              try {
                downloadTextFile(
                  `kb-backup-fe-pre-migrate-${Date.now()}.jsonl`,
                  exportJsonl()
                );
                const rep = await migrateKbToSidecar(false);
                const snap = await reconcileSnapshot();
                setReconcile(snap);
                setMsg(
                  `Migrated → SQLite: +${rep.added} updated ${rep.updated} dup ${rep.skipped_duplicate}` +
                    (snap.pythonTotal != null
                      ? ` · now Python ${snap.pythonTotal} vs FE ${snap.frontendTotal}`
                      : "")
                );
                await refreshSidecar();
              } catch (e) {
                setMsg(e instanceof Error ? e.message : String(e));
              } finally {
                setSidecarBusy(false);
              }
            }}
          >
            Reconcile push FE → Python
          </button>
        </div>
        {msg && <p className="hint">{msg}</p>}
      </div>

      <div className="settings-section">
        <p className="label">Python retrieval test</p>
        <label className="settings-row">
          Query
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask like an interviewer…"
            onKeyDown={(e) => {
              if (e.key === "Enter") void runSidecarTest();
            }}
          />
        </label>
        <div className="settings-row">
          <button
            type="button"
            className="primary"
            disabled={sidecarBusy || !sidecarHealth?.ok}
            onClick={() => void runSidecarTest()}
          >
            Run Python retrieval
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                !window.confirm(
                  "Reset local backup KB to bundled v2? Session imports lost."
                )
              )
                return;
              resetKbFromV2();
              markIndexUpdated();
              setMsg("Local backup reset to bundled KB.");
              onRebuilt();
            }}
          >
            Reset local backup KB
          </button>
        </div>
        {sidecarDiag && <pre className="diag-pre">{sidecarDiag}</pre>}
      </div>
    </div>
  );
}

function PersonalSection() {
  const [docs, setDocs] = useState<ContextDocument[]>(() =>
    personalContext.list()
  );
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const reload = () => setDocs(personalContext.list());

  const importResume = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".txt,.md,.csv,text/plain";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setErr("");
      try {
        const { text, note } = await extractTextFromFile(file);
        if (note) {
          setErr(note);
          return;
        }
        personalContext.addText({
          kind: "resume",
          title: file.name,
          text,
          sourceName: file.name,
        });
        reload();
        setMsg(`Imported ${file.name}`);
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    };
    input.click();
  };

  const summary = personalContext.getSummary();

  return (
    <div className="kb-section">
      <p className="hint">
        Personal context stays separate from technical Q&A. Local only — never
        auto-uploaded. LLM send controlled in Settings.
      </p>
      <div className="settings-row">
        <button type="button" onClick={importResume}>
          Import resume (.txt / .md)
        </button>
        <button
          type="button"
          onClick={() => {
            personalContext.clear();
            reload();
            setMsg("Cleared personal context.");
          }}
        >
          Clear context
        </button>
      </div>
      {msg && <p className="hint">{msg}</p>}
      {err && <p className="error">{err}</p>}

      {docs.length === 0 ? (
        <p className="hint">No personal documents imported.</p>
      ) : (
        <ul className="setup-list">
          {docs.map((d) => (
            <li key={d.id} className="kb-inline-row">
              <span>
                <strong>{d.kind}</strong> — {d.title} · {d.charCount} chars ·{" "}
                {new Date(d.importedAt).toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => {
                  personalContext.remove(d.id);
                  reload();
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {summary.text && (
        <div className="settings-section">
          <p className="label">Summary preview (truncated)</p>
          <pre className="kb-code">{summary.text.slice(0, 1200)}</pre>
        </div>
      )}
    </div>
  );
}
