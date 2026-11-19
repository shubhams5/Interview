from __future__ import annotations

import hashlib
import logging
import struct
from typing import Callable, Optional

import numpy as np

log = logging.getLogger("rag.embeddings")

# texts -> (n, dim) float32 normalized matrix
EmbedFn = Callable[[list[str]], np.ndarray]


class EmbeddingService:
    """Lazy local embeddings. Uses sentence-transformers when enabled + installed."""

    def __init__(
        self,
        model_name: str,
        enabled: bool = False,
        *,
        encoder: Optional[EmbedFn] = None,
        dim: int = 384,
    ):
        self.model_name = model_name
        self.enabled = enabled
        self._model = None
        self._encoder = encoder
        self.ready = False
        self.dim = dim
        self.error: Optional[str] = None
        if encoder is not None and enabled:
            self.ready = True

    def try_load(self) -> bool:
        if not self.enabled:
            self.error = "Embeddings disabled until user consent / RAG_EMBED_ENABLED=1"
            return False
        if self._encoder is not None:
            self.ready = True
            self.error = None
            return True
        if self._model is not None:
            return True
        try:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(self.model_name)
            self.dim = int(self._model.get_sentence_embedding_dimension())
            self.ready = True
            self.error = None
            return True
        except Exception as e:  # noqa: BLE001
            self.error = str(e)
            self.ready = False
            log.warning("Embedding model unavailable: %s", e)
            return False

    def embed(self, texts: list[str]) -> Optional[np.ndarray]:
        if not texts:
            return np.zeros((0, self.dim), dtype=np.float32)
        if not self.try_load():
            return None
        if self._encoder is not None:
            vecs = self._encoder(texts)
            return np.asarray(vecs, dtype=np.float32)
        if self._model is None:
            return None
        vecs = self._model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
        return np.asarray(vecs, dtype=np.float32)

    def lexical_hash_embed(self, text: str, dim: int = 256) -> np.ndarray:
        """Fallback lexical channel — NOT neural semantic. Labeled separately."""
        vec = np.zeros(dim, dtype=np.float32)
        tokens = text.lower().split()
        for tok in tokens:
            h = int(hashlib.md5(tok.encode()).hexdigest()[:8], 16)
            idx = h % dim
            sign = 1.0 if (h & 1) else -1.0
            vec[idx] += sign
        n = np.linalg.norm(vec) or 1.0
        return vec / n


def pack_vector(vec: np.ndarray) -> bytes:
    return struct.pack(f"{len(vec)}f", *vec.tolist())


def unpack_vector(blob: bytes, dim: int) -> np.ndarray:
    expected = dim * 4
    if len(blob) != expected:
        raise ValueError(f"vector blob size {len(blob)} != {expected} for dim={dim}")
    return np.asarray(struct.unpack(f"{dim}f", blob), dtype=np.float32)
