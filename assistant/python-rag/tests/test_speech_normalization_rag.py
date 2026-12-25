"""Regressions for speech-to-tech normalization, query analysis, retrieval, and fallback answers."""

from __future__ import annotations

import asyncio
import json
import sqlite3
from pathlib import Path

import pytest

from app.config import Settings
from app.core.answer_generator import AnswerGenerator
from app.core.normalize import (
    fingerprint_question,
    normalize_query,
    normalize_speech_with_details,
    normalize_transcript,
)
from app.core.query_analyzer import analyze_query
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine
from app.embeddings.embedding_service import EmbeddingService
from app.llm.providers.base import ProviderResult
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest
from app.storage.database import init_db
from app.storage.repository import KnowledgeRepository


class CaptureLlm:
    def __init__(self, text: str = "Next.js is a React framework for full-stack web apps."):
        self.calls: list[list[dict[str, str]]] = []
        self.text = text

    async def complete(
        self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None
    ):
        self.calls.append(messages)
        return ProviderResult(text=self.text, provider="openrouter", model="test-model")

    async def stream(
        self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None
    ):
        self.calls.append(messages)
        yield self.text


def _engine(repo: KnowledgeRepository, settings: Settings, reranker=None) -> RetrievalEngine:
    return RetrievalEngine(
        repo,
        settings,
        EmbeddingService("x", enabled=False),
        reranker or CrossEncoderReranker("y", enabled=False),
    )


# --- Phase 7.1: Speech normalization ---


@pytest.mark.parametrize(
    "raw,expected",
    [
        # Next.js
        ("What is next dot j s?", "What is Next.js?"),
        ("What is next dot js?", "What is Next.js?"),
        ("What is next dot JS?", "What is Next.js?"),
        ("What is next J S?", "What is Next.js?"),
        ("Explain next js", "Explain Next.js"),
        ("What is nextjs?", "What is Next.js?"),
        ("1. What is next dot j s?", "What is Next.js?"),
        ("1) What is next dot js?", "What is Next.js?"),
        ("Q1: Explain nextjs", "Explain Next.js"),
        ("Question 2: What is next js?", "What is Next.js?"),
        ("- Explain next slash image", "Explain next/image"),
        ("• What is app router in next dot js?", "What is App Router in Next.js?"),
        # Node.js (unambiguous + contextual "no js")
        ("What is node dot j s?", "What is Node.js?"),
        ("What is node dot js?", "What is Node.js?"),
        ("What is node dot JS?", "What is Node.js?"),
        ("What is node J S?", "What is Node.js?"),
        ("Explain node js", "Explain Node.js"),
        ("What is nodejs?", "What is Node.js?"),
        ("what is no js", "what is Node.js"),
        ("Explain no js event loop", "Explain Node.js event loop"),
        ("no js vs python", "Node.js vs python"),
        # React / Vue / NestJS / Express / Nuxt
        ("What is react js?", "What is React?"),
        ("What is react dot js?", "What is React?"),
        ("What is react dot j s?", "What is React?"),
        ("What is reactjs?", "What is React?"),
        ("Explain react dot memo", "Explain React.memo"),
        ("Explain react dot lazy", "Explain React.lazy"),
        ("What is vue dot js?", "What is Vue.js?"),
        ("What is vue dot j s?", "What is Vue.js?"),
        ("What is vuejs?", "What is Vue.js?"),
        ("What is nest js?", "What is NestJS?"),
        ("What is nest dot js?", "What is NestJS?"),
        ("What is nest dot j s?", "What is NestJS?"),
        ("What is nestjs?", "What is NestJS?"),
        ("What is express j s?", "What is Express.js?"),
        ("What is express dot js?", "What is Express.js?"),
        ("What is expressjs?", "What is Express.js?"),
        ("What is nuxt dot js?", "What is Nuxt.js?"),
        # Languages & DBs
        ("Explain type script", "Explain TypeScript"),
        ("What is type-script?", "What is TypeScript?"),
        ("What is java script?", "What is JavaScript?"),
        ("Explain java-script closures", "Explain JavaScript closures"),
        ("What is mongo db?", "What is MongoDB?"),
        ("What is mongodb?", "What is MongoDB?"),
        ("What is post gress?", "What is PostgreSQL?"),
        ("What is post gress q l?", "What is PostgreSQL?"),
        ("What is postgresql?", "What is PostgreSQL?"),
        ("What is my sequel?", "What is MySQL?"),
        ("What is my s q l?", "What is MySQL?"),
        ("What is graph q l?", "What is GraphQL?"),
        ("What is graphql?", "What is GraphQL?"),
        # Infra, auth, protocols
        ("What is k eight s?", "What is Kubernetes?"),
        ("Explain k 8 s pods", "Explain Kubernetes pods"),
        ("What is docker?", "What is Docker?"),
        ("How does redis caching work?", "How does Redis caching work?"),
        ("What is o auth?", "What is OAuth?"),
        ("Explain j w t authentication", "Explain JWT authentication"),
        ("What is rest a p i?", "What is REST API?"),
        ("What is g r p c?", "What is gRPC?"),
        ("What is web socket?", "What is WebSocket?"),
        ("Explain c i slash c d", "Explain CI/CD"),
        ("Explain c i c d pipelines", "Explain CI/CD pipelines"),
        ("What is a w s lambda?", "What is AWS lambda?"),
        # File extensions & compounds
        ("How does error dot tsx work?", "How does error.tsx work?"),
        ("What is user underscore id?", "What is user_id?"),
        ("How does server dash side rendering work?", "How does server-side rendering work?"),
        ("What is s s r in next dot j s?", "What is SSR in Next.js?"),
        ("What is o r m?", "What is ORM?"),
    ],
)
def test_speech_normalization_canonical_forms(raw: str, expected: str):
    assert normalize_transcript(raw) == expected


