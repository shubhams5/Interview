from __future__ import annotations

import hashlib
import json
import logging
import re
import sqlite3
from datetime import datetime, timezone
from typing import Any, Optional
from uuid import uuid4

from app.core.normalize import fingerprint_question, normalize_transcript
from app.schemas.knowledge import ImportReport, KnowledgeRecordIn, KnowledgeStats

log = logging.getLogger("rag.repo")

# Re-export for callers that import fingerprint from repository
__all__ = [
    "KnowledgeRepository",
    "fingerprint_question",
    "content_hash",
    "topic_key",
    "topic_label",
]

# Grammatical filler — not useful as FTS AND terms
_FTS_STOPWORDS = frozenset(
    {
        "a",
        "an",
        "the",
        "is",
        "are",
        "was",
        "were",
        "be",
        "of",
        "to",
        "and",
        "or",
        "in",
        "for",
        "on",
        "with",
        "as",
        "by",
        "from",
        "at",
        "it",
        "its",
        "this",
        "that",
        "how",
        "what",
        "why",
        "when",
        "where",
        "which",
        "who",
        "does",
        "do",
        "did",
        "can",
        "could",
        "would",
        "should",
        "will",
        "just",
        "please",
        "about",
        "into",
        "over",
        "under",
        "work",
        "works",
        "working",
        "explain",
        "describe",
        "define",
        "tell",
        "me",
        "mean",
        "means",
        "exactly",
    }
)

# Multi-word / punctuated tech kept as single MATCH phrases (must match indexed text)
_FTS_PHRASES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\basync\s*/\s*await\b", re.I), "async/await"),
    (re.compile(r"\bevent\s+loop\b", re.I), "event loop"),
    (re.compile(r"\bcall\s+stack\b", re.I), "call stack"),
    (re.compile(r"\bnext\.?js\b|\bnextjs\b", re.I), "Next.js"),
    (re.compile(r"\bnode\.?js\b|\bnodejs\b", re.I), "Node.js"),
    (re.compile(r"\bexpress\.?js\b|\bexpressjs\b", re.I), "Express.js"),
    (re.compile(r"\bnest\.?js\b|\bnestjs\b", re.I), "NestJS"),
    (re.compile(r"\bjava\s*script\b", re.I), "JavaScript"),
    (re.compile(r"\btype\s*script\b", re.I), "TypeScript"),
    (re.compile(r"\bmongo\s*db\b", re.I), "MongoDB"),
    (re.compile(r"\bpostgres(?:ql)?\b", re.I), "PostgreSQL"),
    (re.compile(r"\bnext\s*tick\b", re.I), "nextTick"),
    (re.compile(r"\bset\s*immediate\b", re.I), "setImmediate"),
    (re.compile(r"\bc\+\+\b", re.I), "C++"),
    (re.compile(r"\bc#\b", re.I), "C#"),
]


def _fts_meaningful_terms(query: str) -> list[str]:
    """Stopword-filtered MATCH terms; normalize spoken tech terms first."""
    s = normalize_transcript(query or "").strip()
    if not s:
        return []
    phrases: list[str] = []
    for pat, canon in _FTS_PHRASES:
        if pat.search(s):
            phrases.append(canon)
            s = pat.sub(" ", s)
    s = re.sub(r"[^\w\s+#.\-]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    tokens: list[str] = []
    for t in s.split():
        low = t.lower()
        if low in _FTS_STOPWORDS or len(t) < 2:
            continue
        tokens.append(t)
    # Dedupe preserve order (phrases first — stronger signal)
    out: list[str] = []
    seen: set[str] = set()
    for t in [*phrases, *tokens]:
        key = t.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(t)
    return out[:12]


def _fts_quote(term: str) -> str:
    return '"' + term.replace('"', "") + '"'


def _fts_and_expr(terms: list[str]) -> str:
    return " ".join(_fts_quote(t) for t in terms)


def _fts_or_expr(terms: list[str]) -> str:
    return " OR ".join(_fts_quote(t) for t in terms)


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
        "nextjs": "next.js",
        "next js": "next.js",
        "next.js": "next.js",
        "nodejs": "node.js",
        "node js": "node.js",
        "node": "node.js",
        "expressjs": "express.js",
        "express js": "express.js",
        "express.js": "express.js",
        "express": "express.js",
        "nestjs": "nestjs",
        "nest js": "nestjs",
        "nest.js": "nestjs",
        "reactjs": "react",
        "react.js": "react",
        "react js": "react",
        "typescript": "typescript",
        "ts": "typescript",
        "mongodb": "mongodb",
        "mongo": "mongodb",
        "postgresql": "postgresql",
        "postgres": "postgresql",
        "kubernetes": "kubernetes",
        "k8s": "kubernetes",
    }
    return aliases.get(s, s)


