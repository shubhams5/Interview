from __future__ import annotations

import logging
import sqlite3
from pathlib import Path
from typing import Optional

log = logging.getLogger("rag.db")

SCHEMA_VERSION = 3

DDL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS knowledge_records (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  topic TEXT NOT NULL,
  topic_key TEXT NOT NULL,
  subtopics_json TEXT NOT NULL DEFAULT '[]',
  difficulty TEXT,
  aliases_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active',
  origin TEXT NOT NULL DEFAULT 'imported',
  source_json TEXT,
  sources_json TEXT NOT NULL DEFAULT '[]',
  code TEXT,
  content_hash TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_kb_topic_key ON knowledge_records(topic_key);
CREATE INDEX IF NOT EXISTS idx_kb_status ON knowledge_records(status);
CREATE INDEX IF NOT EXISTS idx_kb_hash ON knowledge_records(content_hash);

CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(
  id UNINDEXED,
  question,
  answer,
  topic,
  aliases,
  tags,
  tokenize = 'porter unicode61'
);

CREATE TABLE IF NOT EXISTS embeddings (
  record_id TEXT NOT NULL REFERENCES knowledge_records(id) ON DELETE CASCADE,
  model TEXT NOT NULL,
  dim INTEGER NOT NULL,
  vector BLOB NOT NULL,
  content_hash TEXT,
  updated_at TEXT,
  PRIMARY KEY (record_id, model)
);

CREATE INDEX IF NOT EXISTS idx_emb_model ON embeddings(model);

CREATE TABLE IF NOT EXISTS import_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT,
  added INTEGER,
  updated INTEGER,
  skipped_duplicate INTEGER,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS model_registry (
  name TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  version TEXT,
  path TEXT,
  size_bytes INTEGER,
  installed INTEGER NOT NULL DEFAULT 0,
  consented INTEGER NOT NULL DEFAULT 0
);
"""


def connect(db_path: Path) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db(conn: sqlite3.Connection) -> None:
    conn.executescript(DDL)
    row = conn.execute("SELECT value FROM meta WHERE key = 'schema_version'").fetchone()
    current = int(row["value"]) if row else 0
    if current < 1:
        conn.execute(
            "INSERT INTO meta(key, value) VALUES ('schema_version', ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            ("1",),
        )
        conn.commit()
        current = 1
    if current < 2:
        _migrate_v2_embeddings_composite_pk(conn)
        conn.execute(
            "INSERT INTO meta(key, value) VALUES ('schema_version', ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            ("2",),
        )
        conn.commit()
        log.info("Migrated embeddings table to composite PK (record_id, model)")
        current = 2
    if current < 3:
        _migrate_v3_fts_tags(conn)
        conn.execute(
            "INSERT INTO meta(key, value) VALUES ('schema_version', ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (str(SCHEMA_VERSION),),
        )
        conn.commit()
        log.info("Migrated knowledge_fts table to include tags")


def _migrate_v3_fts_tags(conn: sqlite3.Connection) -> None:
    """v3: add tags column to knowledge_fts and rebuild from active records."""
    import json

    cols = {
        r["name"]
        for r in conn.execute("PRAGMA table_info(knowledge_fts)").fetchall()
    }
    if "tags" not in cols:
        conn.execute("DROP TABLE IF EXISTS knowledge_fts")
        conn.execute(
            """
            CREATE VIRTUAL TABLE knowledge_fts USING fts5(
              id UNINDEXED,
              question,
              answer,
              topic,
              aliases,
              tags,
              tokenize = 'porter unicode61'
            )
            """
        )
    rows = conn.execute(
        "SELECT id, question, answer, topic, aliases_json, tags_json "
        "FROM knowledge_records WHERE status = 'active'"
    ).fetchall()
    conn.execute("DELETE FROM knowledge_fts")
    for row in rows:
        aliases = " ".join(json.loads(row["aliases_json"] or "[]"))
        tags = " ".join(json.loads(row["tags_json"] or "[]"))
        conn.execute(
            "INSERT INTO knowledge_fts(id, question, answer, topic, aliases, tags) VALUES (?,?,?,?,?,?)",
            (row["id"], row["question"], row["answer"], row["topic"], aliases, tags),
        )


def _migrate_v2_embeddings_composite_pk(conn: sqlite3.Connection) -> None:
    """
    v1: embeddings.record_id PRIMARY KEY (one vector per record).
    v2: PRIMARY KEY (record_id, model) so model upgrades coexist safely.
    Preserves existing rows.
    """
    cols = {
        r["name"]
        for r in conn.execute("PRAGMA table_info(embeddings)").fetchall()
    }
    if not cols:
        # Fresh DB already created via DDL with composite PK
        return

    # Detect if already composite: sqlite_master sql contains PRIMARY KEY (record_id, model)
    row = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='embeddings'"
    ).fetchone()
    sql = (row["sql"] or "") if row else ""
    if "PRIMARY KEY (record_id, model)" in sql.replace("`", "").replace('"', ""):
        return
    # Also accept without spaces variants
    normalized = "".join(sql.lower().split())
    if "primarykey(record_id,model)" in normalized:
        return

    conn.execute("ALTER TABLE embeddings RENAME TO embeddings_v1")
    conn.execute(
        """
        CREATE TABLE embeddings (
          record_id TEXT NOT NULL REFERENCES knowledge_records(id) ON DELETE CASCADE,
          model TEXT NOT NULL,
          dim INTEGER NOT NULL,
          vector BLOB NOT NULL,
          content_hash TEXT,
          updated_at TEXT,
          PRIMARY KEY (record_id, model)
        )
        """
    )
    conn.execute(
        """
        INSERT INTO embeddings(record_id, model, dim, vector, content_hash, updated_at)
        SELECT record_id, model, dim, vector, content_hash, updated_at
        FROM embeddings_v1
        """
    )
    conn.execute("DROP TABLE embeddings_v1")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_emb_model ON embeddings(model)")
    conn.commit()


def get_meta(conn: sqlite3.Connection, key: str, default: Optional[str] = None) -> Optional[str]:
    row = conn.execute("SELECT value FROM meta WHERE key = ?", (key,)).fetchone()
    return row["value"] if row else default


def set_meta(conn: sqlite3.Connection, key: str, value: str) -> None:
    conn.execute(
        "INSERT INTO meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (key, value),
    )
