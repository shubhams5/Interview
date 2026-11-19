from __future__ import annotations

import logging
from typing import Optional

log = logging.getLogger("rag.reranker")


class CrossEncoderReranker:
    def __init__(self, model_name: str, enabled: bool = False):
        self.model_name = model_name
        self.enabled = enabled
        self._model = None
        self.ready = False
        self.error: Optional[str] = None

    def try_load(self) -> bool:
        if not self.enabled:
            self.error = "Reranker disabled until RAG_RERANK_ENABLED=1"
            return False
        if self._model is not None:
            return True
        try:
            from sentence_transformers import CrossEncoder

            self._model = CrossEncoder(self.model_name)
            self.ready = True
            self.error = None
            return True
        except Exception as e:  # noqa: BLE001
            self.error = str(e)
            self.ready = False
            log.warning("Reranker unavailable: %s", e)
            return False

    def rerank(self, query: str, docs: list[tuple[str, str]], top_k: int) -> list[tuple[str, float]]:
        """docs: list of (id, text). Returns (id, score) sorted desc."""
        if not docs:
            return []
        if not self.try_load() or self._model is None:
            # Preserve input order with decaying scores
            return [(doc_id, 1.0 / (i + 1)) for i, (doc_id, _) in enumerate(docs[:top_k])]
        pairs = [[query, text] for _, text in docs]
        scores = self._model.predict(pairs)
        ranked = sorted(
            zip([d[0] for d in docs], [float(s) for s in scores]),
            key=lambda x: x[1],
            reverse=True,
        )
        return ranked[:top_k]
