from __future__ import annotations

import hashlib
import json
import re
import sqlite3
from datetime import datetime, timezone
from typing import Any, Optional
from uuid import uuid4

from app.schemas.knowledge import ImportReport, KnowledgeRecordIn, KnowledgeStats


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def topic_key(raw: str) -> str:
    s = (raw or "imported").lower().strip()
    s = re.sub(r"[_.]+", " ", s)
    s = re.sub(r"[^a-z0-9#+.\s-]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    aliases = {
        "javascript": "javascript",
        "js": "javascript",
        "java script": "javascript",
        "nodejs": "node.js",
        "node js": "node.js",
        "node": "node.js",
        "reactjs": "react",
        "react.js": "react",
        "typescript": "typescript",
        "ts": "typescript",
    }
    return aliases.get(s, s)


def topic_label(key: str) -> str:
    labels = {
        "javascript": "JavaScript",
        "node.js": "Node.js",
        "react": "React",
        "typescript": "TypeScript",
    }
    if key in labels:
        return labels[key]
    return " ".join(w.capitalize() for w in key.split())


def content_hash(question: str, answer: str) -> str:
    h = hashlib.sha256()
    h.update(question.strip().encode("utf-8"))
    h.update(b"\0")
    h.update(answer.strip().encode("utf-8"))
    return h.hexdigest()


