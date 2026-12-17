"""Expected modes / evidence for the 40 manual KB-answer questions.

IDs audited against data/questions.v2.json — no fabricated records.
Source attribution = contributing selected only.
"""

from __future__ import annotations

from typing import Any

# Stable IDs from questions.v2.json
EVENT_LOOP = "javascript-javascript-execution-1d1i8pa"
HOISTING = "javascript-core-javascript-crmnq6"
LIBUV = "node-js-node-runtime-s44aiz"
NEXT_TICK = "node-js-node-runtime-1uienmm"
JS_EXECUTE = "javascript-javascript-execution-2j9lyc"
DI_NEST = "nestjs-nestjs-architecture-gy5qmt"
WHY_NEST = "nestjs-nestjs-architecture-z68v30"
JWT_E2E = "node-js-authentication-and-operations-b2vm9c"
JWT_FLOW = "node-js-authentication-and-operations-s18stf"
JWT_STRUCT = "node-js-authentication-and-operations-fzmyzm"
JWT_MW = "coding-node-coding-14tlff7"
AUTH_DESIGN = "system-design-architecture-scenarios-q2rs2x"
AUTH_VS_AUTHZ = "node-js-authentication-and-operations-i2bt1s"
ACID = "sql-transactions-and-sql-1xkg35r"
PG_VS_MONGO = "mongodb-database-selection-12f96m4"
CHOOSE_MONGO = "mongodb-database-selection-1vhpk9q"
CHOOSE_PG = "sql-database-selection-yz74l2"
SQL_OPT = "sql-query-optimization-1cq7wuz"
SQL_INDEX_EVERY = "sql-query-optimization-zml3t"
SQL_COMPOSITE = "sql-query-optimization-1uwwdb1"
SQL_EXPLAIN = "sql-query-optimization-150jvx4"
SQL_IGNORE_IDX = "sql-query-optimization-1wkb9kx"
SQL_COVERING = "sql-query-optimization-lbqst9"
HTTP_STATE = "node-js-http-fundamentals-1hkckkv"
CLUSTER = "node-js-node-runtime-1kd2gl7"
PROPS_STATE = "react-react-core-1t5a7kt"
CONTEXT_ENOUGH = "react-state-and-props-uje7eh"
REACT_MEMO = "react-hooks-and-optimization-1jtqet0"
POD = "devops-kubernetes-core-1res70y"
POD_DEP_SVC = "devops-kubernetes-core-in544z"
WHY_NODE = "node-js-node-backend-core-1jguo2z"
SECURE_API = "node-js-api-design-and-security-b5l5c"
LOAD_BALANCER = "system-design-scalability-and-reliability-d1l4ov"
API_GATEWAY = "system-design-scalability-and-reliability-9sgbs3"
AVOID_MS = "system-design-design-framework-1m9qfi4"
ETL_USED = "devops-etl-pipelines-j1rpap"
DESIGN_START = "system-design-design-framework-1g1zg3x"
PREPARE_SYSTEMS = "system-design-design-framework-29eqed"
WHY_RAG = "ai-experience-ai-discussion-ue1ted"
RESUME = "first-round-intro-resume-walkthrough-1gul1gk"
CHALLENGING = "hr-behavioral-behavioral-questions-1acxar1"

# Mode: direct_kb | hybrid | llm_only
# fallback: none | llm (hybrid/llm_only always imply llm available)
# must_include: at least one of these IDs in selected evidence (if non-empty list)
# must_exclude: none of these may appear in selected evidence
# allow_empty_evidence: for llm_only with no contributing KB