@pytest.mark.parametrize(
    "ordinary",
    [
        "What is the next step?",
        "What happens next?",
        "Please take a note of the dot on the page.",
        "Do you know why the dot product is zero?",
        "There is no js error in the console.",
        "No, js is enabled in this browser.",
        "Flatten nested arrays.",
        "We want to underscore the importance of testing.",
        "Made a quick dash for the exit.",
        "How does the server react to load?",
        "Express your thoughts clearly.",
        "A good view of the problem.",
    ],
)
def test_speech_normalization_preserves_ordinary_words(ordinary: str):
    assert normalize_transcript(ordinary) == ordinary
    assert normalize_speech_with_details(ordinary).matched_aliases == []


def test_normalize_query_backward_compat_and_speech():
    assert normalize_query("Hello World???") == "hello world"
    assert normalize_query("What is next dot j s?") == "what is next.js"
    assert fingerprint_question("What is next dot j s?") == fingerprint_question("What is Next.js?")


# --- Phase 7.2: Query analysis ---


def test_query_analysis_nextjs_and_siblings():
    a1 = analyze_query("What is next dot j s?")
    assert a1.original == "What is next dot j s?"
    assert a1.normalized_transcript == "What is Next.js?"
    assert a1.intent == "definition"
    assert a1.concepts == ["next.js"]
    assert "Next.js" in a1.qualifiers
    assert a1.matched_aliases == ["next dot j s -> Next.js"]

    a2 = analyze_query("What is Next.js?")
    assert a2.intent == "definition"
    assert a2.concepts == ["next.js"]
    assert "Next.js" in a2.qualifiers

    a3 = analyze_query("Explain Next.js server actions.")
    assert a3.intent == "definition"
    assert a3.concepts == ["server actions"]
    assert "Next.js" in a3.qualifiers

    a4 = analyze_query("How does Next.js SSR work?")
    assert a4.intent == "definition"
    assert a4.concepts == ["ssr"]
    assert "Next.js" in a4.qualifiers

    a5 = analyze_query("What is the difference between Next.js and React?")
    assert a5.intent == "comparison"
    assert a5.concepts == ["Next.js", "React"]
    assert "Next.js" in a5.qualifiers and "React" in a5.qualifiers

    a6 = analyze_query("Explain use server in Next.js.")
    assert a6.intent == "definition"
    assert a6.concepts == ["use server"]
    assert "Next.js" in a6.qualifiers

    a7 = analyze_query("What is Node.js event loop?")
    assert a7.intent == "definition"
    assert a7.concepts == ["event loop"]
    assert "Node.js" in a7.qualifiers

    a8 = analyze_query("Explain NestJS guards.")
    assert a8.intent == "definition"
    assert a8.concepts == ["guards"]
    assert "NestJS" in a8.qualifiers


# --- Phase 7.3: Retrieval & FTS ---