def fingerprint_question(q: str) -> str:
    s = q.lower()
    s = re.sub(r"[?.!,;:]+$", "", s)
    for prefix in (
        r"^what\s+are\s+",
        r"^what\s+is\s+(?:a|an|the)\s+",
        r"^what\s+is\s+",
        r"^explain\s+(?:how\s+)?(?:a|an|the\s+)?",
        r"^describe\s+(?:how\s+)?(?:a|an|the\s+)?",
        r"^define\s+(?:a|an|the\s+)?",
    ):
        s = re.sub(prefix, "", s)
    tokens = re.findall(r"[a-z0-9+#.\-]+", s)
    stop = {"a", "an", "the", "is", "are", "of", "to", "and", "or", "in", "for"}
    tokens = [t for t in tokens if t not in stop]
    return " ".join(tokens)


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "question": row["question"],
        "answer": row["answer"],
        "topic": row["topic"],
        "topic_key": row["topic_key"],
        "subtopics": json.loads(row["subtopics_json"] or "[]"),
        "difficulty": row["difficulty"],
        "aliases": json.loads(row["aliases_json"] or "[]"),
        "tags": json.loads(row["tags_json"] or "[]"),
        "status": row["status"],
        "origin": row["origin"],
        "source": json.loads(row["source_json"]) if row["source_json"] else None,
        "sources": json.loads(row["sources_json"] or "[]"),
        "code": row["code"],
        "content_hash": row["content_hash"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


class KnowledgeRepository:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def stats(self, db_path: str, embed_model: str | None, embed_ready: bool, rerank_ready: bool) -> KnowledgeStats:
        total = self.conn.execute("SELECT COUNT(*) AS c FROM knowledge_records").fetchone()["c"]
        active = self.conn.execute(
            "SELECT COUNT(*) AS c FROM knowledge_records WHERE status = 'active'"
        ).fetchone()["c"]
        disabled = self.conn.execute(
            "SELECT COUNT(*) AS c FROM knowledge_records WHERE status = 'disabled'"
        ).fetchone()["c"]
        bundled = self.conn.execute(
            "SELECT COUNT(*) AS c FROM knowledge_records WHERE origin = 'bundled'"
        ).fetchone()["c"]
        imported = self.conn.execute(
            "SELECT COUNT(*) AS c FROM knowledge_records WHERE origin IN ('imported','user')"
        ).fetchone()["c"]
        topics = self.conn.execute(
            "SELECT COUNT(DISTINCT topic_key) AS c FROM knowledge_records WHERE status = 'active'"
        ).fetchone()["c"]
        fts = self.conn.execute("SELECT COUNT(*) AS c FROM knowledge_fts").fetchone()["c"]
        emb = self.conn.execute("SELECT COUNT(*) AS c FROM embeddings").fetchone()["c"]
        ver = self.conn.execute("SELECT value FROM meta WHERE key = 'schema_version'").fetchone()
        return KnowledgeStats(
            total=total,
            active=active,
            disabled=disabled,
            bundled=bundled,
            imported=imported,
            topics=topics,
            fts_docs=fts,
            embedding_docs=emb,
            db_path=db_path,
            schema_version=int(ver["value"]) if ver else 1,
            embed_model=embed_model,
            embed_ready=embed_ready,
            rerank_ready=rerank_ready,
        )

    def list_active(self, limit: int = 5000) -> list[dict[str, Any]]:
        rows = self.conn.execute(
            "SELECT * FROM knowledge_records WHERE status = 'active' LIMIT ?",
            (limit,),
        ).fetchall()
        return [_row_to_dict(r) for r in rows]

    def get(self, record_id: str) -> Optional[dict[str, Any]]:
        row = self.conn.execute(
            "SELECT * FROM knowledge_records WHERE id = ?", (record_id,)
        ).fetchone()
        return _row_to_dict(row) if row else None

    def fts_search(self, query: str, limit: int = 20) -> list[tuple[str, float]]:
        q = re.sub(r"[^\w\s+#.\-]", " ", query).strip()
        if not q:
            return []
        # Simple FTS query: quote tokens
        tokens = [t for t in q.split() if len(t) > 1]
        if not tokens:
            return []
        match = " ".join(f'"{t}"' for t in tokens[:12])
        try:
            rows = self.conn.execute(
                """
                SELECT id, bm25(knowledge_fts) AS score
                FROM knowledge_fts
                WHERE knowledge_fts MATCH ?
                ORDER BY score
                LIMIT ?
                """,
                (match, limit),
            ).fetchall()
        except sqlite3.OperationalError:
            # Fallback LIKE
            like = f"%{tokens[0]}%"
            rows = self.conn.execute(
                """
                SELECT id, 0.0 AS score FROM knowledge_records
                WHERE status = 'active' AND (question LIKE ? OR answer LIKE ?)
                LIMIT ?
                """,
                (like, like, limit),
            ).fetchall()
        # bm25() in SQLite FTS5: lower is better — invert for ranking
        out: list[tuple[str, float]] = []
        for r in rows:
            raw = float(r["score"] or 0)
            out.append((r["id"], 1.0 / (1.0 + abs(raw))))
        return out

    def upsert_many(self, records: list[KnowledgeRecordIn], replace_duplicates: bool = False) -> ImportReport:
        report = ImportReport(ok=True)
        by_fp: dict[str, str] = {}
        for row in self.conn.execute("SELECT id, question FROM knowledge_records").fetchall():
            by_fp[fingerprint_question(row["question"])] = row["id"]

        for raw in records:
            q = (raw.question or "").strip()
            a = (raw.answer or "").strip()
            if not q or not a:
                report.skipped_malformed += 1
                continue
            tkey = topic_key(raw.topic)
            tlabel = topic_label(tkey) if raw.topic.lower() in ("javascript", "js", "nodejs", "reactjs", "react") or not raw.topic else raw.topic
            # Prefer canonical label for known keys
            if tkey in ("javascript", "node.js", "react", "typescript"):
                tlabel = topic_label(tkey)
            fp = fingerprint_question(q)
            ch = content_hash(q, a)
            existing_id = by_fp.get(fp)
            now = _now()
            if existing_id:
                if replace_duplicates:
                    self.conn.execute(
                        """
                        UPDATE knowledge_records SET
                          answer = ?, topic = ?, topic_key = ?, updated_at = ?, content_hash = ?
                        WHERE id = ?
                        """,
                        (a, tlabel, tkey, now, ch, existing_id),
                    )
                    self._reindex_fts(existing_id)
                    report.updated += 1
                else:
                    report.skipped_duplicate += 1
                continue

            rid = raw.id or f"{tkey}-{uuid4().hex[:10]}"
            self.conn.execute(
                """
                INSERT INTO knowledge_records(
                  id, question, answer, topic, topic_key, subtopics_json, difficulty,
                  aliases_json, tags_json, status, origin, source_json, sources_json,
                  code, content_hash, created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                (
                    rid,
                    q,
                    a,
                    tlabel,
                    tkey,
                    json.dumps(raw.subtopics or []),
                    raw.difficulty,
                    json.dumps(raw.aliases or []),
                    json.dumps(raw.tags or []),
                    raw.status,
                    raw.origin,
                    json.dumps(raw.source.model_dump()) if raw.source else None,
                    json.dumps([s.model_dump() for s in (raw.sources or [])]),
                    raw.code,
                    ch,
                    now,
                    now,
                ),
            )
            self._reindex_fts(rid)
            by_fp[fp] = rid
            report.added += 1

        self.conn.execute(
            "INSERT INTO import_jobs(label, added, updated, skipped_duplicate, created_at) VALUES (?,?,?,?,?)",
            (f"import +{report.added}", report.added, report.updated, report.skipped_duplicate, _now()),
        )
        self.conn.commit()
        report.ok = report.errors == [] or report.added + report.updated > 0
        return report

    def _reindex_fts(self, record_id: str) -> None:
        row = self.conn.execute(
            "SELECT id, question, answer, topic, aliases_json FROM knowledge_records WHERE id = ?",
            (record_id,),
        ).fetchone()
        if not row:
            return
        aliases = " ".join(json.loads(row["aliases_json"] or "[]"))
        self.conn.execute("DELETE FROM knowledge_fts WHERE id = ?", (record_id,))
        self.conn.execute(
            "INSERT INTO knowledge_fts(id, question, answer, topic, aliases) VALUES (?,?,?,?,?)",
            (row["id"], row["question"], row["answer"], row["topic"], aliases),
        )

    def rebuild_fts(self) -> int:
        self.conn.execute("DELETE FROM knowledge_fts")
        rows = self.conn.execute(
            "SELECT id, question, answer, topic, aliases_json FROM knowledge_records WHERE status = 'active'"
        ).fetchall()
        for row in rows:
            aliases = " ".join(json.loads(row["aliases_json"] or "[]"))
            self.conn.execute(
                "INSERT INTO knowledge_fts(id, question, answer, topic, aliases) VALUES (?,?,?,?,?)",
                (row["id"], row["question"], row["answer"], row["topic"], aliases),
            )
        self.conn.commit()
        return len(rows)
