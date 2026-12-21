from __future__ import annotations

from typing import Optional

from app.schemas.retrieval import Candidate


def build_messages(
    question: str,
    intent: str,
    concepts: list[str],
    evidence: list[Candidate],
    personal: str | None = None,
    max_tokens_hint: int = 200,
    *,
    raw_transcript: Optional[str] = None,
    topic_hint: Optional[str] = None,
    max_evidence: int = 6,
) -> list[dict[str, str]]:
    blocks = []
    limit = max(1, int(max_evidence or 6))
    for i, e in enumerate(evidence[:limit], start=1):
        blocks.append(
            f"[{i}] ({e.role}) topic={e.topic}\nQ: {e.question}\nA: {e.answer[:1500]}"
        )
    personal_block = f"\n\nCandidate personal context:\n{personal[:3000]}" if personal else ""
    raw_clean = (raw_transcript or "").strip()
    raw_line = (
        f"Raw transcript: {raw_clean}\n"
        if raw_clean and raw_clean != (question or "").strip()
        else ""
    )
    topic_clean = (topic_hint or "").strip()
    topic_line = f"Topic hint: {topic_clean}\n" if topic_clean else ""
    tone_rules = (
        "The user input is a speech transcript from a software engineering interview and may contain "
        "speech-recognition errors, especially in technology names; interpret garbled technical terms "
        "charitably (for example, read 'next dot j s' as 'Next.js' and 'no js' as 'Node.js'). "
        "If the interpretation is uncertain, begin with one short line stating how you understood the question. "
        "Answer as the candidate speaking directly to the interviewer in first person ('I', 'we'). "
        "Use natural, confident spoken technical language rather than textbook definitions or second-person coaching ('you create...'). "
        "Start directly with the core answer in the first sentence, add the practical mechanism and a brief example or trade-off, "
        f"aim for ~{max_tokens_hint} tokens, and always complete your final sentence cleanly without trailing off. "
        "Never answer that a well-known technology has no recognized definition; if you truly cannot interpret "
        "the question, say what you heard and ask for a repeat in one sentence."
    )
    if blocks:
        evidence_text = "\n\n".join(blocks)
        system = (
            f"{tone_rules} "
            "Use the provided KB evidence first, and clearly distinguish any additional general knowledge. "
            "Never invent or fabricate KB citations or sources."
        )
        user = (
            f"Question: {question}\n"
            f"{raw_line}"
            f"{topic_line}"
            f"Intent: {intent}\n"
            f"Concepts: {', '.join(concepts) or '—'}\n\n"
            f"Evidence:\n{evidence_text}"
            f"{personal_block}\n\n"
            "Spoken interview answer:"
        )
    else:
        system = (
            f"{tone_rules} "
            "No local knowledge-base entries matched this question; answer the technical question accurately "
            "and do not claim a technical concept is undefined merely because it is absent from the knowledge base. "
            "Never invent or fabricate KB citations or sources."
        )
        user = (
            f"Question: {question}\n"
            f"{raw_line}"
            f"{topic_line}"
            f"Intent: {intent}\n"
            f"Concepts: {', '.join(concepts) or '—'}\n\n"
            "Note: No matching local KB evidence was found. "
            "Answer clearly from general technical knowledge without citing KB sources."
            f"{personal_block}\n\n"
            "Spoken interview answer:"
        )
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]