def _seed_tech_kb(repo: KnowledgeRepository) -> None:
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="nextjs-def",
                question="What is Next.js?",
                answer="Next.js is a full-stack React framework supporting SSR, SSG, and Server Components.",
                topic="Next js",
                aliases=["Explain Next.js", "NextJS overview"],
                tags=["Next.js", "React", "SSR"],
            ),
            KnowledgeRecordIn(
                id="nextjs-ssr",
                question="What is SSR in Next.js?",
                answer="SSR renders HTML on the server per request in Next.js.",
                topic="Next js",
                tags=["SSR", "Next.js"],
            ),
            KnowledgeRecordIn(
                id="nextjs-sa",
                question="What are Server Actions and how do you secure them?",
                answer="A Server Action is an async function marked 'use server' in Next.js.",
                topic="Next js",
                tags=["server-actions", "use server"],
            ),
            KnowledgeRecordIn(
                id="react-def",
                question="What is React?",
                answer="React is a declarative UI library for building component-based interfaces.",
                topic="React",
                aliases=["ReactJS"],
                tags=["React", "UI"],
            ),
            KnowledgeRecordIn(
                id="nested-arrays",
                question="Flatten nested arrays.",
                answer="Use recursion or Array.prototype.flat(Infinity).",
                topic="JavaScript",
                tags=["arrays"],
            ),
            KnowledgeRecordIn(
                id="nestjs-guards",
                question="How do Guards work in NestJS?",
                answer="NestJS guards implement CanActivate to authorize requests before route handlers.",
                topic="NestJS",
                tags=["guards", "authorization"],
            ),
        ]
    )
    repo.rebuild_fts()


def test_spoken_and_typed_nextjs_retrieve_equivalent_records(repo, settings):
    _seed_tech_kb(repo)
    eng = _engine(repo, settings)

    typed = eng.search("What is Next.js?")
    spoken = eng.search("What is next dot j s?")
    assert typed.exact_match_id == "nextjs-def"
    assert spoken.exact_match_id == "nextjs-def"
    assert [c.id for c in spoken.primary] == [c.id for c in typed.primary]
    assert spoken.normalized_transcript == "What is Next.js?"
    assert spoken.matched_aliases == ["next dot j s -> Next.js"]

    # Subtopic / spoken directive queries also match identically
    sa_spoken = eng.search("Explain next js server actions")
    assert any(c.id == "nextjs-sa" for c in sa_spoken.primary + sa_spoken.supporting)

    use_server_spoken = eng.search("Explain use server in next dot j s.")
    assert any(c.id == "nextjs-sa" for c in use_server_spoken.primary + use_server_spoken.supporting)

    ssr_spoken = eng.search("What is SSR in next dot j s?")
    assert ssr_spoken.exact_match_id == "nextjs-ssr"

    # Multi-sentence STT self-correction matches final standalone question
    eng.repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="nextjs-api-routes",
                question="What are API routes in Next.js?",
                answer="Built-in backend endpoints inside a Next.js app.",
                topic="Next js",
            )
        ]
    )
    eng.repo.rebuild_fts()
    multi = eng.search("What are API routes in the next? What are API routes in Next.js?")
    assert multi.exact_match_id == "nextjs-api-routes"
    assert multi.concepts == ["api routes"]
    assert "Next.js" in multi.qualifiers


def test_irrelevant_records_not_selected_for_nestjs_or_bare_tech(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="nextjs-ssr",
                question="What is SSR in Next.js?",
                answer="SSR renders HTML on the server per request.",
                topic="Next js",
            ),
            KnowledgeRecordIn(
                id="nested-arrays",
                question="Flatten nested arrays.",
                answer="Use Array.prototype.flat(Infinity).",
                topic="JavaScript",
            ),
        ]
    )
    repo.rebuild_fts()
    gen = AnswerGenerator(_engine(repo, settings), CaptureLlm(), settings)

    # Bare "What is Next.js?" must NOT falsely return "What is SSR in Next.js?"
    plan_next = gen.plan(AskRequest(question="What is next dot j s?"))
    assert plan_next.decision == "llm_only"
    assert plan_next.evidence == []

    # Spoken "What is nest js?" must NOT falsely match "Flatten nested arrays."
    plan_nest = gen.plan(AskRequest(question="What is nest js?"))
    assert plan_nest.decision == "llm_only"
    assert plan_nest.evidence == []


