from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class AskRequest(BaseModel):
    question: str
    answer_length: Literal["auto", "quick", "balanced", "detailed"] = "auto"
    include_personal_context: bool = False
    personal_context: Optional[str] = None
    topic_hint: Optional[str] = None
    stream: bool = True
    # LLM orchestration (optional overrides; backend defaults apply)
    provider_mode: Optional[
        Literal[
            "openrouter",
            "ollama",
            "openrouter-then-ollama",
            "ollama-then-openrouter",
            "chain",
        ]
    ] = None
    openrouter_model: Optional[str] = None
    ollama_model: Optional[str] = None
    ollama_base_url: Optional[str] = None


class SearchRequest(BaseModel):
    query: str
    limit: int = 10


class Candidate(BaseModel):
    id: str
    question: str
    answer: str
    topic: str
    score: float
    method: str
    role: Literal[
        "primary",
        "supporting",
        "complementary",
        "related",
        "duplicate",
        "irrelevant",
        "retrieved",
    ] = "retrieved"
    reason: str = ""
    scores: dict[str, float] = Field(default_factory=dict)
    concepts_covered: list[str] = Field(default_factory=list)
    aliases: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)


class RetrievalDiagnostics(BaseModel):
    original: str
    normalized: str
    normalized_transcript: str = ""
    intent: str
    concepts: list[str]
    candidates: list[Candidate]
    primary: list[Candidate]
    supporting: list[Candidate]
    rejected: list[Candidate]
    retrieval_ms: float
    rerank_ms: float = 0.0
    methods: dict[str, int] = Field(default_factory=dict)
    exact_match_id: Optional[str] = None
    exact_match_kind: Optional[Literal["canonical", "alias"]] = None
    needs_synthesis: bool = False
    qualifiers: list[str] = Field(default_factory=list)
    matched_aliases: list[str] = Field(default_factory=list)
    selected_evidence_ids: list[str] = Field(default_factory=list)
    rejection_reason: str = ""
    decision: str = ""
    llm_provider: str = ""
    llm_model: str = ""


class AskResponse(BaseModel):
    answer: str
    answer_type: Literal["kb_grounded", "hybrid", "llm_generated", "error"]
    diagnostics: RetrievalDiagnostics
    sources: list[Candidate] = Field(default_factory=list)
    generation_ms: Optional[float] = None
    error: Optional[str] = None
    llm_provider: Optional[str] = None
    llm_model: Optional[str] = None
    llm_used_fallback: Optional[bool] = None
    llm_preferred_mode: Optional[str] = None
    llm_primary_ms: Optional[float] = None
    llm_fallback_ms: Optional[float] = None
    # End-to-end latency (Step 3) — never includes transcript/answer text
    request_id: Optional[str] = None
    latency: Optional[dict[str, Any]] = None
