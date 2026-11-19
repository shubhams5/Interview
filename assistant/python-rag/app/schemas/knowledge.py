from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class KbSource(BaseModel):
    repository: Optional[str] = None
    url: Optional[str] = None
    file: Optional[str] = None
    license: Optional[str] = None
    title: Optional[str] = None
    imported_at: Optional[str] = None


class KnowledgeRecordIn(BaseModel):
    id: Optional[str] = None
    question: str
    answer: str
    topic: str = "Imported"
    subtopics: list[str] = Field(default_factory=list)
    difficulty: Optional[str] = None
    aliases: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    status: Literal["active", "disabled", "draft", "needs_licence_review"] = "active"
    origin: Literal["bundled", "imported", "user"] = "imported"
    source: Optional[KbSource] = None
    sources: list[KbSource] = Field(default_factory=list)
    code: Optional[str] = None
    content_hash: Optional[str] = None


class KnowledgeRecordOut(KnowledgeRecordIn):
    id: str
    topic_key: str
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class KnowledgeStats(BaseModel):
    total: int
    active: int
    disabled: int
    bundled: int
    imported: int
    topics: int
    fts_docs: int
    embedding_docs: int
    db_path: str
    schema_version: int
    embed_model: Optional[str] = None
    embed_ready: bool = False
    rerank_ready: bool = False


class EmbeddingIndexStats(BaseModel):
    total_active: int = 0
    processed: int = 0
    inserted: int = 0
    updated: int = 0
    skipped: int = 0
    failed: int = 0
    duration_ms: float = 0.0
    model: str = ""
    dim: int = 0
    errors: list[str] = Field(default_factory=list)
    purged_orphans: int = 0
    purged_disabled: int = 0


class ImportReport(BaseModel):
    ok: bool
    added: int = 0
    updated: int = 0
    skipped_duplicate: int = 0
    skipped_malformed: int = 0
    near_duplicates: int = 0
    errors: list[str] = Field(default_factory=list)
    # Internal/ops: ids touched this import (not required by older clients)
    changed_ids: list[str] = Field(default_factory=list)
    embedding_index: Optional[EmbeddingIndexStats] = None


class ReindexRequest(BaseModel):
    force: bool = False
    record_ids: Optional[list[str]] = None


class ReindexResponse(BaseModel):
    ok: bool
    report: EmbeddingIndexStats
    error: Optional[str] = None