def test_comparison_retrieves_both_sides_and_aliases_tags_searchable(repo, settings):
    _seed_tech_kb(repo)
    eng = _engine(repo, settings)

    # Comparison retrieves both Next.js and React records
    comp = eng.search("What is the difference between next js and react?")
    ids = {c.id for c in comp.primary + comp.supporting}
    assert {"nextjs-def", "react-def"} <= ids

    # Alias exact matching works
    alias_diag = eng.search("NextJS overview")
    assert alias_diag.exact_match_id == "nextjs-def"
    assert alias_diag.exact_match_kind == "alias"

    # Tags are indexed in FTS
    tag_hits = repo.fts_search("authorization", limit=5)
    assert any(rid == "nestjs-guards" for rid, _ in tag_hits)


def test_reranker_receives_normalized_query(repo, settings):
    _seed_tech_kb(repo)
    seen_queries: list[str] = []

    class RecordingReranker:
        enabled = True
        ready = True
        error = None

        def rerank(self, query: str, docs: list[tuple[str, str]], top_k: int):
            seen_queries.append(query)
            return [(rid, 0.9) for rid, _ in docs[:top_k]]

    eng = _engine(repo, settings, reranker=RecordingReranker())
    eng.search("What is next dot j s?")
    assert seen_queries == ["What is Next.js?"]


def test_v2_to_v3_fts_tags_migration(tmp_path: Path):
    db_path = tmp_path / "legacy_v2.sqlite3"
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.executescript(
        """
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        INSERT INTO meta(key, value) VALUES ('schema_version', '2');
        CREATE TABLE knowledge_records (
          id TEXT PRIMARY KEY, question TEXT NOT NULL, answer TEXT NOT NULL,
          topic TEXT NOT NULL, topic_key TEXT NOT NULL,
          subtopics_json TEXT NOT NULL DEFAULT '[]', difficulty TEXT,
          aliases_json TEXT NOT NULL DEFAULT '[]', tags_json TEXT NOT NULL DEFAULT '[]',
          status TEXT NOT NULL DEFAULT 'active', origin TEXT NOT NULL DEFAULT 'imported',
          source_json TEXT, sources_json TEXT NOT NULL DEFAULT '[]', code TEXT,
          content_hash TEXT, created_at TEXT, updated_at TEXT
        );
        CREATE VIRTUAL TABLE knowledge_fts USING fts5(
          id UNINDEXED, question, answer, topic, aliases, tokenize = 'porter unicode61'
        );
        CREATE TABLE embeddings (
          record_id TEXT NOT NULL, model TEXT NOT NULL, dim INTEGER NOT NULL,
          vector BLOB NOT NULL, content_hash TEXT, updated_at TEXT,
          PRIMARY KEY (record_id, model)
        );
        INSERT INTO knowledge_records(id, question, answer, topic, topic_key, tags_json, status)
        VALUES ('r1', 'How do Guards work?', 'Check auth.', 'NestJS', 'nestjs', '["rbac-tag"]', 'active');
        """
    )
    init_db(conn)
    repo = KnowledgeRepository(conn)
    hits = repo.fts_search("rbac-tag", limit=5)
    assert any(rid == "r1" for rid, _ in hits)
    conn.close()


# --- Phase 7.4: Answer generation & diagnostics ---


def test_answer_generation_kb_grounded_and_llm_fallback_diagnostics(repo, settings):
    _seed_tech_kb(repo)
    llm = CaptureLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)

    # 1) KB grounded response for spoken Next.js query
    resp_kb = asyncio.run(gen.ask(AskRequest(question="What is next dot j s?")))
    assert resp_kb.answer_type == "kb_grounded"
    assert "Next.js" in resp_kb.answer
    assert resp_kb.diagnostics.original == "What is next dot j s?"
    assert resp_kb.diagnostics.normalized_transcript == "What is Next.js?"
    assert resp_kb.diagnostics.matched_aliases == ["next dot j s -> Next.js"]
    assert resp_kb.diagnostics.selected_evidence_ids == ["nextjs-def"]
    assert resp_kb.diagnostics.decision == "direct_kb"
    assert resp_kb.diagnostics.methods["fts"] >= 1
    assert resp_kb.diagnostics.methods["dense"] == 0
    assert len(llm.calls) == 0

    # 2) Missing KB entry -> LLM generated with normalized query & clear fallback prompt
    resp_llm = asyncio.run(gen.ask(AskRequest(question="Explain k eight s ingress")))
    assert resp_llm.answer_type == "llm_generated"
    assert resp_llm.sources == []
    assert resp_llm.llm_provider == "openrouter"
    assert resp_llm.llm_model == "test-model"
    assert resp_llm.diagnostics.original == "Explain k eight s ingress"
    assert resp_llm.diagnostics.normalized_transcript == "Explain Kubernetes ingress"
    assert resp_llm.diagnostics.matched_aliases == ["k eight s -> Kubernetes"]
    assert resp_llm.diagnostics.selected_evidence_ids == []
    assert resp_llm.diagnostics.decision == "llm_only"
    assert resp_llm.diagnostics.rejection_reason
    assert resp_llm.diagnostics.llm_provider == "openrouter"
    assert resp_llm.diagnostics.llm_model == "test-model"

    sys_msg = llm.calls[0][0]["content"]
    user_msg = llm.calls[0][1]["content"]
    assert "Explain Kubernetes ingress" in user_msg
    assert "do not claim a technical concept is undefined" in sys_msg.lower()
    assert "first person" in sys_msg.lower()