CASES: list[dict[str, Any]] = [
    {
        "n": 1,
        "q": "What is the JavaScript event loop?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [EVENT_LOOP],
        "must_exclude": [],
    },
    {
        "n": 2,
        "q": "Explain event loop in JavaScript.",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [EVENT_LOOP],
        "must_exclude": [],
    },
    {
        "n": 3,
        "q": "What is hoisting in JavaScript?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [HOISTING],
        "must_exclude": [],
    },
    {
        "n": 4,
        "q": "What is the temporal dead zone?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [HOISTING],  # only KB mention of TDZ
        "must_exclude": [],
        "partial": True,
        "mode_alt": ["direct_kb"],  # hoisting answer mentions TDZ
    },
    {
        "n": 5,
        "q": "What is dependency injection?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [DI_NEST],
        "must_exclude": [],
    },
    {
        "n": 6,
        "q": "Explain JWT authentication.",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [JWT_E2E, JWT_FLOW, JWT_STRUCT],
        "must_exclude": [],
        "primary_prefer": [JWT_E2E, JWT_FLOW, JWT_STRUCT],
    },
    {
        "n": 7,
        "q": "What is the difference between SQL and NoSQL?",
        "mode": "hybrid",
        "fallback": "llm",
        # No dedicated NoSQL row — PG/Mongo/ACID are the real KB sides; SQL-opt alone is wrong
        "must_include": [ACID, PG_VS_MONGO, CHOOSE_MONGO, CHOOSE_PG],
        "must_exclude": [SQL_OPT],
        "partial": True,
        "mode_alt": ["llm_only", "direct_kb"],
        "allow_empty_evidence": True,
    },
    {
        "n": 8,
        "q": "How does the Node.js event loop work?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [EVENT_LOOP],
        "must_exclude": [],
        "also_ok": [LIBUV, NEXT_TICK],
    },
    {
        "n": 9,
        "q": "Explain the role of libuv in Node.js.",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [LIBUV],
        "must_exclude": [],
    },
    {
        "n": 10,
        "q": "What is the difference between process.nextTick and setImmediate?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [NEXT_TICK],
        "must_exclude": [],
    },
    {
        "n": 11,
        "q": "How does JavaScript execute synchronous and asynchronous code?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [JS_EXECUTE],
        "must_exclude": [],
    },
    {
        "n": 12,
        "q": "Explain dependency injection and how it works in NestJS.",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [DI_NEST],
        "must_exclude": [],
        "also_ok": [WHY_NEST],
    },
    {
        "n": 13,
        "q": "How does JWT authentication work from login to API authorization?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [JWT_E2E],
        "must_exclude": [],
    },
    {
        "n": 14,
        "q": "Compare SQL and MongoDB, including their data models and use cases.",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [PG_VS_MONGO, CHOOSE_MONGO],
        "must_exclude": [],
        "partial": True,
        "mode_alt": ["direct_kb"],
    },
    {
        "n": 15,
        "q": "What is the difference between the call stack and event loop?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [EVENT_LOOP, JS_EXECUTE],
        "must_exclude": [],
        "mode_alt": ["hybrid"],
    },
    {
        "n": 16,
        "q": "Stateful vs stateless components in React.",
        # No React stateful/stateless rows in KB — HTTP APIs must never be evidence.
        # Props vs State may partially cover; allow hybrid/direct only if React-aligned.
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [HTTP_STATE],
        "allow_empty_evidence": True,
        "mode_alt": ["hybrid", "direct_kb"],
        "react_aligned_only": True,
    },
    {
        "n": 17,
        "q": "Difference between authentication and authorization.",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [AUTH_VS_AUTHZ],
        "must_exclude": [],
    },
    {
        "n": 18,
        "q": "SQL vs MongoDB: when should I use each?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [PG_VS_MONGO, CHOOSE_MONGO],
        "must_exclude": [],
        "mode_alt": ["hybrid"],
    },
    {
        "n": 19,
        "q": "Difference between Node.js cluster and worker threads.",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [CLUSTER],
        "must_exclude": [],
    },
    {
        "n": 20,
        "q": "Difference between synchronous and asynchronous execution in JavaScript.",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [JS_EXECUTE],
        "must_exclude": [],
        "mode_alt": ["hybrid"],
    },
    {
        "n": 21,
        "q": "How does dependency injection work in NestJS?",
        "mode": "direct_kb",
        "fallback": "none",
        "must_include": [DI_NEST],
        "must_exclude": [],
    },
    {
        "n": 22,
        "q": "How does React manage component state?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [PROPS_STATE, CONTEXT_ENOUGH],
        "must_exclude": [],
        "partial": True,
        "mode_alt": ["direct_kb"],
    },
    {
        "n": 23,
        "q": "How does Kubernetes schedule pods?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [POD, POD_DEP_SVC],
        "must_exclude": [],
        "partial": True,
        "mode_alt": ["direct_kb", "llm_only"],
        "allow_empty_evidence": True,
    },
    {
        "n": 24,
        "q": "How do database indexes improve query performance?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [
            SQL_INDEX_EVERY,
            SQL_COMPOSITE,
            SQL_COVERING,
            SQL_OPT,
            SQL_IGNORE_IDX,
        ],
        "must_exclude": [CHALLENGING],
        "partial": True,
        "mode_alt": ["direct_kb"],
    },
    {
        "n": 25,
        "q": "How does Node.js handle concurrent requests?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [WHY_NODE, EVENT_LOOP],
        "must_exclude": [],
        "partial": True,
        "mode_alt": ["direct_kb"],
    },
    {
        "n": 26,
        "q": "How do you secure REST APIs using JWT?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [SECURE_API, JWT_E2E, JWT_FLOW, JWT_MW],
        "must_exclude": [],
        "partial": True,
        "mode_alt": ["direct_kb"],
    },
    {
        "n": 27,
        "q": "How does MongoDB aggregation work?",
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [],
        "allow_empty_evidence": True,
    },
    {
        "n": 28,
        "q": "My Node.js API is blocking the event loop. How would you investigate it?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [EVENT_LOOP, WHY_NODE],
        "must_exclude": [],
        "partial": True,
    },
    {
        "n": 29,
        "q": "My React component is rendering repeatedly. What could be the reason?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [REACT_MEMO],
        "must_exclude": [],
        "partial": True,
    },
    {
        "n": 30,
        "q": "An API returns 401 even though I have a valid JWT. What should I check?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [JWT_MW, JWT_E2E, JWT_FLOW],
        "must_exclude": [],
        "partial": True,
    },
    {
        "n": 31,
        "q": "A Kubernetes pod is stuck in Pending state. What could be wrong?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [POD, POD_DEP_SVC],
        "must_exclude": [],
        "partial": True,
    },
    {
        "n": 32,
        "q": "A SQL query is slow despite having indexes. How would you troubleshoot it?",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [SQL_OPT, SQL_EXPLAIN, SQL_IGNORE_IDX],
        "must_exclude": [LOAD_BALANCER, DESIGN_START, CHALLENGING],
        "partial": True,
    },
    {
        "n": 33,
        "q": "Explain Kubernetes pod scheduling with a detailed scheduler implementation walkthrough.",
        "mode": "hybrid",
        "fallback": "llm",
        "must_include": [POD, POD_DEP_SVC],
        "must_exclude": ["docker-docker-basics-17itbcw"],
        "partial": True,
        "also_ok": [POD, POD_DEP_SVC],
    },
    {
        "n": 34,
        "q": "Design a globally distributed payment processing system handling one million transactions per second.",
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [LOAD_BALANCER, API_GATEWAY],
        "allow_empty_evidence": True,
    },
    {
        "n": 35,
        "q": "Explain the internal architecture of the V8 garbage collector in detail.",
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [],
        "allow_empty_evidence": True,
    },
    {
        "n": 36,
        "q": "How would you implement distributed tracing across 20 microservices?",
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [AVOID_MS, ETL_USED, LOAD_BALANCER],
        "allow_empty_evidence": True,
    },
    {
        "n": 37,
        "q": "Design a multi-region database failover strategy with zero data loss.",
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [],
        "allow_empty_evidence": True,
        # prepare-systems list is not failover strategy evidence
        "mode_alt": ["hybrid"],
    },
    {
        "n": 38,
        "q": "What is the capital of Japan?",
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [],
        "allow_empty_evidence": True,
    },
    {
        "n": 39,
        "q": "Explain how photosynthesis works.",
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [RESUME],
        "allow_empty_evidence": True,
    },
    {
        "n": 40,
        "q": "What are the latest developments in quantum computing?",
        "mode": "llm_only",
        "fallback": "llm",
        "must_include": [],
        "must_exclude": [WHY_RAG],
        "allow_empty_evidence": True,
    },
]
