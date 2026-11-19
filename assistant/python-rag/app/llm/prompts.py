from __future__ import annotations

from app.schemas.retrieval import Candidate


def build_messages(
    question: str,
    intent: str,
    concepts: list[str],
    evidence: list[Candidate],
    personal: str | None = None,
    max_tokens_hint: int = 140,
) -> list[dict[str, str]]:
    blocks = []
    for i, e in enumerate(evidence[:6], start=1):
        blocks.append(
            f"[{i}] ({e.role}) topic={e.topic}\nQ: {e.question}\nA: {e.answer[:1500]}"
        )
    evidence_text = "\n\n".join(blocks) if blocks else "(no KB evidence)"
    personal_block = f"\n\nCandidate personal context:\n{personal[:3000]}" if personal else ""
    system = (
        "You are an interview coach. Answer directly. First sentence must be useful. "
        f"Keep under ~{max_tokens_hint} tokens. "
        "Use KB evidence when present. Never invent KB citations. "
        "If evidence is incomplete, say what is grounded vs general knowledge."
    )
    user = (
        f"Question: {question}\n"
        f"Intent: {intent}\n"
        f"Concepts: {', '.join(concepts) or '—'}\n\n"
        f"Evidence:\n{evidence_text}"
        f"{personal_block}\n\n"
        "Write the interview answer:"
    )
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]