def test_nextjs_stt_slip_generate_static_perms_and_token_budgets(repo, settings):
    from app.core.answer_generator import token_budget_for
    from app.llm.openai_compat import _effective_max_tokens

    norm = normalize_transcript("generate static perms work in the app router for dynamic routes.")
    assert norm == "generateStaticParams work in the App Router for dynamic routes."

    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="next-gen-static-params",
                question="How does static generation work in the App Router (generateStaticParams)?",
                answer="I use generateStaticParams on dynamic routes to prerender params at build time.",
                topic="Next js",
                tags=["Next.js", "App Router", "generateStaticParams"],
            )
        ]
    )
    repo.rebuild_fts()
    diag = _engine(repo, settings).search("generate static perms work in the app router for dynamic routes.")
    assert any(c.id == "next-gen-static-params" for c in diag.primary + diag.supporting)

    assert token_budget_for(settings, "quick") >= 200
    assert token_budget_for(settings, "detailed") >= 550
    assert _effective_max_tokens("openai/gpt-oss-20b", 280) > 280
    assert _effective_max_tokens("llama-3.1-8b-instant", 280) == 280


def test_groq_gpt_oss_defaults_and_reasoning_params():
    from app.llm.openai_compat import _default_reasoning_body
    from app.llm.provider_config import LlmRuntimeConfig
    from app.llm.registry import DEFAULT_GROQ_MODEL, default_specs

    assert DEFAULT_GROQ_MODEL == "openai/gpt-oss-20b"
    assert default_specs()["groq"].model == "openai/gpt-oss-20b"
    assert LlmRuntimeConfig().groq_model == "openai/gpt-oss-20b"

    body = _default_reasoning_body("https://api.groq.com/openai/v1", "openai/gpt-oss-20b")
    assert body == {"reasoning_effort": "low", "include_reasoning": False}
    assert "reasoning_format" not in body


def test_prompt_includes_raw_transcript_topic_hint_and_no_secret_leak(repo, settings):
    from app.llm.prompts import build_messages

    msgs = build_messages(
        "What is Next.js?",
        "definition",
        ["next.js"],
        [],
        personal="SECRET_RESUME_LINE_DO_NOT_INCLUDE",
        raw_transcript="What is next dot j s?",
        topic_hint="Next js",
    )
    sys_msg = msgs[0]["content"]
    usr_msg = msgs[1]["content"]
    assert "speech transcript" in sys_msg.lower()
    assert "recognition errors" in sys_msg.lower()
    assert "no recognized definition" in sys_msg.lower()
    assert "ask for a repeat" in sys_msg.lower()
    assert "Question: What is Next.js?" in usr_msg
    assert "Raw transcript: What is next dot j s?" in usr_msg
    assert "Topic hint: Next js" in usr_msg
    assert "SECRET_RESUME_LINE_DO_NOT_INCLUDE" in usr_msg

    # When personal_context setting is off, AnswerGenerator must NEVER pass personal text
    llm = CaptureLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    asyncio.run(
        gen.ask(
            AskRequest(
                question="What is next dot j s?",
                include_personal_context=False,
                personal_context="TOP_SECRET_API_KEY_OR_RESUME",
                topic_hint="Next js",
            )
        )
    )
    sent_blob = "\n".join(m["content"] for m in llm.calls[0])
    assert "TOP_SECRET_API_KEY_OR_RESUME" not in sent_blob
    assert "Raw transcript: What is next dot j s?" in sent_blob
    assert "Topic hint: Next js" in sent_blob
