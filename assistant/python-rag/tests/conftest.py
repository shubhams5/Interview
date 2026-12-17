from __future__ import annotations

import hashlib
from pathlib import Path

import numpy as np
import pytest

from app.config import Settings
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine
from app.embeddings.embedding_service import EmbeddingService
from app.embeddings.indexing import EmbeddingIndexer
from app.storage.database import connect, init_db
from app.storage.repository import KnowledgeRepository


DIM = 384
MODEL = "BAAI/bge-small-en-v1.5"


@pytest.fixture(autouse=True)
def _disable_stt_preload(monkeypatch):
    """Hermetic suite never downloads/loads Faster-Whisper (stt_preload default True)."""
    monkeypatch.setenv("RAG_STT_PRELOAD", "0")


def fake_encoder(texts: list[str]) -> np.ndarray:
    """Deterministic mock — no HF download."""
    rows = []
    for t in texts:
        h = hashlib.sha256(t.encode("utf-8")).digest()
        v = np.zeros(DIM, dtype=np.float32)
        for i, b in enumerate(h * 16):
            v[i % DIM] += (b / 255.0) - 0.5
        # Mix in token hashes for semantic-ish separation
        for tok in t.lower().split():
            th = int(hashlib.md5(tok.encode()).hexdigest()[:8], 16)
            v[th % DIM] += 1.0
        n = float(np.linalg.norm(v)) or 1.0
        rows.append(v / n)
    return np.stack(rows, axis=0)


@pytest.fixture
def db_path(tmp_path: Path) -> Path:
    return tmp_path / "test.sqlite3"


@pytest.fixture
def conn(db_path: Path):
    c = connect(db_path)
    init_db(c)
    yield c
    c.close()


@pytest.fixture
def repo(conn) -> KnowledgeRepository:
    return KnowledgeRepository(conn)


@pytest.fixture
def embedder_on() -> EmbeddingService:
    return EmbeddingService(MODEL, enabled=True, encoder=fake_encoder, dim=DIM)


@pytest.fixture
def embedder_off() -> EmbeddingService:
    return EmbeddingService(MODEL, enabled=False, dim=DIM)


@pytest.fixture
def indexer(repo, embedder_on) -> EmbeddingIndexer:
    return EmbeddingIndexer(repo, embedder_on, batch_size=4, max_records=1000)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path,
        embed_enabled=False,
        rerank_enabled=False,
        embed_model=MODEL,
        rerank_model="cross-encoder/ms-marco-MiniLM-L-6-v2",
    )


@pytest.fixture
def engine_lexical(repo, settings, embedder_off) -> RetrievalEngine:
    return RetrievalEngine(
        repo,
        settings,
        embedder_off,
        CrossEncoderReranker(settings.rerank_model, enabled=False),
    )


@pytest.fixture
def engine_hybrid(repo, settings, embedder_on) -> RetrievalEngine:
    settings.embed_enabled = True
    return RetrievalEngine(
        repo,
        settings,
        embedder_on,
        CrossEncoderReranker(settings.rerank_model, enabled=False),
    )
