from __future__ import annotations

from collections import defaultdict


def reciprocal_rank_fusion(
    ranked_lists: list[list[str]],
    k: int = 60,
    weights: list[float] | None = None,
) -> list[tuple[str, float]]:
    scores: dict[str, float] = defaultdict(float)
    weights = weights or [1.0] * len(ranked_lists)
    for lst, w in zip(ranked_lists, weights):
        for rank, doc_id in enumerate(lst, start=1):
            scores[doc_id] += w * (1.0 / (k + rank))
    return sorted(scores.items(), key=lambda x: x[1], reverse=True)