def topic_label(key: str) -> str:
    labels = {
        "javascript": "JavaScript",
        "next.js": "Next.js",
        "node.js": "Node.js",
        "express.js": "Express.js",
        "nestjs": "NestJS",
        "react": "React",
        "typescript": "TypeScript",
        "mongodb": "MongoDB",
        "postgresql": "PostgreSQL",
        "kubernetes": "Kubernetes",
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


def _meta_sig(raw: KnowledgeRecordIn) -> str:
    """Fingerprint of non-QA metadata so unchanged Q/A still updates aliases/tags/etc."""
    parts = [
        json.dumps(raw.aliases or [], sort_keys=True),
        json.dumps(raw.tags or [], sort_keys=True),
        json.dumps(raw.subtopics or [], sort_keys=True),
        str(raw.difficulty or ""),
        str(raw.status or "active"),
        str(raw.code or ""),
        str(raw.origin or ""),
        str(raw.topic or ""),
    ]
    h = hashlib.sha256()
    for p in parts:
        h.update(p.encode("utf-8"))
        h.update(b"\0")
    return h.hexdigest()


def _row_meta_sig(row: sqlite3.Row) -> str:
    return _meta_sig(
        KnowledgeRecordIn(
            question=row["question"] or "x",
            answer=row["answer"] or "x",
            topic=row["topic"] or "imported",
            aliases=json.loads(row["aliases_json"] or "[]"),
            tags=json.loads(row["tags_json"] or "[]"),
            subtopics=json.loads(row["subtopics_json"] or "[]"),
            difficulty=row["difficulty"],
            status=row["status"] or "active",
            code=row["code"],
            origin=row["origin"] or "imported",
        )
    )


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

    def stats(
        self, db_path: str, embed_model: str | None, embed_ready: bool, rerank_ready: bool
    ) -> KnowledgeStats:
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
        if embed_model:
            emb = self.conn.execute(
                "SELECT COUNT(*) AS c FROM embeddings WHERE model = ?", (embed_model,)
            ).fetchone()["c"]
        else:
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

    def list_records(
        self,
        *,
        status: Optional[str] = None,
        topic_key: Optional[str] = None,
        q: Optional[str] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        where: list[str] = []
        args: list[Any] = []
        if status:
            where.append("status = ?")
            args.append(status)
        if topic_key:
            where.append("topic_key = ?")
            args.append(topic_key)
        if q and q.strip():
            like = f"%{q.strip()}%"
            where.append("(question LIKE ? OR answer LIKE ? OR id LIKE ?)")
            args.extend([like, like, like])
        clause = (" WHERE " + " AND ".join(where)) if where else ""
        total = self.conn.execute(
            f"SELECT COUNT(*) AS c FROM knowledge_records{clause}", args
        ).fetchone()["c"]
        rows = self.conn.execute(
            f"SELECT * FROM knowledge_records{clause} ORDER BY updated_at DESC LIMIT ? OFFSET ?",
            [*args, max(1, min(limit, 5000)), max(0, offset)],
        ).fetchall()
        return [_row_to_dict(r) for r in rows], int(total)

    def iter_active_for_embedding(self, limit: int = 5000) -> list[dict[str, Any]]:
        return self.list_active(limit=limit)

    def get(self, record_id: str) -> Optional[dict[str, Any]]:
        row = self.conn.execute(
            "SELECT * FROM knowledge_records WHERE id = ?", (record_id,)
        ).fetchone()
        return _row_to_dict(row) if row else None

    def delete(self, record_id: str) -> bool:
        self._remove_fts(record_id)
        self.invalidate_embeddings(record_id)
        cur = self.conn.execute(
            "DELETE FROM knowledge_records WHERE id = ?", (record_id,)
        )
        self.conn.commit()
        return (cur.rowcount or 0) > 0

    def export_jsonl(self, *, status: Optional[str] = None) -> str:
        rows, _ = self.list_records(status=status, limit=50000, offset=0)
        return "\n".join(json.dumps(r, ensure_ascii=False) for r in rows)

    def fts_search(self, query: str, limit: int = 20) -> list[tuple[str, float]]:
        """
        Lexical search with stopword filtering.
        Prefer AND of meaningful terms; if empty, OR fallback (still BM25-ordered).
        Returned scores are rank-derived (higher=better), not calibrated confidence.
        """
        terms = _fts_meaningful_terms(query)
        if not terms:
            return []
        rows = self._fts_match(_fts_and_expr(terms), limit)
        if not rows and len(terms) > 1:
            rows = self._fts_match(_fts_or_expr(terms), limit)
        if not rows:
            # Last resort: LIKE on first meaningful term (keeps API non-empty path)
            like = f"%{terms[0]}%"
            rows = self.conn.execute(
                """
                SELECT id, 0.0 AS score FROM knowledge_records
                WHERE status = 'active'
                  AND (question LIKE ? OR answer LIKE ? OR aliases_json LIKE ? OR tags_json LIKE ?)
                LIMIT ?
                """,
                (like, like, like, like, limit),
            ).fetchall()
        out: list[tuple[str, float]] = []
        for rank, r in enumerate(rows):
            out.append((r["id"], 1.0 / (1.0 + rank)))
        return out

    def _fts_match(self, match: str, limit: int) -> list[Any]:
        if not match.strip():
            return []
        try:
            return self.conn.execute(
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
            return []

    def _topic_fields(self, raw: KnowledgeRecordIn) -> tuple[str, str]:
        tkey = topic_key(raw.topic)
        tlabel = (
            topic_label(tkey)
            if raw.topic.lower()
            in ("javascript", "js", "nodejs", "reactjs", "react")
            or not raw.topic
            else raw.topic
        )
        if tkey in (
            "javascript",
            "next.js",
            "node.js",
            "express.js",
            "nestjs",
            "react",
            "typescript",
            "mongodb",
            "postgresql",
            "kubernetes",
        ):
            tlabel = topic_label(tkey)
        return tkey, tlabel

    def _apply_update(
        self,
        *,
        record_id: str,
        raw: KnowledgeRecordIn,
        q: str,
        a: str,
        tkey: str,
        tlabel: str,
        ch: str,
        now: str,
    ) -> None:
        status = raw.status or "active"
        source_json = json.dumps(raw.source.model_dump()) if raw.source else None
        sources_json = json.dumps([s.model_dump() for s in (raw.sources or [])])
        self.conn.execute(
            """
            UPDATE knowledge_records SET
              question = ?,
              answer = ?,
              topic = ?,
              topic_key = ?,
              subtopics_json = ?,
              difficulty = ?,
              aliases_json = ?,
              tags_json = ?,
              status = ?,
              origin = ?,
              source_json = COALESCE(?, source_json),
              sources_json = ?,
              code = ?,
              content_hash = ?,
              updated_at = ?
            WHERE id = ?
            """,
            (
                q,
                a,
                tlabel,
                tkey,
                json.dumps(raw.subtopics or []),
                raw.difficulty,
                json.dumps(raw.aliases or []),
                json.dumps(raw.tags or []),
                status,
                raw.origin,
                source_json,
                sources_json,
                raw.code,
                ch,
                now,
                record_id,
            ),
        )
        self.invalidate_embeddings(record_id)
        if status == "active":
            self._reindex_fts(record_id)
        else:
            self._remove_fts(record_id)

    def upsert_many(
        self, records: list[KnowledgeRecordIn], replace_duplicates: bool = False
    ) -> ImportReport:
        """
        Upsert rules:
        1. Match by id first — preserve FE ids; update content or metadata changes.
        2. Else match by question fingerprint among active records — skip or replace.
        3. Else insert (keep provided id when present).
        Disabled records do not block new inserts via fingerprint (active-only index).
        In-batch duplicate fingerprints are deterministic: first wins unless replace.
        """
        report = ImportReport(ok=True)
        by_fp: dict[str, str] = {}
        by_id: dict[str, str] = {}
        hash_by_id: dict[str, str] = {}
        meta_by_id: dict[str, str] = {}
        q_by_id: dict[str, str] = {}
        for row in self.conn.execute(
            """
            SELECT id, question, content_hash, status, topic, aliases_json, tags_json,
                   subtopics_json, difficulty, code, origin, answer
            FROM knowledge_records
            """
        ).fetchall():
            by_id[row["id"]] = row["id"]
            q_by_id[row["id"]] = row["question"] or ""
            hash_by_id[row["id"]] = row["content_hash"] or ""
            meta_by_id[row["id"]] = _row_meta_sig(row)
            # Active-only fingerprint index for duplicate detection
            if (row["status"] or "active") == "active":
                by_fp[fingerprint_question(row["question"])] = row["id"]

        changed_ids: list[str] = []
        batch_fps: set[str] = set()

        for raw in records:
            q = (raw.question or "").strip()
            a = (raw.answer or "").strip()
            if not q or not a:
                report.skipped_malformed += 1
                continue
            tkey, tlabel = self._topic_fields(raw)
            fp = fingerprint_question(q)
            ch = content_hash(q, a)
            msig = _meta_sig(raw)
            now = _now()
            status = raw.status or "active"
            rid_in = (raw.id or "").strip()

            # In-batch fingerprint collision (different rows, same fp)
            if fp in batch_fps and not (rid_in and rid_in in by_id):
                if replace_duplicates and fp in by_fp:
                    existing_fp_id = by_fp[fp]
                    old_q = q_by_id.get(existing_fp_id, "")
                    old_fp = fingerprint_question(old_q) if old_q else ""
                    self._apply_update(
                        record_id=existing_fp_id,
                        raw=raw,
                        q=q,
                        a=a,
                        tkey=tkey,
                        tlabel=tlabel,
                        ch=ch,
                        now=now,
                    )
                    if old_fp and old_fp != fp and by_fp.get(old_fp) == existing_fp_id:
                        del by_fp[old_fp]
                    by_fp[fp] = existing_fp_id
                    hash_by_id[existing_fp_id] = ch
                    meta_by_id[existing_fp_id] = msig
                    q_by_id[existing_fp_id] = q
                    changed_ids.append(existing_fp_id)
                    report.updated += 1
                else:
                    report.skipped_duplicate += 1
                continue

            if rid_in and rid_in in by_id:
                content_same = hash_by_id.get(rid_in) == ch
                meta_same = meta_by_id.get(rid_in) == msig
                if content_same and meta_same and not replace_duplicates:
                    report.skipped_duplicate += 1
                    batch_fps.add(fp)
                    continue
                old_q = q_by_id.get(rid_in, "")
                old_fp = fingerprint_question(old_q) if old_q else ""
                self._apply_update(
                    record_id=rid_in,
                    raw=raw,
                    q=q,
                    a=a,
                    tkey=tkey,
                    tlabel=tlabel,
                    ch=ch,
                    now=now,
                )
                if old_fp and old_fp != fp and by_fp.get(old_fp) == rid_in:
                    del by_fp[old_fp]
                if status == "active":
                    by_fp[fp] = rid_in
                elif by_fp.get(fp) == rid_in:
                    del by_fp[fp]
                hash_by_id[rid_in] = ch
                meta_by_id[rid_in] = msig
                q_by_id[rid_in] = q
                batch_fps.add(fp)
                changed_ids.append(rid_in)
                report.updated += 1
                continue

            existing_fp_id = by_fp.get(fp)
            if existing_fp_id:
                if replace_duplicates:
                    old_q = q_by_id.get(existing_fp_id, "")
                    old_fp = fingerprint_question(old_q) if old_q else ""
                    self._apply_update(
                        record_id=existing_fp_id,
                        raw=raw,
                        q=q,
                        a=a,
                        tkey=tkey,
                        tlabel=tlabel,
                        ch=ch,
                        now=now,
                    )
                    if old_fp and old_fp != fp and by_fp.get(old_fp) == existing_fp_id:
                        del by_fp[old_fp]
                    by_fp[fp] = existing_fp_id
                    hash_by_id[existing_fp_id] = ch
                    meta_by_id[existing_fp_id] = msig
                    q_by_id[existing_fp_id] = q
                    batch_fps.add(fp)
                    changed_ids.append(existing_fp_id)
                    report.updated += 1
                else:
                    report.skipped_duplicate += 1
                    batch_fps.add(fp)
                continue

            rid = rid_in or f"{tkey}-{uuid4().hex[:10]}"
            if rid in by_id:
                # Provided id collides with existing different question — update path
                # already handled; treat as skip to avoid unique constraint errors
                report.skipped_duplicate += 1
                continue
            source_json = json.dumps(raw.source.model_dump()) if raw.source else None
            sources_json = json.dumps([s.model_dump() for s in (raw.sources or [])])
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
                    status,
                    raw.origin,
                    source_json,
                    sources_json,
                    raw.code,
                    ch,
                    now,
                    now,
                ),
            )
            if status == "active":
                self._reindex_fts(rid)
                by_fp[fp] = rid
            by_id[rid] = rid
            hash_by_id[rid] = ch
            meta_by_id[rid] = msig
            q_by_id[rid] = q
            batch_fps.add(fp)
            changed_ids.append(rid)
            report.added += 1

        self.conn.execute(
            "INSERT INTO import_jobs(label, added, updated, skipped_duplicate, created_at) VALUES (?,?,?,?,?)",
            (
                f"import +{report.added}",
                report.added,
                report.updated,
                report.skipped_duplicate,
                _now(),
            ),
        )
        self.conn.commit()
        report.changed_ids = changed_ids
        report.ok = len(report.errors) == 0 or report.added + report.updated > 0
        return report

    def invalidate_embeddings(self, record_id: str) -> int:
        cur = self.conn.execute("DELETE FROM embeddings WHERE record_id = ?", (record_id,))
        return cur.rowcount or 0

    def purge_orphan_embeddings(self) -> int:
        cur = self.conn.execute(
            """
            DELETE FROM embeddings
            WHERE record_id NOT IN (SELECT id FROM knowledge_records)
            """
        )
        return cur.rowcount or 0

    def purge_embeddings_for_disabled(self) -> int:
        cur = self.conn.execute(
            """
            DELETE FROM embeddings
            WHERE record_id IN (
              SELECT id FROM knowledge_records WHERE status != 'active'
            )
            """
        )
        return cur.rowcount or 0

    def get_embeddings_meta(self, model: str) -> dict[str, dict[str, Any]]:
        rows = self.conn.execute(
            "SELECT record_id, dim, content_hash FROM embeddings WHERE model = ?",
            (model,),
        ).fetchall()
        return {
            r["record_id"]: {"dim": r["dim"], "content_hash": r["content_hash"]}
            for r in rows
        }

    def upsert_embedding(
        self,
        *,
        record_id: str,
        model: str,
        dim: int,
        vector: bytes,
        content_hash: str,
        updated_at: str,
    ) -> None:
        self.conn.execute(
            """
            INSERT INTO embeddings(record_id, model, dim, vector, content_hash, updated_at)
            VALUES (?,?,?,?,?,?)
            ON CONFLICT(record_id, model) DO UPDATE SET
              dim = excluded.dim,
              vector = excluded.vector,
              content_hash = excluded.content_hash,
              updated_at = excluded.updated_at
            """,
            (record_id, model, dim, vector, content_hash, updated_at),
        )

    def list_embeddings_for_search(self, model: str) -> list[sqlite3.Row]:
        return self.conn.execute(
            """
            SELECT e.record_id, e.dim, e.vector, e.content_hash, e.model,
                   k.status, k.question, k.answer, k.topic, k.topic_key,
                   k.subtopics_json, k.aliases_json, k.tags_json, k.content_hash AS record_hash
            FROM embeddings e
            JOIN knowledge_records k ON k.id = e.record_id
            WHERE e.model = ? AND k.status = 'active'
            """,
            (model,),
        ).fetchall()

    def _remove_fts(self, record_id: str) -> None:
        self.conn.execute("DELETE FROM knowledge_fts WHERE id = ?", (record_id,))

    def _fts_text_fields(self, row: sqlite3.Row) -> tuple[str, str]:
        """Build searchable aliases + tags strings (including canonical normalized forms)."""
        raw_aliases = [str(a) for a in json.loads(row["aliases_json"] or "[]") if a]
        raw_tags = [str(t) for t in json.loads(row["tags_json"] or "[]") if t]
        aliases_parts: list[str] = []
        for a in raw_aliases:
            aliases_parts.append(a)
            norm = normalize_transcript(a)
            if norm and norm.lower() != a.lower():
                aliases_parts.append(norm)
        tags_parts: list[str] = []
        for t in raw_tags:
            tags_parts.append(t)
            norm = normalize_transcript(t)
            if norm and norm.lower() != t.lower():
                tags_parts.append(norm)
        return " ".join(aliases_parts), " ".join(tags_parts)

    def _reindex_fts(self, record_id: str) -> None:
        row = self.conn.execute(
            "SELECT id, question, answer, topic, aliases_json, tags_json, status FROM knowledge_records WHERE id = ?",
            (record_id,),
        ).fetchone()
        if not row:
            return
        self.conn.execute("DELETE FROM knowledge_fts WHERE id = ?", (record_id,))
        if row["status"] != "active":
            return
        aliases, tags = self._fts_text_fields(row)
        self.conn.execute(
            "INSERT INTO knowledge_fts(id, question, answer, topic, aliases, tags) VALUES (?,?,?,?,?,?)",
            (row["id"], row["question"], row["answer"], row["topic"], aliases, tags),
        )

    def rebuild_fts(self) -> int:
        self.conn.execute("DELETE FROM knowledge_fts")
        rows = self.conn.execute(
            "SELECT id, question, answer, topic, aliases_json, tags_json FROM knowledge_records WHERE status = 'active'"
        ).fetchall()
        for row in rows:
            aliases, tags = self._fts_text_fields(row)
            self.conn.execute(
                "INSERT INTO knowledge_fts(id, question, answer, topic, aliases, tags) VALUES (?,?,?,?,?,?)",
                (row["id"], row["question"], row["answer"], row["topic"], aliases, tags),
            )
        self.conn.commit()
        return len(rows)
