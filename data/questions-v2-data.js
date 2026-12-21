window.QUESTIONS_V2_DATA = [
  {
    "id": "first-round-intro-two-minute-introduction-gs4rpi",
    "topic": "Introduction",
    "category": "Tell Me About Yourself",
    "question": "Tell me about yourself.",
    "answer": "I'm a Senior Software Engineer with over 7 years of experience in full-stack development, primarily working with JavaScript, TypeScript, Node.js, NestJS, React and PostgreSQL.\n\nCurrently, I'm working at Hexaware Technologies, where I've been involved in developing Tensai, an enterprise IT operations and analytics platform. One of my key areas of contribution has been CI Manager, also known as Meta Ops, where I worked on automating configuration item onboarding, maintenance workflows, bulk operations and ServiceNow task management. This involved building backend APIs, integrating with ServiceNow and Elasticsearch, and improving operational efficiency.\n\nApart from my enterprise project experience, I've also worked on a separate AI-powered ServiceNow Knowledge Base RAG solution. I worked on the document ingestion pipeline, knowledge processing, chunking, Elasticsearch-based retrieval using ELSER, and LLM integration to generate context-aware answers from knowledge articles.\n\nMy core strength is backend and full-stack engineering, particularly API development, integrations, database optimization and building scalable applications. I'm now looking for an opportunity where I can take greater technical ownership and work on challenging backend and cloud-native systems.",
    "difficulty": "Easy",
    "tags": [
      "introduction",
      "summary",
      "tensai",
      "ci-manager",
      "rag"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-flow",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z"
  },
  {
    "id": "TENSAI-004",
    "topic": "CI Manager — Tensai",
    "category": "Overview and Contribution",
    "question": "Explain the CI Manager project and its business purpose.",
    "answer": "CI Manager—internally also called Meta Ops or Service Management—is a core operational module inside **Tensai**, not a standalone product. It runs inside Tensai's React shell and shares its MSAL authentication, hybrid payload encryption, and NestJS microservices (`data-integration-service`, `elk-service`, and `service-now-service`).\n\nBusiness-wise, it replaces manual ticket-and-spreadsheet work with a governed self-service control plane for operations teams. Engineers can browse configuration item (CI) inventory, onboard new servers or devices, update single or bulk monitoring thresholds and enrichment attributes, decommission CIs, and schedule maintenance windows. Every change enforces ITSM governance: it must link to an open ServiceNow `SCTASK` or `CTASK`, pass diff review, push to Elasticsearch for downstream automation pickup, and close the ServiceNow task automatically once completed.",
    "difficulty": "Medium",
    "tags": [
      "ci-manager",
      "metaops",
      "tensai",
      "itsm",
      "governance"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/metaops/MetaOpsManager.jsx",
      "data-integration-service/src/connectors/service-managment-connector.ts",
      "data-integration-service/src/services/service-management2.service.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z"
  },
  {
    "id": "current-project-metaops-and-optimization-0747040",
    "topic": "CI Manager — Tensai",
    "category": "Overview and Contribution",
    "question": "What exactly was your contribution to CI Manager?",
    "answer": "Within Tensai, CI Manager was one of my primary areas of ownership across backend APIs, workflow automation, service integrations, and supporting React UI fixes:\n\n- **Dynamic wizard & metadata APIs:** Built and maintained NestJS endpoints (`/service-management/*`) and PostgreSQL wizard tables (`Steps`, `Sections`, `Questions`, `Options`, `UserConditions`) so onboarding and modification forms adapt dynamically per account and CI category (`default`, `cpu`, `memory`, `filesystem`).\n- **Workflow & bulk automation:** Implemented backend orchestration in `ServiceManagementService2` for single CI onboarding/updates, decommissioning, and bulk CSV maintenance onboarding (up to 500 rows with IP enrichment and formula-injection sanitization).\n- **ServiceNow & Elasticsearch integration:** Wired live ServiceNow `SCTASK`/`CTASK` open-state validation, payload normalization (`coerceRowNoForElk`) and single-document Elasticsearch indexing via `elk-service`, status polling, and automated ServiceNow HTML work/close-note task closure.\n- **Reliability & UI bug fixes:** Hardened active maintenance-window edit locks and resolved duplicate ELK key bugs caused by trailing whitespace or newlines (such as `cpu_p1\\n`) in `ViewCIComponent.jsx`.",
    "difficulty": "Medium",
    "tags": [
      "ci-manager",
      "metaops",
      "tensai",
      "ownership",
      "nestjs",
      "react"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/controllers/service-managemnt.controller.ts",
      "data-integration-service/src/services/service-management.service.ts",
      "data-integration-service/src/services/service-management2.service.ts",
      "web/src/views/metaops/inventory/ViewCIComponent.jsx"
    ],
    "source": "tensai",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-18T11:00:00.000Z"
  },
  {
    "id": "TENSAI-006",
    "topic": "CI Manager — Tensai",
    "category": "Workflow and Automation",
    "question": "Explain the complete CI onboarding and maintenance workflow.",
    "answer": "Every CI onboarding, modification, bulk edit, decommission, or maintenance window request inside Tensai follows a governed 6-step flow:\n\n1. **Inventory & maintenance load:** Tensai loads current CI inventory and maintenance datasets from `elk-service` and keeps Inventory, Maintenance Window, and Previous Operations tabs mounted so switching views preserves filters.\n2. **ServiceNow task validation:** Before making changes, the operator enters a ServiceNow `SCTASK` or `CTASK` number. Tensai calls `service-now-service` to confirm the task exists and is Open (`state === '1'`).\n3. **Dynamic wizard & maintenance lock:** The UI loads tenant-filtered wizard steps, sections, and conditions. CIs currently flagged `Under-maintenance` are locked against conflicting edits.\n4. **Staging & diff review:** Changes are staged locally per task (`inventory_staged_actions_<srNumber>`) and reviewed on a summary diff screen before submission.\n5. **Normalization & Elasticsearch push:** `data-integration-service` stamps `user_name`, enforces numeric `row_no` values, and pushes the action payload to `elk-service /pushElkData` using `refresh: true` for downstream automation pickup.\n6. **Status polling & task closure:** `SRStatusDialog` polls `SR_STATUS_TRACKER` every 3 seconds. Once ELK reports `completed`, Tensai calls `service-now-service /patchData` to close the task (`state: '3'`) with structured HTML `work_notes` and `close_notes`.",
    "difficulty": "Hard",
    "tags": [
      "ci-manager",
      "workflow",
      "servicenow",
      "elasticsearch",
      "polling"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/metaops/inventory/ReviewActionsComponent.jsx",
      "web/src/views/metaops/inventory/SRStatusDialog.jsx",
      "data-integration-service/src/services/service-management2.service.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z",
    "followUpQuestions": [
      {
        "question": "How did you validate ServiceNow task status?",
        "answer": "At entry, the UI calls widget validateSRNumber, which invokes service-now-service /getData using the SCTASK or CTASK query template and checks that state === '1' (Open), returning { validateSR: true, sysId }. After pushing the payload to Elasticsearch, SRStatusDialog polls SR_STATUS_TRACKER every 3,000 ms until status reaches 'completed' or 'failed' before triggering ServiceNow closure (state: '3')."
      },
      {
        "question": "How did you prevent duplicate operations?",
        "answer": "Multiple layers prevent duplicates: CIManagementTable disables repeated review triggers via an isSubmittingReview guard; CIs actively marked 'Under-maintenance' have edit actions disabled; ServiceNowApiClient sets maxRetries = 0 on non-idempotent POST/PATCH/PUT/DELETE calls so transient 5xx responses never replay mutations; and if Elasticsearch succeeds while ServiceNow closure fails, the UI retries only UPDATE_SR_TASK without re-pushing to ELK."
      }
    ]
  },
  {
    "id": "TENSAI-064",
    "topic": "CI Manager — Tensai",
    "category": "Workflow and Automation",
    "question": "How did you automate manual operational activities?",
    "answer": "Inside Tensai's CI Manager module, we replaced repetitive manual handoffs with five automated stages:\n\n1. **Data-driven form rendering & sanitization:** The dynamic Question Wizard loads account-specific fields and automatically normalizes malformed or trailing-newline payload keys so operators do not manually fix JSON or threshold mappings.\n2. **Bulk CSV maintenance onboarding:** Instead of entering hosts one by one, operators upload a CSV (up to 500 rows) in `BrowseInstancesDialog`; the backend enriches host IPs, flags missing IPs cleanly, and neutralizes CSV formula injection.\n3. **Automated governance & collision checks:** Tensai automatically validates that the linked ServiceNow `SCTASK`/`CTASK` is Open (`state === '1'`) and locks edits on CIs already under active maintenance.\n4. **Automated payload normalization & ELK handoff:** `ServiceManagementService2` stamps user context, coerces `row_no` integers, and indexes directly into Elasticsearch with `refresh: true` for orchestrator pickup.\n5. **Automated tracking & ServiceNow closure:** Tensai polls execution status every 3 seconds and automatically patches ServiceNow to `state: '3'` with formatted `[code]<table>` work and close notes.",
    "difficulty": "Medium",
    "tags": [
      "ci-manager",
      "automation",
      "csv",
      "servicenow",
      "elasticsearch"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/metaops/maintenance/BrowseInstancesDialog.jsx",
      "data-integration-service/src/services/service-management2.service.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z"
  },
  {
    "id": "TENSAI-065",
    "topic": "CI Manager — Tensai",
    "category": "Workflow and Automation",
    "question": "How did you achieve and justify the 60% reduction in manual work?",
    "answer": "We achieved roughly 60% less manual effort by automating the repetitive execution and documentation steps inside Tensai's CI Manager while keeping ITSM governance intact.\n\n- **Previous manual workflow:** Engineers read an incoming ServiceNow `SCTASK`/`CTASK`, manually verified host details and maintenance conflicts across spreadsheets or tools, entered monitoring thresholds or bulk server lists manually, handed off payloads to automation, checked completion manually, and wrote closure notes to close the ServiceNow ticket.\n- **Automated steps:** Guided dynamic wizard entry, 500-row CSV bulk enrichment/validation, active maintenance edit locks, ServiceNow open-state validation, payload normalization + Elasticsearch push, 3-second status polling, and automated ServiceNow HTML work/close-note closure.\n- **Steps kept manual:** Initial ServiceNow change request creation (for audit/approval governance), reviewing the staged diff before submit, and manual exception retry if downstream ServiceNow closure fails.\n- **How the new workflow operates:** An operator enters an open SR number, fills the guided wizard or uploads a CSV, reviews the diff, and submits—Tensai handles validation, ELK indexing, tracking, and ServiceNow closure end to end.\n- **Calculation & baseline needed:** The calculation uses Average Handling Time: `(Manual_AHT - Automated_AHT) / Manual_AHT * 100`, where `Automated_AHT` still includes the manual SR creation and diff review steps so the figure is not inflated. Establishing a rigorous baseline requires comparing pre-automation vs post-automation handling times across identical CI onboarding, bulk maintenance, and closure tasks.\n- **How to defend it when challenged:** I state honestly up front that ~60% is an operational before-and-after workflow estimate across client environments—not an independently audited benchmark. To defend it credibly, I walk through the exact manual steps eliminated versus retained and explain how we would formalize it using ServiceNow ticket open-to-close timestamps and Tensai action logs.",
    "difficulty": "Hard",
    "tags": [
      "ci-manager",
      "60-percent",
      "metrics",
      "automation",
      "aht"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/services/service-management2.service.ts",
      "web/src/views/metaops/inventory/SRStatusDialog.jsx"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z",
    "followUpQuestions": [
      {
        "question": "How did you calculate 60%?",
        "answer": "Using per-request Average Handling Time: (Baseline_Manual_AHT - Post_Automation_AHT) / Baseline_Manual_AHT * 100. Crucially, the steps that stayed human—creating the ServiceNow SCTASK/CTASK, reviewing the diff, and handling exceptions—remain inside Post_Automation_AHT so the gain reflects real end-to-end operator time saved rather than just the automated clicks. I present it transparently as an operational estimate rather than an externally audited study."
      },
      {
        "question": "What was the original manual process?",
        "answer": "Previously, operations engineers manually opened the ServiceNow ticket, gathered server and threshold details across multiple tools or spreadsheets, checked for conflicting maintenance windows by hand, entered or updated CI records one by one, waited for or tracked downstream execution manually, and typed closure summaries back into ServiceNow."
      },
      {
        "question": "Which exact steps were automated?",
        "answer": "Five steps were automated in Tensai: (1) dynamic account-filtered Question Wizard entry and key normalization, (2) bulk CSV maintenance upload up to 500 rows with IP enrichment and formula-injection protection, (3) automated ServiceNow SCTASK/CTASK state '1' validation and Under-maintenance edit locking, (4) numeric row_no coercion and Elasticsearch push with refresh: true, and (5) 3-second status polling plus automated ServiceNow PATCH to state '3' with HTML work_notes and close_notes."
      },
      {
        "question": "What remained manual?",
        "answer": "Three governance and exception touchpoints stayed human: raising the initial ServiceNow SCTASK/CTASK for change tracking, reviewing and confirming the staged diff in ReviewActionsComponent before submitting, and clicking manual Retry or investigating exceptions if Elasticsearch or ServiceNow closure reports a failure."
      }
    ]
  },
  {
    "id": "TENSAI-071",
    "topic": "CI Manager — Tensai",
    "category": "Integrations and Challenges",
    "question": "How did you integrate ServiceNow and Elasticsearch?",
    "answer": "CI Manager does not talk to ServiceNow or Elasticsearch directly from the React UI; `data-integration-service` (`ServiceManagementService2`) orchestrates both through Tensai's dedicated backend gateways using M2M client-credentials tokens:\n\n- **ServiceNow via `service-now-service`:** Supports customer-specific auth strategies (OAuth JWT Bearer signed via Azure Key Vault, Client Credentials, Basic, Token-based, and mTLS). CI Manager calls `/getData` to verify that `SCTASK`/`CTASK` is Open (`state === '1'`) and `/patchData` to close the task (`state: '3'`) with HTML `work_notes` and `close_notes`. A per-tenant `TenantCircuitBreaker` isolates customer ServiceNow outages, and `POST`/`PATCH` calls disable 5xx retries (`maxRetries = 0`) to prevent duplicate updates.\n- **Elasticsearch via `elk-service`:** Caches tenant ELK configs in Redis (600s TTL, with bypass flags on credential updates). CI Manager reads inventory/maintenance lists and `SR_STATUS_TRACKER` status via `/getData`, and writes action payloads via `/pushElkData` using single-document `client.index({ refresh: true })` instead of `_bulk` so schema errors fail loudly and 3-second polling sees updates immediately.",
    "difficulty": "Hard",
    "tags": [
      "ci-manager",
      "servicenow",
      "elasticsearch",
      "microservices",
      "integration"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/services/service-management2.service.ts",
      "elk-service/src/app.service.ts",
      "service-now-service/src/auth/circuit-breaker/tenant-circuit-breaker.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z"
  },
  {
    "id": "TENSAI-007",
    "topic": "CI Manager — Tensai",
    "category": "Integrations and Challenges",
    "question": "What were the major technical challenges and how did you solve them?",
    "answer": "Four concrete engineering challenges came up in CI Manager:\n\n1. **Distributed partial failures (ELK vs. ServiceNow):** There is no two-phase commit across `elk-service /pushElkData`, external orchestrator execution, and `service-now-service /patchData`. If ELK finishes (`completed`) but the ServiceNow `PATCH` fails transiently, we avoid re-pushing to ELK—`SRStatusDialog` exposes a targeted Retry action that re-runs only `UPDATE_SR_TASK`. (Longer term, a PostgreSQL `ci_action_jobs` outbox state machine would remove browser polling dependency.)\n2. **Elasticsearch integer mapping rejections:** String or missing `row_no` values caused ELK indexing failures, so we added `coerceRowNoForElk` with a monotonic timestamp fallback and switched writes to single-document `client.index({ refresh: true })` so mapping issues surface immediately.\n3. **Malformed duplicate payload keys:** Legacy ELK records occasionally contained keys differing only by trailing whitespace or newlines (e.g., `cpu_p1` vs. `cpu_p1\\n`), breaking form rendering. We fixed `ViewCIComponent.jsx` to trim and lowercase keys and pick the non-empty value.\n4. **Concurrent edits & bulk CSV safety:** We cross-referenced active `Under-maintenance` records to lock edits during live maintenance windows, added formula-injection neutralization for 500-row CSV uploads, and noted the `size: 10000` ES window cap for future `search_after` pagination.",
    "difficulty": "Hard",
    "tags": [
      "ci-manager",
      "challenges",
      "error-handling",
      "data-consistency",
      "bugfix"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/metaops/inventory/ViewCIComponent.jsx",
      "web/src/views/metaops/inventory/SRStatusDialog.jsx",
      "data-integration-service/src/services/service-management2.service.ts",
      "elk-service/src/app.service.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z",
    "followUpQuestions": [
      {
        "question": "How did you handle failed automation?",
        "answer": "First, single-document client.index({ refresh: true }) fails fast if a payload violates Elasticsearch mapping, surfacing the error immediately rather than hiding it inside a 200 _bulk response. Second, during 3-second SR_STATUS_TRACKER polling, if status returns 'failed' the UI halts closure and displays the failure state. Third, if ELK reports 'completed' but the ServiceNow PATCH fails due to a transient outage or circuit-breaker trip, SRStatusDialog keeps the dialog open with a Retry button (onStatusCompleted) that re-fires only UPDATE_SR_TASK without re-running the ELK push."
      },
      {
        "question": "How did you ensure data consistency?",
        "answer": "We enforced consistency at four checkpoints: (1) validating that the ServiceNow SCTASK/CTASK is Open before staging, (2) locking edits on CIs currently marked Under-maintenance, (3) normalizing payload keys (trimming trailing newlines/whitespace in ViewCIComponent) and coercing numeric row_no values before ELK indexing with refresh: true for immediate read-after-write consistency, and (4) disabling 5xx retries on non-idempotent ServiceNow PATCH/POST calls. For full transactional guarantees across ELK and ServiceNow, the next architectural upgrade is a PostgreSQL outbox state machine."
      }
    ]
  },
  {
    "id": "ai-experience-ai-discussion-nfrvl2",
    "topic": "AI ServiceNow RAG Project",
    "category": "Overview and Architecture",
    "question": "Explain your AI-powered ServiceNow RAG project.",
    "answer": "Separately from Tensai, I built a backend-only **FastAPI** Retrieval-Augmented Generation (RAG) service for ServiceNow Knowledge Base articles. Its goal is to help IT support teams answer incoming tickets accurately using published internal KB articles instead of manual searching or ungrounded LLM guesses.\n\nThe service pulls active, published `kb_knowledge` articles and attachments from ServiceNow, cleans HTML, chunks the text with overlap while retaining article metadata, generates **ELSER** sparse semantic vectors in Elasticsearch, runs hybrid sparse-plus-lexical retrieval for incoming tickets, and passes the top matches to a configurable LLM provider (**Hugging Face** `google/flan-t5-base` by default, or **Azure OpenAI**) to generate a grounded response with `related_articles` references.",
    "difficulty": "Medium",
    "tags": [
      "servicenow-rag",
      "fastapi",
      "elasticsearch",
      "elser",
      "rag"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/api/main.py",
      "src/run_pipeline.py",
      "ARCHITECTURE.md"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z"
  },
  {
    "id": "snr-arch-01",
    "topic": "AI ServiceNow RAG Project",
    "category": "Overview and Architecture",
    "question": "Explain the complete architecture from ingestion to answer generation.",
    "answer": "The system is a backend-only FastAPI application split into an offline ingestion pipeline and an online ticket-answering pipeline, both backed by a single Elasticsearch cluster (no frontend and no separate vector database):\n\n1. **Ingestion (`run_pipeline.py`):** Fetches active, published, non-empty `kb_knowledge` records via ServiceNow Table API (capped at 20 articles per run, with a weekly scheduler option) and downloads attachments.\n2. **Processing & chunking:** Strips HTML, skips empty/placeholder attachments, and splits each article into overlapping word windows (default `512` words, `50` overlap) with deterministic `doc_id = sys_id__chunk_no`.\n3. **Sparse embedding & indexing:** Four worker threads compute **ELSER** sparse vectors per chunk for body, title, and tags, then bulk-index chunks into Elasticsearch (`articles` index). Failed articles go to `article_failures` and are retried.\n4. **Online retrieval (`POST /retrieve`, `POST /rag`):** Protected by optional `X-API-Key` (HMAC check). Runs a single Elasticsearch `bool.should` query combining 3 boosted ELSER `sparse_vector` clauses and a lexical `multi_match` clause, followed by tag filtering and keyword-overlap reranking to select `top_k = 3`.\n5. **Generation:** Truncates each KB body to `1500` chars, formats an IT-support grounding prompt, calls the configured LLM provider (Hugging Face `flan-t5-base` by default, or Azure OpenAI at `temperature = 0.2`), and returns the answer plus `related_articles` (or `404` if nothing matches).",
    "difficulty": "Hard",
    "tags": [
      "servicenow-rag",
      "architecture",
      "ingestion",
      "retrieval",
      "generation"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/api/main.py",
      "src/run_pipeline.py",
      "src/rag/ticket_retrieval.py",
      "src/generation/llm.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z"
  },
  {
    "id": "snr-embed-01",
    "topic": "AI ServiceNow RAG Project",
    "category": "Embeddings, Storage and Chunking",
    "question": "Which fields did you use for embedding and why?",
    "answer": "We generate **ELSER** sparse semantic vectors on three specific text fields per chunk:\n\n- **`elser_chunk_content` (cleaned chunk body):** Captures the full procedural troubleshooting steps, error messages, and resolution details.\n- **`elser_title` (ServiceNow `short_description`):** Summarizes the core symptom or task in concise phrasing, which matches short ticket titles well.\n- **`elser_keywords` (derived keyword tags):** Concentrates high-signal domain terms, service names, and error codes so retrieval can boost exact domain intent above general prose.\n\nIdentifiers like `sys_id`, `article_number`, `chunk_no`, `prev_chunk_no`, and `next_chunk_no` are stored as non-embedded metadata for traceability and idempotent overwrites. Additional ServiceNow fields such as `category`, `topic`, `author`, and `meta_description` are fetched during ingestion, though they are not persisted on chunk documents today (storing `category` for pre-filtering is a planned improvement).",
    "difficulty": "Hard",
    "tags": [
      "servicenow-rag",
      "elser",
      "embeddings",
      "fields",
      "metadata"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/embeddings/chunk_and_embed.py",
      "src/rag/kb_fields.py",
      "src/servicenow/fetch_kb.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z",
    "followUpQuestions": [
      {
        "question": "Why did you choose those embedding fields?",
        "answer": "Because IT support tickets and KB articles match on different levels of signal: short_description (title) states the problem concisely, keyword tags capture product names and error codes, and the chunk body holds the detailed resolution steps. Embedding them into three separate ELSER fields lets the hybrid retrieval query boost keywords and title higher than body prose instead of flattening all text into one noisy vector."
      }
    ]
  },
  {
    "id": "ai-experience-pipeline-components-ogsva6",
    "topic": "AI ServiceNow RAG Project",
    "category": "Embeddings, Storage and Chunking",
    "question": "Where did you store vector data?",
    "answer": "All vector data is stored directly inside **Elasticsearch** on the same chunk document (index `ELASTICSEARCH_INDEX_NAME`, defaulting to `articles`), alongside the raw chunk text and article metadata—there is no separate vector database and no Oracle 23ai tier.\n\nEach chunk document holds the three ELSER `sparse_vector` fields (`elser_chunk_content`, `elser_title`, `elser_keywords`), the cleaned chunk text, and metadata (`sys_id`, `article_number`, `title`, `chunk_no`, `prev_chunk_no`, `next_chunk_no`). Keeping sparse vectors and lexical text in one Elasticsearch index eliminates cross-store synchronization, avoids query-time joins, and lets a single `bool.should` query execute both ELSER semantic matching and BM25-style `multi_match` together. Failed ingestion items are tracked separately in `article_failures`.",
    "difficulty": "Medium",
    "tags": [
      "servicenow-rag",
      "elasticsearch",
      "vector-storage",
      "elser"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/storage/elasticsearch.py",
      "src/embeddings/chunk_and_embed.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z"
  },
  {
    "id": "snr-chunk-01",
    "topic": "AI ServiceNow RAG Project",
    "category": "Embeddings, Storage and Chunking",
    "question": "How did you chunk KB documents while preserving parent-document relationships?",
    "answer": "After stripping HTML and extracting valid attachments, each article is split into configurable fixed-size word windows (`CHUNK_SIZE = 512` words, `CHUNK_OVERLAP = 50` words, with an infinite-loop guard if overlap >= size). Note that HTML heading-based section splitting is not implemented—a single synthetic section wraps the cleaned article before windowing.\n\nTo preserve parent-document and sequential relationships, every chunk document explicitly stores:\n- Parent identifiers: `sys_id`, `article_number`, and `title`.\n- Positional links: `chunk_no`, `prev_chunk_no`, and `next_chunk_no`.\n- Deterministic document ID: `doc_id = \"{sys_id}__{chunk_no}\"`, used as Elasticsearch's `_id`.\n\nBecause `_id` is deterministic per parent article and chunk index, re-ingesting an updated article overwrites its chunk documents cleanly without creating duplicates, while keeping full traceability back to the parent KB article.",
    "difficulty": "Medium",
    "tags": [
      "servicenow-rag",
      "chunking",
      "parent-document",
      "metadata"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/embeddings/chunk_and_embed.py",
      "src/rag/kb_fields.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z",
    "followUpQuestions": [
      {
        "question": "How did each chunk retain its document ID?",
        "answer": "During chunk_and_embed, every chunk receives the parent article's ServiceNow sys_id, article_number, and its 0/1-based chunk_no, and constructs a deterministic doc_id in the format sys_id__chunk_no. That doc_id is passed directly as the Elasticsearch _id during bulk indexing, preserving the exact link from any retrieved chunk back to its parent KB record."
      },
      {
        "question": "How did you retrieve neighboring chunks?",
        "answer": "To be accurate about the current repository: each chunk stores prev_chunk_no and next_chunk_no fields at index time, but the live retrieval/RAG path does not yet query Elasticsearch for neighbor chunks at runtime. Context continuity across boundaries currently relies on the 50-word CHUNK_OVERLAP, and fetching prev_chunk_no/next_chunk_no by sys_id is a planned enhancement for longer multi-step articles."
      },
      {
        "question": "How did you avoid duplicate chunks?",
        "answer": "At indexing time, using deterministic _id = sys_id__chunk_no makes ingestion idempotent so re-runs overwrite existing chunk documents rather than inserting duplicates. (Note: if a revised article shrinks in chunk count, trailing old chunks would require deletion tracking, which is a planned improvement.) At query time, top_k = 3 keeps context compact, and deduplicating or grouping multiple hits from the same sys_id is a straightforward next improvement."
      }
    ]
  },
  {
    "id": "snr-embed-05",
    "topic": "AI ServiceNow RAG Project",
    "category": "Retrieval, Optimization and Evaluation",
    "question": "Why did you use ELSER, and what was OpenAI's role?",
    "answer": "ELSER and OpenAI play distinct roles in the repository—**embedding/retrieval vs. LLM generation**—and it is important not to conflate them:\n\n- **ELSER's role (implemented for embedding & sparse semantic retrieval):** Elastic Learned Sparse EncodeR runs inside Elasticsearch to produce sparse semantic vectors (`elser_chunk_content`, `elser_title`, `elser_keywords`) at index time and executes semantic `sparse_vector` matching alongside lexical `multi_match` at query time.\n- **OpenAI's role (optional LLM generation provider):** Via `LLM_PROVIDER = \"azure_openai\"`, Azure OpenAI serves as a configurable **generation** alternative to the default local **Hugging Face** `google/flan-t5-base` pipeline (`LLM_PROVIDER = \"huggingface\"`) for writing the final grounded response.\n- **Important distinction on OpenAI embeddings:** While `src/embeddings/azure_openai.py` (`generate_embeddings`) exists in the codebase, it is **not** wired into the live ingestion or indexing pipeline—dense OpenAI vectors are not stored in Elasticsearch today.",
    "difficulty": "Hard",
    "tags": [
      "servicenow-rag",
      "elser",
      "openai",
      "azure-openai",
      "huggingface",
      "embeddings"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/embeddings/azure_openai.py",
      "src/rag/ticket_retrieval.py",
      "src/generation/llm.py",
      "src/config.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z",
    "followUpQuestions": [
      {
        "question": "Why ELSER instead of BM25 alone?",
        "answer": "BM25 only matches exact lexical terms, so an IT ticket saying 'cannot log in to VPN' can miss a KB article titled 'credential reset procedure'. ELSER performs learned sparse term expansion inside Elasticsearch so semantically related concepts match while still preserving exact error codes and product names—and we combine ELSER clauses with a lexical multi_match clause in one query."
      },
      {
        "question": "Why not use OpenAI embeddings alone?",
        "answer": "Running ELSER inside Elasticsearch keeps storage, sparse semantic matching, and lexical BM25 matching in one engine without provisioning a separate dense vector index or paying external embedding API latency and token cost per chunk. In addition, pure dense embeddings can blur exact ServiceNow error codes or CI names, whereas sparse + lexical handles both. Although azure_openai.py exists in the repo, dense vectors are not wired into live indexing; adding dense + ELSER via RRF would be a future experiment once an evaluation set is in place."
      }
    ]
  },
  {
    "id": "snr-ret-04",
    "topic": "AI ServiceNow RAG Project",
    "category": "Retrieval, Optimization and Evaluation",
    "question": "How did you optimize retrieval, vectorization and summarization?",
    "answer": "Across the three stages, here is what is **implemented** versus **proposed next**:\n\n- **Retrieval (implemented):** A single `bool.should` Elasticsearch query combines three boosted ELSER `sparse_vector` clauses (keywords boosted highest, then title, then body) with a lexical `multi_match` clause, capturing both exact error codes and paraphrased symptoms. Results are capped at `top_k = 3`, filtered by tags (`filter_articles_by_tags`), and lightly reordered by tag keyword overlap (`rerank_articles_by_keyword`). *Not implemented yet:* Reciprocal Rank Fusion (RRF), cross-encoder reranking, similarity score cutoffs, and neighbor chunk expansion.\n- **Vectorization & ingestion (implemented):** `ThreadPool(4)` processes chunk embeddings concurrently, timeouts protect against hanging calls, `bulk` indexing writes batches into Elasticsearch, and failed articles isolate into `article_failures` for targeted retries. *Not implemented yet:* batching ELSER calls (currently 3 serial HTTP calls per chunk), content-hash deduplication to skip unchanged chunks, and `sys_updated_on` incremental watermarks.\n- **Summarization & generation (implemented):** There is no separate summarization model; instead, `build_rag_prompt` instructs the LLM to produce a grounded summary directly from the retrieved KB articles, truncating each KB body to `max_kb_chars = 1500` to fit the model window (with Azure OpenAI at `temperature = 0.2`).",
    "difficulty": "Hard",
    "tags": [
      "servicenow-rag",
      "optimization",
      "retrieval",
      "vectorization",
      "summarization"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/rag/ticket_retrieval.py",
      "src/rag/pipeline.py",
      "src/rag/retrieval.py",
      "src/generation/llm.py",
      "src/run_pipeline.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z",
    "followUpQuestions": [
      {
        "question": "How did you decide Top-K?",
        "answer": "retrieve_ticket_kbs defaults to top_k = 3 (mirrored by the Elasticsearch query size). Because the default generation model is google/flan-t5-base (~512-token input limit) and each retrieved KB body can be up to max_kb_chars = 1500, keeping Top-K at 3 avoids blowing the prompt budget, reduces noise from weaker hits, and keeps generation latency bounded. With a larger Azure OpenAI context window and a cross-encoder reranker, retrieving 10–20 candidates and passing top 3–5 would be the natural upgrade."
      }
    ]
  },
  {
    "id": "snr-eval-01",
    "topic": "AI ServiceNow RAG Project",
    "category": "Retrieval, Optimization and Evaluation",
    "question": "How did you evaluate answer quality and prevent hallucinations?",
    "answer": "I keep implemented guardrails strictly separate from evaluation improvements that are not yet built:\n\n- **Hallucination prevention (implemented):**\n  1. **Strict grounding prompt:** `build_rag_prompt` instructs the LLM to answer *only* from the provided `KB1..N` context and explicitly state when the articles do not cover the ticket.\n  2. **Fail-closed empty retrieval:** If retrieval returns zero hits, the API returns HTTP `404` instead of letting the LLM answer from parametric memory.\n  3. **Source transparency:** Every `POST /rag` response includes `related_articles` so support engineers can verify cited KBs directly.\n- **Current testing & evaluation (implemented):** `pytest` validates config, API contracts, `X-API-Key` auth hardening, and pipeline operations using dummy credentials, while answer quality is checked manually by comparing generated steps against `related_articles` and debugging retrieval (`/retrieve`) separately from generation.\n- **Evaluation gaps (proposed, not implemented):** Automated retrieval metrics (`Precision@K`, `Recall@K`, `MRR`, `NDCG`) and automated faithfulness/citation scoring (such as RAGAS or LLM-as-a-judge) are not yet built. The next step is curating a labelled ticket-to-KB test set to gate prompt, chunking, and model changes in CI.",
    "difficulty": "Medium",
    "tags": [
      "servicenow-rag",
      "evaluation",
      "hallucination",
      "grounding",
      "testing"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/generation/llm.py",
      "src/rag/pipeline.py",
      "src/api/main.py",
      "tests/"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": "2026-12-18T11:00:00.000Z",
    "followUpQuestions": [
      {
        "question": "How did you evaluate retrieval relevance?",
        "answer": "Today retrieval relevance is inspected manually by querying POST /retrieve and checking whether the top_k = 3 returned articles and tags actually cover the ticket, separating retrieval misses from LLM generation errors (and distinguishing 503 search backend failures from 404 zero-hit queries). Automated offline retrieval benchmarks like Recall@K, Precision@K, MRR, and NDCG over a labelled ticket-to-KB dataset are not implemented yet and are the first evaluation milestone I would add."
      },
      {
        "question": "How did you know the generated answer was grounded?",
        "answer": "Grounding relies on three runtime controls plus human inspection: (1) the prompt restricts the model to KB1..N context and tells it to admit gaps, (2) zero retrieval hits short-circuit with HTTP 404 so no ungrounded generation runs, and (3) the API returns the exact related_articles alongside the answer so operators can verify every step against the source KBs. There is no automated faithfulness or citation-checking model in the repo yet."
      }
    ]
  },
  {
    "id": "javascript-javascript-execution-2j9lyc",
    "topic": "JavaScript",
    "category": "JavaScript Execution",
    "question": "How does JavaScript execute code?",
    "answer": "JavaScript executes synchronously on a single thread using a call stack and a heap, creating an execution context (creation phase then execution phase) for each function call. Asynchronous tasks like timers, network requests, or I/O are offloaded to browser Web APIs or Node's libuv, and their callbacks are queued into microtask or macrotask queues for the event loop to schedule once the call stack empties.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-javascript-execution-1d1i8pa",
    "topic": "JavaScript",
    "category": "JavaScript Execution",
    "question": "Explain Event Loop.",
    "answer": "The event loop lets single-threaded JavaScript handle async work. Order of work:\n\n1. Run the current call stack to completion.\n2. Drain the **microtask queue** (promise callbacks, `queueMicrotask`, and in Node `process.nextTick` first).\n3. Take the next **macrotask** (timer, I/O, UI event), then repeat.\n\nIn Node (libuv) macrotasks run in phases: timers, pending callbacks, poll (I/O), check (`setImmediate`), close callbacks. Microtasks run between each callback.\n\nConsequences: a long synchronous task blocks everything, and an endless chain of microtasks can starve I/O. Push CPU-heavy work to a worker thread.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-core-javascript-crmnq6",
    "topic": "JavaScript",
    "category": "Core JavaScript",
    "question": "Explain Hoisting.",
    "answer": "Hoisting means variable and function declarations are registered in memory during the creation phase before code runs. Function declarations are hoisted with their body, `var` is hoisted and initialized to `undefined`, and `let`/`const` are hoisted into the Temporal Dead Zone so accessing them before initialization throws a `ReferenceError`.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-core-javascript-nxx7md",
    "topic": "JavaScript",
    "category": "Core JavaScript",
    "question": "Explain Closures.",
    "answer": "A closure is formed when an inner function retains access to variables from its outer lexical scope even after the outer function has returned. I use closures for data encapsulation (private counters/state), function factories, and memoization, while watching for pitfalls like stale closures in React `useEffect` hooks or `var` loop callbacks capturing the shared loop variable.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "followUpQuestions": [
      {
        "question": "Can closures cause memory leaks?",
        "answer": "Yes. If a closure retains references to large objects that are no longer needed, those objects cannot be garbage collected until the closure itself becomes unreachable."
      },
      {
        "question": "What is the difference between a closure and the scope chain?",
        "answer": "A closure is a function bundled with its lexical environment, while the scope chain is the mechanism JavaScript uses to resolve variable lookups."
      }
    ],
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-core-javascript-4bkqoa",
    "topic": "JavaScript",
    "category": "Core JavaScript",
    "question": "Difference between == and ===?",
    "answer": "`==` performs loose equality with implicit type coercion (which causes quirks like `'0' == 0` or `'' == false`), whereas `===` checks strict equality of both value and type without coercion. I always default to `===` and `!==` in production code, only explicitly checking `value == null` when I intentionally want to guard against both `null` and `undefined`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-core-javascript-16vlu4g",
    "topic": "JavaScript",
    "category": "Core JavaScript",
    "question": "Difference between call, apply, and bind?",
    "answer": "All three let us explicitly set the `this` context of a function. `call` invokes the function immediately with comma-separated arguments, `apply` invokes it immediately with an array of arguments, and `bind` returns a new permanently bound function without calling it yet. In practice I mostly use `bind` for event handlers or callbacks, or modern arrow functions and spread syntax instead of `apply`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-what-is-javascript-1lwbr6s",
    "topic": "JavaScript",
    "category": "Core JavaScript",
    "question": "What is JavaScript?",
    "answer": "JavaScript is a dynamically typed, single-threaded, event-driven programming language used across browsers and server runtimes like Node.js for interactive web UIs and backend services.",
    "difficulty": "Easy",
    "aliases": [
      "Explain JavaScript",
      "JavaScript overview",
      "What is java script?"
    ],
    "tags": [
      "JavaScript",
      "JS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "javascript-async-and-utilities-1kriewm",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "What is callback hell?",
    "answer": "Callback hell occurs when multiple dependent asynchronous operations are nested inside each other's callbacks, forming a hard-to-read 'pyramid of doom'. Beyond poor readability, error handling becomes fragmented and error-prone because each nested callback needs its own error check instead of a single centralized catch block.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-async-and-utilities-o7vcwb",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "How do you avoid callback hell?",
    "answer": "I avoid callback hell by wrapping callback APIs in Promises (`util.promisify` in Node.js) and writing flat, sequential flows with `async/await` and `try/catch` error handling. When operations are independent, I run them concurrently with `Promise.all` or `Promise.allSettled`, and extract small named helper functions to keep async orchestration clean.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-async-and-utilities-8wkabw",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "What is a Promise?",
    "answer": "A Promise is an object representing the eventual completion or failure of an asynchronous operation, moving cleanly from `pending` to either `fulfilled` (with a value) or `rejected` (with a reason) once. Callbacks attached with `.then`, `.catch`, and `.finally` run asynchronously on the microtask queue, and combinators like `Promise.all` and `Promise.allSettled` coordinate parallel async work.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-async-and-utilities-1s3c10c",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "Promise.all vs Promise.allSettled?",
    "answer": "- **Promise.all:** resolves with all values, rejects on the first rejection (fail fast).\n- **Promise.allSettled:** waits for all and returns each `{status, value | reason}`. Use it when partial results are fine.\n- **Promise.race:** settles with the first promise to settle, either way.\n- **Promise.any:** resolves with the first fulfilment and rejects with an AggregateError only if all reject.\n\nNewer helpers: `Promise.withResolvers()` (ES2024) returns `{promise, resolve, reject}` without the executor pattern, and `Promise.try(fn)` (ES2025) runs a sync or async function and always returns a promise.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-async-and-utilities-1mj3t65",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "How does async/await work?",
    "answer": "`async/await` is syntactic sugar built on Promises and generators. Marking a function `async` guarantees it returns a Promise, and `await` suspends only that function's execution until the Promise settles without blocking the main thread. Under the hood, everything after `await` resumes as a microtask, and I wrap awaits in `try/catch`—taking care to use `Promise.all` when steps don't depend on each other.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-async-and-utilities-n2kngv",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "Microtask queue vs macrotask queue?",
    "answer": "The event loop drains the entire microtask queue (`Promise.then`, `queueMicrotask`, `MutationObserver`) after every task and before painting or moving to the next macrotask (`setTimeout`, `setInterval`, I/O, UI events). That is why a resolved Promise logs before `setTimeout(..., 0)`—and why recursive microtasks can starve timers and rendering.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-async-and-utilities-1etqdwd",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "How do you handle async errors?",
    "answer": "Use try/catch around awaited code and handle errors at a boundary, such as one Express/Nest error handler, so logging and response shape stay consistent.\n\nRules that bite:\n\n- Never leave a promise unhandled. In Node an unhandled rejection crashes the process by default, which is what you want in production.\n- Cancel work with `AbortController` so a failed or timed-out request does not leave work running.\n- Use `Promise.allSettled` when one failure must not hide the others.\n- Add context with `new Error(msg, { cause })`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "javascript-async-and-utilities-hpc7z2",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "Debounce vs Throttle?",
    "answer": "Debounce delays execution until a quiet period passes after the last event (great for search-as-you-type inputs or resize end handlers), resetting the timer on every call. Throttle guarantees execution at most once per fixed interval during continuous activity (ideal for scroll tracking, drag updates, or rate-limiting button bursts).",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-javascript-01",
    "topic": "JavaScript",
    "category": "Modern JavaScript",
    "question": "ES modules vs CommonJS: how do they differ and how do they interoperate today?",
    "answer": "- **ESM:** `import`/`export`, statically analysable (tree-shaking), loaded asynchronously, strict mode, top-level `await`, and `import.meta` instead of `__dirname`.\n- **CommonJS:** `require`/`module.exports`, synchronous, dynamic.\n\nInterop today: Node 20.19+ and 22.12+ can `require()` an ES module without a flag, so libraries can ship ESM-only and CommonJS apps still consume them. The exception is a module that uses top-level `await`. The package `type` and `exports` fields decide the format.\n\nWrite new code as ESM.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nodejs.org/api/modules.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-javascript-02",
    "topic": "JavaScript",
    "category": "Modern JavaScript",
    "question": "Which recent language features should you know (ES2023 to ES2026)?",
    "answer": "- **ES2023:** `toSorted`, `toReversed`, `toSpliced`, `with` (non-mutating array methods), `findLast`.\n- **ES2024:** `Object.groupBy`/`Map.groupBy`, `Promise.withResolvers`.\n- **ES2025:** Set methods (`union`, `intersection`, `difference`), iterator helpers (`map`, `filter`, `take`), `Promise.try`, `RegExp.escape`, JSON modules with import attributes.\n- **ES2026:** `Array.fromAsync`, `Error.isError`, `Iterator.concat`, `Map.prototype.getOrInsert`, base64/hex for `Uint8Array`, `JSON.parse` source text.\n\nAlso useful: `structuredClone` (a platform API, not part of ES), `Object.hasOwn`, `at()`, and error `cause`. Temporal and `using` are slated for ES2027.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://tc39.es/ecma262/",
      "https://github.com/tc39/proposals/blob/HEAD/finished-proposals.md"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-javascript-03",
    "topic": "JavaScript",
    "category": "Modern JavaScript",
    "question": "What is the Temporal API and why does it replace Date?",
    "answer": "`Date` is mutable, has no real time zone or calendar support, parses inconsistently, and only has millisecond precision.\n\nTemporal fixes that with **immutable** types: `PlainDate`, `PlainDateTime`, `ZonedDateTime`, `Instant` and `Duration`. Time zones and calendars are explicit, arithmetic is DST-safe, and precision is nanoseconds.\n\nStatus: Temporal reached Stage 4 and is expected in ES2027. It runs in Chrome and Edge 144, Firefox 139 and Node 26. Safari lacks stable support, so use a polyfill if you need it.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nodejs.org/en/blog/release/v26.0.0"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-javascript-04",
    "topic": "JavaScript",
    "category": "Modern JavaScript",
    "question": "What is explicit resource management (using)?",
    "answer": "`using` declares a resource that is disposed automatically when the block exits, even on an exception. An object provides `[Symbol.dispose]()`, or `[Symbol.asyncDispose]()` for `await using`.\n\nIt replaces try/finally for database connections, file handles, locks and temporary files.\n\nStatus: part of ES2027. It already runs in Node 24+, Chrome 134+ and Firefox 141+, and TypeScript supports it since 5.2. Safari is behind.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://tc39.es/ecma262/",
      "https://github.com/tc39/proposals/blob/HEAD/finished-proposals.md"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-javascript-05",
    "topic": "JavaScript",
    "category": "Modern JavaScript",
    "question": "How do AbortController and AbortSignal work?",
    "answer": "An `AbortController` produces a `signal`. Pass the signal to `fetch`, timers, streams or your own functions. Calling `controller.abort()` makes them reject with an `AbortError`.\n\nUseful helpers: `AbortSignal.timeout(ms)` for a deadline, and `AbortSignal.any([a, b])` to combine signals, for example user cancel plus timeout.\n\nTypical uses: cancel stale search requests, enforce request timeouts, and stop work when a client disconnects. It is how you avoid leaking work after a failure.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-javascript-06",
    "topic": "JavaScript",
    "category": "Modern JavaScript",
    "question": "Which web-standard APIs now run in both the browser and Node.js, and why does it matter?",
    "answer": "`fetch`, `Request`/`Response`/`Headers`, `URL`/`URLSearchParams`, `AbortController`, `structuredClone`, Web Streams, `TextEncoder`/`TextDecoder`, `crypto.subtle` and `crypto.randomUUID()`, `BroadcastChannel`, and a global `WebSocket` client.\n\nIt matters because the same code runs in the browser, Node, Deno, Bun and edge runtimes. Frameworks like Hono and Next.js route handlers are built on `Request`/`Response`, which cuts dependencies and makes logic portable.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nodejs.org/api/globals.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-javascript-07",
    "topic": "JavaScript",
    "category": "Modern JavaScript",
    "question": "Which modern syntax replaced old patterns: optional chaining, nullish coalescing, private fields and top-level await?",
    "answer": "- **`?.`** safely reads a path: `user?.address?.city`.\n- **`??`** falls back only for `null`/`undefined`, unlike `||`, which also replaces `0`, `''` and `false`. `??=` assigns only when nullish.\n- **`#field`** is a truly private class member, enforced by the language, not a naming convention.\n- **Static blocks** run class setup code.\n- **Top-level `await`** in ES modules removes wrapper async functions for startup code.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-node-runtime-s44aiz",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "What is libuv?",
    "answer": "libuv is the C library powering Node.js's cross-platform event loop and non-blocking I/O. Network sockets use OS kernel mechanisms (`epoll`, `kqueue`, `IOCP`), while operations without async kernel support—like `fs` calls, some `dns.lookup` calls, and heavy `crypto`—are offloaded to libuv's worker thread pool (4 threads by default, tunable via `UV_THREADPOOL_SIZE`).",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-node-runtime-15eki3t",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "What are callbacks in Node.js?",
    "answer": "Node.js callbacks follow the error-first convention `(err, result) => {}` passed to asynchronous APIs and invoked once I/O or a timer completes. Checking `if (err) return cb(err)` prevents silent failures, and for modern code I wrap legacy callback APIs with `util.promisify` or `fs/promises` so `async/await` and `try/catch` handle errors cleanly.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-node-runtime-1uienmm",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "process.nextTick vs setImmediate?",
    "answer": "`process.nextTick` queues callbacks that run immediately after the current operation finishes—before the event loop advances to the next phase—while `setImmediate` runs in the `check` phase right after I/O polling. Because `nextTick` can starve I/O if called recursively, the Node.js docs recommend preferring `setImmediate` for deferring work across event loop turns.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-node-runtime-9ex2p1",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "What is EventEmitter in Node.js?",
    "answer": "`EventEmitter` is Node.js's built-in publish-subscribe pattern where objects emit named events and registered listener callbacks run synchronously in registration order. Streams, HTTP servers, and process signals inherit from it. Always attach an `'error'` listener (unhandled `'error'` events crash the process) and remove listeners on cleanup to avoid memory leaks.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-node-runtime-1vv6efo",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "What are Streams and Buffers?",
    "answer": "A **Buffer** is a fixed chunk of raw bytes. A **stream** processes data in chunks instead of loading it all into memory, which keeps memory flat for large files and network bodies. Types: readable, writable, duplex and transform.\n\nUse `stream/promises.pipeline()` so errors propagate and resources are cleaned up. It also applies **backpressure**: a slow consumer pauses the producer.\n\nNode also supports **Web Streams** (the same standard as in browsers), and `fetch` bodies are web streams. Convert with `Readable.fromWeb()` and `Readable.toWeb()`.",
    "difficulty": "Easy",
    "tags": [
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-node-runtime-1kd2gl7",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "Cluster vs Worker Threads?",
    "answer": "Cluster forks processes to use multiple CPU cores, each with its own event loop — good for scaling HTTP servers. Worker Threads share memory within one process for CPU-bound work without blocking the main event loop. Prefer Cluster for I/O servers; Worker Threads for parallel CPU tasks.",
    "difficulty": "Hard",
    "tags": [
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-node-concurrency-limits",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "How does Node.js handle concurrency, and what are its limits?",
    "answer": "Node.js runs JavaScript on one thread with an event loop, and non-blocking input and output is handled by the operating system or by libuv's thread pool, so one process can serve many connections while it waits for databases and networks. The cost is that any long synchronous work blocks every request. CPU-heavy work therefore moves to worker threads or a queue, large payloads are streamed, and capacity grows by running several processes or replicas. I treat event loop lag as a key health metric.",
    "difficulty": "Medium",
    "tags": [
      "Node.js",
      "Event Loop",
      "libuv",
      "Worker Threads"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-node-diagnose-cpu-memory",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "How do you diagnose performance and memory problems in a Node.js service?",
    "answer": "I start from metrics and traces to find which endpoint and which step are slow. For CPU problems, I capture a CPU profile or flamegraph and look for blocking synchronous code. For memory problems, I compare heap snapshots taken minutes apart and look for objects that keep growing, such as unbounded caches, listeners that are never removed, or closures that hold large data. Fixes include streaming, bounded caches, worker threads, connection reuse and fewer database round trips, and I confirm every improvement with a load test.",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "Profiling",
      "Heap Snapshot",
      "Memory Leak"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-node-asynclocalstorage-context",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "How do you keep request context, such as a correlation ID, across async calls?",
    "answer": "I would use `AsyncLocalStorage` from `async_hooks`. A middleware creates a store containing the correlation ID when a request starts and runs the rest of the request inside `als.run(store, next)`. Any code called later, even after awaits and in other modules, can read the same store with `als.getStore()`, so the logger can add the ID automatically without passing it through every function. This avoids global variables, which would mix up concurrent requests, and it pairs well with OpenTelemetry trace context.",
    "difficulty": "Medium",
    "tags": [
      "AsyncLocalStorage",
      "Correlation ID",
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-node-v8-memory-gc",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "How does V8 manage memory, and how do you tune it?",
    "answer": "V8 splits the heap into a young generation for new objects, collected frequently and cheaply, and an old generation for objects that survive, collected less often with more expensive marking and compaction. Objects that stay referenced by caches, closures, listeners or globals are never freed, which is how leaks happen. The `--max-old-space-size` flag sets the old generation limit, and in a container it should be set below the container's memory limit so that garbage collection works before the container is killed. To diagnose problems, I compare heap snapshots taken minutes apart and look at which object types keep growing.",
    "difficulty": "Hard",
    "tags": [
      "V8",
      "Garbage Collection",
      "Heap",
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-node-100pct-cpu-latency",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "API latency spikes under load and one CPU core is at 100%. How do you diagnose and fix it?",
    "answer": "A single core at one hundred percent under load points to a blocked event loop. I would first confirm it by watching event loop lag and CPU usage and by capturing a CPU profile with `node --cpu-prof` or a Clinic.js flamegraph. Next, I would find the hot code, which is usually large JSON parsing, synchronous crypto or regular expressions, heavy loops, or synchronous file calls. I would fix it by moving CPU work to worker threads or a job queue, streaming large payloads and using asynchronous APIs. Because one Node process uses only one core, I would also run several replicas, and I would finish with a load test using k6 or autocannon before and after the change.",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "CPU Spike",
      "Event Loop",
      "Profiling"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-node-event-loop-phases",
    "topic": "Node js",
    "category": "Node Runtime",
    "question": "Explain the phases of the Node.js event loop in detail.",
    "answer": "The event loop works through phases in a fixed order. The timers phase runs expired `setTimeout` and `setInterval` callbacks, the pending callbacks phase runs some deferred system callbacks, the idle and prepare phase is internal, the poll phase retrieves new I/O events and runs their callbacks, the check phase runs `setImmediate` callbacks, and the close callbacks phase handles things like closed sockets. Between every callback, and between phases, Node first drains the `process.nextTick` queue and then the promise microtask queue. Because of this, a long synchronous function blocks everything, and recursive `nextTick` calls can starve I/O. Inside an I/O callback, `setImmediate` always runs before a zero-delay timer, while from the main module the order of the two is not guaranteed.",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "Event Loop",
      "libuv",
      "nextTick",
      "setImmediate"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-node-backend-core-1jguo2z",
    "topic": "Node js",
    "category": "Node Backend Core",
    "question": "Why Node.js for backend engineering?",
    "answer": "Node.js excels at I/O-bound backends—APIs, real-time WebSockets, BFFs, and microservices—because a single event loop serves thousands of concurrent network connections with low memory overhead. Sharing TypeScript types and validation schemas (e.g., Zod) across React/Next.js frontends and NestJS/Express backends also speeds up full-stack delivery and eliminates contract drift.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-node-backend-core-1l0n7gv",
    "topic": "Node js",
    "category": "Node Backend Core",
    "question": "When would you not use Node.js?",
    "answer": "I avoid running heavy CPU-bound work directly on Node's main thread—such as video encoding, image resizing, large ML inference, or complex synchronous parsing—because blocking the event loop stalls every concurrent request. For those workloads I offload work to Worker Threads, a background job queue (BullMQ/SQS), or a dedicated Python/Go service.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-7on7rj",
    "topic": "Node js",
    "category": "Node Backend Core",
    "question": "How do you handle errors and logging in Node.js?",
    "answer": "**Errors**\n\n- Operational errors (bad input, timeouts, downstream failures): handle and return a clear response.\n- Programmer errors and unhandled rejections: log and let the process restart under the orchestrator.\n- Centralise handling in one error middleware or exception filter, and use `cause` to keep context.\n\n**Logging**\n\n- Structured JSON logs (for example Pino), never string concatenation.\n- A correlation or request id per request, carried with `AsyncLocalStorage` so every log line has it.\n- Never log secrets or tokens.\n- Send traces and metrics with OpenTelemetry so logs, traces and metrics connect.",
    "difficulty": "Medium",
    "tags": [
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-1sr81y7",
    "topic": "Node js",
    "category": "Node Backend Core",
    "question": "How do you handle sudden production API slowdown?",
    "answer": "First I check error rates, latency percentiles, and recent deployments or config changes to decide whether to roll back immediately. Next I isolate the bottleneck across DB (`EXPLAIN ANALYZE`, slow query logs, lock waits, connection pool saturation), downstream third-party latency, or Node event-loop/CPU lag using metrics, traces, and flamegraphs, then mitigate (index, cache, pool/timeout tuning) and verify recovery.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-node-unhandled-rejections",
    "topic": "Node js",
    "category": "Node Backend Core",
    "question": "How do you handle unhandled rejections and uncaught exceptions?",
    "answer": "Since Node 15, an unhandled promise rejection terminates the process by default. After an uncaught exception, the process may be in an inconsistent state, so the right response is to log the error with context, stop accepting new work, finish in-flight requests within a short timeout, and exit, relying on the orchestrator to restart the process. Prevention is better: always await or catch promises, use a central error handler in the web framework, and never swallow errors silently.",
    "difficulty": "Medium",
    "tags": [
      "Node.js",
      "Error Handling",
      "Graceful Shutdown"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-what-is-node-js-1dttzhw",
    "topic": "Node js",
    "category": "Node Backend Core",
    "question": "What is Node.js?",
    "answer": "Node.js is an open-source, cross-platform JavaScript runtime built on Chrome's V8 engine and libuv's non-blocking event loop for scalable backend services and APIs.",
    "difficulty": "Easy",
    "aliases": [
      "Explain Node.js",
      "NodeJS overview",
      "What is node dot js?"
    ],
    "tags": [
      "Node.js",
      "JavaScript",
      "libuv"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "node-js-http-fundamentals-cgv44n",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "What is HTTP?",
    "answer": "HTTP is a request/response application protocol used by browsers and APIs. Clients send methods (GET/POST/etc.) to a URL; servers respond with a status code, headers, and optional body. It is stateless — each request stands alone unless the app adds cookies/tokens.",
    "difficulty": "Easy",
    "tags": [
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-http-fundamentals-19ansxl",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "HTTP vs HTTPS?",
    "answer": "HTTPS is HTTP over TLS. It encrypts data in transit, authenticates the server via certificates, and protects against eavesdropping and many man-in-the-middle attacks. Production APIs and login flows should use HTTPS only.",
    "difficulty": "Medium",
    "tags": [
      "HTTP",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-http-fundamentals-14ngggw",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "Explain common HTTP methods.",
    "answer": "GET: read (safe/idempotent). POST: create or non-idempotent actions. PUT: replace a resource (idempotent). PATCH: partial update. DELETE: remove (idempotent). Prefer correct semantics so caches and proxies behave correctly.",
    "difficulty": "Easy",
    "tags": [
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-http-fundamentals-1vnrt64",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "What are idempotent and safe HTTP methods?",
    "answer": "Safe methods (GET, HEAD) should not change server state. Idempotent methods (GET, PUT, DELETE) can be repeated with the same effect. POST is generally neither — retries can create duplicates unless you add idempotency keys.",
    "difficulty": "Easy",
    "tags": [
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-http-fundamentals-nsg3t2",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "Explain common HTTP status codes.",
    "answer": "2xx success (200 OK, 201 Created, 204 No Content). 3xx redirects. 4xx client errors (400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict, 429 rate limit). 5xx server errors (500, 502, 503). Use precise codes — don't return 200 for failures.",
    "difficulty": "Easy",
    "tags": [
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-http-fundamentals-mt9w63",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "What are HTTP headers used for?",
    "answer": "Headers carry metadata: Content-Type, Authorization, Cache-Control, Cookie/Set-Cookie, CORS headers, request IDs. They control auth, caching, content negotiation, and security policies without putting everything in the body.",
    "difficulty": "Easy",
    "tags": [
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-http-fundamentals-cegcoi",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "What is CORS?",
    "answer": "Cross-Origin Resource Sharing is a browser security feature controlling which origins can call your API from JavaScript. Servers opt in via Access-Control-Allow-Origin and related headers. Simple requests vs preflight (OPTIONS) matter for custom headers/methods.",
    "difficulty": "Medium",
    "tags": [
      "HTTP",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-http-fundamentals-njk6w6",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "What is an HTTP preflight request?",
    "answer": "A preflight request is an automatic `OPTIONS` call the browser sends before non-simple cross-origin requests (such as `PUT`/`DELETE`, `application/json` content types, or `Authorization` headers). The server must respond with matching `Access-Control-Allow-Origin`, `Access-Control-Allow-Methods`, and `Access-Control-Allow-Headers` (plus `Access-Control-Max-Age` to cache preflights), or the browser blocks the real request.",
    "difficulty": "Easy",
    "tags": [
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-http-fundamentals-1hkckkv",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "Stateless vs stateful HTTP APIs?",
    "answer": "HTTP is stateless by design. Stateful apps store session on the server and identify it via cookie. Stateless APIs authenticate each request (e.g. JWT) without server session memory — easier to scale horizontally, harder to revoke instantly.",
    "difficulty": "Medium",
    "tags": [
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-node-http-keepalive-pooling",
    "topic": "Node js",
    "category": "HTTP Fundamentals",
    "question": "How do HTTP keep-alive and connection pooling affect an outbound-call-heavy service?",
    "answer": "Opening a new TCP and TLS connection for every outbound call is slow and can exhaust ports. Node's `http.Agent` and `https.Agent` can reuse connections when `keepAlive` is enabled, and `maxSockets` limits concurrent connections per host. Since Node 19 the global agent uses keep-alive by default, but on older versions it must be configured. A pool that is too small queues requests and adds latency, while one that is too large can overload the downstream service, so the size should come from measurement. Server-side, the `keepAliveTimeout` should be longer than the load balancer's idle timeout to avoid sporadic connection resets.",
    "difficulty": "Medium",
    "tags": [
      "HTTP Keep-Alive",
      "Connection Pooling",
      "undici",
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-api-design-and-security-1yhh0hx",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "What makes a good REST API?",
    "answer": "A good REST API models clear noun-based resource URLs, uses accurate HTTP methods and status codes (`201`, `204`, `400`, `401`, `403`, `404`, `409`, `429`), and enforces strict schema validation with consistent error payloads. For production reliability I add cursor pagination for lists, idempotency keys on retriable writes, rate limiting, versioning, and OpenAPI contract documentation.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-api-design-and-security-qz126o",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "Why API versioning?",
    "answer": "API versioning (via URI like `/api/v1/...` or headers) lets us ship breaking contract changes—renamed fields, stricter validation, or redesigned responses—without breaking existing web, mobile, or partner clients. In practice I prefer additive backward-compatible changes first (new optional fields), reserving a new major version with deprecation headers and sunset dates only for true breaking changes.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-api-design-and-security-qbldkf",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "How do you implement pagination?",
    "answer": "I use offset pagination (`LIMIT`/`OFFSET`) only for small back-office tables where arbitrary page jumps are required, because deep offsets scan and discard rows and drift when items are inserted. For large or live-updating feeds and APIs I use cursor (keyset) pagination (`WHERE (created_at, id) < ($cursor_ts, $cursor_id)`), which stays fast in `O(log n)` with an index and avoids duplicate or skipped rows.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-api-design-and-security-1jeokth",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "Why Rate Limiting?",
    "answer": "Rate limiting protects APIs from brute-force attacks, noisy-neighbor tenants, accidental client retry storms, and downstream DB saturation. I apply edge limits at Nginx/API gateway and per-user/tenant limits in middleware using Redis-backed sliding window or token bucket algorithms, returning `429 Too Many Requests` with `Retry-After` and rate-limit headers.",
    "difficulty": "Easy",
    "tags": [
      "API"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-api-design-and-security-b5l5c",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "How do you secure APIs?",
    "answer": "I secure APIs in layers: TLS in transit, short-lived JWTs or `HttpOnly` session cookies for authentication, and object-level RBAC/tenant authorization on every endpoint to prevent IDOR. I also enforce strict DTO/Zod validation (stripping unknown fields), parameterized SQL queries, per-tenant rate limiting, Helmet security headers, explicit CORS allowlists, and secret management outside code.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-zni8w1",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "REST vs GraphQL?",
    "answer": "REST exposes fixed resources/endpoints. GraphQL exposes a schema where clients request exactly the fields they need in one query. GraphQL reduces over/under-fetching and is strong for complex UIs; REST is simpler to cache and operate for many CRUD APIs.",
    "difficulty": "Medium",
    "tags": [
      "GraphQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-fb13o0",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "What are Query, Mutation and Subscription in GraphQL?",
    "answer": "In GraphQL, a `Query` fetches read-only data where clients specify the exact nested fields they need, a `Mutation` performs writes/state changes and returns the updated payload, and a `Subscription` pushes real-time events over WebSockets. In production I pair resolvers with DataLoader batching to avoid N+1 database queries and enforce query depth/complexity limits.",
    "difficulty": "Medium",
    "tags": [
      "GraphQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-1sq4oig",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "What is Apollo used for?",
    "answer": "Apollo provides a full GraphQL ecosystem—Apollo Server for schema/resolvers, error formatting, and caching directives, plus Apollo Client for normalized UI caching, optimistic updates, and query deduplication in React. For simpler React + REST APIs I usually reach for TanStack Query, using Apollo specifically when our backend exposes a federated or schema-driven GraphQL graph.",
    "difficulty": "Easy",
    "tags": [
      "GraphQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-arch-shared-api-contracts",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "How do you design APIs that many internal and external clients depend on?",
    "answer": "I design them contract first, with an OpenAPI specification or protobuf files reviewed before implementation. Lists use cursor pagination and filtering, writes accept idempotency keys, errors have one consistent format, and every endpoint is authenticated, authorised per object, validated and rate limited. To evolve safely, I add fields instead of changing them, version when a break is unavoidable, announce deprecations with a date, and use consumer-driven contract tests so that breaking changes are found before release.",
    "difficulty": "Medium",
    "tags": [
      "OpenAPI",
      "Protobuf",
      "Contract Testing",
      "Idempotency"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-orders-rest-api-design",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "Design the REST API for orders (endpoints, status codes, pagination, idempotency, and auth).",
    "answer": "I would expose `POST /v1/orders` to create an order, returning 201 with a `Location` header and accepting an `Idempotency-Key` header, and `GET /v1/orders/{id}` to read one order, returning 200 or 404. The list endpoint would be `GET /v1/orders` with filters and cursor pagination, partial updates would use `PATCH /v1/orders/{id}`, and an action that is not plain CRUD, such as cancelling, would be `POST /v1/orders/{id}/cancel`. I would return 400 for validation errors, 401 when the user is not authenticated, 403 when access is forbidden, 404 when the resource is missing, 409 for conflicts and 429 when the client is rate limited, all with one consistent error body that contains a code, a message and a request ID. Authorisation would be checked for each object, so a user can see only their own orders, and the API would be documented in OpenAPI.",
    "difficulty": "Medium",
    "tags": [
      "REST API",
      "Idempotency",
      "Pagination",
      "Orders"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-api-versioning-breaking-changes",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "How do you version an API and handle breaking changes without breaking existing clients?",
    "answer": "The best approach is to avoid breaking changes by adding new fields instead of changing or removing existing ones. When a break is unavoidable, I would release a new version such as `/v2`, run both versions side by side, and announce a deprecation date using the `Deprecation` and `Sunset` headers. I would track which clients still call the old version and remove it only when its usage reaches zero. Consumer-driven contract tests, for example with Pact, help to find breakage before a release.",
    "difficulty": "Medium",
    "tags": [
      "API Versioning",
      "OpenAPI",
      "Deprecation",
      "Contract Testing"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-api-hardening-checklist",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "Give an API hardening checklist.",
    "answer": "A hardened API uses TLS only, authenticates every request and authorises it for each object, and validates every input against a schema with size limits. It applies rate limiting and pagination limits, allow-lists CORS origins, sets security headers with Helmet, and returns generic error messages without stack traces. It uses a database account with least privilege, keeps personal data and secrets out of the logs, scans its dependencies, issues short-lived tokens, records an audit log for sensitive actions, and sits behind an API gateway or a web application firewall.",
    "difficulty": "Medium",
    "tags": [
      "API Security",
      "Checklist",
      "Rate Limiting",
      "Headers"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-i2bt1s",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "Authentication vs Authorization?",
    "answer": "Authentication verifies *who* the caller is (via credentials, OAuth2/OIDC, or a signed JWT/session), returning `401 Unauthorized` when missing or invalid. Authorization verifies *what* that authenticated caller is allowed to do on a specific resource or tenant (RBAC/ABAC/ownership check), returning `403 Forbidden` when denied.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-140kv5b",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "Authentication vs session vs token — how do they relate?",
    "answer": "Authentication proves identity once at login; a session or token carries that proof on subsequent stateless HTTP requests. Server-side sessions store state in Redis and send an opaque ID in an `HttpOnly` cookie (easy instant revocation), whereas signed JWTs carry verifiable claims client-side—often combined with short TTLs and rotating refresh tokens.",
    "difficulty": "Medium",
    "tags": [
      "Login"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-1y5rkt",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "What are HTTP cookies?",
    "answer": "Cookies are small key-value data the server sets via Set-Cookie and the browser stores and sends back on later requests to that site. Used for sessions, preferences, and tracking. Attributes (Secure, HttpOnly, SameSite, Domain, Path, Max-Age) control security and scope.",
    "difficulty": "Medium",
    "tags": [
      "Cookies",
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-b6ohwy",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "Explain Secure, HttpOnly, and SameSite cookie attributes.",
    "answer": "Secure: only sent over HTTPS. HttpOnly: not readable by JavaScript (mitigates XSS theft). SameSite (Strict/Lax/None): controls cross-site sending and helps mitigate CSRF. Use Secure+HttpOnly+SameSite for session cookies.",
    "difficulty": "Medium",
    "tags": [
      "Cookies",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-beohlf",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "Cookies vs localStorage for auth tokens?",
    "answer": "Cookies (HttpOnly) are preferred for session tokens — JS can't steal them easily; pair with CSRF protection. localStorage is readable by any XSS script, so storing JWTs there is riskier. If using bearer tokens in JS, harden XSS defenses aggressively.",
    "difficulty": "Medium",
    "tags": [
      "Cookies",
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-bqpqbi",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "What is a session-based login?",
    "answer": "On login, server creates a session record (memory/Redis/DB) and sends a session id cookie. Each request loads the session by id. Logout deletes the session. Pros: easy revoke. Cons: server must store and share sessions across instances.",
    "difficulty": "Medium",
    "tags": [
      "Login",
      "Sessions"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-ib2kki",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "How does a typical login API work?",
    "answer": "Validate credentials → verify password hash → create session or issue tokens → set Secure cookie or return JWT → never return the password hash. Rate-limit login, lock out/brute-force protect, and log failures without leaking whether email exists (when policy requires).",
    "difficulty": "Medium",
    "tags": [
      "Login"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-wwacqx",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "Remember me / long-lived login — how should it work?",
    "answer": "Never make access tokens long-lived. Instead, keep access tokens short (e.g., 5–15 minutes) and issue a separate opaque, high-entropy refresh/remember token stored hashed (SHA-256) in the database or Redis. Rotate the refresh token on every use with reuse detection so a stolen token invalidates the session family and users can revoke active devices anytime.",
    "difficulty": "Medium",
    "tags": [
      "Login"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-security-1vflf4d",
    "topic": "Node js",
    "category": "Security",
    "question": "Encryption vs hashing?",
    "answer": "Encryption is two-way using a key—meant for confidentiality so authorized services can decrypt data later (e.g., TLS in transit, KMS/AES-GCM at rest). Hashing is one-way—meant for integrity checks or password storage where we never need the original plaintext back, only comparing hashes at verification time.",
    "difficulty": "Medium",
    "tags": [
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-security-14jx0gu",
    "topic": "Node js",
    "category": "Security",
    "question": "Symmetric vs asymmetric encryption?",
    "answer": "Symmetric encryption (like AES-256-GCM) uses the same shared secret key to encrypt and decrypt, making it very fast for bulk data at rest or payloads, though distributing the key securely is hard. Asymmetric encryption (RSA/ECDSA/Ed25519) uses a public/private key pair for key exchange and digital signatures. TLS combines both: asymmetric handshake to agree on a fast symmetric session key.",
    "difficulty": "Medium",
    "tags": [
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-security-1shtojv",
    "topic": "Node js",
    "category": "Security",
    "question": "What is hashing used for?",
    "answer": "Fingerprinting data: password storage, integrity checks, content addressing, cache keys. Same input → same digest; small input change → very different digest. Choose slow adaptive password hashes for passwords, not plain SHA-256.",
    "difficulty": "Medium",
    "tags": [
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-security-1tsc7rg",
    "topic": "Node js",
    "category": "Security",
    "question": "Why shouldn't you use MD5/SHA-256 alone for passwords?",
    "answer": "MD5 and SHA-256 are designed for speed, so attackers can crack billions of hashes per second on GPUs using precomputed rainbow tables or brute force. Passwords must use slow, memory-hard adaptive hashing—`Argon2id`, `scrypt`, or `bcrypt`—with a unique per-user salt and tuned work factor.",
    "difficulty": "Medium",
    "tags": [
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-security-2lfk0f",
    "topic": "Node js",
    "category": "Security",
    "question": "What is salting?",
    "answer": "Salting adds a unique, cryptographically random string to each password before hashing and stores it alongside the hash. That guarantees two users with the same password produce completely different digests, defeating precomputed rainbow tables and hiding duplicate passwords. Libraries like `bcrypt` and `argon2` generate and embed the salt automatically.",
    "difficulty": "Medium",
    "tags": [
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-security-ec6djb",
    "topic": "Node js",
    "category": "Security",
    "question": "What is peppering?",
    "answer": "An app-level secret added to password hashing (stored separately from the DB, e.g. in KMS/env). Extra defense if the hash database leaks — but operationally harder than salting alone. Salt is mandatory; pepper is optional hardening.",
    "difficulty": "Medium",
    "tags": [
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-security-qfmmj3",
    "topic": "Node js",
    "category": "Security",
    "question": "Hashing vs digital signatures?",
    "answer": "A plain hash only checks integrity against accidental corruption—anyone can recompute a SHA-256 hash if they tamper with the message. A digital signature signs the hash with a private key (e.g., RS256/EdDSA) so anyone with the public key can verify both that the payload wasn't altered *and* that it came from the trusted issuer, which is how JWTs and signed webhooks work.",
    "difficulty": "Medium",
    "tags": [
      "Security",
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-security-14e0fev",
    "topic": "Node js",
    "category": "Security",
    "question": "What data should be encrypted at rest vs in transit?",
    "answer": "Encrypt *all* traffic in transit with TLS 1.2+/HTTPS, including internal service-to-service hops (mTLS or private encrypted mesh) and database connections. At rest, enable disk/database/backup encryption via cloud KMS, plus application-level field encryption for high-sensitivity PII, OAuth tokens, and API secrets—keeping keys in Key Vault/KMS, never in code.",
    "difficulty": "Medium",
    "tags": [
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-1u8mpm",
    "topic": "Node js",
    "category": "Security",
    "question": "What is CSRF and how do you prevent it?",
    "answer": "Cross-Site Request Forgery tricks a logged-in browser into sending cookie-authenticated requests to your site. Mitigations: SameSite cookies, CSRF tokens for cookie-based sessions, Prefer non-cookie auth for pure APIs, and avoid state-changing GET.",
    "difficulty": "Hard",
    "tags": [
      "Security",
      "Cookies"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-qtox4r",
    "topic": "Node js",
    "category": "Security",
    "question": "What is XSS and how does it affect login security?",
    "answer": "Cross-Site Scripting injects malicious JS into your pages. It can steal tokens from localStorage or make authenticated requests as the user. Prevent with output encoding, CSP, HttpOnly cookies, and careful handling of user HTML.",
    "difficulty": "Hard",
    "tags": [
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-pci-compliance",
    "topic": "Node js",
    "category": "Security",
    "question": "What do you need to know about PCI compliance as a developer?",
    "answer": "The aim is to keep the PCI scope small by making sure that card numbers never reach or get stored on our servers: the gateway's hosted page or secure fields collect them and return a token. We store only the token, the last four digits and the card brand, use TLS everywhere, keep secrets out of code, and make sure logs never contain card data or authorisation headers.",
    "difficulty": "Medium",
    "tags": [
      "PCI DSS",
      "Payments",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-multitenant-authz-opa",
    "topic": "Node js",
    "category": "Security",
    "question": "How do you handle authorisation in a multi-tenant platform?",
    "answer": "I authorise in every service and deny by default. A user's tenant comes from the verified token, roles and permissions are scoped to a tenant and sometimes to a building or site, and every data access is filtered by tenant and checked against the specific object, so that changing an identifier in a request cannot reveal someone else's data. For complex rules, I use attribute-based policies, possibly through a policy engine such as Open Policy Agent, and I log sensitive access decisions for audit.",
    "difficulty": "Hard",
    "tags": [
      "Authorization",
      "Multi-Tenant",
      "RBAC",
      "ABAC",
      "OPA"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-web-vulnerabilities-owasp",
    "topic": "Node js",
    "category": "Security",
    "question": "Which web vulnerabilities do you guard against, and how?",
    "answer": "For injection, I use parameterised queries and schema validation. For broken access control, I check permissions on every object. Against cross-site scripting, I rely on framework escaping, avoid injecting raw HTML, and set a Content-Security-Policy. For cross-site request forgery, I use `SameSite` cookies and tokens where cookies carry authentication. I configure CORS with an explicit allow-list, add security headers, keep dependencies updated, avoid exposing stack traces, and protect against server-side request forgery by allow-listing outbound destinations.",
    "difficulty": "Medium",
    "tags": [
      "XSS",
      "CSRF",
      "SQL Injection",
      "SSRF",
      "CORS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-data-protection-compliance",
    "topic": "Node js",
    "category": "Security",
    "question": "How do you protect sensitive data and prove compliance?",
    "answer": "Data is encrypted in transit with TLS and at rest with managed keys, access is limited by role and tenant, and personal data is minimised and masked in logs. Backups are encrypted and restore procedures are tested. An audit trail records who accessed or changed sensitive data and when, and the same evidence supports customer security reviews and certifications. Tenant isolation is tested explicitly, with automated tests that confirm that one tenant cannot read another tenant's data.",
    "difficulty": "Medium",
    "tags": [
      "Encryption",
      "Audit Trail",
      "Tenant Isolation",
      "Compliance"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-idor-order-id",
    "topic": "Node js",
    "category": "Security",
    "question": "A user changes the order ID in the URL and sees someone else's order. What vulnerability is this and how do you fix it?",
    "answer": "This is broken object-level authorisation, also known as an insecure direct object reference. The fix is to check ownership on the server for every request, either by loading the order and confirming that it belongs to the current user or that the user's role allows access, or by including the user in the query, for example with `WHERE id = $1 AND user_id = $2`. I would return 404 instead of 403, so that the existence of other IDs is not revealed, and use unguessable IDs as an extra layer without relying on them. I would also add an automated test that proves user A cannot read user B's data.",
    "difficulty": "Medium",
    "tags": [
      "IDOR",
      "Broken Object Level Authorization",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-fzmyzm",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "What is JWT structure?",
    "answer": "A JWT has three Base64URL-encoded segments separated by dots: `header.payload.signature`. The header specifies algorithm and type, the payload holds claims (`sub`, `exp`, `iat`, `iss`, `aud`, roles/tenant), and the signature verifies integrity. Crucially, the payload is only encoded—not encrypted—so anyone can decode it and you must never put secrets or PII inside.",
    "difficulty": "Medium",
    "tags": [
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-s18stf",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "Explain JWT flow.",
    "answer": "The user authenticates via login or OIDC/PKCE, and the auth service issues a short-lived signed access token (plus a rotating `HttpOnly` refresh token). On each API call, the client sends the access token in `Authorization: Bearer` or an `HttpOnly` cookie, and the backend verifies the signature, allowlisted algorithm, expiry, issuer, and audience before extracting tenant/user claims.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-b2vm9c",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "How does JWT authentication work end-to-end?",
    "answer": "User logs in → server verifies credentials → signs access JWT → client sends Authorization: Bearer <token> → server verifies signature and exp → authorizes request. Optional refresh token issues new access tokens without re-login.",
    "difficulty": "Hard",
    "tags": [
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-tj8gbo",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "What are important JWT claims?",
    "answer": "Standard registered claims I always validate are `sub` (user ID), `exp` (expiration), `iat` (issued at), `iss` (issuer), `aud` (intended audience), and `jti` (unique token ID for revocation or replay checks), alongside custom claims like `tenant_id` and `roles`. Validating `iss`, `aud`, `exp`, and explicit signing algorithms prevents cross-service token reuse and signature bypass attacks.",
    "difficulty": "Medium",
    "tags": [
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-1jkqpz3",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "Where should JWT be stored?",
    "answer": "For browser web apps I prefer `HttpOnly; Secure; SameSite=Lax` (or `Strict`) cookies so JavaScript cannot read tokens even if an XSS bug occurs, paired with CSRF defenses if needed. When storing in memory for SPAs, keep access tokens in JS memory (not `localStorage`) and use silent refresh via an `HttpOnly` refresh cookie.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-1qija36",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "Access token vs refresh token?",
    "answer": "Access token: short-lived, used on each API call. Refresh token: longer-lived, used only to obtain new access tokens, stored more carefully (HttpOnly cookie / secure storage) and rotatable. Compromise window is smaller with short access TTL.",
    "difficulty": "Medium",
    "tags": [
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-1b7ahkc",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "How do you revoke JWTs?",
    "answer": "Pure stateless JWTs can't be revoked until expiry. Patterns: short TTL + refresh rotation, server denylist/jti blocklist, versioned password/session stamp in claims checked against DB, or prefer server sessions when instant revoke is required.",
    "difficulty": "Hard",
    "tags": [
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-be3x6l",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "What is the JWT alg:none / algorithm confusion risk?",
    "answer": "`alg: none` allowed attackers to strip a JWT signature and forge arbitrary claims, while RS256-to-HS256 algorithm confusion tricked servers into verifying an HMAC token using a publicly known RSA public key as the shared secret. I prevent both by hardcoding/allowlisting expected algorithms (e.g., `algorithms: ['RS256']`) in `jwt.verify` and never trusting the token header.",
    "difficulty": "Medium",
    "tags": [
      "JWT",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-1lt53vy",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "JWT vs session cookies — when to use which?",
    "answer": "Sessions/cookies: first-party web apps, easy logout/revoke, needs shared session store. JWT: APIs/mobile/microservices where clients send bearer tokens; scale without sticky sessions, but design refresh/revoke carefully. Many web apps use cookie-stored tokens with SameSite/CSRF strategy.",
    "difficulty": "Medium",
    "tags": [
      "JWT",
      "Sessions"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-qktml",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "What is Bearer authentication?",
    "answer": "Bearer authentication passes an opaque token or JWT in the `Authorization: Bearer <token>` HTTP header over HTTPS, meaning whoever holds ('bears') the token gets the access it grants. Because possession equals access, bearer tokens must stay short-lived, travel only over TLS, and never appear in URLs or logs.",
    "difficulty": "Medium",
    "tags": [
      "JWT",
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-authentication-and-operations-1dhny17",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "What is OAuth2?",
    "answer": "OAuth2 is an authorization framework that lets users grant limited access without sharing passwords. Common flows: Authorization Code (web apps), Client Credentials (service-to-service). Typically: redirect to provider → user consents → app gets an access token (and often a refresh token) to call APIs.",
    "difficulty": "Medium",
    "tags": [
      "Auth"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-int-firebase-auth-nodejs",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "How does Firebase authentication work with a Node.js backend?",
    "answer": "The client signs in with Firebase and receives an ID token, which is a JWT that expires after one hour. The client sends it in the `Authorization` header, and the backend verifies it with the Firebase Admin SDK using `verifyIdToken`, which checks the signature against Google's public keys, the expiry, and that the audience and issuer match the project. Roles are stored as custom claims set through the Admin SDK, and the backend reads them from the verified token. To handle revoked users, the check can be done with the revoked option, and refresh tokens can be revoked. The backend must never trust a user ID that comes from the request body.",
    "difficulty": "Medium",
    "tags": [
      "Firebase Auth",
      "Node.js",
      "JWT",
      "RBAC"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-microservices-auth-oidc-mtls",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "How do you authenticate users and services in a microservices platform?",
    "answer": "Users sign in through an identity provider, such as Microsoft Entra ID on Azure, using OpenID Connect and the authorisation code flow with PKCE for browser applications. The application receives short-lived access tokens, and each service validates the token signature through the provider's public keys, checks the expiry, issuer and audience, and reads the claims. Services calling each other use the client credentials flow or managed identities for narrowly scoped tokens, and inside the cluster mutual TLS can authenticate both ends.",
    "difficulty": "Medium",
    "tags": [
      "OIDC",
      "PKCE",
      "mTLS",
      "Client Credentials"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-oauth-pkce",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "What is PKCE and why is it used in OAuth 2.0?",
    "answer": "Proof Key for Code Exchange protects the authorisation code flow for public clients, such as single-page and mobile apps, that cannot keep a client secret. The app creates a random `code_verifier`, sends its hash as the `code_challenge` in the authorisation request, and later sends the original verifier when it exchanges the code for tokens. The server checks that the verifier matches the challenge, so an attacker who steals the authorisation code cannot redeem it. Current guidance recommends PKCE for all authorisation code flows, including those of confidential clients.",
    "difficulty": "Medium",
    "tags": [
      "OAuth 2.0",
      "PKCE",
      "SPA",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-jwt-common-pitfalls",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "What are the common JWT pitfalls?",
    "answer": "The first pitfall is accepting any signing algorithm, because tokens with `alg` set to `none`, or with an algorithm swapped from RS256 to HS256, have been used to forge tokens against badly configured libraries, so the server must accept only the expected algorithm. The second is skipping validation, since the signature, expiry, issuer and audience must all be checked. The third is that a JWT cannot be revoked before it expires unless you keep a deny list, so tokens should be short-lived. The fourth is putting sensitive data in the payload, which is only encoded and not encrypted. For asymmetric keys, I would publish public keys through a JWKS endpoint with key identifiers, so that keys can be rotated without downtime.",
    "difficulty": "Medium",
    "tags": [
      "JWT",
      "Security",
      "Algorithm Confusion"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-jwt-refresh-token-rotation",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "How do you implement refresh token rotation with reuse detection?",
    "answer": "Every time a refresh token is used, the server issues a new refresh token and invalidates the old one. The server stores only a hash of each refresh token, grouped into a token family for each login session. If a token that has already been used appears again, it has probably been stolen, so the server revokes the whole family and forces the user to log in again. The refresh token itself should live in an `HttpOnly`, `Secure` and `SameSite` cookie, and the access token should be short-lived.",
    "difficulty": "Hard",
    "tags": [
      "Refresh Token",
      "Rotation",
      "Reuse Detection",
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-caching-8hds8w",
    "topic": "Node js",
    "category": "Caching",
    "question": "What is caching and why use it?",
    "answer": "Caching stores expensive results (DB queries, API responses, HTML) closer to the consumer to reduce latency and load. Use it for hot reads; always define TTL and invalidation so users don't see stale critical data forever.",
    "difficulty": "Medium",
    "tags": [
      "Caching"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-caching-z1xq49",
    "topic": "Node js",
    "category": "Caching",
    "question": "Browser cache vs CDN vs application cache vs database cache?",
    "answer": "Browser: Cache-Control for static assets/responses. CDN: edge cache for global static/media. Application (Redis/memory): computed API data/sessions. DB: query/result/buffer cache inside the database. Each layer has different TTL and invalidation rules.",
    "difficulty": "Medium",
    "tags": [
      "Caching"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-caching-qujzrq",
    "topic": "Node js",
    "category": "Caching",
    "question": "Explain Cache-Control headers.",
    "answer": "Cache-Control directives tell browsers/CDNs how to store responses: max-age, no-store, no-cache, private/public, must-revalidate. For authenticated/personal data prefer private or no-store. For versioned static assets use long max-age + fingerprinting.",
    "difficulty": "Easy",
    "tags": [
      "Caching",
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-caching-te04lo",
    "topic": "Node js",
    "category": "Caching",
    "question": "What are ETag and Last-Modified?",
    "answer": "Validators for conditional requests. Client sends If-None-Match / If-Modified-Since; server returns 304 Not Modified when unchanged — saves bandwidth. Useful for APIs and static content when full cache hits aren't enough.",
    "difficulty": "Easy",
    "tags": [
      "Caching",
      "HTTP"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-caching-1bnhc1y",
    "topic": "Node js",
    "category": "Caching",
    "question": "Cache-aside vs write-through vs write-behind?",
    "answer": "Cache-aside: app reads cache, on miss loads DB then fills cache. Write-through: write DB and cache together. Write-behind: write cache first, async flush to DB (faster, risk of loss). Cache-aside is the most common API pattern.",
    "difficulty": "Medium",
    "tags": [
      "Caching"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-caching-kejpx6",
    "topic": "Node js",
    "category": "Caching",
    "question": "What is cache invalidation?",
    "answer": "Updating or deleting cache entries when source data changes. Strategies: TTL expiry, explicit delete on write, versioned keys. Hardest part of caching — prefer short TTL + explicit invalidation for correctness-critical data.",
    "difficulty": "Hard",
    "tags": [
      "Caching"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "node-js-caching-1aq7tqe",
    "topic": "Node js",
    "category": "Caching",
    "question": "What is a cache stampede (thundering herd)?",
    "answer": "A cache stampede happens when a hot cache key expires (or a service cold-starts) and thousands of concurrent requests miss the cache at the exact same moment, slamming the database together. I prevent it using singleflight/distributed locking so only one worker recomputes the value while others wait, or stale-while-revalidate / probabilistic early refresh with jittered TTLs.",
    "difficulty": "Hard",
    "tags": [
      "Caching"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-vpqc7d",
    "topic": "Node js",
    "category": "Caching",
    "question": "How do you use Redis for caching?",
    "answer": "Cache hot reads with a clear TTL and key strategy. Invalidate or update on writes. Use Redis for sessions, rate limits and short-lived computed results — never as the only source of truth for critical data unless designed for it.",
    "difficulty": "Medium",
    "tags": [
      "Redis"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-node-js-01",
    "topic": "Node js",
    "category": "Modern Node.js",
    "question": "Which Node.js version should you run, and what changed recently?",
    "answer": "Run an **even-numbered LTS** line in production. As of late 2026:\n\n- **Node 26** (Lithium) is Active LTS since October 2026, supported to April 2029. It enables the Temporal API by default and ships V8 14.6 and Undici 8.\n- **Node 24** (Krypton) is in Maintenance LTS until April 2028.\n- **Node 22** (Jod) is in Maintenance LTS and reaches end of life in April 2027, so plan the upgrade.\n\nStarting with Node 27, every release line goes through an Alpha phase and becomes LTS. Check removed APIs in release notes before upgrading.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://github.com/nodejs/Release",
      "https://nodejs.org/en/blog/release/v26.0.0"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-node-js-02",
    "topic": "Node js",
    "category": "Modern Node.js",
    "question": "Which built-in Node.js features replace third-party packages?",
    "answer": "- `fetch` and a global `WebSocket` client, so no axios or node-fetch for basic needs.\n- **Test runner:** `node --test` with mocking and coverage.\n- **`--watch`** replaces nodemon, and **`--env-file`** replaces dotenv.\n- **`util.parseArgs`** for CLI arguments.\n- **`AsyncLocalStorage`** for request context.\n- **Built-in SQLite** (`node:sqlite`) for small local storage.\n- **Type stripping** to run TypeScript without ts-node.\n\nDo not drop libraries blindly: check the stability level and what the package adds beyond the built-in.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nodejs.org/api/"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-node-js-03",
    "topic": "Node js",
    "category": "Modern Node.js",
    "question": "Express 5 vs Fastify vs Hono vs NestJS: how do you choose?",
    "answer": "- **Express 5:** the familiar default. Rejected promises in async handlers now go to the error handler, and path syntax changed (named wildcards).\n- **Fastify:** high throughput, JSON-schema validation and serialization, encapsulated plugins and built-in Pino logging.\n- **Hono:** tiny and built on web-standard `Request`/`Response`, so the same code runs on Node, Bun, Deno and edge runtimes.\n- **NestJS:** structure on top of Express or Fastify (modules, DI, pipeline) for large teams.\n\nPick by team size, runtime target and the need for conventions over raw minimalism.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://expressjs.com/2024/10/15/v5-release.html",
      "https://fastify.dev/",
      "https://hono.dev/"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-node-js-04",
    "topic": "Node js",
    "category": "Modern Node.js",
    "question": "Node.js vs Bun vs Deno: when would you pick each?",
    "answer": "- **Node.js:** the largest ecosystem, LTS stability, the best observability and hosting support. The safe default for enterprise services.\n- **Bun:** an all-in-one runtime, package manager, bundler and test runner with fast startup. Node compatibility is high but not complete.\n- **Deno:** secure by default through explicit permissions, TypeScript built in, and strong web-standard APIs.\n\nFor a production backend I stay on Node LTS. I would use Bun or Deno for tooling, scripts or edge deployments where their strengths matter, after testing compatibility with the dependencies in use.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-node-js-05",
    "topic": "Node js",
    "category": "Modern Node.js",
    "question": "How do you harden a Node.js service and its supply chain?",
    "answer": "**Runtime**\n\n- Run with least privilege. The Node **permission model** (`--permission` with allow flags) can restrict file, child-process and worker access.\n- Validate all input, set security headers (Helmet), rate limit, and keep secrets in a vault, not in `.env` files in images.\n\n**Supply chain**\n\n- Commit the lockfile and install with `npm ci`.\n- Audit and update dependencies (Dependabot or Renovate), and prefer packages with **provenance** attestations.\n- Disable install scripts where you can, and review new transitive dependencies.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nodejs.org/api/permissions.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-node-js-06",
    "topic": "Node js",
    "category": "Modern Node.js",
    "question": "How do you add observability to a Node.js service?",
    "answer": "Three signals, correlated:\n\n- **Logs:** structured JSON (Pino) with a request id from `AsyncLocalStorage`.\n- **Metrics:** request rate, error rate and latency percentiles, event-loop lag, heap size and active handles.\n- **Traces:** **OpenTelemetry** auto-instrumentation for HTTP, database and queue calls, exported to your backend (for example Elastic APM or Jaeger).\n\nAdd health and readiness endpoints, and alert on latency percentiles and error budgets, not on averages. Propagate the trace context to downstream services.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://opentelemetry.io/docs/languages/js/"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-node-js-07",
    "topic": "Node js",
    "category": "Modern Node.js",
    "question": "How do you shut down a Node.js service gracefully?",
    "answer": "On `SIGTERM` (sent by Kubernetes or a container platform):\n\n1. Mark the service not ready, so the load balancer stops sending traffic.\n2. Stop accepting new connections with `server.close()`, and close idle keep-alive connections.\n3. Let in-flight requests and jobs finish, with a timeout shorter than the platform's kill grace period.\n4. Close database pools, Redis and message consumers.\n5. Exit with a code. Force exit if the timeout passes.\n\nFramework hooks help, such as Nest's `enableShutdownHooks()`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-node-js-08",
    "topic": "Node js",
    "category": "Modern Node.js",
    "question": "How do require(esm) and the package exports field affect library authors?",
    "answer": "Because Node 20.19+ and 22.12+ can `require()` an ES module, a library can ship **ESM only** and still work for CommonJS consumers. That removes the old dual-package hazard, where two copies of a library with different state load at once.\n\nRules:\n\n- The `exports` field defines the public entry points and blocks deep imports.\n- Set `\"type\": \"module\"` for ESM packages.\n- Avoid top-level `await` in libraries, because it cannot be `require()`d.\n- Test with both import styles in CI.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nodejs.org/api/packages.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-express-request-middleware-order",
    "topic": "Node js",
    "category": "Express in Depth",
    "question": "How does Express process a request, and why does middleware order matter?",
    "answer": "Express passes each request through a stack of middleware functions in the order in which they were registered, and each function can end the response or call `next()` to continue. Order therefore matters: security headers, CORS, body parsing and request logging come first, then authentication, then the routes, then a handler for unknown routes, and last the error-handling middleware, which Express recognises by its four parameters `err`, `req`, `res` and `next`. Calling `next(err)`, or throwing in synchronous code, skips normal middleware and jumps to the error handlers.",
    "difficulty": "Easy",
    "tags": [
      "Express",
      "Middleware"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-express-async-errors",
    "topic": "Node js",
    "category": "Express in Depth",
    "question": "How are errors in async route handlers handled in Express?",
    "answer": "In Express 4, a rejected promise inside an async route handler is not passed to the error handler automatically, so the request hangs or the process reports an unhandled rejection, unless the handler catches the error and calls `next(err)`. The usual solutions are a small wrapper function that catches rejections and forwards them, or the `express-async-errors` package. Express 5 handles this natively by forwarding rejected promises from handlers and middleware to the error handler, so you should check which major version a project uses.",
    "difficulty": "Medium",
    "tags": [
      "Express",
      "Async Errors",
      "Error Handler"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-express-project-structure",
    "topic": "Node js",
    "category": "Express in Depth",
    "question": "How do you structure an Express project?",
    "answer": "I separate routes, controllers, services and data access. Routes only map URLs and attach middleware, controllers translate HTTP into function calls and back, services hold the business rules and know nothing about Express, and repositories talk to the database. Configuration is validated at startup, dependencies are passed in explicitly so that tests can replace them, and the Express app is created in one file and started in another, so that tests can import it without opening a port.",
    "difficulty": "Easy",
    "tags": [
      "Express",
      "Architecture",
      "Layered Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-express-security-basics",
    "topic": "Node js",
    "category": "Express in Depth",
    "question": "Which security basics do you add to an Express API?",
    "answer": "I add `helmet` for security headers, an allow-listed CORS configuration, `express.json` with a body size limit, request validation with Zod or Joi on every input, rate limiting with `express-rate-limit` backed by Redis in production, and I disable the `x-powered-by` header. Queries use parameters, secrets come from the environment, and errors returned to clients never include stack traces.",
    "difficulty": "Medium",
    "tags": [
      "Express",
      "Helmet",
      "CORS",
      "Rate Limiting"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-express-performance",
    "topic": "Node js",
    "category": "Express in Depth",
    "question": "How do you improve the performance of an Express service?",
    "answer": "I would profile first, because the bottleneck is usually the database or a downstream call and not Express itself. Then I would paginate lists, add caching headers and ETags for cacheable responses, keep handlers non-blocking, reuse database and HTTP connections, enable compression where the reverse proxy does not already do it, and run several instances behind a load balancer.",
    "difficulty": "Medium",
    "tags": [
      "Express",
      "Performance",
      "Compression",
      "Caching"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-express-safe-file-uploads",
    "topic": "Node js",
    "category": "Express in Depth",
    "question": "How do you handle file uploads safely?",
    "answer": "For small files, middleware such as multer can accept multipart uploads with strict size and type limits. For large files, it is better not to pass them through the server at all: the backend creates a pre-signed URL and the client uploads directly to object storage, or the server streams the upload to storage without buffering it in memory. In every case I validate the content type and size, scan the file when needed, and never trust the file name.",
    "difficulty": "Medium",
    "tags": [
      "File Upload",
      "Multer",
      "S3",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-express-testing",
    "topic": "Node js",
    "category": "Express in Depth",
    "question": "How do you test an Express application?",
    "answer": "I export the Express app separately from the code that calls `listen`, then use Supertest to send requests to it in memory. Unit tests cover services with mocked repositories, and integration tests run against a real database in Docker, so that validation, middleware and queries are tested together.",
    "difficulty": "Medium",
    "tags": [
      "Express",
      "Supertest",
      "Testing",
      "Testcontainers"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-z68v30",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "Why NestJS?",
    "answer": "I choose NestJS for medium-to-large backend services because it brings opinionated structure—modules, dependency injection, DTO validation, guards, interceptors, and exception filters—out of the box with strong TypeScript support. Instead of every team inventing a different Express folder layout, new engineers can navigate services immediately and business logic stays cleanly isolated in testable services.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-1j54br9",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "Express vs NestJS?",
    "answer": "Express is a minimal HTTP library. NestJS is a framework on top of it that adds modules, dependency injection, decorators, a request pipeline (guards, pipes, interceptors, filters) and TypeScript-first structure.\n\nNest is not tied to Express: the Fastify adapter swaps the HTTP layer for throughput. Nest 11 runs on Express 5 and Fastify 5, and Nest 12 ships ESM packages.\n\nChoose Express for small services. Choose Nest for large teams that need consistent structure and testability.",
    "difficulty": "Medium",
    "tags": [
      "Node.js",
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-bcu3xy",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What is a module in NestJS?",
    "answer": "A `@Module()` class groups cohesive controllers, services (providers), and imports/exports into a clean domain boundary—such as `OrdersModule` or `AuthModule`. Providers stay private to a module unless explicitly listed in `exports`, which prevents accidental spaghetti dependencies and makes refactoring toward separate microservices much easier.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-gy5qmt",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What is dependency injection in NestJS?",
    "answer": "NestJS includes a built-in IoC container: classes marked `@Injectable()` are registered as providers in a module and automatically instantiated and injected into controllers or other services via constructor parameters. Beyond decoupling, DI makes unit testing trivial—we can swap real repositories or HTTP clients with Jest mocks via `Test.createTestingModule`.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-9zp6q5",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What is a provider in NestJS?",
    "answer": "A provider is any `@Injectable()` class—usually a service, repository, factory, or helper—managed by NestJS's dependency injection container and declared in a module's `providers` array. By default providers are module-level singletons (`Scope.DEFAULT`), though Nest also supports `REQUEST` and `TRANSIENT` scopes or custom `useFactory`/`useValue` providers.",
    "difficulty": "Easy",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-9ni93g",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What is the lifecycle of a NestJS provider?",
    "answer": "By default providers are singletons for the application lifetime. You can change scope to REQUEST (new instance per request) or TRANSIENT (new instance for each consumer). Prefer singleton unless you need request-specific state.",
    "difficulty": "Medium",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-1hiy34j",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What are request-scoped providers?",
    "answer": "Request-scoped providers (`@Injectable({ scope: Scope.REQUEST })`) instantiate a fresh copy for each incoming request and clean it up afterward, letting you inject the `REQUEST` object. Because every dependent provider in the injection chain also becomes request-scoped—hurting throughput and GC—I avoid them on hot paths and prefer `AsyncLocalStorage` (e.g., `nestjs-cls`) on singleton services instead.",
    "difficulty": "Easy",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-c8xmav",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "Controller vs Service responsibility?",
    "answer": "Controllers handle HTTP concerns only: route paths, extracting params/headers/DTOs, applying guards, and returning responses or status codes. Services hold the domain business rules, orchestration, and transactions—keeping them framework-agnostic so they can be reused across HTTP endpoints, cron jobs, or queue consumers and unit tested without Express/Fastify.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-dpbvxh",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What are decorators in NestJS?",
    "answer": "Decorators in NestJS attach declarative metadata (via `reflect-metadata`) for routing (`@Get`, `@Post`), DI (`@Injectable`), validation, guards (`@UseGuards`), and custom metadata (`@SetMetadata` / `createParamDecorator`). At runtime, guards and interceptors read that metadata via `Reflector`—for instance, `@Roles('admin')` or `@CurrentTenant()` extracting the verified tenant from `request.user`.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-1ig9dhv",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What is ConfigModule used for?",
    "answer": "`ConfigModule` from `@nestjs/config` centralizes loading environment variables from `.env` files or runtime env and exposes typed configuration via `ConfigService`. I register it globally with a Joi or Zod validation schema (`validationSchema` / `validate`) so missing or invalid variables fail fast on boot rather than crashing in production mid-request.",
    "difficulty": "Easy",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-1dpml30",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "How do you unit test NestJS services?",
    "answer": "Build a testing module with `Test.createTestingModule`, override real providers with mocks, compile, and get the service under test. Assert behaviour without starting an HTTP server.\n\nFor e2e, create the app from the testing module and call it with Supertest. Tools: Jest is the default for CommonJS projects. Nest 12 ESM projects default to Vitest. Use Testcontainers for a real database in CI.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "testing"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nestjs-architecture-9750a09",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What is the purpose of DTOs in NestJS?",
    "answer": "DTOs (Data Transfer Objects) define explicit TypeScript shapes for incoming request bodies, queries, and responses—preventing internal DB entities from leaking over the wire. Combined with `class-validator` and `class-transformer` (or Zod), DTOs enforce runtime validation, type coercion, and OpenAPI/Swagger documentation in one place.",
    "difficulty": "Medium",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "prep-nestjs-large-monorepo-structure",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "How would you structure a large NestJS codebase with several services?",
    "answer": "I would use a monorepo with Nx or Turborepo, with one application for each service and shared libraries for DTOs, types, configuration, logging and authentication guards, so that the React application and the services share the same contracts. Each service is split into feature modules, uses a global validation pipe, a validated configuration module, a consistent exception filter, Terminus health checks for Kubernetes probes and Swagger for its OpenAPI document. Communication between services uses Nest's microservice transports, such as gRPC or Kafka, behind small client modules so that the transport can change without touching business code.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "Monorepo",
      "Nx",
      "Microservices"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-nestjs-circular-dependencies",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "How do you deal with circular dependencies in NestJS?",
    "answer": "A circular dependency, where service A needs B and B needs A, is a design smell and the best fix is to restructure, for example by extracting the shared logic into a third service or by communicating through events. As a workaround, Nest offers `forwardRef` on both the injection and the module import, which resolves the cycle at runtime, but it hides the coupling and should be treated as temporary.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "Circular Dependency",
      "forwardRef"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-nestjs-microservices-transports",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "How does NestJS support microservices?",
    "answer": "The `@nestjs/microservices` package lets an application act as a microservice over transports such as TCP, Redis, NATS, RabbitMQ, Kafka and gRPC. Handlers are marked with `@MessagePattern` for request and response messages and `@EventPattern` for fire-and-forget events, and a client proxy sends messages from other services. It also supports hybrid applications that serve HTTP and a message transport together. The transport choice should follow the delivery guarantees and ordering you need, not convenience.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "Microservices",
      "gRPC",
      "Kafka"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-nestjs-testing-strategy",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "How do you test a NestJS application?",
    "answer": "For unit tests I create a testing module with `Test.createTestingModule`, provide the service under test, and replace its dependencies with mocks, so the test checks only that service's logic. For integration tests, I build the whole application in the test, call it with Supertest, and use a real database, for example PostgreSQL in Docker or Testcontainers, so queries, validation and guards are tested together. Overriding guards or providers with `overrideProvider` helps isolate external services, and I keep a small number of end-to-end tests for the critical flows.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "Jest",
      "Supertest",
      "Testing"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-test-jest-mock-external-dep",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "How do you unit test a service that calls an external dependency in Jest?",
    "answer": "```ts\nconst repo = { save: jest.fn() };\nconst inventory = { reserve: jest.fn().mockResolvedValue(false) };\n\nit('rejects the order when stock is insufficient', async () => {\n  const service = new OrdersService(inventory as any, repo as any);\n  await expect(service.create(dto)).rejects.toThrow('Out of stock');\n  expect(repo.save).not.toHaveBeenCalled();\n});\n```\n\n**Answer:** I would mock the dependencies, such as the database, HTTP clients and other services, but not the logic under test. Each test should check one behaviour, follow the arrange, act and assert structure, and verify both the result and the side effects, which here means checking that nothing was saved. I would also avoid over-mocking, because a test that only checks mocks proves nothing.",
    "difficulty": "Medium",
    "tags": [
      "Jest",
      "Unit Testing",
      "Mocking"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-what-is-nestjs-1th9i5g",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "What is NestJS?",
    "answer": "NestJS is a TypeScript-first Node.js backend framework inspired by Angular that uses modules, decorators, and dependency injection to build structured, testable APIs and microservices.",
    "difficulty": "Easy",
    "aliases": [
      "Explain NestJS",
      "What is Nest.js?",
      "What is nest js?"
    ],
    "tags": [
      "NestJS",
      "TypeScript",
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "nestjs-nest-request-pipeline-otqakc",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "Middleware vs Guard?",
    "answer": "Middleware runs first on raw Express/Fastify request/response objects before Nest knows which route handler or metadata applies—ideal for request logging, correlation IDs, or CORS. Guards run *after* routing, receive `ExecutionContext` plus `Reflector` metadata (`@Roles`, `@Public`), and return a boolean deciding whether the request may proceed.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nest-request-pipeline-3j17x3",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "How do Guards work with JWT authentication?",
    "answer": "A Guard implements CanActivate and runs before the route handler. A JWT AuthGuard extracts and verifies the token, attaches the user to the request, and returns false/throws Unauthorized when invalid — keeping auth out of controllers.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nest-request-pipeline-1yr56k3",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "What are pipes?",
    "answer": "Pipes run right before the controller method is invoked, handling two jobs: *transformation* (e.g., `ParseIntPipe`, `ParseUUIDPipe` converting route strings) and *validation* (throwing `BadRequestException` if input violates schema rules). Applying a global `ValidationPipe` keeps input sanitization consistent across every endpoint.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nest-request-pipeline-4zdw4n",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "What is ValidationPipe?",
    "answer": "ValidationPipe validates and transforms incoming DTOs using class-validator and class-transformer. With `whitelist` and `forbidNonWhitelisted` it strips or rejects unexpected properties, and `transform: true` converts payloads to DTO instances and primitive types. Result: consistent 400 responses at the boundary.\n\nNest 12 adds first-class **Standard Schema** support for validation and serialization, so you can use a schema library such as Zod or Valibot instead of class-validator.",
    "difficulty": "Easy",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nest-request-pipeline-uv3wxw",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "What are interceptors?",
    "answer": "Interceptors wrap controller execution before *and* after the handler using RxJS `Observable` streams (`next.handle().pipe(...)`), giving access to both `ExecutionContext` and the outgoing response. I use them for request timing/logging, standardizing response envelopes, caching, timeouts, and translating domain errors.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nest-request-pipeline-71hvl4",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "What are exception filters?",
    "answer": "Exception filters catch unhandled exceptions thrown anywhere down the pipeline (guards, pipes, controllers, or services) and convert them into consistent HTTP error payloads. I register a global filter that maps typed domain errors to clean `4xx` responses (like RFC 7807 Problem Details with a correlation ID) while masking unexpected `500` stack traces from clients.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-nest-request-pipeline-01f7c5a",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "Guard vs interceptor vs pipe?",
    "answer": "In Nest's request lifecycle, Guards run first to enforce authentication/authorization (`ExecutionContext` + `Reflector`), then Interceptors run before logic, then Pipes validate and transform route arguments right before the controller handler, then Interceptors run on the response stream. Keeping each concern in its dedicated layer keeps controllers clean and predictable.",
    "difficulty": "Medium",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "nestjs-nest-request-pipeline-ce36402",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "How do you implement validation in NestJS?",
    "answer": "I annotate DTO classes with `class-validator` and `class-transformer` decorators (or use Zod DTOs) and register `new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` globally in `main.ts`. That strips unexpected payload properties, converts primitives cleanly, and rejects malformed requests with clear `400` field errors before they reach services.",
    "difficulty": "Medium",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "prep-nestjs-architecture-lifecycle",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "Explain the NestJS architecture and the lifecycle of a request.",
    "answer": "NestJS organises code into modules that contain controllers for HTTP handling and providers, mostly services, that are created and supplied through dependency injection. A request passes through middleware first, then guards that decide whether it may proceed, then interceptors that run code before the handler, then pipes that validate and transform input, then the controller handler and service. The response flows back through the interceptors, and exception filters turn any thrown error into an HTTP response. This structure keeps business logic in services that are easy to test.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "Request Lifecycle",
      "Middleware",
      "Guards"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-nestjs-01",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "What changed in NestJS 11 and 12?",
    "answer": "**NestJS 11** (January 2025): requires Node 20+, moves to **Express 5** and **Fastify 5** (named wildcards, braces for optional segments, a simple query parser by default), adds a built-in JSON logger, and improves bootstrap performance.\n\n**NestJS 12** (August 2026): core packages ship as **ESM** (CommonJS apps keep working through `require(esm)`, so Node 20.19+ or 22.12+ is required), first-class **Standard Schema** validation and serialization, a rebuilt CLI (ESM projects default to Vitest and oxlint), native observability through `@nestjs/observe`, and graceful shutdown in the Express adapter.\n\nRead the migration guide for lifecycle hook changes.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://docs.nestjs.com/migration-guide",
      "https://github.com/nestjs/nest/releases/tag/v12.0.0"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-nestjs-02",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "Express vs Fastify adapter in NestJS: when do you switch?",
    "answer": "Nest's controllers, guards and pipes are platform-agnostic, so the HTTP engine is swappable.\n\n- **Express adapter:** default, the largest middleware ecosystem.\n- **Fastify adapter:** higher throughput and lower overhead, built-in schema support and Pino logging.\n\nTrade-offs: some Express-only middleware does not work on Fastify, and platform-specific objects (`req`, `res`) differ, so avoid touching them directly. Benchmark your own workload, because the database usually dominates latency, not the HTTP layer.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-nestjs-03",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "How do you validate input in NestJS: class-validator or a schema library like Zod?",
    "answer": "- **class-validator with ValidationPipe:** DTO classes with decorators. Familiar, integrates with Swagger.\n- **Schema library (Zod, Valibot):** one schema gives validation and the inferred TypeScript type, and works on both the client and the server.\n\nNestJS 12 supports **Standard Schema** for validation and serialization, so any compliant library plugs in. Choose one approach per codebase. Validate at the edge, strip unknown fields, and never trust the body shape from the TypeScript type alone.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://docs.nestjs.com/migration-guide"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-nestjs-04",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "How do you run background jobs in NestJS?",
    "answer": "Use a queue backed by Redis, usually **BullMQ** through `@nestjs/bullmq`.\n\n- The API enqueues a job and returns quickly (HTTP 202 with a job id).\n- A processor class handles jobs with bounded concurrency.\n- Configure retries with exponential backoff, a dead-letter path for exhausted jobs, and **idempotent** job handlers because delivery is at-least-once.\n- Use `@nestjs/schedule` for cron-like work, and a single leader or distributed lock so scaled replicas do not run the same schedule twice.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://docs.nestjs.com/techniques/queues"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-nestjs-05",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "How do you add health checks and graceful shutdown in NestJS?",
    "answer": "- **Health:** `@nestjs/terminus` provides liveness and readiness endpoints with indicators for the database, Redis and downstream HTTP services. Kubernetes probes use them.\n- **Shutdown:** call `app.enableShutdownHooks()` so `OnModuleDestroy` and `OnApplicationShutdown` run on `SIGTERM`. Close pools and consumers there.\n\nReadiness should fail while shutting down so traffic drains before the process exits.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://docs.nestjs.com/recipes/terminus"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-nestjs-06",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "How do you document and version a NestJS API?",
    "answer": "- **Docs:** `@nestjs/swagger` generates an OpenAPI spec from controllers and DTOs, served as Swagger UI. Disable the UI in production if the API is not public.\n- **Versioning:** `app.enableVersioning()` supports URI (`/v1/...`), header, media type and custom strategies, set per controller or per route.\n- Keep breaking changes behind a new version, deprecate old versions with a date, and generate typed clients from the OpenAPI spec.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://docs.nestjs.com/openapi/introduction",
      "https://docs.nestjs.com/techniques/versioning"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-nestjs-07",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "What are dynamic modules (forRoot and forRootAsync)?",
    "answer": "A dynamic module is configured at import time by a static method that returns a module definition. `forRoot(options)` takes options directly. `forRootAsync({ useFactory, inject })` builds the options asynchronously, for example from `ConfigService`, so secrets and environment values are available.\n\nConventions: `forRoot` for the app-wide setup, `forFeature` for per-module registration, and `register` for per-import configuration. Use `ConfigurableModuleBuilder` to generate this boilerplate.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://docs.nestjs.com/fundamentals/dynamic-modules"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-nestjs-08",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "How do custom decorators and the Reflector work?",
    "answer": "Decorators attach **metadata**. `SetMetadata('roles', [...])` stores it, and a guard reads it with `Reflector.getAllAndOverride()`, so one `@Roles()` decorator can drive authorisation.\n\n- `createParamDecorator` builds decorators such as `@CurrentUser()` that pull data from the request.\n- `applyDecorators` composes several decorators into one, for example auth plus Swagger metadata.\n\nKeep decorators declarative and put logic in guards, pipes and interceptors, so it stays testable.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://docs.nestjs.com/custom-decorators"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "nestjs-modern-nestjs-9dd3c99",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "How do you structure logging in NestJS?",
    "answer": "I configure structured JSON logging globally (using `nestjs-pino` or a custom `LoggerService`) and attach a per-request correlation ID using middleware and `AsyncLocalStorage` (`nestjs-cls`). Every log line from controller to repository automatically includes `requestId`, `tenantId`, and latency—while redacting `Authorization` headers, cookies, and PII.",
    "difficulty": "Medium",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "nestjs-modern-nestjs-55f227d",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "How do you handle configuration across environments?",
    "answer": "I follow 12-factor config: load environment variables via `ConfigModule.forRoot({ isGlobal: true, validate })` with a Zod/Joi schema that checks required keys (`DATABASE_URL`, JWT public key, timeouts) on startup. Secrets live in Azure Key Vault or OS/cluster secret stores rather than committed `.env` files, and services consume typed `configService.getOrThrow(...)` values.",
    "difficulty": "Medium",
    "tags": [
      "NestJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "prep-nestjs-dynamic-modules-config",
    "topic": "NestJS",
    "category": "Modern NestJS",
    "question": "What are dynamic modules, and how do you manage configuration safely?",
    "answer": "A dynamic module is a module whose providers depend on options supplied at import time, using static methods such as `forRoot` and `forRootAsync`, and this is how libraries like `ConfigModule`, TypeORM and the JWT module are configured. For configuration, I use `ConfigModule` with a validation schema, for example with Joi or Zod, so the application fails at startup if a required environment variable is missing or malformed instead of failing later in production. Secrets come from the environment or a secrets manager, never from files in the repository.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "Dynamic Modules",
      "ConfigModule"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-dkzie",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "Interface vs type in TypeScript?",
    "answer": "Both describe object shapes, and `interface` supports declaration merging and `extends`, making it natural for public object/class contracts. `type` is more flexible—it handles unions, intersections, mapped/conditional types, primitives, and tuples. In codebases I pick one convention (`interface` for object APIs/DTO contracts, `type` for unions and utility compositions) and keep it consistent.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-18fppcl",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "any vs unknown?",
    "answer": "`any` completely opts out of TypeScript's type checker—any property access or call compiles and can crash at runtime. `unknown` is the type-safe top type: you can assign anything to it, but TypeScript forces you to narrow it with `typeof`, `instanceof`, or a Zod/type-guard check before using it. I ban explicit `any` with ESLint and use `unknown` at JSON/API boundaries.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-18y8uts",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "What are generics?",
    "answer": "Generics parameterize types across functions, classes, and interfaces so reusable components keep full type safety without duplicating code or falling back to `any`. For example, `ApiResponse<T>` or `useFetch<T>(url)` preserves the exact returned payload shape from API call to React component, and `extends` constraints (`T extends { id: string }`) guarantee required properties.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-ncdkou",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "Union vs intersection types?",
    "answer": "A union type (`A | B`) means a value can be *either* `A` or `B`—you can only access shared members until you narrow it. An intersection (`A & B`) combines multiple types so the value must satisfy *all* of them simultaneously. I use unions to model finite states or variants (like loading vs success vs error) and intersections to compose mixins or request metadata.",
    "difficulty": "Medium",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-fv4zzj",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "Enum vs union of string literals?",
    "answer": "String-literal unions (or `as const` objects) are usually preferred: they are plain JavaScript types that disappear at runtime, have no reverse-mapping quirks, and work with Node's type stripping and `erasableSyntaxOnly`.\n\nRegular enums generate runtime code, so they need a transform step. Use an enum only when you need a real runtime object, or for public APIs that already expose one.",
    "difficulty": "Medium",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-1oqfpk",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "What are readonly and as const?",
    "answer": "`readonly` is a compile-time modifier preventing property or array mutation in type definitions (`readonly string[]` or `{ readonly id: string }`). `as const` recursively marks an expression `readonly` and narrows literals to their exact values (e.g., `['admin', 'user'] as const` stays those exact strings instead of `string[]`), which is ideal for deriving union types like `typeof ROLES[number]`.",
    "difficulty": "Easy",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-1naf66p",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "What is type narrowing?",
    "answer": "Type narrowing is how TypeScript refines a broad union or `unknown` type into a specific type inside conditional branches using control-flow analysis. We narrow using `typeof`, `instanceof`, the `in` operator, equality checks, discriminated union `switch` statements, or custom type predicates (`isUser(val): val is User`).",
    "difficulty": "Easy",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-27hkju",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "What are discriminated unions?",
    "answer": "A discriminated union combines object types that share a common literal tag field (the discriminant), such as `{ status: 'loading' } | { status: 'ok'; data: T } | { status: 'error'; message: string }`. Switching on `status` automatically narrows the available fields and allows `never`-based exhaustiveness checks so adding a new variant produces a compile error if unhandled.",
    "difficulty": "Easy",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-1w4ii1g",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "Partial, Pick and Omit?",
    "answer": "These built-in utility types transform existing models without duplicating fields: `Partial<T>` makes all fields optional (ideal for `PATCH` update DTOs), `Pick<T, K>` selects only specific fields (e.g., public user summary), and `Omit<T, K>` drops sensitive or auto-generated fields (like `Omit<User, 'passwordHash'>` or creation inputs without `id`).",
    "difficulty": "Medium",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-ebx55x",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "Explain Record, Required, and ReturnType.",
    "answer": "`Record<K, V>` creates a typed dictionary mapping keys `K` to values `V` (great for lookup maps or handler registries). `Required<T>` removes optional `?` modifiers across all fields. `ReturnType<typeof fn>` infers whatever a function returns—handy for keeping Redux/API consumers synced with factory functions without manually re-declaring the type.",
    "difficulty": "Easy",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-1pxsq5x",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "What is the never type?",
    "answer": "`never` is TypeScript's bottom type representing values that never occur: a function that always throws or loops infinitely, or an impossible intersection like `string & number`. Its best everyday use is exhaustive `switch` checking—assigning the `default` branch to `const _exhaustive: never = x` causes a compile-time error if a new union case is missed.",
    "difficulty": "Easy",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-1dbp0em",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "What does the satisfies operator do?",
    "answer": "`satisfies` checks at compile time that an expression conforms to a target type *without* widening or erasing its narrower inferred literal type. For instance, a route or palette config `const routes = { home: '/' } satisfies Record<string, string>` validates every value is a string while preserving `routes.home` autocomplete and exact literal types.",
    "difficulty": "Easy",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-1wc15g6",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "Why enable TypeScript strict mode?",
    "answer": "Strict mode turns on the checks that catch real bugs early: `strictNullChecks`, `noImplicitAny`, `strictFunctionTypes`, `strictPropertyInitialization` and others.\n\nSince TypeScript 6.0, `strict` is **on by default**. Older projects that relied on `false` must now opt out explicitly. Strict also makes migrations to TypeScript 7 smoother. Pair it with `noUncheckedIndexedAccess` for safer array and record access.",
    "difficulty": "Easy",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-typescript-fundamentals-cdf57c6",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "What is the difference between compile-time and runtime errors in TypeScript?",
    "answer": "Compile-time errors are caught by `tsc` during static analysis before JavaScript is emitted—missing properties, invalid union cases, or nullability bugs. Runtime errors happen when executing JS in Node or the browser, often because TypeScript types are erased at compile time—so external inputs (API JSON, `process.env`, form data) still need runtime validation with Zod or `class-validator`.",
    "difficulty": "Medium",
    "tags": [
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "prep-ts-large-codebase",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "How do you use TypeScript effectively in a large codebase?",
    "answer": "I turn on `strict` mode and avoid `any`, using `unknown` with type guards at boundaries. I model states with discriminated unions so that the compiler forces every case to be handled, use generics for reusable code, and derive types with utility types instead of duplicating them. Because types do not exist at runtime, I validate external data with a schema library such as Zod or class-validator, and I generate API types and clients from the OpenAPI or protobuf contract, so that the frontend and backend cannot drift apart silently.",
    "difficulty": "Medium",
    "tags": [
      "TypeScript",
      "Strict Mode",
      "Zod",
      "Contracts"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "typescript-what-is-typescript-11k6cyc",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "What is TypeScript?",
    "answer": "TypeScript is a statically typed superset of JavaScript that compiles to plain JavaScript, catching type errors at build time and improving refactoring and IDE tooling in large codebases.",
    "difficulty": "Easy",
    "aliases": [
      "Explain TypeScript",
      "What is type script?"
    ],
    "tags": [
      "TypeScript",
      "JavaScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "mod-modern-typescript-01",
    "topic": "TypeScript",
    "category": "Modern TypeScript",
    "question": "What changed in TypeScript 6 and 7?",
    "answer": "**TypeScript 6.0** (March 2026) is the last JavaScript-based compiler and a bridge release. `strict` is on by default, `types` defaults to empty, and `rootDir` defaults to `.`. It deprecates `target: es5`, `baseUrl`, `moduleResolution: node10`, `amd/umd/systemjs` and `outFile`. It adds the `es2025` target and lib, Temporal types and `--stableTypeOrdering`.\n\n**TypeScript 7.0** is a native port written in Go. Same language and same errors, but typically 8x to 12x faster full builds with parallel parsing, checking and emit (`--checkers`, `--builders`, `--singleThreaded`). There is no programmatic API until 7.1, so tools such as typescript-eslint run 6.0 side by side.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/",
      "https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-typescript-02",
    "topic": "TypeScript",
    "category": "Modern TypeScript",
    "question": "How does Node.js run TypeScript directly, and what are the limits?",
    "answer": "Node can run `.ts` files by **stripping types**: it removes the annotations and runs the JavaScript. It is enabled by default in current LTS lines.\n\nLimits:\n\n- **No type checking.** Still run `tsc --noEmit` in CI.\n- **Erasable syntax only.** Enums, namespaces and parameter properties need a transform, which Node does not do.\n- Relative imports need explicit `.ts` extensions, and `tsconfig` is not read.\n\nSet `erasableSyntaxOnly` and `verbatimModuleSyntax` in TypeScript so the compiler enforces what Node can run.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nodejs.org/api/typescript.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-typescript-03",
    "topic": "TypeScript",
    "category": "Modern TypeScript",
    "question": "Which module settings should a modern project use: nodenext or bundler?",
    "answer": "- **Node app or library:** `module: nodenext`. Resolution follows Node's real ESM and CommonJS rules, so imports need file extensions and the package `exports` field is honoured.\n- **Code built by Vite, webpack or similar:** `module: esnext` with `moduleResolution: bundler`.\n- Avoid `moduleResolution: node10`. It is deprecated in TypeScript 6.0.\n- Use `verbatimModuleSyntax` and `import type` so type-only imports are erased predictably.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://www.typescriptlang.org/tsconfig"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-typescript-04",
    "topic": "TypeScript",
    "category": "Modern TypeScript",
    "question": "Types disappear at runtime. How do you validate external data?",
    "answer": "Types are not checked at runtime, so data from HTTP bodies, environment variables, queues or JSON files is untrusted until validated.\n\nUse a **runtime schema library** (Zod, Valibot, ArkType) as the source of truth, parse at the boundary, and infer the static type from the schema. One definition then gives you validation and types.\n\n**Standard Schema** is a shared interface these libraries implement, so frameworks such as NestJS 12 and tRPC accept any compliant validator.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://standardschema.dev/"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-modern-typescript-05",
    "topic": "TypeScript",
    "category": "Modern TypeScript",
    "question": "Which TypeScript 5.x features are worth knowing?",
    "answer": "- **`satisfies`** (4.9): validate a value against a type without widening it.\n- **`const` type parameters** (5.0) and **standard decorators** (5.0).\n- **`using` declarations** (5.2): automatic disposal.\n- **`NoInfer<T>`** (5.4): stop an argument from driving inference.\n- **Inferred type predicates** (5.5): a filter callback narrows the array type.\n- **`isolatedDeclarations`** (5.5): faster declaration emit in large monorepos.\n- **`erasableSyntaxOnly`** (5.8): compatibility with Node's type stripping.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://www.typescriptlang.org/docs/handbook/release-notes/overview.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-ts-advanced-features",
    "topic": "TypeScript",
    "category": "Modern TypeScript",
    "question": "Which advanced TypeScript features do you use in real code?",
    "answer": "I use utility types such as `Partial`, `Pick`, `Omit`, `Record` and `ReturnType` to derive types instead of duplicating them. I use discriminated unions for results and events, for example a type that is either `{ ok: true; data: T }` or `{ ok: false; error: string }`, so the compiler narrows the type after a check. I use generics with constraints, such as `function pluck<T, K extends keyof T>(obj: T, key: K): T[K]`, to keep functions reusable and type-safe, and I turn on `strict` mode so nulls and implicit `any` are caught early. At system boundaries I validate data at runtime, for example with Zod, because types do not exist at runtime.",
    "difficulty": "Medium",
    "tags": [
      "TypeScript",
      "Generics",
      "Conditional Types",
      "Discriminated Unions"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-react-core-18jg5c6",
    "topic": "React",
    "category": "React Core",
    "question": "Why React?",
    "answer": "I use React because its declarative, component-based model makes complex UIs predictable and composable: UI is a pure function of state (`UI = f(state)`), backed by unidirectional data flow. With modern hooks, concurrent transitions, TypeScript, and a mature ecosystem (React Query, React Hook Form, Testing Library), teams move fast without sacrificing maintainability.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-react-core-1d60t92",
    "topic": "React",
    "category": "React Core",
    "question": "What is Virtual DOM?",
    "answer": "The Virtual DOM is React's lightweight in-memory tree of React elements representing the desired UI. When state changes, React runs reconciliation (Fiber diffing) on the virtual trees, computes the minimal set of DOM mutations, and commits them in batches. Combined with Fiber, React can also interrupt and prioritize urgent renders like typing over background updates.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-react-core-1t5a7kt",
    "topic": "React",
    "category": "React Core",
    "question": "Props vs State?",
    "answer": "`Props` are read-only inputs passed from parent to child components to configure behavior and maintain one-way data flow. `State` (`useState`/`useReducer`) is internal, mutable data owned by a component whose updates trigger a re-render. A common rule of thumb: if data can be derived from props or existing state during render, compute it inline instead of copying props into state.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-react-core-lsg9cz",
    "topic": "React",
    "category": "React Core",
    "question": "Controlled vs uncontrolled components?",
    "answer": "Controlled components keep input state in React via `value` and `onChange`, giving instant validation, conditional disabling, and formatting on every render. Uncontrolled components let the DOM hold the value via `ref` (`defaultValue`), reducing re-renders on massive forms. In production I often use React Hook Form, which uses uncontrolled refs under the hood for performance with clean validation.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-react-core-4c3a86c",
    "topic": "React",
    "category": "React Core",
    "question": "What is conditional rendering?",
    "answer": "Conditional rendering displays different UI based on state—e.g., loading skeletons, empty states, error banners, or role-gated controls—using early returns, ternaries (`cond ? A : B`), or boolean `&&`. One gotcha I watch for in reviews is `{count && <List />}` when `count` is `0`, which renders a literal `'0'`; using `count > 0 && ...` or a ternary avoids that.",
    "difficulty": "Medium",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "prep-react-reconciliation-keys",
    "topic": "React",
    "category": "React Core",
    "question": "How does React decide what to update, and why do keys matter?",
    "answer": "React compares the new element tree with the previous one and updates only the parts that changed, and the `key` prop tells it which list item is which across renders. Using an array index as the key breaks when items are reordered, inserted or removed, because state and DOM nodes get attached to the wrong items, so a stable unique identifier should be used instead. Rendering a component is not the same as updating the DOM, because a component can re-render often while the DOM stays untouched.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Reconciliation",
      "Keys",
      "Fiber"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-what-is-react-1avktpm",
    "topic": "React",
    "category": "React Core",
    "question": "What is React?",
    "answer": "React is a declarative JavaScript library for building component-based user interfaces using a virtual DOM, unidirectional data flow, and hooks for state and side effects.",
    "difficulty": "Easy",
    "aliases": [
      "What is React.js?",
      "Explain React",
      "What is react dot js?"
    ],
    "tags": [
      "React",
      "UI",
      "JavaScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "react-state-and-props-1szqpej",
    "topic": "React",
    "category": "State and Props",
    "question": "What is one-way data flow in React?",
    "answer": "One-way data flow means state is owned higher in the tree and passed *down* via props, while child components notify parents *up* via event callbacks. Unlike two-way data binding where any component can silently mutate shared models, unidirectional flow makes state changes easy to trace and debug when UI behaves unexpectedly.",
    "difficulty": "Medium",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-and-props-uys0ij",
    "topic": "React",
    "category": "State and Props",
    "question": "What is prop drilling?",
    "answer": "Passing props through intermediate components that don't use them just to reach a deep child. Fix by lifting state thoughtfully, composing children, Context for low-frequency shared values, or a store for complex global state.",
    "difficulty": "Easy",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-and-props-1256sos",
    "topic": "React",
    "category": "State and Props",
    "question": "What is lifting state up?",
    "answer": "When two sibling components need to stay in sync, I lift their shared state up to the closest common parent and pass the value plus updater callbacks down as props. I keep state as local as possible so unrelated subtrees don't re-render, and only promote it to Context, Zustand, or Redux when drilling spans too many intermediate layers.",
    "difficulty": "Easy",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-and-props-14isuct",
    "topic": "React",
    "category": "State and Props",
    "question": "What is the derived state anti-pattern?",
    "answer": "The derived-state anti-pattern happens when you copy props into local `useState` (or sync them in `useEffect`), causing extra renders and stale bugs when the parent prop changes later. Instead, compute derived values directly during render (memoizing with `useMemo` only if expensive), or pass a changing `key` when you genuinely want to reset a child's state.",
    "difficulty": "Easy",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-and-props-l5r4a2",
    "topic": "React",
    "category": "State and Props",
    "question": "Local state vs global state?",
    "answer": "Local state (`useState`/`useReducer`) belongs to a single component or tight subtree—such as modal visibility, active tab, or input text. Global state (Zustand, Redux Toolkit, or Context) is for truly cross-cutting client state like auth session, theme, or notifications—while remote API data belongs in a server-state cache like React Query.",
    "difficulty": "Medium",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-and-props-uje7eh",
    "topic": "React",
    "category": "State and Props",
    "question": "When is Context enough for state management?",
    "answer": "Context works cleanly for dependency injection and low-frequency global values such as current user, theme, locale, or feature flags. I avoid putting high-frequency changing values (like live telemetry or keystrokes) into one monolithic Context because every consumer re-renders on any change—splitting state vs dispatch contexts or switching to Zustand selectors prevents that.",
    "difficulty": "Medium",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1psuqz1",
    "topic": "React",
    "category": "State and Props",
    "question": "What is useContext?",
    "answer": "`useContext` subscribes a component to the nearest matching `Context.Provider` above it without prop drilling through intermediate components. Remember that any update to the Provider's `value` reference triggers a re-render in all consuming components, so memoize object values (`useMemo`) or separate changing state from stable dispatch callbacks.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-z07ldi",
    "topic": "React",
    "category": "State and Props",
    "question": "When should you avoid useContext?",
    "answer": "I avoid `useContext` when data updates frequently (e.g., live sensor streams, mouse/form state) or holds many unrelated keys, because Context has no built-in selector support—every consumer re-renders even if it only reads one unchanged field. For frequent or sliced subscriptions, Zustand, Redux Toolkit selectors, or local state perform much better.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-1vi7w5t",
    "topic": "React",
    "category": "State Management",
    "question": "What is Redux?",
    "answer": "Redux (used via Redux Toolkit today) is a predictable global state container built around a single store, dispatched actions, and pure reducers producing immutable updates. I reach for RTK when an app has complex cross-module client state, time-travel/DevTools traceability, or strict middleware workflows—while keeping fetched API data in RTK Query or React Query.",
    "difficulty": "Easy",
    "tags": [
      "Redux"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-4pchrx",
    "topic": "React",
    "category": "State Management",
    "question": "What are actions and reducers in Redux?",
    "answer": "Actions are plain `{ type, payload }` event objects describing *what happened* in the UI, and reducers are pure `(state, action) => newState` functions that compute the next state synchronously without side effects. With Redux Toolkit's `createSlice`, Immer lets us write clean mutating-looking code inside reducers while still producing safe immutable state updates.",
    "difficulty": "Medium",
    "tags": [
      "Redux"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-174c2lk",
    "topic": "React",
    "category": "State Management",
    "question": "Why must Redux state updates be immutable?",
    "answer": "Immutability lets React-Redux detect changes by reference, enables time-travel debugging, and prevents accidental shared mutations. Redux Toolkit's Immer lets you write 'mutating' syntax safely while producing immutable updates.",
    "difficulty": "Medium",
    "tags": [
      "Redux"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-zglcl9",
    "topic": "React",
    "category": "State Management",
    "question": "What is Redux middleware?",
    "answer": "Redux middleware wraps `dispatch` to intercept actions before they reach reducers—ideal for async side effects, logging, crash reporting, auth refresh, and analytics. Redux Toolkit's `configureStore` bundles `redux-thunk` out of the box for async `createAsyncThunk` flows and adds serializability/immutability checks in development.",
    "difficulty": "Easy",
    "tags": [
      "Redux"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-1ssmls3",
    "topic": "React",
    "category": "State Management",
    "question": "What does configureStore do in Redux Toolkit?",
    "answer": "`configureStore` is Redux Toolkit's batteries-included store setup helper. It automatically combines slice reducers, adds thunk middleware, attaches Redux DevTools in dev, and enables development-time checks that catch accidental state mutations or non-serializable values. We can also append custom or RTK Query middleware via `getDefaultMiddleware().concat(...)`.",
    "difficulty": "Medium",
    "tags": [
      "Redux",
      "RTK"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-17dzoqj",
    "topic": "React",
    "category": "State Management",
    "question": "What is createSlice?",
    "answer": "`createSlice` takes a slice name, initial state, and a map of reducer functions, automatically generating matching action creators and action type strings—eliminating classic Redux switch-case boilerplate. It uses Immer internally so updates like `state.items.push(...)` remain immutable, and pairs with `extraReducers` for async thunks.",
    "difficulty": "Easy",
    "tags": [
      "Redux",
      "RTK"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-jmyhxd",
    "topic": "React",
    "category": "State Management",
    "question": "What is createAsyncThunk?",
    "answer": "`createAsyncThunk` generates a thunk plus three lifecycle action types (`pending`, `fulfilled`, `rejected`) around an async promise call such as an API fetch. Inside the slice's `extraReducers`, we handle loading spinners, cached data, and `rejectWithValue` error messages cleanly—or for standard CRUD caching, I prefer RTK Query or React Query.",
    "difficulty": "Easy",
    "tags": [
      "Redux",
      "RTK"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-q0k8kg",
    "topic": "React",
    "category": "State Management",
    "question": "What is normalized state in Redux?",
    "answer": "Normalized state stores entities in flat lookup tables keyed by ID (`ids: []`, `entities: { [id]: item }`) rather than deeply nested arrays—just like relational DB tables. Updates become `O(1)` without duplicating records across views, and Redux Toolkit's `createEntityAdapter` generates normalized CRUD reducers and selectors out of the box.",
    "difficulty": "Easy",
    "tags": [
      "Redux"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-1r2ibf0",
    "topic": "React",
    "category": "State Management",
    "question": "Redux vs Context vs Zustand — how do you choose?",
    "answer": "Context: simple shared values, low update frequency. Zustand: minimal API, good for app state without Redux ceremony. Redux/RTK: large apps needing middleware, strong DevTools, normalized caches, and team conventions. Choose the smallest tool that fits complexity.",
    "difficulty": "Medium",
    "tags": [
      "Redux",
      "Zustand"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-state-management-112zmnz",
    "topic": "React",
    "category": "State Management",
    "question": "What are selectors and why use them?",
    "answer": "Selectors are functions that extract or compute derived slices from store state (`useSelector(selectTotal)`). Memoized selectors built with `createSelector` (Reselect) cache results based on input slices—so unrelated state changes neither re-run expensive filtering/sorting nor cause unnecessary React component re-renders.",
    "difficulty": "Medium",
    "tags": [
      "Redux"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-zj59wd",
    "topic": "React",
    "category": "State Management",
    "question": "Context API vs Redux?",
    "answer": "Context is good for low-frequency shared state like theme, auth or locale. Redux (or similar) fits complex, high-frequency global state with predictable updates, middleware and debugging. Don't use Context as a Redux replacement when many consumers update often — it can cause broad re-renders.",
    "difficulty": "Medium",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-react-large-app-state",
    "topic": "React",
    "category": "State Management",
    "question": "How do you manage state in a large React application?",
    "answer": "I keep state as local as possible and separate its kinds. Server data is handled by React Query, which gives caching, deduplication, refetching and loading states. UI state that is shared across a few components uses context or a small store such as Zustand, and complex global state uses Redux Toolkit with selectors so that components subscribe only to the data they need. Form state uses a form library such as React Hook Form. This separation removes most of the manual effects and keeps re-renders under control.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "React Query",
      "Zustand",
      "Redux Toolkit"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-react-context-vs-server-data",
    "topic": "React",
    "category": "State Management",
    "question": "What are the problems with Context, and how do you manage server data?",
    "answer": "A context re-renders every consumer whenever its value changes, so putting fast-changing state into one large context causes wide re-renders, and the remedies are splitting contexts or using a store with selectors. Data that comes from the server should be handled with React Query or SWR, which provide caching, request deduplication, background refetching, retries and loading states. That removes most manual effects and keeps the client state small.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Context",
      "React Query",
      "Server State"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-react-big-form-rerender",
    "topic": "React",
    "category": "State Management",
    "question": "A big form re-renders on every keystroke, and distant components need the same data. How do you manage state?",
    "answer": "I would keep state as close as possible to where it is used. For the form, I would use React Hook Form, which relies on uncontrolled inputs, so typing does not re-render the whole form. For shared data, I would lift state up when components are close together, use Context for values that rarely change, such as the theme or the current user, and use a store such as Redux Toolkit or Zustand for shared state that changes often, with selectors so each component subscribes only to the data it needs. Data that comes from the server would go through React Query, which handles caching, refetching and loading states.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "React Hook Form",
      "Zustand",
      "Re-renders"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-32ch9o",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "What are React Hooks?",
    "answer": "Hooks let function components manage state (`useState`, `useReducer`), synchronize with external systems (`useEffect`), hold mutable refs (`useRef`), consume context (`useContext`), and optimize expensive renders (`useMemo`, `useCallback`, `useTransition`). Their biggest advantage is composing and sharing stateful behavior cleanly through custom Hooks without wrapper hell.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1delvq8",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "What are the Rules of Hooks?",
    "answer": "React enforces two Rules of Hooks: only call Hooks at the top level of a component (never inside loops, conditions, or nested functions), and only call them from React function components or custom Hooks. React relies on call order across renders to match each Hook to its internal Fiber state slot—conditional calls shift that order and corrupt state.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-buapx3",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "Can you call Hooks conditionally?",
    "answer": "No—calling a Hook inside an `if` or loop changes the number or order of Hooks between renders, which breaks React's positional Hook list and throws runtime errors. Instead, keep the Hook call unconditional at the top level and put the `if` condition inside the Hook callback (for example, `useEffect(() => { if (!enabled) return; ... }, [enabled])`).",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-bp7a1f",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "Why useState?",
    "answer": "`useState` gives function components persistent local state across renders and schedules a re-render whenever the setter is called with a new value (checked with `Object.is`). When the next state depends on the previous state—like incrementing or toggling inside async handlers—I pass an updater callback `setCount(c => c + 1)` to avoid stale state from batched updates.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-qmalq7",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "useState lazy initial state — when and why?",
    "answer": "If you pass a function `useState(() => parseSavedFilter())` instead of a direct value, React runs that initializer only once on initial mount rather than re-computing it on every re-render. I use lazy initialization whenever starting state requires reading `localStorage`, parsing JSON, or building a large initial map.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-4vu1ob",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "How do you update an object or array in useState immutably?",
    "answer": "Never mutate the existing state object/array. Create a new reference: spread objects, map/filter/concat arrays, and use a functional updater when the next value depends on the previous one. Mutating in place can skip re-renders and cause subtle bugs.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-dh4yya",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "Difference between useState and useReducer?",
    "answer": "`useState` is cleaner for simple independent values like toggles or input strings. `useReducer` is better when multiple fields change together in coordinated transitions, when next state depends heavily on previous state, or when passing a stable `dispatch` down through context or callbacks. Both schedule re-renders the same way, and `useReducer` keeps complex state transitions easy to unit test.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-b4qknh",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "When should you use useReducer?",
    "answer": "Use useReducer when state is complex, has multiple related fields, or updates follow clear action types. It keeps transition logic in one reducer instead of scattered setState calls. Prefer useState for simple independent values.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-148qxmr",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "What is useId used for?",
    "answer": "`useId` generates a unique, deterministic ID that stays identical between server-side rendering and client hydration, avoiding hydration mismatch warnings. I use it for pairing accessible `<label htmlFor={id}>` and `<input id={id}>` or `aria-describedby` attributes—never as a list `key` (keys should come from item data).",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-19qlf90",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "What is useImperativeHandle?",
    "answer": "`useImperativeHandle` customizes what value a child component exposes to a parent `ref` instead of handing over the raw DOM node—such as exposing only `.focus()` or `.reset()`. I use it sparingly for imperative UI widgets (audio players, custom modals, focus traps), preferring declarative props and callbacks everywhere else.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1w3rgxl",
    "topic": "React",
    "category": "Effects",
    "question": "What is useEffect used for?",
    "answer": "useEffect synchronises a component with an **external system**: subscriptions, timers, non-React widgets, analytics, or browser APIs. It runs after paint, and its cleanup runs before the next run and on unmount.\n\nDo not use it to derive state from props or to handle user events. Compute during render, or use an event handler. React 19.2 adds `useEffectEvent` for logic fired from an effect that should always see the latest props and state without becoming a dependency.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1qf0bmy",
    "topic": "React",
    "category": "Effects",
    "question": "What is the useEffect dependency array?",
    "answer": "The dependency array tells React when to re-run an effect: `[]` runs once after mount (plus cleanup on unmount), `[a, b]` runs on mount and whenever `a` or `b` changes by `Object.is`, and omitting the array runs on every render. Every reactive value read inside the effect must be listed (enforced by `exhaustive-deps`) to prevent stale closures.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-15sr7qs",
    "topic": "React",
    "category": "Effects",
    "question": "What happens if you omit a dependency in useEffect?",
    "answer": "Omitting a dependency creates a stale closure: the effect continues reading the old prop or state snapshot from the render when it last ran, causing subtle wrong-ID fetches or outdated calculations. Instead of suppressing `exhaustive-deps`, include the dependency, move logic to an event handler, use a functional state update (`prev => ...`), or read latest callbacks via React 19 `useEffectEvent`.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-bw5f09",
    "topic": "React",
    "category": "Effects",
    "question": "What is useEffect cleanup used for?",
    "answer": "The function returned from useEffect runs before the effect re-runs and on unmount. Use it to clear timers, remove event listeners, abort in-flight fetches, or unsubscribe — anything that would otherwise leak or fire after the component is gone.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-sqkc4u",
    "topic": "React",
    "category": "Effects",
    "question": "How do you avoid infinite loops in useEffect?",
    "answer": "Infinite `useEffect` loops happen when an effect updates a state variable that's also in its dependency array (or creates a new object/array dependency on every render). I prevent them by guarding state updates (`if (next === prev) return`), memoizing or moving non-primitive dependencies inside the effect, and computing derived values directly during render instead of in an effect.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-bhyb32",
    "topic": "React",
    "category": "Effects",
    "question": "Why does setState in useEffect without deps cause an infinite loop?",
    "answer": "Without a dependency array, the effect runs after *every* render; calling `setState` inside it triggers a re-render, which immediately runs the effect again in an endless loop. Fix it by adding the proper dependency array (`[]` or specific reactive inputs)—or better yet, check if the update belongs in an event handler or derived during render without an effect.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-19c35oo",
    "topic": "React",
    "category": "Effects",
    "question": "How do you fetch data correctly with useEffect?",
    "answer": "If you must fetch in an effect: put the fetch in the effect, ignore stale responses with a flag or `AbortController` in the cleanup, and handle loading and error states.\n\nIn current React you usually should not. Prefer:\n\n- **Server Components** or framework loaders for initial data.\n- **TanStack Query** (or similar) for client data: caching, dedup, retries and background refresh.\n- The **`use`** API with Suspense to read a promise.\n\nRaw effect fetching leads to waterfalls, race conditions and duplicated requests.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-jb7zpa",
    "topic": "React",
    "category": "Effects",
    "question": "useEffect vs useLayoutEffect?",
    "answer": "useEffect runs after paint — good for data fetching, subscriptions, logging.\nuseLayoutEffect runs after DOM mutations but before paint — use for measuring DOM or synchronously preventing flicker. Prefer useEffect unless you need layout measurement.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-qoetcm",
    "topic": "React",
    "category": "Refs",
    "question": "Why use useRef?",
    "answer": "useRef holds a mutable value that persists across renders without causing a re-render when it changes. Use it for DOM node access, storing timer IDs, previous values, or flags. Updating ref.current does not trigger React to re-render.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1e22tsh",
    "topic": "React",
    "category": "Refs",
    "question": "Difference between useRef and useState?",
    "answer": "`useState` is for render state: updating it schedules a re-render and keeps UI synchronized. `useRef` returns a mutable `{ current }` container that persists across renders without triggering re-renders when `.current` changes. I use `useRef` for DOM elements, timer/WebSocket handles, `AbortController`s, and mutable flags needed in callbacks without causing extra renders.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-s7vr7x",
    "topic": "React",
    "category": "Refs",
    "question": "How do you store a previous value with useRef?",
    "answer": "Hold `const prevRef = useRef(value)` and assign `prevRef.current = value` inside a `useEffect(() => { prevRef.current = value; }, [value])`. Because `useEffect` runs *after* render commits, reading `prevRef.current` during render gives the previous render's value. Note: for most state comparisons, derived state or comparing inside an event handler is even cleaner.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1mcl7bl",
    "topic": "React",
    "category": "Refs",
    "question": "What is the difference between creating a ref with useRef(null) and createRef()?",
    "answer": "`useRef(initial)` creates the ref object once on mount and returns the exact same mutable reference across every render. `createRef()` allocates a brand-new `{ current: null }` object on every function-component render, wiping stored timers/values and breaking memoized props—it only works reliably in class component properties.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-6y8ybk",
    "topic": "React",
    "category": "Custom Hooks",
    "question": "What is a custom Hook?",
    "answer": "A custom Hook is a function prefixed with `use` (e.g., `useDebounce`, `useFetch`, `useWebSocket`) that composes built-in Hooks (`useState`, `useEffect`, `useRef`) to encapsulate reusable stateful behavior. Each component calling it gets its own isolated state, letting us share logic like data fetching or subscriptions cleanly without HOC wrapper hell.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1wyw6kt",
    "topic": "React",
    "category": "Custom Hooks",
    "question": "Write a custom useToggle hook.",
    "answer": "I implement `useToggle(initial = false)` using `const [value, setValue] = useState(initial)` and a memoized `useCallback(() => setValue((v) => !v), [])`, returning `[value, toggle, setValue] as const`. Returning a tuple with `as const` preserves exact positional types in TypeScript and keeps `toggle` referentially stable for `React.memo` children.",
    "difficulty": "Hard",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1lp9vzf",
    "topic": "React",
    "category": "Custom Hooks",
    "question": "Write a custom useLocalStorage hook.",
    "answer": "I pass a lazy initializer `useState(() => ...)` that safely parses `localStorage.getItem(key)` inside `try/catch` (handling SSR `typeof window === 'undefined'` and malformed JSON), and sync `localStorage.setItem(key, JSON.stringify(value))` inside `useEffect([key, value])`. In multi-tab apps I also listen to the `storage` event so open tabs stay synchronized.",
    "difficulty": "Hard",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-barypa",
    "topic": "React",
    "category": "Custom Hooks",
    "question": "Write a custom useDebounce hook.",
    "answer": "A useDebounce hook takes a rapidly changing value and a delay, and returns a debounced value that updates only after the value stops changing for that delay. Internally: useState + useEffect with setTimeout and cleanup clearTimeout.",
    "difficulty": "Hard",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-16zoaqz",
    "topic": "React",
    "category": "Custom Hooks",
    "question": "How do you share logic between class and function components?",
    "answer": "Today I keep all new UI in function components and share stateful logic with custom Hooks. If an app still has legacy class components that need logic from a custom Hook, I either migrate the small class component to a function component, or expose the custom Hook through a tiny render-prop / wrapper component around the class.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1xf09ke",
    "topic": "React",
    "category": "Optimization",
    "question": "Why useMemo?",
    "answer": "`useMemo` caches the result of an expensive computation (like filtering/sorting thousands of rows or deriving chart series) and recalculates only when dependencies change. It also stabilizes object/array references passed to `React.memo` children or effect dependencies—though I don't wrap trivial expressions everywhere because dependency checks have overhead.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-hlqx8t",
    "topic": "React",
    "category": "Optimization",
    "question": "Why useCallback?",
    "answer": "useCallback returns a memoized function whose identity stays stable between renders unless dependencies change. Use it when passing callbacks to memoized children (React.memo) or when a function is listed in an effect dependency array and you need to avoid unnecessary effect runs.",
    "difficulty": "Easy",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-rba8mf",
    "topic": "React",
    "category": "Optimization",
    "question": "useMemo vs useCallback?",
    "answer": "`useMemo(() => compute(), deps)` caches the **return value** of a function, whereas `useCallback(fn, deps)` caches the **function reference itself** (equivalent to `useMemo(() => fn, deps)`). Use `useMemo` for expensive derived data or stable objects, and `useCallback` when passing callbacks to `React.memo` children or effect dependency arrays.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-cpa56j",
    "topic": "React",
    "category": "Optimization",
    "question": "Do you need useMemo and useCallback everywhere?",
    "answer": "No. Memoise only when you measured a real cost, or when a stable reference matters (a dependency of an effect, or a prop to a memoised child).\n\n**React Compiler 1.0** (stable since October 2025) memoises components and hooks automatically at build time, including conditional cases manual memoisation cannot express. With it enabled, most hand-written `useMemo`/`useCallback` is unnecessary. Keep them for expensive calculations and for values the compiler cannot prove stable.\n\nThe compiler requires code that follows the Rules of React (pure render, no mutation of props or state), and ships lint rules that flag violations.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "react-hooks-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1jtqet0",
    "topic": "React",
    "category": "Optimization",
    "question": "What is React.memo?",
    "answer": "`React.memo` wraps a component so React skips re-rendering it when its parent renders, provided all props pass a shallow equality check (`Object.is`). It only helps when the child is genuinely expensive to render *and* its parent passes stable props—which is why inline object literals or unmemoized callbacks often silently defeat `React.memo`.",
    "difficulty": "Easy",
    "tags": [
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-8y6j6h",
    "topic": "React",
    "category": "Optimization",
    "question": "How do you optimize React performance?",
    "answer": "Measure first with the Profiler and Core Web Vitals, then work from the biggest win:\n\n1. **Render less:** avoid unnecessary state in parents, split components, and let React Compiler handle memoisation.\n2. **Load less:** route-level code splitting with `lazy` and Suspense, tree-shaking, and image optimisation.\n3. **Keep input responsive:** `useTransition` or `useDeferredValue` for heavy updates, and virtualise long lists.\n4. **Move work to the server:** Server Components keep heavy libraries out of the client bundle.\n5. **Cache data:** a query library (for example TanStack Query) dedupes and caches requests.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "react-hooks-and-optimization-1yv0vxf",
    "topic": "React",
    "category": "Optimization",
    "question": "What are Core Web Vitals?",
    "answer": "Core Web Vitals are Google's field metrics for real-user experience, assessed at the 75th percentile of page loads:\n\n- **LCP** (Largest Contentful Paint, loading): good at 2.5 s or less, poor above 4 s.\n- **INP** (Interaction to Next Paint, responsiveness): good at 200 ms or less, poor above 500 ms. It replaced FID.\n- **CLS** (Cumulative Layout Shift, visual stability): good at 0.1 or less, poor above 0.25.\n\nA page passes only when all three are good. Improve LCP with a fast, prioritised hero resource and low TTFB. Improve INP with less main-thread work and less JavaScript. Improve CLS by reserving space for images, embeds and fonts. Measure with field data (CrUX, real-user monitoring, Search Console) and use Lighthouse for lab debugging.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Performance"
    ],
    "companies": [],
    "code": "",
    "references": [
      "https://web.dev/articles/vitals",
      "https://support.google.com/webmasters/answer/9205520?hl=en"
    ],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-react-live-dashboard-thousands",
    "topic": "React",
    "category": "Optimization",
    "question": "How would you build the frontend of a live building dashboard with thousands of data points?",
    "answer": "Data arrives through a WebSocket or Server-Sent Events hook that handles authentication, reconnection with backoff and subscription to the relevant building. Incoming messages are buffered and applied in batches, for example a few times a second, so that a high-frequency stream does not re-render the page for every message. Large tables are virtualised and charts downsample the data to the pixel width, using canvas-based chart libraries for many points, and heavy transformations can run in a Web Worker. The initial state comes from a REST or gRPC-backed API and live updates are merged on top, and stale data is clearly marked if the connection drops.",
    "difficulty": "Hard",
    "tags": [
      "React",
      "WebSockets",
      "Virtualization",
      "Canvas",
      "Web Workers"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-react-10k-rows-table",
    "topic": "React",
    "category": "Optimization",
    "question": "A React table with 10,000 rows is slow. What do you do?",
    "answer": "A slow table with ten thousand rows is usually a rendering problem, so I would reduce what React has to draw. First, I would virtualise the list with a library such as react-window or TanStack Virtual, so that only about thirty rows exist in the page at any time. Second, I would paginate and filter on the server, so that the browser never receives ten thousand rows. Third, I would wrap the row component in `React.memo` with stable props, use `useMemo` for sorting and filtering, and debounce the search input. Before changing anything, I would confirm the cause with the React Profiler, because a slow API call is sometimes the real problem.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Virtualization",
      "TanStack Virtual",
      "Pagination"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-react-when-ssr",
    "topic": "React",
    "category": "Tooling and Delivery",
    "question": "When would you use server-side rendering?",
    "answer": "Server-side rendering sends ready HTML, which improves the first paint and helps search engines for public pages, whereas a client-rendered app is simpler for authenticated dashboards where indexing does not matter. Static generation suits content that rarely changes, and incremental regeneration refreshes it in the background. With Next.js, I choose the rendering mode for each page according to how fresh the data must be and whether the page must be indexed.",
    "difficulty": "Medium",
    "tags": [
      "SSR",
      "Next.js",
      "SEO",
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-react-19-and-compiler-01",
    "topic": "React",
    "category": "React 19 and Compiler",
    "question": "What is new in React 19?",
    "answer": "- **Actions:** async functions in transitions, with pending, error and optimistic state handled for you.\n- **New hooks:** `useActionState`, `useFormStatus`, `useOptimistic`, and the **`use`** API to read a promise or context (it can be called conditionally).\n- **`ref` as a prop** for function components, so `forwardRef` is no longer needed, and ref callbacks can return cleanup functions.\n- **Context** can be rendered directly as a provider.\n- **Document metadata:** `<title>` and `<meta>` tags render from components and hoist to the head.\n- **Server Components and Server Functions** are stable for frameworks.\n- Better hydration error messages.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://react.dev/blog/2024/12/05/react-19"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-react-19-and-compiler-02",
    "topic": "React",
    "category": "React 19 and Compiler",
    "question": "What did React 19.2 add (Activity and useEffectEvent)?",
    "answer": "- **`<Activity>`** hides and restores part of the UI while preserving its state. In `hidden` mode it unmounts effects and defers updates until React is idle. Use it for tabs, back navigation that keeps form input, and prerendering likely next screens.\n- **`useEffectEvent`** extracts event-like logic from an effect so it always sees the latest props and state without becoming a dependency. It removes the need to disable the exhaustive-deps lint rule.\n- **`cacheSignal`** lets Server Components know when a cached result is no longer needed.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://react.dev/blog/2025/10/01/react-19-2"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-react-19-and-compiler-03",
    "topic": "React",
    "category": "React 19 and Compiler",
    "question": "What is the React Compiler and what does it change?",
    "answer": "React Compiler 1.0 (stable, October 2025) is a build-time tool that **memoises automatically**. It analyses data flow and mutability and inserts memoisation, including conditional cases a human cannot write with hooks.\n\n- Works with React 17+, and Next.js, Vite and Expo have first-class setup.\n- Requires code that follows the Rules of React. Compiler-powered lint rules in `eslint-plugin-react-hooks` flag violations.\n- Adopt incrementally, by directory or with an opt-in directive.\n\nIt reduces the need for manual `useMemo`, `useCallback` and `React.memo`, but it does not fix expensive algorithms or bad data fetching.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://react.dev/blog/2025/10/07/react-compiler-1"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-react-19-and-compiler-04",
    "topic": "React",
    "category": "React 19 and Compiler",
    "question": "Server Components vs Client Components: what runs where?",
    "answer": "- **Server Components** render on the server (or at build time). They can be async, read databases and secrets directly, and send no component JavaScript to the browser. They cannot use state, effects or browser APIs.\n- **Client Components** (`'use client'`) are pre-rendered on the server, then hydrated in the browser. They own interactivity.\n\nRules: props crossing the boundary must be serialisable, a Client Component cannot import a Server Component but can receive one as `children`, and `'use client'` should sit at the smallest interactive leaf to keep bundles small.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://react.dev/reference/rsc/server-components"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-react-19-and-compiler-05",
    "topic": "React",
    "category": "React 19 and Compiler",
    "question": "useTransition vs useDeferredValue, and how does Suspense fit in?",
    "answer": "All three support **concurrent rendering**, where React can interrupt a slow update to keep input responsive.\n\n- **`useTransition`:** mark a state update as non-urgent. You get an `isPending` flag. Use it when you control the update.\n- **`useDeferredValue`:** give a component a lagging copy of a value. Use it when the value comes from props or an input you do not control.\n- **Suspense:** shows a fallback while a part of the tree waits for code or data, and with transitions it avoids replacing already visible content with a spinner.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://react.dev/reference/react/useTransition"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-react-19-and-compiler-06",
    "topic": "React",
    "category": "React 19 and Compiler",
    "question": "How do forms work in React 19?",
    "answer": "Pass a function to `<form action={fn}>`. React runs it as an **Action** inside a transition and resets uncontrolled fields on success.\n\n- **`useActionState(action, initial)`** returns the latest result, a wrapped action and a pending flag.\n- **`useFormStatus()`** lets a child such as a submit button read the pending state of its parent form.\n- **`useOptimistic`** shows the expected result immediately and reverts if the action fails.\n\nWith Server Functions the action runs on the server, so forms work before JavaScript loads. Still validate on the server.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://react.dev/reference/react-dom/components/form"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-react-19-and-compiler-07",
    "topic": "React",
    "category": "React 19 and Compiler",
    "question": "How do you test React components today?",
    "answer": "- **Unit and component tests:** Vitest (or Jest) with React Testing Library. Query by role and accessible name, interact like a user, and avoid asserting on implementation details.\n- **Network:** mock at the network layer with MSW, not by mocking `fetch` per test.\n- **End to end:** Playwright for critical user journeys across real browsers.\n- **Extras:** accessibility checks (axe), and use snapshots sparingly.\n\nKeep most tests at the component level, with a few e2e tests for the key flows.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://testing-library.com/docs/react-testing-library/intro/"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-react-19-and-compiler-08",
    "topic": "React",
    "category": "React 19 and Compiler",
    "question": "How should you manage server state versus client state today?",
    "answer": "Separate them:\n\n- **Server state** (data owned by an API) belongs in a cache layer: TanStack Query, or Server Components and framework loaders. They provide caching, dedup, retries, background refetch and invalidation.\n- **Client state** is local `useState`/`useReducer` first, Context for low-frequency shared values, and a small store (Zustand or Redux Toolkit) only for shared, high-churn UI state.\n- **URL state** (filters, pagination) lives in the URL so it is shareable.\n\nCopying server data into a global store is the common mistake: it creates stale data and sync bugs.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-vite-and-tooling-01",
    "topic": "React",
    "category": "Vite and Tooling",
    "question": "Why Vite over webpack, and how does the dev server work?",
    "answer": "In development Vite serves source files as **native ES modules**. The browser requests only the modules it needs, and Vite transforms them on demand. Dependencies are pre-bundled once, so cold start is fast, and HMR updates a single module instead of rebuilding a bundle.\n\nProduction uses a bundler for optimised output. Create React App is deprecated, so Vite (or a framework such as Next.js) is the standard starting point for React apps.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://vite.dev/guide/why.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-vite-and-tooling-02",
    "topic": "React",
    "category": "Vite and Tooling",
    "question": "What changed in Vite 7 and Vite 8?",
    "answer": "**Vite 7** (June 2025): requires Node 20.19+ or 22.12+, ships ESM-only, and changes the default browser target to \"baseline widely available\".\n\n**Vite 8** (March 2026): **Rolldown**, a Rust bundler, replaces both esbuild (dev) and Rollup (build). Same plugin API for most plugins, with up to 10x to 30x faster builds. Oxc handles JavaScript transforms. It adds integrated Devtools, an opt-in `tsconfig` paths option and built-in `emitDecoratorMetadata` support.\n\nMigration is usually small: replace deprecated `esbuild` and `optimizeDeps.esbuildOptions` settings with the Oxc and Rolldown equivalents.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://vite.dev/blog/announcing-vite7",
      "https://vite.dev/blog/announcing-vite8"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-vite-and-tooling-03",
    "topic": "React",
    "category": "Vite and Tooling",
    "question": "How do environment variables work in Vite?",
    "answer": "Only variables prefixed with `VITE_` are exposed to client code through `import.meta.env`. Values are **inlined at build time**, so changing them needs a rebuild, and anything exposed is public.\n\nNever put secrets in a `VITE_` variable. Use `.env`, `.env.production` and mode files for defaults, and inject real secrets only on the server side. For runtime configuration of a static build, serve a small config file or endpoint instead.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://vite.dev/guide/env-and-mode.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-vite-and-tooling-04",
    "topic": "React",
    "category": "Vite and Tooling",
    "question": "How do you optimise a Vite production bundle?",
    "answer": "1. **Code split** routes and heavy components with dynamic `import()` and `React.lazy`.\n2. **Analyse** the bundle (a visualiser plugin) to find large dependencies.\n3. **Chunk sensibly:** stable vendor chunks cache well across releases, but avoid over-splitting.\n4. Rely on **tree-shaking**: ESM imports, no side-effect-heavy barrel files.\n5. Optimise assets: modern image formats, font subsetting, and long-lived caching for hashed files.\n6. Handle stale chunks after a deployment with an error boundary that reloads once.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-vite-and-tooling-05",
    "topic": "React",
    "category": "Vite and Tooling",
    "question": "Why Vitest instead of Jest for Vite projects?",
    "answer": "Vitest reuses the Vite config, so transforms, aliases and plugins match the app. It is ESM-native (no CommonJS transform workarounds), fast through parallel workers and smart watch mode, and has a Jest-compatible API (`describe`, `it`, `expect`, `vi.fn`), so migration is easy. It also offers a browser mode for real-browser component tests.\n\nJest remains fine for existing CommonJS code bases. New NestJS 12 ESM projects also default to Vitest.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://vitest.dev/guide/why.html"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-react-patterns-and-errors-01",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "What are error boundaries, and what do they not catch?",
    "answer": "An error boundary is a class component with `static getDerivedStateFromError` (render a fallback) and/or `componentDidCatch` (log). It catches errors thrown while **rendering**, in lifecycle methods and in constructors of the tree below it.\n\n- **It does not catch:** event handlers, async code (`setTimeout`, unresolved promises), server-side rendering, and errors thrown in the boundary itself.\n- **Handle those with** `try/catch`, or pass the error to the nearest boundary with `useErrorBoundary` from `react-error-boundary`. In React 19, errors thrown inside a `startTransition` action are caught by the nearest boundary.\n- **Placement:** around the app, around each route, and around risky widgets so one failure does not blank the page. Offer a retry that resets the boundary.\n- **React 19 root options:** `createRoot(el, { onCaughtError, onUncaughtError, onRecoverableError })` for central error reporting, without duplicate console output.\n- **Next.js:** `error.tsx` creates a boundary per route segment.\n- **Hooks:** there is no hook equivalent of `getDerivedStateFromError`. Use the `react-error-boundary` package.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://react.dev/blog/2024/12/05/react-19",
      "https://react.dev/reference/react-dom/client/createRoot"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-react-patterns-and-errors-02",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "Why do keys matter, and how does reconciliation work?",
    "answer": "React compares the new element tree with the previous one (reconciliation). It matches elements by position and type, and for lists by **key**.\n\n- **Stable, unique keys** (database IDs) let React reorder, insert and remove items while keeping each item's state and DOM.\n- **Index as key** breaks when the list reorders, inserts or deletes: state (inputs, focus, animations) sticks to the wrong item. It is acceptable only for static lists.\n- **Never** use `Math.random()` as a key. Every render creates new keys and remounts everything.\n- **Reset state on purpose:** change the `key` to remount a component (`<Profile key={userId} />`) instead of syncing state with an effect.\n- **Type changes:** a different element type at the same position unmounts the old subtree.\n- **Cost:** the diff is a heuristic, linear in the number of nodes, assuming siblings with the same key are the same element.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-react-patterns-and-errors-03",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "What causes a React component to re-render, and how do you stop unnecessary renders?",
    "answer": "A component re-renders when its **state** changes, its **parent re-renders** (even with identical props), or a **context** it reads changes. Props are not compared automatically.\n\n- **Fix the cause first:** keep state as local as possible, split components so fast-changing state does not re-render a big subtree, pass `children` so static parts are not re-rendered, and avoid derived state.\n- **`React.memo`** skips a render when props are shallowly equal. It needs stable props (`useMemo` and `useCallback` for objects and functions).\n- **Context:** split contexts by update frequency, memoise the value, or use a store with selectors (Zustand, Redux).\n- **Lists:** stable keys, and virtualisation for long lists.\n- **React Compiler** memoises automatically in most cases, which reduces manual `useMemo` and `useCallback`.\n- **Measure** with the React DevTools Profiler before optimising. Renders are cheap. Expensive commits are the problem.\n- **Strict Mode** double renders in development are intentional.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-react-patterns-and-errors-04",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "What does React Strict Mode do?",
    "answer": "`<StrictMode>` adds development-only checks. It has no effect in production.\n\n- **Double-invokes** component functions, state initialisers and reducers to surface impure renders.\n- **Re-runs effects once** on mount (mount, unmount, mount) to reveal missing cleanup, such as listeners that are never removed or duplicated requests.\n- **Warns** about deprecated APIs.\n- **Seeing a request twice in development** is expected. Fix it with cleanup (abort the fetch) or a data library. Do not remove Strict Mode.\n- The Next.js App Router runs in Strict Mode by default.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-react-patterns-and-errors-05",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "How do you code-split in React and Next.js?",
    "answer": "- **`React.lazy` plus `Suspense`:** `const Chart = lazy(() => import('./Chart'))` loads the chunk on first render. Wrap it in `<Suspense fallback={...}>`. It needs a default export, so named exports need a small wrapper.\n- **Route-based first:** the biggest win. Next.js splits per route automatically. With React Router or Vite, lazy-load routes.\n- **Component-based:** heavy, rarely used widgets (charts, editors, maps, modals), loaded on interaction or when visible.\n- **Next.js:** `next/dynamic` wraps `React.lazy`. `ssr: false` is for browser-only code and must be used from a Client Component in the App Router.\n- **Prefetch:** preload on hover or when idle to hide the delay. Next.js `<Link>` prefetches routes in the viewport.\n- **Server Components** ship no client JavaScript, which is the best code splitting.\n- **Resilience:** chunk loading can fail on a bad network, so wrap lazy parts in an error boundary.\n- **Verify** with a bundle analyser, and watch for a flash of fallback content.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-react-patterns-and-errors-06",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "How does Suspense work, and how does it relate to data fetching and streaming?",
    "answer": "Suspense lets a component declare it is not ready. React shows the nearest `<Suspense fallback>` and keeps rendering the rest of the tree.\n\n- **What can suspend:** `React.lazy` components, `use(promise)` (React 19), Server Components awaiting data, and Suspense-enabled libraries and frameworks (Relay, TanStack Query suspense mode, Next.js). Plain `useEffect` fetching does not trigger Suspense.\n- **Granularity:** put boundaries around independently loading sections so the shell and fast parts appear first. Nested boundaries reveal progressively.\n- **Streaming SSR:** the server sends the shell with fallbacks, streams each section's HTML as it resolves, and React hydrates selectively. In Next.js, `loading.tsx` is a Suspense boundary for the route.\n- **Errors:** pair with error boundaries, which handle the failure case.\n- **Transitions:** `useTransition` keeps already-visible content instead of swapping it for the fallback while new content loads.\n- **Pitfalls:** creating the promise during render (create or cache it outside), waterfalls, and one huge boundary.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-react-patterns-and-errors-07",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "What are portals, and when do you need them?",
    "answer": "`createPortal(children, domNode)` renders children into another DOM node (for example `document.body`) while keeping them in the React tree.\n\n- **Use for:** modals, tooltips, dropdowns and toasts that must escape an ancestor's `overflow: hidden`, stacking context or `z-index`.\n- **React semantics stay:** context still works, and events bubble through the React tree, not the DOM tree, so parent `onClick` handlers still fire.\n- **Accessibility:** a portal does not move focus or add semantics. Manage focus, `Escape`, the dialog role and `aria-modal`, and make the background inert, or use native `<dialog>` or a library.\n- **SSR:** the target node must exist on the client, so render portals after mount (in Next.js, from a Client Component).\n- MUI `Modal` and `Popover` and Radix use portals internally.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-react-patterns-and-errors-08",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "What happened to forwardRef in React 19?",
    "answer": "In React 19, function components receive `ref` as a **regular prop**, so `forwardRef` is no longer needed for new code. It will be deprecated in a future release.\n\n- **Before:** `forwardRef((props, ref) => <input ref={ref} {...props} />)`.\n- **Now:** `function MyInput({ ref, ...props }) { return <input ref={ref} {...props} />; }`.\n- **Ref callbacks can return a cleanup function**, called when the element is removed.\n- **`useImperativeHandle`** is still the way to expose a limited API instead of the whole DOM node.\n- Class components still do not receive `ref` as a prop.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://react.dev/blog/2024/12/05/react-19"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-react-review-pitfalls",
    "topic": "React",
    "category": "React Patterns and Errors",
    "question": "Which React pitfalls do you watch for in reviews?",
    "answer": "I look for effects with missing dependencies that create stale closures, effects without cleanup for timers, subscriptions and requests, fetches that can finish out of order and overwrite newer data, index keys on lists that change, state derived from props that should be computed during rendering, and large context values that re-render every consumer. Many effects can be replaced by event handlers, derived values or a data-fetching library, and replacing them removes whole classes of bugs.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Code Review",
      "useEffect",
      "Keys"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "next-js-next-js-basics-1xlyg1y",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "What is SSR in Next.js?",
    "answer": "SSR renders HTML on the server for each request, which helps SEO and first paint for dynamic or personalised pages.\n\nIn the App Router, components are Server Components by default and render on the server. Dynamic data runs at request time, and Suspense lets the server **stream** HTML as it becomes ready. Client Components are still pre-rendered to HTML on the server and then hydrated in the browser.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "next-js-next-js-basics-125ydcz",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "When would you choose SSR over SSG?",
    "answer": "Choose request-time rendering when HTML must be fresh or personalised: dashboards, logged-in pages, or fast-changing data. Choose static generation for content that rarely changes: docs, marketing pages, blogs.\n\nWith Cache Components you do not have to choose per page. A static shell can be prerendered and the dynamic parts stream in behind Suspense, while `use cache` marks the parts that can be reused.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "next-js-next-js-basics-7w3ei1",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "SSR vs CSR vs SSG vs ISR?",
    "answer": "- **CSR:** the browser renders after JavaScript loads. Flexible, slower first paint.\n- **SSR:** HTML per request. Better SEO and first paint, more server cost.\n- **SSG:** HTML at build time. Fastest for static content.\n- **ISR:** static pages regenerated in the background after a time window or on demand.\n\nIn the App Router these are not page-level modes. They follow from what each component does: reading request data makes it dynamic, and `use cache` with `cacheLife`/`cacheTag` makes it cacheable and revalidatable (`revalidateTag`). Partial prerendering combines both on one page.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Next.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "next-js-next-js-basics-a5xf5l",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "What is hydration?",
    "answer": "Hydration attaches event handlers and state to server-rendered HTML in the browser so it becomes interactive.\n\nWith Server Components, only Client Components are hydrated. Server Components ship no JavaScript, so there is less to hydrate. Suspense boundaries allow **selective hydration**: parts become interactive as their code arrives. Hydration errors come from server and client HTML differing, for example from `Date.now()`, `Math.random()` or browser-only checks during render.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "next-js-next-js-basics-3b4ka8",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "How do you optimize Next.js apps?",
    "answer": "1. **Rendering:** keep components on the server, add `'use client'` only at interactive leaves, and stream with Suspense.\n2. **Caching:** use `use cache` with `cacheLife` and `cacheTag` for shared data, and revalidate by tag.\n3. **Assets:** `next/image` and `next/font`, dynamic imports for heavy client code.\n4. **Bundle:** keep heavy libraries on the server and analyse the bundle.\n5. **Data:** fetch in parallel, avoid waterfalls, and put the database close to the server.\n6. **Build:** Turbopack is the default bundler in Next.js 16.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "next-js-next-js-basics-d9c3341",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "What is ISR in Next.js?",
    "answer": "ISR (Incremental Static Regeneration) lets you update statically generated pages *after* deployment without rebuilding the whole site. Using `revalidate` (time-based) or `revalidatePath`/`revalidateTag` (on-demand webhook invalidation), Next.js serves the fast cached page immediately and regenerates stale pages asynchronously in the background.",
    "difficulty": "Medium",
    "tags": [
      "Next js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "next-js-next-js-basics-f783052",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "What is next/image used for?",
    "answer": "`next/image` is Next.js's built-in image optimization component: it automatically resizes images per device viewport, serves modern formats like WebP/AVIF, enforces explicit `width`/`height` (preventing CLS layout shifts), and lazy-loads off-screen images. For above-the-fold hero images, setting `priority` preloads them to boost LCP.",
    "difficulty": "Medium",
    "tags": [
      "Next js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "next-js-next-js-basics-858dcd9",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "What are API routes in Next.js?",
    "answer": "In Next.js, API Routes (`pages/api/*` in Page Router) and Route Handlers (`app/api/.../route.ts` in App Router) let you expose server-side HTTP endpoints right inside your Next.js app. I use them for lightweight BFF proxies, OAuth callbacks, webhooks, and hiding API keys—leaving heavy domain microservices or long-running jobs in a dedicated backend like NestJS.",
    "difficulty": "Medium",
    "tags": [
      "Next js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "next-js-next-js-basics-4537432",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "What is middleware in Next.js?",
    "answer": "Next.js Middleware (`middleware.ts`, renamed `proxy.ts` in Next 16) runs before cached routes and page handlers resolve—making it ideal for fast auth/session gating, tenant subdomain rewrites, A/B testing, and localization redirects. Keep middleware lightweight (fast token/cookie checks, no heavy DB queries) since it executes on every matched request.",
    "difficulty": "Medium",
    "tags": [
      "Next js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "next-js-what-is-next-js-1h6akc",
    "topic": "Next js",
    "category": "Next js Basics",
    "question": "What is Next.js?",
    "answer": "Next.js is a full-stack React framework with file-based routing, Server Components, SSR, SSG, ISR, and API/Route Handlers for production web applications.",
    "difficulty": "Easy",
    "aliases": [
      "Explain Next.js",
      "NextJS overview",
      "What is next dot js?",
      "What is nextjs?"
    ],
    "tags": [
      "Next.js",
      "React",
      "SSR"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "mod-app-router-and-caching-01",
    "topic": "Next js",
    "category": "App Router and Caching",
    "question": "App Router vs Pages Router: what are the key differences?",
    "answer": "- **App Router** (`app/`): React Server Components by default, nested layouts that persist across navigation, streaming with Suspense and `loading`/`error` files, Server Actions, and route handlers.\n- **Pages Router** (`pages/`): `getServerSideProps`/`getStaticProps`, page-level rendering mode, and API routes.\n\nNew work uses the App Router. Both can coexist during migration. Data fetching moves from page-level functions to `async` components, and caching moves from implicit rules to explicit `use cache`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-app-router-and-caching-02",
    "topic": "Next js",
    "category": "App Router and Caching",
    "question": "What are Server Actions and how do you secure them?",
    "answer": "A Server Action is an async function marked `'use server'` that the client can call (for example from a form). Next.js turns it into an endpoint. Use it for mutations, then revalidate cached data.\n\nSecurity: treat every Server Action as a **public HTTP endpoint**.\n\n- Authenticate and authorise inside the action, not only in the UI.\n- Validate all input with a schema.\n- Never trust closed-over values from the client.\n- Rate limit and return safe error messages.\n- After a mutation, revalidate by tag or path (`updateTag` gives read-your-writes in Next.js 16).",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/getting-started/mutating-data"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-app-router-and-caching-03",
    "topic": "Next js",
    "category": "App Router and Caching",
    "question": "How does caching work in Next.js 16 with Cache Components?",
    "answer": "Caching is **opt-in and explicit**. Dynamic code runs at request time by default. Enable `cacheComponents`, then mark pages, components or functions with the **`'use cache'`** directive. The compiler generates the cache keys.\n\n- `cacheLife` sets how long a result is reusable.\n- `cacheTag` labels results, and `revalidateTag` or `updateTag` invalidate them.\n\nThis replaces the old implicit caching (fetch caching in Next.js 13 and 14, and the uncached-by-default change in 15). Next.js 16.4 recommends Cache Components for every new app, and it becomes the default in Next.js 17.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/blog/next-16",
      "https://nextjs.org/blog/next-16-4"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-app-router-and-caching-04",
    "topic": "Next js",
    "category": "App Router and Caching",
    "question": "What is Partial Prerendering (a static shell with streamed dynamic content)?",
    "answer": "Before PPR a route was either fully static or fully dynamic. With **Cache Components and Partial Prerendering**, Next.js prerenders a **static shell** (layout and cached parts) that is served instantly, and **streams** the dynamic parts into it when they are ready. Dynamic parts sit behind Suspense boundaries.\n\nResult: fast first load even for personalised pages, and instant client navigations. Next.js 16.4 adds `ensureStatic` to fail the build if dynamic content leaks into a route that must stay static.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/blog/next-16"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-app-router-and-caching-05",
    "topic": "Next js",
    "category": "App Router and Caching",
    "question": "What replaced middleware in Next.js 16 (proxy.ts)?",
    "answer": "`middleware.ts` is renamed to **`proxy.ts`** (with an exported `proxy` function) to make the network boundary explicit. It runs on the **Node.js runtime**. `middleware.ts` stays only for Edge runtime use and is deprecated.\n\nGood uses: redirects, rewrites, header changes, and optimistic auth checks such as redirecting users without a session cookie. Do not use it for heavy data access or as your only authorisation layer. Enforce authorisation again where data is read.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/guides/upgrading/version-16"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-app-router-and-caching-06",
    "topic": "Next js",
    "category": "App Router and Caching",
    "question": "What changed in Next.js 15 and 16 that affects existing apps?",
    "answer": "**Next.js 15:** React 19 support; request APIs such as `cookies()`, `headers()`, `params` and `searchParams` became **async**; `fetch` and GET route handlers are no longer cached by default.\n\n**Next.js 16:** **Turbopack** is the default bundler (opt out with `--webpack`); **Cache Components** with `use cache`; `middleware` becomes `proxy`; React Compiler support; and improved routing and prefetching.\n\nMigration checklist: await request APIs, rename `middleware`, check custom webpack config (it fails the Turbopack build), and review any code that relied on implicit caching.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/guides/upgrading/version-16"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mod-app-router-and-caching-07",
    "topic": "Next js",
    "category": "App Router and Caching",
    "question": "Route Handlers vs Server Actions: when do you use which?",
    "answer": "- **Server Actions:** mutations triggered from your own UI (forms, buttons). They integrate with revalidation and progressive enhancement.\n- **Route Handlers** (`route.ts`): real HTTP endpoints built on `Request`/`Response`. Use them for webhooks, public or third-party APIs, mobile clients, file downloads and streaming responses.\n\nIf something outside your React app must call it, use a Route Handler. If only your UI calls it, a Server Action is simpler. Secure both the same way: authenticate, authorise and validate.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/getting-started/route-handlers"
    ],
    "source": "official docs and release notes, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rendering-and-data-01",
    "topic": "Next js",
    "category": "Rendering and Data",
    "question": "How does static generation work in the App Router (generateStaticParams)?",
    "answer": "A dynamic route such as `app/blog/[slug]/page.tsx` is prerendered at build time for every params object that `generateStaticParams` returns. It replaces `getStaticPaths`.\n\n- **When it runs:** during `next build`, before the layouts and pages are generated. It is not called again during ISR revalidation.\n- **`dynamicParams`:** `true` (default) generates unlisted paths on first request and caches them. `false` returns 404 for them. It is not available with Cache Components, where you call `notFound()` for missing resources.\n- **ISR for runtime paths:** the docs say you must return an empty array from `generateStaticParams` or use `export const dynamic = 'force-static'` to revalidate (ISR) paths at runtime.\n- **Good for:** blogs, docs and product pages that change rarely. Pair with ISR for freshness.\n- **Layouts** can also export `generateStaticParams` for shared params.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/api-reference/functions/generate-static-params",
      "https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config/dynamicParams"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rendering-and-data-02",
    "topic": "Next js",
    "category": "Rendering and Data",
    "question": "How does ISR work, and how do you revalidate on demand?",
    "answer": "ISR updates static pages without rebuilding the site.\n\n- **Time-based:** `export const revalidate = 60`. Requests within 60 seconds get the cached page. After that, the next request still gets the stale page while regeneration starts in the background. Once it succeeds, later requests get the new page (stale-while-revalidate).\n- **Unlisted paths:** generated on demand with `dynamicParams = true`, then cached.\n- **`revalidatePath('/blog/[slug]', 'page')`:** invalidates a path or layout. Regeneration happens on the next visit. Use a route pattern plus `type` for dynamic segments.\n- **`revalidateTag('posts', 'max')`:** marks data with that tag stale across every page that uses it, with stale-while-revalidate for up to the profile window. The one-argument form is deprecated. **`updateTag`** (Server Actions) expires data immediately so users see their own change.\n- **Where to call:** Server Functions and Route Handlers, not Client Components or proxy. A typical flow is a CMS webhook, then a Route Handler, then `revalidateTag`.\n- **Multiple servers or zones:** each has its own cache, so coordinate revalidation.\n- **Trade-off:** fast static responses with bounded staleness, versus SSR's always-fresh but costlier responses.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/guides/incremental-static-regeneration",
      "https://nextjs.org/docs/app/api-reference/functions/revalidatePath",
      "https://nextjs.org/docs/app/api-reference/functions/revalidateTag"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rendering-and-data-03",
    "topic": "Next js",
    "category": "Rendering and Data",
    "question": "What makes a route dynamic in Next.js, and how do you keep pages static?",
    "answer": "A route renders at request time when it uses a **request-time API** such as `cookies()`, `headers()` or `searchParams`, or when its data is not cached. Otherwise it can be prerendered.\n\n- **Check:** the `next build` output marks routes as static or dynamic. An unexpectedly dynamic route usually reads cookies, headers or `searchParams` somewhere in the tree, including a layout.\n- **Keep static:** move request-specific reads into small components, wrap them in `<Suspense>`, and cache shared data (`use cache` with `cacheLife` and `cacheTag`) so the rest of the page stays static.\n- **Partial Prerendering and Cache Components:** a static shell is sent at once and the dynamic parts stream in.\n- **When dynamic is right:** personalised dashboards, per-user data, anything that must be fresh on every request.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rendering-and-data-04",
    "topic": "Next js",
    "category": "Rendering and Data",
    "question": "How do layouts, templates, route groups, and parallel and intercepting routes work?",
    "answer": "- **Layout:** shared UI that wraps child segments, preserves state and does not re-render when you navigate between its children. The root layout is required and contains `<html>` and `<body>`.\n- **Template:** like a layout but re-mounts on every navigation (fresh state, effects re-run). Use it for enter animations or per-page analytics.\n- **Route groups** `(marketing)`: organise files and give groups different layouts without changing the URL.\n- **Private folders** `_components`: opt out of routing.\n- **Parallel routes** `@analytics`: render several pages in one layout at once (dashboards, modals), each with its own loading and error states. `default.tsx` is the fallback when a slot has no match.\n- **Intercepting routes** `(.)photo/[id]`: show another route inside the current layout (a modal, for example) while a direct visit or refresh shows the full page. With parallel routes this gives shareable modal URLs.\n- **Dynamic segments:** `[id]`, catch-all `[...slug]` and optional catch-all `[[...slug]]`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rendering-and-data-05",
    "topic": "Next js",
    "category": "Rendering and Data",
    "question": "How do you fetch data in the App Router without waterfalls?",
    "answer": "- **Fetch where it is needed** in async Server Components, instead of passing everything down from the top.\n- **Parallel:** start independent requests together with `Promise.all`. Sequential `await`s create waterfalls.\n- **Streaming:** wrap slow sections in `<Suspense>` so the shell and fast parts render first (`loading.tsx` for whole routes).\n- **Dedupe:** identical `fetch` calls in one render pass are memoised across `generateMetadata`, layouts and pages. Use React's `cache()` for database calls and other non-fetch sources.\n- **Preload pattern:** call a data function early without awaiting it, so the request starts while other work runs.\n- **Caching:** `use cache` with tags for shared data.\n- **Client-driven data** (search as you type, polling): TanStack Query or SWR in Client Components.\n- **Avoid:** fetching initial page data in Client Components with `useEffect`.\n- Place the database or API close to the server region.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rendering-and-data-06",
    "topic": "Next js",
    "category": "Rendering and Data",
    "question": "How do you authenticate and protect routes in the Next.js App Router?",
    "answer": "- **Session:** a signed or encrypted session cookie (HttpOnly, Secure, SameSite) set in a Server Action or Route Handler and read with `cookies()`. Libraries such as Auth.js, Clerk or Auth0 reduce risk. Do not roll your own crypto.\n- **`proxy.ts`:** only optimistic redirects (no session cookie, go to `/login`). Keep it cheap, with no database call on every request.\n- **Verify at the source:** a data access layer function (for example `verifySession()` wrapped in React `cache`) called from Server Components, Server Actions and Route Handlers. Layouts do not re-render on every navigation, so a check in a layout alone is not enough.\n- **Server Actions** are public POST endpoints. Authenticate, authorise and validate input inside each one.\n- **Client Components** never get secrets. Pass them only the user data they need.\n- **Logout:** delete the cookie and invalidate the server session.\n- **Caching:** do not put per-user data in shared caches.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rendering-and-data-07",
    "topic": "Next js",
    "category": "Rendering and Data",
    "question": "How do environment variables work in Next.js?",
    "answer": "- Next.js loads `.env`, `.env.local`, `.env.development` and `.env.production`. Variables already set in the environment win over files, and `.env*.local` should be git-ignored.\n- **Server-only by default:** `process.env.DATABASE_URL` is available in Server Components, Route Handlers, Server Actions and proxy.\n- **`NEXT_PUBLIC_` prefix:** the value is inlined into the JavaScript bundle at **build time** and is public. Never put secrets there. Changing it needs a rebuild.\n- **Per-environment config:** build the image once and configure server-side values at runtime, instead of baking `NEXT_PUBLIC_*` per environment.\n- **Safety:** validate variables at startup with a Zod schema, and use the `server-only` package to stop server modules being imported into client code.\n- **Vite difference:** Vite exposes only `VITE_*` variables through `import.meta.env`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-seo-assets-and-errors-01",
    "topic": "Next js",
    "category": "SEO, Assets and Errors",
    "question": "How does the Metadata API work for SEO in Next.js?",
    "answer": "- **Static:** `export const metadata = { title, description }` in `layout.tsx` or `page.tsx`.\n- **Dynamic:** `export async function generateMetadata({ params }, parent)` reads route params and data, and can extend the parent's metadata. It works in Server Components only, and you cannot export both `metadata` and `generateMetadata` from one segment.\n- **Prerendering:** if the page can be prerendered, metadata lands in the initial HTML. Otherwise it can stream after the shell.\n- **Memoised fetch:** the same `fetch` in `generateMetadata` and in the page is de-duplicated. Use `cache()` for non-fetch sources.\n- **Fields:** `title.template`, `alternates.canonical` and `alternates.languages` (hreflang), `openGraph`, `twitter`, `robots` (index, follow, `googleBot`), icons and `metadataBase`.\n- **File conventions:** `opengraph-image`, `icon` and `favicon.ico`.\n- **Merging:** child segments override parent fields.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/api-reference/functions/generate-metadata"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-seo-assets-and-errors-02",
    "topic": "Next js",
    "category": "SEO, Assets and Errors",
    "question": "How do you handle sitemaps, robots.txt, structured data and hreflang in Next.js?",
    "answer": "- **Sitemap:** `app/sitemap.ts` exports a function returning `MetadataRoute.Sitemap` entries (`url`, `lastModified`, `changeFrequency`, `priority`). It is cached by default unless it uses request-time APIs.\n- **Robots:** `app/robots.ts` returns rules (`userAgent`, `allow`, `disallow`) and the `sitemap` URL.\n- **Structured data (JSON-LD):** render `<script type=\"application/ld+json\">` in a Server Component (layout or page). It is not done through `generateMetadata`. Replace `<` with `\\u003c` in the `JSON.stringify` output to prevent XSS, and validate with the Rich Results Test.\n- **Canonical and hreflang:** `alternates.canonical` and `alternates.languages` in metadata.\n- **Status codes:** call `notFound()` for missing content and use permanent redirects for moved URLs.\n- **Also:** semantic HTML, good Core Web Vitals, and Search Console for monitoring.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap",
      "https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots",
      "https://nextjs.org/docs/app/guides/json-ld"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-seo-assets-and-errors-03",
    "topic": "Next js",
    "category": "SEO, Assets and Errors",
    "question": "How do error.tsx, loading.tsx, not-found.tsx and global-error.tsx work?",
    "answer": "- **`loading.tsx`:** instant loading UI. It wraps the page and its children in a `<Suspense>` boundary, and streamed content replaces it when ready. Show skeletons.\n- **`error.tsx`:** a React error boundary for the segment and its children. It must be a Client Component. It receives `error` (with `error.digest` to match server logs, since server error messages are hidden in production) and a `retry` function (`reset` in earlier versions) to re-render. It does not catch errors in the layout or template of the same segment.\n- **`not-found.tsx`:** rendered when `notFound()` is called. It returns a 404 before streaming starts. A global page for unmatched URLs uses the experimental `global-not-found.js`.\n- **`global-error.tsx`:** handles errors in the root layout. It must define its own `<html>` and `<body>`.\n- **Hierarchy:** layout, template, error boundary, loading (Suspense), not-found, page. Errors bubble to the nearest parent `error.tsx`.\n- **Practice:** put `error.tsx` at meaningful segments, log with the `digest`, and give users a retry.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/api-reference/file-conventions/error",
      "https://nextjs.org/docs/app/api-reference/file-conventions/loading",
      "https://nextjs.org/docs/app/api-reference/file-conventions/not-found"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-seo-assets-and-errors-04",
    "topic": "Next js",
    "category": "SEO, Assets and Errors",
    "question": "How do next/image and next/font improve performance and Core Web Vitals?",
    "answer": "**`next/image`**\n\n- Serves resized, modern-format images, lazy-loads by default and generates a `srcset`.\n- `width` and `height` (or a static import) reserve space and avoid layout shift. `fill` makes the image fill a positioned parent. Use `sizes` for responsive images, or the browser assumes `100vw` and downloads too much.\n- **LCP image:** do not lazy-load it. In Next.js 16, `priority` is replaced by `preload`. Use `loading=\"eager\"` and optionally `fetchPriority=\"high\"`. Do not preload several candidate LCP images.\n- **Remote images:** allow hosts with `images.remotePatterns`. `images.domains` is deprecated.\n\n**`next/font`**\n\n- Self-hosts Google or local fonts at build time, so no request goes to Google at runtime.\n- Preloads font files and uses size-adjusted fallbacks, so there is no layout shift. Preload is per route, based on where the font is used (the root layout means all routes).\n- Use `subsets` to keep file size down.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/api-reference/components/image",
      "https://nextjs.org/docs/app/api-reference/components/font"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-html-and-css-01",
    "topic": "Frontend and UI",
    "category": "HTML and CSS",
    "question": "Why does semantic HTML matter, and which elements do you use for page structure?",
    "answer": "Semantic elements describe meaning, not looks. You get accessibility, SEO and keyboard behaviour for free.\n\n- **Landmarks:** `header`, `nav`, `main` (one per page), `aside`, `footer`, and `section` or `article` with a heading. Screen reader users jump between landmarks.\n- **Controls:** use `button` for actions and `a href` for navigation. A `div` with `onClick` has no keyboard support, no focus and no role.\n- **Content:** headings in order (`h1` to `h6`, never skipped for styling), `ul`/`ol` for lists, `table` for tabular data, `label` for form fields, `figure`/`figcaption`, `time`.\n- **Benefits:** search engines read the structure, assistive tech gets roles and names, and you write less ARIA.\n\nIn React it is the same rule: render the right element instead of styling a `div`.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-html-and-css-02",
    "topic": "Frontend and UI",
    "category": "HTML and CSS",
    "question": "How does the CSS box model work, and what does box-sizing change?",
    "answer": "Every element is a box: **content**, **padding**, **border**, **margin**.\n\n- `box-sizing: content-box` (default): `width` is the content only. Padding and border are added on top.\n- `box-sizing: border-box`: `width` includes padding and border. Sizing is predictable, so most resets use `*, *::before, *::after { box-sizing: border-box; }`.\n- **Margin collapsing:** vertical margins of adjacent block siblings can collapse to the larger one. Flex and grid items do not collapse margins.\n- `display: inline` ignores `width`, `height` and vertical margin. `inline-block` respects them.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-html-and-css-03",
    "topic": "Frontend and UI",
    "category": "HTML and CSS",
    "question": "How do specificity and the cascade work, and what do cascade layers add?",
    "answer": "The cascade decides which declaration wins, in this order:\n\n1. Origin and importance (`!important` reverses the order).\n2. Inline styles (the `style` attribute).\n3. Cascade layers (`@layer`): for normal declarations, later layers beat earlier ones, and unlayered styles beat layered ones.\n4. Specificity: ID beats class, attribute and pseudo-class, which beat element and pseudo-element.\n5. Source order: the last rule wins.\n\nUseful tools:\n\n- `:where()` has zero specificity, so it suits resets and library defaults. `:is()` takes the specificity of its most specific argument.\n- Avoid IDs in selectors and avoid `!important`.\n- Layers let you order a reset, MUI, Tailwind and your own styles without specificity fights.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-html-and-css-04",
    "topic": "Frontend and UI",
    "category": "HTML and CSS",
    "question": "Flexbox or Grid: when do you use each?",
    "answer": "**Flexbox** is one-dimensional (a row or a column) and content-driven: navbars, toolbars, button groups, centring, distributing space.\n\n**Grid** is two-dimensional and layout-driven: page layouts, card galleries, dashboards, anything where rows and columns must align.\n\n- Grid: `grid-template-columns: repeat(auto-fit, minmax(240px, 1fr))` gives a responsive gallery without media queries. Use `gap`, named areas for page layouts, and `subgrid` so nested grids align to the parent's tracks.\n- Flex: `flex: 1`, `flex-wrap`, `justify-content`, `align-items`. Add `min-width: 0` on flex children so long text can shrink.\n- Use both: grid for the page, flex inside components. `gap` works in both.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-html-and-css-05",
    "topic": "Frontend and UI",
    "category": "HTML and CSS",
    "question": "How do you build responsive layouts today?",
    "answer": "Mobile-first and content-driven, with modern CSS before JavaScript.\n\n- **Viewport meta:** `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">`.\n- **Mobile-first queries:** base styles for small screens, then `@media (min-width: ...)` to add. Breakpoints follow where the content breaks, not device names.\n- **Fluid sizing:** relative units (`rem`, `%`, `fr`, `ch`), `clamp()` for fluid type and spacing, `min()`/`max()`, and `aspect-ratio`.\n- **Container queries:** `@container` lets a component respond to its parent's width, so it works wherever it is placed. Ideal for design-system components.\n- **Images:** `srcset` and `sizes`, `<picture>`, and always `width`/`height` or `aspect-ratio` to avoid layout shift.\n- **Touch and viewport units:** targets of at least 24 by 24 CSS px (WCAG 2.2 AA minimum, bigger is better), and `dvh` instead of `100vh` for full-height mobile layouts.\n- **Test:** real devices, DevTools device mode, and zoom to 200%.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-html-and-css-06",
    "topic": "Frontend and UI",
    "category": "HTML and CSS",
    "question": "How do you keep CSS maintainable in a large React app?",
    "answer": "Choose one primary styling approach per app and enforce it.\n\n- **CSS Modules:** locally scoped class names, plain CSS, zero runtime. Works with Server Components.\n- **Utility-first (Tailwind):** styles next to markup, a constrained design scale, small production CSS.\n- **Runtime CSS-in-JS (Emotion, styled-components, MUI's default engine):** dynamic styles and theming, but a runtime cost, and they need Client Components in the App Router (MUI provides `AppRouterCacheProvider` for SSR).\n- **Design tokens:** colours, spacing and type as CSS custom properties (or Tailwind `@theme`), so themes and dark mode are variable swaps.\n- **Rules:** no global selectors, no `!important`, no deep nesting, flat specificity, cascade layers to order third-party CSS, and Stylelint in CI.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-tailwind-and-mui-01",
    "topic": "Frontend and UI",
    "category": "Tailwind and MUI",
    "question": "What is utility-first CSS with Tailwind, and how do you avoid unmanageable class lists?",
    "answer": "Tailwind provides small single-purpose classes (`flex`, `p-4`, `text-sm`) that you compose in markup. Styles live next to the component, the design scale is constrained (spacing, colours, breakpoints), and production CSS contains only the classes found in your source.\n\n**Trade-offs:** long class strings, a learning curve for class names, and discipline so every team uses the same tokens.\n\n**Keeping it manageable:**\n\n- Extract **components** (a `Button` with variants), not CSS with `@apply`. Reuse happens in React, not in the stylesheet.\n- Use `clsx` for conditional classes, `tailwind-merge` to resolve conflicting utilities, and `class-variance-authority` for variants.\n- Never build class names dynamically (`bg-${color}-500`). Tailwind scans for complete class strings, so write the full names or map values to them.\n- Prefer theme tokens over arbitrary values like `w-[137px]`, and use `prettier-plugin-tailwindcss` for consistent ordering.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-tailwind-and-mui-02",
    "topic": "Frontend and UI",
    "category": "Tailwind and MUI",
    "question": "What changed in Tailwind CSS v4?",
    "answer": "- **CSS-first configuration:** `@import \"tailwindcss\";` plus an `@theme` block replaces `tailwind.config.js`. A theme variable such as `--color-mint-500` creates utilities like `bg-mint-500` and is also exposed as a real CSS variable.\n- **New engine (Oxide):** a ground-up rewrite with the expensive parts in Rust. The release notes quote full builds up to 5x faster and incremental builds over 100x faster.\n- **Automatic content detection:** no `content` array. It ignores files in `.gitignore` and binary files. Add extra sources with `@source`.\n- **Modern CSS foundation:** cascade layers, registered custom properties with `@property`, and `color-mix()`.\n- **Tooling:** a first-party Vite plugin, built-in `@import` support and fewer dependencies.\n\nUse `@theme` for tokens that should create utilities, and `:root` for plain variables that should not.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://tailwindcss.com/blog/tailwindcss-v4",
      "https://tailwindcss.com/docs/theme"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-tailwind-and-mui-03",
    "topic": "Frontend and UI",
    "category": "Tailwind and MUI",
    "question": "How do you theme and customise Material UI?",
    "answer": "- **Theme:** `createTheme` plus `ThemeProvider` for palette, typography, spacing, shape and component defaults (`components.MuiButton.defaultProps` and `styleOverrides`).\n- **`sx` prop:** one-off, theme-aware styles (`sx={{ mt: 2, color: 'primary.main' }}`) with responsive objects.\n- **`styled()`:** reusable styled components.\n- **Slots:** v7 standardised `slots` and `slotProps` to replace or modify a component's inner parts, for example the transition of an Accordion.\n- **CSS variables and dark mode:** enable CSS theme variables with colour schemes and reference `theme.vars.*` in styles. In that mode the theme object no longer changes on a light/dark switch (a performance gain), so do not branch on the mode inside JS styles.\n- **Design system:** wrap MUI in your own components so apps use your API, not MUI's directly.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-tailwind-and-mui-04",
    "topic": "Frontend and UI",
    "category": "Tailwind and MUI",
    "question": "What changed in Material UI v7 and v9?",
    "answer": "**v7**\n\n- The slot pattern is standardised across components (`slots`, `slotProps`).\n- Opt-in CSS layers: `enableCssLayer` on `StyledEngineProvider`, or on `AppRouterCacheProvider` in the Next.js App Router.\n- `Grid2` became `Grid`, and the old Grid became `GridLegacy`. The new Grid uses `size={{ xs: 12, sm: 6 }}`, drops the `item` prop and uses CSS variables.\n- Deprecated APIs were removed, for example `Hidden` (use `sx` display or `useMediaQuery`).\n- With CSS theme variables, the theme no longer changes between light and dark. Use `theme.vars`.\n\n**v9**\n\n- There is no v8. Material UI went from v7 straight to v9 to share one major version with MUI X (Data Grid, Date Pickers, Charts).\n- Deprecated system props were removed from `Box`, `Grid` and `Stack`. Use `sx`.\n- `Grid` no longer supports `direction=\"column\"`. Use `Stack` for vertical layouts.\n\nUse the official codemods when upgrading.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://mui.com/material-ui/migration/upgrade-to-v7/",
      "https://mui.com/blog/material-ui-v7-is-here/",
      "https://mui.com/blog/introducing-mui-v9/",
      "https://mui.com/system/migration/upgrade-to-v9/"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-tailwind-and-mui-05",
    "topic": "Frontend and UI",
    "category": "Tailwind and MUI",
    "question": "How do you use Tailwind and Material UI together without style conflicts?",
    "answer": "Both inject CSS, so specificity and order decide who wins. Tailwind utilities can silently lose to MUI's Emotion styles.\n\n- **Use CSS layers:** MUI can wrap its styles in a layer (`enableCssLayer` on `StyledEngineProvider`, or on `AppRouterCacheProvider` in the App Router), and Tailwind v4 is built on layers. Declare the layer order so Tailwind utilities come after MUI. Check MUI's Tailwind v4 guide for the exact `@layer` order.\n- **Or split roles:** MUI for complex widgets (data grid, pickers, dialogs), Tailwind for layout and spacing, and customise MUI through its theme and `sx`, not utility overrides.\n- **Or choose one:** two design systems add bundle size and inconsistent visuals. Let the team's design system decide.\n- In the Next.js App Router, MUI needs `AppRouterCacheProvider` so Emotion styles are collected during SSR.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://mui.com/blog/material-ui-v7-is-here/"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-accessibility-01",
    "topic": "Frontend and UI",
    "category": "Accessibility",
    "question": "What is web accessibility, and what does WCAG 2.2 AA mean in day-to-day work?",
    "answer": "Accessibility means people with visual, motor, hearing or cognitive disabilities (and anyone with a broken mouse, bright sun or a slow network) can use the product.\n\n- **POUR:** Perceivable, Operable, Understandable, Robust.\n- **Levels:** A, AA, AAA. **AA** is the usual legal and contractual target. WCAG 2.2 became a W3C Recommendation in December 2024 and is additive to 2.1.\n- **New AA criteria in 2.2:** Focus Not Obscured (Minimum), Dragging Movements (offer a non-drag alternative), Target Size (Minimum) of 24 by 24 CSS pixels, and Accessible Authentication (Minimum), so login does not depend on a cognitive test unless an alternative exists.\n- **New at level A:** Consistent Help and Redundant Entry.\n- **Daily practice:** semantic HTML, visible focus, labels, contrast, keyboard paths, alt text, no colour-only meaning, accessible names for controls, automated checks in CI and manual checks before release.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://www.w3.org/TR/WCAG22/",
      "https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-accessibility-02",
    "topic": "Frontend and UI",
    "category": "Accessibility",
    "question": "What is the first rule of ARIA, and when do you actually need ARIA?",
    "answer": "First rule: if a native HTML element or attribute already has the semantics and behaviour you need, use it instead of adding ARIA to another element.\n\n- A native `button` gives role, focus, Enter/Space handling and disabled state. `div role=\"button\"` gives only the role. You must rebuild keyboard support, focus and states.\n- ARIA changes only what assistive technology is told, not behaviour. Wrong ARIA is worse than none.\n- **When you need it:** custom widgets with no native element (tabs, combobox, tree), dynamic state (`aria-expanded`, `aria-selected`, `aria-current`), names and descriptions (`aria-label`, `aria-labelledby`, `aria-describedby`), and live regions (`aria-live`, `role=\"status\"`, `role=\"alert\"`).\n- Hide decoration with `aria-hidden=\"true\"`, never on focusable elements.\n- For complex widgets, build on tested primitives (React Aria, Radix UI, Headless UI or MUI) instead of hand-rolling.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-accessibility-03",
    "topic": "Frontend and UI",
    "category": "Accessibility",
    "question": "How do you handle keyboard access and focus management in a React app?",
    "answer": "- **Order and reach:** focus order follows DOM order, so fix the DOM, not `tabindex`. Avoid positive `tabindex`. Use `tabIndex={0}` only for custom controls and `-1` for programmatic focus.\n- **Visible focus:** keep a clear `:focus-visible` style. Never remove the outline without a replacement.\n- **Modals:** move focus into the dialog, keep it inside while open, close on `Escape`, and return focus to the trigger. The native `<dialog>` with `showModal()` makes the rest of the page inert. React Aria, Radix and MUI Modal handle the details.\n- **Single-page navigation:** a route change does not move focus or announce anything. Move focus to the new page heading or announce the title in a live region, and provide a \"skip to main content\" link.\n- **Composite widgets** (tabs, menus, listboxes): one tab stop, arrow keys inside (roving `tabindex` or `aria-activedescendant`).\n- **Removed content:** when focused UI disappears, move focus somewhere sensible.\n- **WCAG 2.2:** a focused element must not be entirely hidden by sticky headers or banners (Focus Not Obscured).",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-accessibility-04",
    "topic": "Frontend and UI",
    "category": "Accessibility",
    "question": "How do you build accessible forms?",
    "answer": "- **Labels:** every control has a visible `label` tied with `htmlFor` and `id`. A placeholder is not a label: it disappears and usually has poor contrast.\n- **Grouping:** `fieldset` and `legend` for radio and checkbox groups.\n- **Input purpose:** correct `type`, `inputMode` and `autocomplete` values so browsers and password managers can fill the form.\n- **Errors:** say what is wrong and how to fix it in text, not colour alone. Set `aria-invalid=\"true\"`, link the message with `aria-describedby`, and announce it with `role=\"alert\"` or an `aria-live` region. On submit, move focus to the first invalid field or to an error summary with links.\n- **Required fields:** mark them in text and with `required`.\n- **Timing:** validate on blur or submit, not on every keystroke, and keep entered data after an error.\n- **Libraries:** React Hook Form with a Zod schema handles state and validation, but the accessibility wiring is still your job.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-accessibility-05",
    "topic": "Frontend and UI",
    "category": "Accessibility",
    "question": "How do you test accessibility?",
    "answer": "Layered, because automation finds only part of the problems.\n\n- **Static:** `eslint-plugin-jsx-a11y` in the editor and CI.\n- **Component tests:** React Testing Library queries by role and accessible name (`getByRole('button', { name: 'Save' })`). It fails if a control has no accessible name. Add `jest-axe` for automated rule checks.\n- **End to end:** `@axe-core/playwright` on key pages and states, plus keyboard-only Playwright tests (tab order, focus after opening a dialog).\n- **Browser tools:** Lighthouse, the axe DevTools extension and the accessibility tree inspector.\n- **Manual:** a keyboard-only pass, zoom to 200% and 400%, and a screen reader (NVDA or JAWS on Windows, VoiceOver on macOS and iOS).\n- **Process:** put accessibility in the definition of done and fail CI on new violations.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-accessibility-06",
    "topic": "Frontend and UI",
    "category": "Accessibility",
    "question": "What colour contrast and visual rules must you follow?",
    "answer": "- **Text contrast (1.4.3, AA):** at least 4.5:1 for normal text and 3:1 for large text (18pt, or 14pt bold). Values are not rounded, so 4.499:1 fails.\n- **Non-text contrast (1.4.11, AA):** 3:1 for UI components (input borders, focus rings) and meaningful graphics.\n- **Colour alone:** never the only signal for errors, links or chart series. Add text, icons or patterns.\n- **Resize and reflow:** text resizable to 200% without loss, and content reflowing at 320 CSS px wide without two-dimensional scrolling. Use relative units and responsive layout.\n- **Motion:** respect `prefers-reduced-motion` and avoid flashing content.\n- **Themes:** check contrast in every theme (light, dark), ideally in the design tokens rather than per component.\n- **Tools:** the browser DevTools contrast checker and axe.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-performance-seo-and-browsers-01",
    "topic": "Frontend and UI",
    "category": "Performance, SEO and Browsers",
    "question": "How do you diagnose and fix poor LCP, INP or CLS in a React or Next.js app?",
    "answer": "Start with **field data** (CrUX, your RUM, the `web-vitals` library, Search Console), then reproduce with **lab tools** (Lighthouse, the DevTools Performance panel). Targets at the 75th percentile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.\n\n- **LCP** (usually a hero image or heading): make the LCP resource discoverable in the initial HTML, not injected by client JavaScript. Prioritise it (`fetchpriority=\"high\"`, or `next/image` with `preload` or `loading=\"eager\"`). Never lazy-load it. Cut TTFB with caching, a CDN and streaming, and remove render-blocking CSS and JS.\n- **INP** (responsiveness): break up long tasks (over 50 ms) and yield to the main thread (`scheduler.yield()`). Ship less JavaScript and defer non-critical work. In React use `useTransition` or `useDeferredValue` for heavy updates, virtualise long lists and avoid layout thrashing.\n- **CLS:** set `width` and `height` (or `aspect-ratio`) on images, video and embeds. Reserve space for ads and injected UI. Load fonts with `next/font` or `font-display` plus size-adjusted fallbacks. Never insert content above existing content.\n- **Guard it:** performance budgets and Lighthouse CI on pull requests.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://web.dev/articles/top-cwv",
      "https://web.dev/articles/vitals"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-performance-seo-and-browsers-02",
    "topic": "Frontend and UI",
    "category": "Performance, SEO and Browsers",
    "question": "How do you make a React app SEO-friendly?",
    "answer": "Crawlers need meaningful HTML, fast, at stable URLs.\n\n- **Render on the server:** a client-only SPA ships an empty shell. Search engines can run JavaScript, but rendering is deferred and less reliable, and many other crawlers and social previews do not run it. Use SSR, SSG or ISR (Next.js) for public pages.\n- **Per-page metadata:** unique `title` and meta description, canonical URL, Open Graph and Twitter tags.\n- **Crawlability:** real `<a href>` links (not `onClick` navigation), `sitemap.xml`, `robots.txt`, correct HTTP status codes (a real 404 for missing pages, not a 200 \"not found\" screen) and proper redirects.\n- **Structured data:** JSON-LD (schema.org) for products, articles and FAQs.\n- **Content:** semantic HTML, one `h1`, descriptive link text, `alt` text, and `hreflang` for localised pages.\n- **Performance:** Core Web Vitals feed Google's page experience signals.\n- **Verify:** Search Console URL Inspection and the Rich Results Test.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-performance-seo-and-browsers-03",
    "topic": "Frontend and UI",
    "category": "Performance, SEO and Browsers",
    "question": "How do you analyse and reduce JavaScript bundle size?",
    "answer": "- **Measure first:** a bundle analyser (`webpack-bundle-analyzer`, `@next/bundle-analyzer`, `rollup-plugin-visualizer` for Vite) and the DevTools Coverage panel.\n- **Split code:** route-level splitting (automatic in Next.js), plus `React.lazy` or `next/dynamic` for heavy widgets (charts, editors, modals), loaded on interaction or when visible.\n- **Ship less:** tree-shake with ESM imports and the `sideEffects` flag, replace heavy libraries (a small date library instead of Moment, per-method imports instead of whole utility libraries), remove unused dependencies, and keep Server Components on the server so their code never reaches the browser.\n- **Target modern browsers:** a modern `browserslist` avoids needless transpilation and polyfills.\n- **Compress and cache:** Brotli or gzip, hashed filenames and long-lived `Cache-Control`.\n- **Third-party scripts:** load with `async`, `defer` or `next/script` strategies and audit them regularly.\n- **Enforce:** a bundle-size budget in CI that fails the build on regressions.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-performance-seo-and-browsers-04",
    "topic": "Frontend and UI",
    "category": "Performance, SEO and Browsers",
    "question": "How do you handle cross-browser compatibility?",
    "answer": "Decide what you support, build a baseline that works everywhere, then enhance.\n\n- **Support policy:** a shared `browserslist` (for example `baseline widely available`) drives Autoprefixer, PostCSS, Babel and lint rules. Check your analytics before choosing.\n- **Baseline:** **Widely available** means supported in Chrome, Edge, Firefox and Safari for 30+ months, so use it freely. **Newly available** needs a fallback if your users matter. **Limited availability** needs a fallback or pure progressive enhancement.\n- **Feature detection, not user-agent sniffing:** `@supports (display: grid)`, `@supports selector(:has(a))`, and JS guards like `'IntersectionObserver' in window`.\n- **Progressive enhancement:** the fallback comes first, the enhancement goes inside `@supports`.\n- **Transpile and polyfill carefully:** `@babel/preset-env` with `useBuiltIns: 'usage'` and core-js, only for features that are critical.\n- **Test:** Playwright runs Chromium, Firefox and WebKit. Add real iOS Safari and Android checks (BrowserStack or devices).\n- **Common traps:** Safari viewport units (use `dvh`), form control styling and date inputs, scrollbar differences, and older flexbox or grid quirks.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://web.dev/articles/use-baseline-with-browserslist",
      "https://web.dev/articles/baseline-and-polyfills"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-performance-seo-and-browsers-05",
    "topic": "Frontend and UI",
    "category": "Performance, SEO and Browsers",
    "question": "What happens in the browser between HTML and pixels, and what causes reflow and repaint?",
    "answer": "Pipeline: parse HTML into the DOM and CSS into the CSSOM, combine them into the render tree, then **layout** (geometry), **paint** (pixels per layer) and **composite** (layers combined, usually on the GPU).\n\n- **Render-blocking:** CSS blocks rendering and synchronous JavaScript blocks parsing. Use `defer`, `async`, `type=\"module\"` and critical CSS.\n- **Reflow (layout):** triggered by size or position changes (width, margin, font size, adding or removing nodes) and by reading layout values (`offsetHeight`, `getBoundingClientRect`) after writes.\n- **Repaint:** colour, background and shadow changes.\n- **Cheapest to animate:** `transform` and `opacity` can be composited without layout or paint. Use `will-change` sparingly.\n- **Layout thrashing:** alternating reads and writes in a loop forces repeated layout. Batch reads, then writes, or use `requestAnimationFrame`.\n- **In React:** avoid forced layout in effects. Heavy renders block the main thread and hurt INP.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-architecture-and-design-systems-01",
    "topic": "Frontend and UI",
    "category": "Architecture and Design Systems",
    "question": "What are micro-frontends, and when should you (and should you not) use them?",
    "answer": "A micro-frontend is a slice of a web app aligned to a business domain. One team owns it end to end, it deploys independently, and a host (shell) composes it with others into one user experience. The goal is **team autonomy and independent releases**, not technical novelty.\n\n- **Use when:** many teams, a large product, release coupling hurts, parts have different lifecycles, or you are migrating a legacy app step by step.\n- **Avoid when:** a small team, tightly coupled features that change together, or the real problem is code quality or slow builds. Fix those with a well-structured monorepo or a modular monolith first.\n- **Costs:** duplicated dependencies, runtime version coordination, inconsistent UX, harder testing and debugging, and the need for a platform team, a shared design system and governance.\n- **Ways to split:** by route (simplest), by widget within a page, or by domain capability. Align with bounded contexts.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-architecture-and-design-systems-02",
    "topic": "Frontend and UI",
    "category": "Architecture and Design Systems",
    "question": "How do Module Federation, single-spa and Next.js Multi-Zones differ?",
    "answer": "Composition options in general: build-time npm packages (simple, not independently deployable), server or edge composition, iframes (strong isolation, poor UX), Web Components, and runtime JavaScript loading.\n\n- **Module Federation** (webpack 5, also available for Rspack and Vite through plugins): a host loads code from separately built and deployed remotes at runtime (`exposes`, `remotes`) and negotiates shared dependencies (`shared`, with `singleton` for React). Good UX and independent deploys, but it needs version discipline.\n- **single-spa:** a framework-agnostic orchestrator. Each app implements bootstrap, mount and unmount lifecycles and is activated by route. It complements Module Federation: single-spa for lifecycle and routing, Federation for loading and sharing.\n- **Next.js Multi-Zones:** several independent Next.js apps each serve a set of URL paths on one domain. Navigation inside a zone is a soft navigation. Navigation between zones is a hard navigation, so keep pages visited together in one zone.\n- **Choosing:** path-based ownership in Next.js points to Multi-Zones. Several teams composing widgets on one page points to Module Federation or single-spa. For Next.js, Module Federation is a third-party plugin and recent write-ups say it does not cover the App Router, so verify before committing.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://nextjs.org/docs/app/guides/multi-zones",
      "https://github.com/vercel-labs/microfrontends-single-spa-module-federation/blob/main/README.md"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-architecture-and-design-systems-03",
    "topic": "Frontend and UI",
    "category": "Architecture and Design Systems",
    "question": "How do micro-frontends share routing, state, auth and UI without tight coupling?",
    "answer": "- **Routing:** the shell owns top-level routes and each micro-frontend owns its sub-routes. The URL is the shared state.\n- **Communication:** prefer loose contracts: custom DOM events or a small event bus, props and callbacks at the mount point, and query params. Avoid one global store.\n- **Authentication:** the shell authenticates and shares the session through cookies or a token provider API. Micro-frontends never implement their own login.\n- **Shared dependencies:** share singletons such as React and React DOM through Module Federation `shared` (singleton plus version ranges) to avoid two Reacts on one page.\n- **Design system:** one versioned package of tokens and components so the product looks consistent. Breaking changes follow semver.\n- **Resilience:** wrap each remote in an error boundary with a fallback, set timeouts for loading remotes, and monitor errors and performance per remote.\n- **Delivery:** independent pipelines, contract tests between shell and remotes, and a way to roll back a single remote.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-architecture-and-design-systems-04",
    "topic": "Frontend and UI",
    "category": "Architecture and Design Systems",
    "question": "What is a design system, and how do you keep UI consistent across applications?",
    "answer": "A design system is design tokens, components, patterns and guidelines shared across products.\n\n- **Tokens:** colour, spacing, type, radius and shadow as variables (CSS custom properties, Tailwind `@theme`, MUI theme), so a rebrand or dark mode is a token change.\n- **Component library:** a versioned package (semver, changelog, migration notes), accessible by default, built on primitives (React Aria, Radix or MUI) and themed.\n- **Docs and testing:** Storybook for documentation and isolated development, visual regression tests (Chromatic or Playwright screenshots), accessibility checks and unit tests.\n- **Governance:** clear ownership, a contribution process, a deprecation policy and adoption metrics.\n- **Delivery:** a monorepo (Turborepo or Nx) with apps and shared packages so changes ship and test together.\n- **Pitfalls:** too many variants, leaky abstractions, forked components inside apps, and breaking releases without codemods.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-architecture-and-design-systems-05",
    "topic": "Frontend and UI",
    "category": "Architecture and Design Systems",
    "question": "How do you design reusable, maintainable React components?",
    "answer": "- **Small, clear API:** few well-named props. Avoid boolean prop explosions (`isPrimary`, `isLarge`) and prefer a `variant` union type.\n- **Composition over configuration:** accept `children` and slots. Compound components (`<Tabs><Tabs.List />`) share state through context.\n- **Separate behaviour from styling:** use headless primitives (React Aria, Radix) for behaviour and accessibility, and style on top.\n- **Controlled and uncontrolled:** support both (`value` and `onChange`, or `defaultValue`) for form-like components.\n- **Accessibility:** keyboard, focus, roles and labels belong to the component, not the caller.\n- **Types:** TypeScript props, generics for lists and selects, extend native props (`ComponentPropsWithoutRef<'button'>`) and pass `ref` (a normal prop in React 19).\n- **Quality:** Storybook stories for each state, Testing Library tests for behaviour, and a changelog.\n- **Do not abstract too early:** duplicate twice, abstract the third time.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-architecture-and-design-systems-06",
    "topic": "Frontend and UI",
    "category": "Architecture and Design Systems",
    "question": "How do you structure a large React or Next.js codebase?",
    "answer": "- **Feature-based folders:** group by feature (`features/checkout/` with components, hooks, API calls, tests and types) instead of by file type. Keep shared UI in a separate package or `components/ui`.\n- **Boundaries:** features import from shared code, not from each other. Enforce it with ESLint rules or monorepo tooling (Nx module boundaries).\n- **Next.js App Router:** `app/` holds routes. Use route groups like `(marketing)` for separate layouts without changing the URL, and private folders like `_components` to colocate non-route files.\n- **Data layer:** a typed API client and query hooks in one place, server-only code protected with the `server-only` package, and Zod schemas at the boundaries.\n- **Conventions:** TypeScript strict mode, ESLint and Prettier, absolute imports, Conventional Commits, and ADRs for big decisions.\n- **Monorepo:** apps plus packages (ui, config, utils) with Turborepo or Nx caching.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-react-design-system-structure",
    "topic": "Frontend and UI",
    "category": "Architecture and Design Systems",
    "question": "How do you structure components and a design system?",
    "answer": "I build small, composable components with clear props, separate presentational components from data-fetching containers or hooks, and keep a shared component library with documented variants in Storybook. Accessibility is part of the definition of done, with semantic HTML, keyboard support and sufficient contrast. Design tokens for colours, spacing and typography are shared with UX, so the product stays consistent and designers and developers use the same vocabulary.",
    "difficulty": "Medium",
    "tags": [
      "Design System",
      "Storybook",
      "Accessibility",
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-frontend-testing-01",
    "topic": "Frontend and UI",
    "category": "Frontend Testing",
    "question": "How do you query and test UI with React Testing Library?",
    "answer": "Principle: test behaviour the way users experience it, not implementation details.\n\n- **Query priority:** `getByRole` (with `name`), `getByLabelText`, `getByPlaceholderText`, `getByText`, `getByDisplayValue`. Then `getByAltText` and `getByTitle`. `getByTestId` is the last resort. `getByRole` doubles as an accessibility check.\n- **Variants:** `getBy` throws when nothing matches, `queryBy` returns `null` (use it to assert absence), `findBy` waits (async UI). `getAllBy`, `queryAllBy` and `findAllBy` return arrays.\n- **Interactions:** `@testing-library/user-event` (async, realistic pointer and keyboard events) over `fireEvent`.\n- **Async:** `await screen.findBy...` or `waitFor`. Never sleep with `setTimeout`.\n- **Matchers:** `@testing-library/jest-dom` (`toBeInTheDocument`, `toBeDisabled`, `toHaveAccessibleName`).\n- **Network:** mock with MSW instead of mocking `fetch` in every test.\n- **Avoid:** asserting on state, class names or component internals, and large snapshots.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://testing-library.com/docs/react-testing-library/intro/"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-frontend-testing-02",
    "topic": "Frontend and UI",
    "category": "Frontend Testing",
    "question": "What is your frontend testing strategy (test pyramid versus testing trophy)?",
    "answer": "The pyramid says many unit tests, fewer integration tests, few end-to-end tests. The **testing trophy** (Kent C. Dodds) fits UI better: static analysis at the base, some unit tests, the largest share of integration tests (components with children and realistic data), and a few end-to-end tests on top.\n\n- **Static:** TypeScript, ESLint, Prettier.\n- **Unit:** Vitest or Jest for pure logic (reducers, utilities, hooks).\n- **Integration and component:** Testing Library with MSW for the network.\n- **End to end:** Playwright (Chromium, Firefox, WebKit) for critical journeys such as login and checkout. Use auto-waiting locators, traces and stored auth state, and keep the suite small to limit flakiness.\n- **Visual and accessibility:** screenshot tests (Playwright or Chromatic) and axe checks.\n- **Contract tests** between the frontend and the API.\n- **CI:** unit and component tests on every pull request, end to end against a preview deployment, and track flaky tests.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-frontend-testing-03",
    "topic": "Frontend and UI",
    "category": "Frontend Testing",
    "question": "How do you test Next.js Server Components and Server Actions?",
    "answer": "- **Synchronous Server and Client Components:** unit-test with Vitest or Jest and Testing Library as usual.\n- **Async Server Components:** the Next.js testing guide says Jest and Vitest do not support them well yet, so it recommends end-to-end tests. Re-check the docs for your Next.js version.\n- **Server Actions and Route Handlers:** extract validation, data access and authorisation into plain functions and unit-test those. Call a Route Handler's `GET` or `POST` directly with a `Request`. Cover the whole flow in Playwright.\n- **Data:** use a test database, or mock the API with MSW. Playwright can also intercept network calls.\n- **Auth and caching:** test with and without a session, and test revalidation by asserting fresh data after a mutation.\n- **Contracts:** share request and response schemas (Zod) so tests catch drift.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-test-new-feature-e2e",
    "topic": "Frontend and UI",
    "category": "Frontend Testing",
    "question": "How do you test a new full-stack feature end to end?",
    "answer": "I would follow the test pyramid. There would be many fast unit tests with Jest for the business logic, integration tests for the API with a real database using Supertest and PostgreSQL in Docker or Testcontainers, a few Cypress end-to-end tests for critical flows such as login and checkout, and contract tests between services. Everything runs on every pull request, with a coverage threshold on new code, and I would test the risky paths first, which are money, permissions and data changes.",
    "difficulty": "Medium",
    "tags": [
      "Testing",
      "E2E",
      "Playwright",
      "Unit Tests"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-flaky-cypress-tests",
    "topic": "Frontend and UI",
    "category": "Frontend Testing",
    "question": "Cypress end-to-end tests are flaky. How do you diagnose and fix them?",
    "answer": "Flakiness usually comes from fixed waits, shared test data, network timing or animations. I would wait on conditions instead of on time, by using `cy.intercept` together with `cy.wait` on an alias, use stable `data-testid` selectors, give each test its own seeded data so that tests are independent, and disable animations in test mode. I would use retries only as a last resort, and I would quarantine and fix a flaky test quickly, so that the team keeps trusting the suite.",
    "difficulty": "Medium",
    "tags": [
      "Cypress",
      "Playwright",
      "Flaky Tests",
      "E2E"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-delivery-git-and-reviews-01",
    "topic": "Frontend and UI",
    "category": "Delivery, Git and Reviews",
    "question": "What does a CI/CD pipeline for a front-end application look like?",
    "answer": "On each pull request:\n\n1. **Install** from the lockfile with a cache (`npm ci` or `pnpm install --frozen-lockfile`).\n2. **Static checks:** ESLint, a Prettier check and `tsc --noEmit`.\n3. **Tests:** unit and component tests with coverage thresholds.\n4. **Build:** a production build, plus a bundle-size check against a budget.\n5. **Preview deployment:** a unique URL per pull request for reviewers and QA.\n6. **Quality gates:** Playwright against the preview, axe checks and Lighthouse CI.\n\nOn merge to main: build once, deploy to staging, run smoke tests, then promote to production (manual approval or automatic).\n\n- **Safe releases:** immutable hashed assets, cache invalidation for HTML only, feature flags, canary or percentage rollouts, and one-click rollback to the previous build.\n- **Config:** environment variables and secrets come from the CI/CD store, never from the repo. `NEXT_PUBLIC_*` values are public.\n- **Observability:** upload source maps to an error tracker, collect Web Vitals from real users and alert on error rate.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-delivery-git-and-reviews-02",
    "topic": "Frontend and UI",
    "category": "Delivery, Git and Reviews",
    "question": "Git: merge versus rebase versus squash, and how do you keep history clean?",
    "answer": "- **Merge:** joins branches with a merge commit. It preserves the real history and is safe on shared branches.\n- **Rebase:** replays your commits on top of another branch for a linear history. Never rebase commits others have pulled. After rebasing your own branch, push with `--force-with-lease`.\n- **Squash merge:** collapses a pull request into one commit on main. History is clean, but individual commits are lost.\n- **Interactive rebase** (`git rebase -i`): tidy local commits (squash, reword, reorder) before opening a pull request.\n- **Practice:** short-lived feature branches, small pull requests, frequent `git pull --rebase` or merging main in, and conventional commit messages.\n- **Branching:** trunk-based development (short branches plus feature flags) suits continuous delivery. GitFlow suits scheduled releases but adds overhead.\n- **Conflicts:** understand both sides, resolve, run the tests, and use the IDE merge tool. `git rerere` can reuse earlier resolutions.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-delivery-git-and-reviews-03",
    "topic": "Frontend and UI",
    "category": "Delivery, Git and Reviews",
    "question": "A bad change reached main. How do you undo it (revert, reset, reflog, bisect)?",
    "answer": "- **Shared branch:** `git revert <sha>` creates a new commit that undoes the change and keeps history. For a merge commit use `git revert -m 1 <merge-sha>`. This is the safe choice for main.\n- **Local only:** `git reset --soft` keeps changes staged, `--mixed` (default) keeps them unstaged, `--hard` discards them. Never reset commits others have pulled.\n- **Lost work:** `git reflog` lists where HEAD has been. Recover with `git reset` or `git checkout` to a reflog entry.\n- **Find the culprit:** `git bisect start`, mark a good and a bad commit, and let it binary-search. It can run a test script automatically.\n- **Other tools:** `git cherry-pick` to port a fix, `git stash` to park changes, `git restore` to discard file changes, `git commit --amend` for the last local commit.\n- **Process:** revert first, fix forward second, add a test, and write a short post-incident note.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-delivery-git-and-reviews-04",
    "topic": "Frontend and UI",
    "category": "Delivery, Git and Reviews",
    "question": "How do you run effective code reviews and mentor junior and mid-level developers?",
    "answer": "This is a framework answer. Add your own real examples before the interview.\n\n- **Small pull requests** with a clear description, screenshots and a test plan.\n- **Automate the nits:** ESLint, Prettier and CI checks, so humans review design, correctness, readability, tests, accessibility, performance and security.\n- **Tone:** ask questions, explain the why, link to docs, separate blocking issues from suggestions (prefix `nit:`) and praise good solutions.\n- **Turnaround:** review within a working day so work does not stall.\n- **Mentoring:** pair on hard tasks, let juniors drive, give stretch tasks with support, share design docs and ADRs, run short knowledge-sharing sessions and set growth goals in one-to-ones.\n- **Standards:** contribute to a team style guide, a pull request template and a definition of done.\n- **Measure:** fewer review rounds, faster onboarding and fewer production defects.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rest-api-integration-01",
    "topic": "Frontend and UI",
    "category": "REST API Integration",
    "question": "How do you integrate a React or Next.js frontend with REST APIs reliably?",
    "answer": "- **API layer:** one typed client (a `fetch` wrapper or axios) with base URL, auth headers, timeouts, `AbortController` support and normalised errors. Components never call `fetch` directly.\n- **Server state:** TanStack Query (or SWR) for caching, request de-duplication, background refetch, retries, pagination and optimistic updates, instead of `useEffect` plus `useState`.\n- **Types and validation:** TypeScript types generated from the OpenAPI spec, and runtime validation (Zod) at the boundary, since types disappear at runtime.\n- **UI states:** loading (skeletons or Suspense), empty, error and success for every request.\n- **Cancellation and races:** abort on unmount or when inputs change, and ignore stale responses.\n- **Next.js:** read in Server Components, mutate with Server Actions or Route Handlers, and use a Route Handler or Server Component as a backend for frontend to hide secrets and merge calls.\n- **Security:** no secrets in client code, and CORS configured on the API.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rest-api-integration-02",
    "topic": "Frontend and UI",
    "category": "REST API Integration",
    "question": "Where should a web app store auth tokens, and how does silent refresh work?",
    "answer": "- **Access token:** a short-lived JWT. Keep it in memory, or better in an HttpOnly cookie managed by a backend for frontend (BFF).\n- **Refresh token:** an HttpOnly, Secure, SameSite cookie. JavaScript cannot read it, so XSS cannot steal it. `localStorage` is readable by any script on the page.\n- **Cookie auth needs CSRF protection:** `SameSite=Lax` or `Strict`, plus CSRF tokens for state-changing requests.\n- **Silent refresh with interceptors:** attach `Authorization` in a request interceptor. On a `401`, call the refresh endpoint once (guard with a `_retry` flag), store the new token and replay the request. If refresh fails, sign out.\n- **Rotation race:** if refresh tokens rotate and reuse revokes the session, parallel requests that all refresh at once can log the user out. Make refresh single-flight (share one promise) and let the backend accept the previous token for a short grace window.\n- **BFF pattern:** the Next.js server holds both tokens in cookies, refreshes once and calls the API. The browser never sees a token.\n- **Also:** short access-token lifetime, a strict CSP, and a logout that clears cookies and revokes the refresh token.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [
      "https://github.com/vercel/next.js/discussions/99616"
    ],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rest-api-integration-03",
    "topic": "Frontend and UI",
    "category": "REST API Integration",
    "question": "How do you handle authorization in the UI?",
    "answer": "- **UI checks are UX, not security.** Hiding a button never protects data. The API must enforce authorisation on every request.\n- **Permissions in the UI:** read roles or permissions from the session or a `/me` endpoint and use a `<Can permission=\"...\">` helper or hook to show, hide or disable features.\n- **Route guards:** redirect unauthenticated users, and keep the guard logic in one place.\n- **Multi-tenant apps:** include the tenant in every query and in cache keys so cached data cannot leak across users.\n- **Tokens:** treat JWT claims as hints. The server decides.\n- **Next.js specifics:** see the Next.js authentication question.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rest-api-integration-04",
    "topic": "Frontend and UI",
    "category": "REST API Integration",
    "question": "How do you work with backend developers to define and consume API contracts?",
    "answer": "- **Contract first:** agree an OpenAPI specification (or a GraphQL or tRPC schema) before building, and review it like code.\n- **Generate:** TypeScript types and clients from the spec (for example `openapi-typescript` or Orval), so frontend types follow the backend.\n- **Mock early:** MSW or a mock server built from the spec lets frontend and backend work in parallel.\n- **Validate:** Zod schemas at the boundary, with warnings in development when the shape drifts.\n- **Contract tests** (for example Pact) and a CI check that fails on breaking spec changes.\n- **Conventions:** agree on pagination, filtering, sorting, error format, status codes, nullability, date and ID formats, and idempotency.\n- **Evolution:** additive changes are safe. Deprecate before removing. Version the API for breaking changes.\n- **Communication:** a shared channel, a changelog and short integration demos.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "jd-rest-api-integration-05",
    "topic": "Frontend and UI",
    "category": "REST API Integration",
    "question": "How do you handle errors, retries and loading states for API calls in the UI?",
    "answer": "- **Classify errors:** network failure, 400 validation (show field errors), 401 (refresh or sign in), 403 (no permission), 404, 409 conflict, 429 rate limit, 5xx server error.\n- **Messages:** specific and actionable (\"Check your connection and retry\"), never raw server text. Log the details separately.\n- **Retries:** only idempotent requests. Use exponential backoff with jitter and a cap, and honour `Retry-After` on 429. TanStack Query retries failed queries three times with exponential backoff by default. Do not auto-retry non-idempotent POSTs without an idempotency key.\n- **Timeouts and cancellation:** `AbortController` with timeouts so spinners do not hang forever.\n- **Loading states:** skeletons or Suspense, no layout shift, and keep stale data visible during refetch.\n- **Optimistic updates** with rollback on failure.\n- **Boundaries:** error boundaries (or Next.js `error.tsx`) for rendering failures, and `try/catch` or query error states for async errors.\n- **Observability:** report to Sentry or similar, with request IDs.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "official docs, MDN, W3C, web.dev and senior frontend interview guides, verified Dec 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-ui-slow-failed-api",
    "topic": "Frontend and UI",
    "category": "REST API Integration",
    "question": "An API call fails or is slow. How should the UI behave?",
    "answer": "I treat loading, error and empty as first-class states of every screen. I would fetch data with React Query, retry only transient failures such as network errors and server errors, and show an inline error message with a retry button. Each page would be wrapped in an Error Boundary, so that one crash does not blank the whole application. A 401 response would redirect the user to the login page, a 403 response would show a permission message, and errors would be sent to a monitoring tool such as Sentry together with the request ID, so that the backend team can trace them.",
    "difficulty": "Medium",
    "tags": [
      "React Query",
      "AbortController",
      "Error Handling",
      "UI States"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-database-selection-yz74l2",
    "topic": "SQL",
    "category": "Database Selection",
    "question": "When do you choose PostgreSQL?",
    "answer": "PostgreSQL is my default relational database whenever ACID transactions, strict referential integrity, complex joins, or analytical reporting matter. Beyond core SQL, features like `jsonb` with GIN indexes, Row-Level Security for multi-tenancy, declarative time-series partitioning, `pg_stat_statements`, and extensions like TimescaleDB or `pgvector` let one reliable DB cover most workloads.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-database-selection-xjlic5",
    "topic": "SQL",
    "category": "Database Selection",
    "question": "Normalization vs denormalization?",
    "answer": "Normalization eliminates redundant data across linked tables so updates happen in one place without anomalies—my default starting point. Denormalization intentionally duplicates data or stores precomputed rollups (like an order's item count or dashboard aggregates) to eliminate expensive joins on hot read paths, trading storage and sync complexity for faster reads.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-db-mysql-innodb-vs-postgres",
    "topic": "SQL",
    "category": "Database Selection",
    "question": "How does MySQL's InnoDB differ from PostgreSQL in ways that matter?",
    "answer": "InnoDB stores table rows in the order of the primary key, which is called a clustered index, so lookups by primary key are fast, and secondary indexes store the primary key value. Large random primary keys such as UUID version 4 therefore cause page splits and slower inserts, and sequential or time-ordered identifiers such as UUID version 7 work better. The default isolation level is repeatable read, with next-key locks that can lock gaps and cause surprising waits, while PostgreSQL defaults to read committed. MySQL 8 supports window functions and common table expressions, but PostgreSQL has richer data types, stronger JSONB indexing and more extensions. In both systems, `EXPLAIN` shows the query plan, and a composite index must match the order of the columns used for filtering and sorting.",
    "difficulty": "Medium",
    "tags": [
      "MySQL",
      "InnoDB",
      "PostgreSQL",
      "MVCC"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-ecommerce-pick-databases",
    "topic": "SQL",
    "category": "Database Selection",
    "question": "Pick databases for an e-commerce system with products, orders, and search.",
    "answer": "Orders, payments and inventory are relational and need transactions, so I would use PostgreSQL for them. A product catalogue with varying attributes can live in MongoDB or in PostgreSQL JSONB. Full-text and faceted search belongs in Elasticsearch or OpenSearch, fed from the main database, and Redis handles caching, sessions and rate-limit counters. The principle is to keep one source of truth for each kind of data and to treat the other stores as derived copies.",
    "difficulty": "Medium",
    "tags": [
      "PostgreSQL",
      "Elasticsearch",
      "Redis",
      "E-commerce"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-query-optimization-1cq7wuz",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "How do you optimize slow SQL queries?",
    "answer": "I start with `pg_stat_statements` or slow-query logs to find high-impact queries, then run `EXPLAIN (ANALYZE, BUFFERS)` to spot sequential scans, bad row estimates, or disk spills. Fixes include composite or covering indexes matching `WHERE` + `ORDER BY`, selecting only needed columns, fixing N+1 loops, cursor pagination, running `ANALYZE`, and verifying gains with metrics.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-query-optimization-150jvx4",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "What does EXPLAIN ANALYZE help with?",
    "answer": "While plain `EXPLAIN` only shows the planner's *estimate*, `EXPLAIN (ANALYZE, BUFFERS)` actually executes the query and shows real row counts, execution times per node, index vs sequential scans, and buffer/disk reads. Comparing estimated vs actual rows immediately exposes stale table statistics (`ANALYZE`) or costly nested-loop joins.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-query-optimization-zml3t",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "Why not index every column?",
    "answer": "Every extra index must be updated and logged on `INSERT`, `UPDATE`, and `DELETE`, which slows down write throughput and bloats disk/memory (`shared_buffers`). Low-selectivity columns (like boolean flags) rarely get chosen by the planner anyway, so I index selectively based on real query patterns—combining filters into well-ordered composite or partial indexes.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-query-optimization-1uwwdb1",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "What is a composite index and how do you order columns?",
    "answer": "A composite index indexes multiple columns together (`CREATE INDEX ON orders (tenant_id, status, created_at DESC)`), letting Postgres satisfy multi-column filters and sorting via one B-tree. Following the leftmost-prefix rule, I order equality columns first (`tenant_id`, `status`)—especially high-selectivity filters—followed by range or `ORDER BY` columns (`created_at`).",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-query-optimization-1ui1m73",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "B-tree vs hash index?",
    "answer": "B-tree supports equality and range queries (ORDER BY, <, >) and is the default in PostgreSQL. Hash indexes only help equality lookups and are less commonly used. Prefer B-tree unless you have a specific equality-only case.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-query-optimization-lbqst9",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "What is a covering index?",
    "answer": "A covering index includes every column a query filters and selects—in PostgreSQL via `CREATE INDEX ... ON orders(user_id) INCLUDE (status, total)`—so the engine can serve an index-only scan without random heap table fetches. That dramatically speeds up hot read paths when the visibility map is clean (via regular `VACUUM`), though wider index tuples increase storage and write/update overhead.",
    "difficulty": "Easy",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-query-optimization-1wkb9kx",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "When might the database ignore an index?",
    "answer": "PostgreSQL skips an index when sequential scanning is cheaper than random heap I/O—such as very small tables, low selectivity matching a large percentage of rows, stale `ANALYZE` statistics, non-sargable predicates wrapping indexed columns in functions (`LOWER(email)` without an expression index), or implicit type mismatches. Always check `EXPLAIN (ANALYZE, BUFFERS)` to compare estimated vs actual row counts.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-query-optimization-16ac1r7",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "What is the N+1 query problem?",
    "answer": "The N+1 problem happens when code runs 1 query to fetch N parent records (e.g., 50 orders) and then executes N separate queries inside a loop to fetch each parent's child records—turning 1 round trip into 51. I catch it via query logging/APM and fix it using SQL `JOIN`s, `WHERE id = ANY($1)` batching, or DataLoader/ORM eager loading.",
    "difficulty": "Easy",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-039",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "How does weighted MTTR aggregation work, and what was the zero-duration bug?",
    "answer": "When a large group of assignment groups is split into several ServiceNow stats calls, averaging the chunk averages is wrong. A chunk with two tickets would count as much as one with two thousand.\n\nI recover each chunk's total duration and ticket count from its sum and average, then compute one true weighted average.\n\nThe bug was that zero-duration tickets, such as those auto-resolved or closed instantly, were filtered out. Dropping them inflated current-month MTTR from about 12.2 hours to 18.6 hours. The fix keeps zero-second durations, and a parallel month-to-date query keeps our figure aligned with ServiceNow's own aggregate.",
    "difficulty": "Hard",
    "tags": [
      "mttr",
      "servicenow",
      "statistics",
      "bugfix",
      "weighted-average",
      "Analytical Accuracy & Chunk Aggregation"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/utils/snow-duration-agg.util.ts",
      "data-integration-service/src/services/delivery-health.service.part1.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-jsonb-gin-index",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "When do you use `jsonb`, and how do you index it?",
    "answer": "I use `jsonb` for attributes that vary between records or come from external systems, such as vendor-specific device properties, and I keep core fields that I filter, join or constrain as normal columns. A GIN index supports containment and key-existence queries on `jsonb`, and an expression index can target a specific key that is queried often. The trade-offs are weaker constraints and harder-to-read queries, so I do not turn a relational model into a bag of JSON.",
    "difficulty": "Medium",
    "tags": [
      "PostgreSQL",
      "jsonb",
      "GIN Index"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-scale-connections-reads",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "How do you scale PostgreSQL connections and reads?",
    "answer": "Each connection is a server process, so applications use a pool and a pooler such as PgBouncer in front of the database when there are many service instances. Read-heavy reporting goes to read replicas, bearing in mind replication lag, large tables are partitioned, and caching in Redis removes repeated reads. On Azure, a managed service such as Azure Database for PostgreSQL flexible server provides backups, high availability and read replicas, which reduces the operational work.",
    "difficulty": "Medium",
    "tags": [
      "PostgreSQL",
      "PgBouncer",
      "Read Replicas",
      "Connection Pooling"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-index-types-ignored",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "Which index types do you know, and why might an index not be used?",
    "answer": "A B-tree index is the default and supports equality, ranges and sorting. GIN indexes suit JSONB, arrays and full-text search. A partial index covers only the rows that match a condition, such as active orders, which keeps it small, and a covering index with `INCLUDE` columns allows index-only scans. In a composite index the column order matters, with equality columns first and then the range or sort column. An index may be ignored if the query wraps the column in a function, uses a leading wildcard in `LIKE`, compares mismatched types, or returns so much of the table that the planner decides a sequential scan is cheaper.",
    "difficulty": "Medium",
    "tags": [
      "PostgreSQL",
      "B-tree",
      "GIN",
      "BRIN",
      "Query Planner"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-sql-50ms-to-8s",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "A query that took 50 ms now takes 8 seconds. How do you diagnose and fix it?",
    "answer": "First, I would find the query using the slow query log or an APM trace. Then I would run `EXPLAIN (ANALYZE, BUFFERS)` and look for sequential scans on large tables, wrong row estimates, sorts that spill to disk, and nested loops over many rows. Typical fixes are adding or correcting an index, using a composite index that matches the filter and then the sort order, selecting only the columns that are needed, paginating, rewriting a join or subquery, and refreshing statistics with `ANALYZE`. I would also ask what changed, such as data growth, a new release or a dropped index, and finally I would re-measure and add the query to monitoring.",
    "difficulty": "Hard",
    "tags": [
      "PostgreSQL",
      "EXPLAIN ANALYZE",
      "Slow Query",
      "Indexing"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-022",
    "topic": "SQL",
    "category": "Schema and Tenancy",
    "question": "How does schema-per-tenant isolation work with the database layer across services?",
    "answer": "Platform-wide metadata, such as the tenant list, standard connectors, system view catalogs and the CI Manager wizard structure, lives in the shared public schema. Each customer's configuration, role mappings, custom dashboards, bot metadata and audit logs sit in a dedicated schema per tenant.\n\nA single static database configuration cannot point at many schemas, so the services keep a cache of one connection setup per tenant, created on first access. Each one is bound to its tenant's schema, and schema changes are never auto-synced in production. That gives clean logical isolation and lets migrations target every tenant schema.\n\nThe trade-off to watch: connection pools multiply with tenant count times service replicas. At higher tenant density, tuning idle timeouts and pool sizes, or putting a connection pooler in front of Postgres, becomes necessary.",
    "difficulty": "Hard",
    "tags": [
      "postgresql",
      "typeorm",
      "multi-tenancy",
      "connection-pooling",
      "Multi-Tenant DataSources"
    ],
    "companies": [],
    "code": "",
    "references": [
      "authentication-service/src/shared/services/tenant-database.service.ts",
      "data-integration-service/src/services/tenant-database.service.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-model-buildings-points-tenants",
    "topic": "SQL",
    "category": "Schema and Tenancy",
    "question": "How would you model buildings, equipment, points and tenants in PostgreSQL?",
    "answer": "I would use normalised tables with foreign keys: tenants, buildings that belong to a tenant, spaces within buildings, equipment within spaces, and points, which are the individual sensors and setpoints of a piece of equipment. Every table carries the tenant identifier so that isolation is simple to enforce and index. Readings, which are far more numerous, go into a separate time-partitioned table keyed by point and timestamp. I would use surrogate keys, unique constraints on natural identifiers, check constraints for valid values, and `jsonb` only for genuinely variable attributes, such as vendor-specific properties.",
    "difficulty": "Hard",
    "tags": [
      "PostgreSQL",
      "Data Modeling",
      "Multi-Tenant",
      "IoT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-timeseries-partitioning",
    "topic": "SQL",
    "category": "Schema and Tenancy",
    "question": "How do you store and query large volumes of time-series data in PostgreSQL?",
    "answer": "I would use declarative partitioning by time, so that queries scan only relevant partitions and old data is removed by dropping a partition, which is much cheaper than deleting rows. A BRIN index suits very large append-only tables ordered by time, and a B-tree index on the point and timestamp serves lookups. Aggregates for dashboards are precomputed into rollup tables or materialised views, with retention and downsampling policies, and the TimescaleDB extension adds hypertables, compression and continuous aggregates if the platform allows it.\n\n```sql\nCREATE TABLE readings (\n  tenant_id uuid NOT NULL,\n  point_id  bigint NOT NULL,\n  ts        timestamptz NOT NULL,\n  value     double precision NOT NULL,\n  PRIMARY KEY (point_id, ts)\n) PARTITION BY RANGE (ts);\n\nCREATE TABLE readings_2026_12 PARTITION OF readings\n  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');\n```",
    "difficulty": "Hard",
    "tags": [
      "PostgreSQL",
      "Partitioning",
      "BRIN",
      "TimescaleDB"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-row-level-security",
    "topic": "SQL",
    "category": "Schema and Tenancy",
    "question": "How do you enforce tenant isolation in PostgreSQL?",
    "answer": "Besides filtering by tenant in the application, I can use row-level security, which makes the database itself refuse to return rows from another tenant. A policy compares each row's tenant identifier with a setting that the application sets for the current transaction, and `FORCE ROW LEVEL SECURITY` makes the policy apply to the table owner too. With connection pooling, the setting must be applied with `SET LOCAL` inside a transaction, so that it cannot leak to another request. This gives defence in depth, so that one missing filter in code does not expose another tenant's data.\n\n```sql\nALTER TABLE equipment ENABLE ROW LEVEL SECURITY;\nALTER TABLE equipment FORCE ROW LEVEL SECURITY;\n\nCREATE POLICY tenant_isolation ON equipment\n  USING (tenant_id = current_setting('app.tenant_id')::uuid);\n\n-- per request, inside a transaction:\nSET LOCAL app.tenant_id = '2b1c7c58-0a5e-4d7a-9a52-3e1f3b1d9c11';\n```",
    "difficulty": "Hard",
    "tags": [
      "PostgreSQL",
      "Row-Level Security",
      "Multi-Tenant",
      "SET LOCAL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-zero-downtime-migrations",
    "topic": "SQL",
    "category": "Schema and Tenancy",
    "question": "How do you change a schema without downtime?",
    "answer": "I use the expand and contract approach: add the new column or table in a way that the old code ignores, deploy code that writes to both structures, backfill existing rows in small batches, switch reads to the new structure, and remove the old one in a later release. In PostgreSQL, indexes are created with `CREATE INDEX CONCURRENTLY`, and large table rewrites are avoided. Migrations are versioned, run by the pipeline, tested on a copy of production data, and each has a rollback plan.",
    "difficulty": "Hard",
    "tags": [
      "PostgreSQL",
      "Zero-Downtime Migration",
      "Expand and Contract",
      "CONCURRENTLY"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-1c5konp",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "INNER JOIN vs LEFT JOIN vs RIGHT JOIN vs FULL JOIN?",
    "answer": "`INNER JOIN` returns only rows with matches on both sides; `LEFT JOIN` keeps all left-table rows with `NULL`s where the right table has no match (best for finding optional or missing relations); `RIGHT JOIN` is its mirror (rarely used); and `FULL JOIN` keeps unmatched rows from both sides. In production I stick to `INNER` and `LEFT JOIN` for clarity and make sure join keys are indexed.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-1nooixs",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "NOT EXISTS vs LEFT JOIN ... IS NULL?",
    "answer": "Both find rows without a matching record in another table—for example, customers with zero orders. `NOT EXISTS` is usually clearer in intent, handles `NULL`s safely (unlike `NOT IN`, which fails silently if any subquery row is `NULL`), and short-circuits on the first match. `LEFT JOIN ... WHERE right.id IS NULL` often compiles to a similar hash/merge anti-join—always check `EXPLAIN` if performance matters.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-wpd6e0",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "How does NULL work in SQL?",
    "answer": "`NULL` represents an unknown or missing value, so SQL uses three-valued logic (`TRUE`, `FALSE`, `UNKNOWN`): `col = NULL` and `col != NULL` both evaluate to unknown, so you must use `IS NULL` / `IS NOT NULL`. Common gotchas include `NOT IN (subquery)` returning zero rows if a single `NULL` appears in the subquery, and `COUNT(*)` counting `NULL` rows while `COUNT(col)` skips them.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-1svcghi",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "RANK vs DENSE_RANK vs ROW_NUMBER?",
    "answer": "These window functions assign rankings per `PARTITION BY` group: `ROW_NUMBER()` gives strictly unique `1, 2, 3, 4` even on ties; `RANK()` gives ties the same number and skips (`1, 2, 2, 4`); and `DENSE_RANK()` leaves no gaps (`1, 2, 2, 3`). I use `ROW_NUMBER()` for deduplication or latest-per-group queries, and `DENSE_RANK()` for top-N salaries/scores including ties.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-1elq2zp",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "What is a CTE?",
    "answer": "A CTE (`WITH name AS (...)`) defines a named temporary result set inside a single SQL statement, breaking complex multi-step aggregations or window filters into readable top-down blocks. Recursive CTEs (`WITH RECURSIVE`) also traverse hierarchical trees like org charts or building/space hierarchies—though for huge tables I still verify the execution plan with `EXPLAIN ANALYZE`.",
    "difficulty": "Easy",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-160yqib",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "What is a transaction?",
    "answer": "A transaction groups multiple SQL statements into a single atomic unit (`BEGIN ... COMMIT / ROLLBACK`) so either every change persists or none does—essential for money transfers, order-plus-inventory deductions, or outbox writes. Keep transactions as short as possible and avoid making slow external HTTP calls inside an open transaction so locks and DB connections aren't held hostage.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-1xkg35r",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "Explain ACID.",
    "answer": "ACID guarantees reliable database transactions: **Atomicity** means all-or-nothing (`COMMIT` or `ROLLBACK`); **Consistency** keeps constraints, foreign keys, and invariants valid; **Isolation** prevents concurrent transactions from corrupting each other's intermediate state (via MVCC/locks); and **Durability** ensures committed writes survive crashes via write-ahead logs (WAL).",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-r7gwze",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "Read committed vs repeatable read?",
    "answer": "Read committed (PostgreSQL default): each statement sees the latest committed data; non-repeatable reads possible across statements. Repeatable read / snapshot isolation: the transaction sees a stable snapshot — better for consistent multi-statement reads, more conflict aborts under write contention.",
    "difficulty": "Hard",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-7xv3jt",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "What is deadlock?",
    "answer": "A deadlock occurs when Transaction A holds Lock 1 and waits for Lock 2 while Transaction B holds Lock 2 and waits for Lock 1, forming a wait cycle. PostgreSQL detects deadlocks automatically and aborts one victim transaction to break the wait. I prevent them by locking rows in a deterministic sorted order (e.g., `ORDER BY id`), keeping transactions short, and retrying serialization/deadlock errors safely.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-11ardl3",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "How does UPSERT / ON CONFLICT work?",
    "answer": "PostgreSQL's `INSERT INTO table (...) VALUES (...) ON CONFLICT (unique_col) DO UPDATE SET ...` (or `DO NOTHING`) atomically inserts or updates in a single race-free statement without a separate `SELECT`-then-`INSERT`. I rely on it heavily for idempotent Kafka consumers, webhooks, and counters—always ensuring a matching `UNIQUE` constraint exists on the conflict target.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-1l04red",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "How do you implement soft deletes?",
    "answer": "Add deleted_at (nullable timestamp) instead of hard DELETE. Filter deleted_at IS NULL in queries/views. Index carefully (partial index WHERE deleted_at IS NULL). Trade-off: every query must remember the filter; unique constraints get harder.",
    "difficulty": "Medium",
    "tags": [
      "SQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-transactions-and-sql-zpjhp",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "How do you paginate large SQL datasets?",
    "answer": "For small admin UIs, `LIMIT/OFFSET` works, though deep offsets degrade as Postgres scans and discards skipped rows and shifts items if new rows arrive. For large datasets or infinite scroll I use keyset (cursor) pagination (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 25`), which stays fast in `O(log n)` using a composite index.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-transactions-isolation-deadlocks",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "How do transactions, isolation levels and locking work, and how do you avoid deadlocks?",
    "answer": "PostgreSQL uses multi-version concurrency control, so readers do not block writers. The default isolation level, read committed, gives each statement a fresh snapshot, repeatable read gives one snapshot for the whole transaction, and serializable adds detection of dangerous patterns and may abort a transaction that the application must retry. For concurrent updates, I use atomic conditional updates, `SELECT ... FOR UPDATE` or optimistic locking with a version column. I avoid deadlocks by locking rows in a consistent order and keeping transactions short.",
    "difficulty": "Hard",
    "tags": [
      "PostgreSQL",
      "MVCC",
      "Isolation Levels",
      "Deadlocks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-pg-mvcc-vacuum",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "How does PostgreSQL handle concurrency, and what is VACUUM for?",
    "answer": "PostgreSQL uses multi-version concurrency control, so readers do not block writers. An update creates a new version of the row and marks the old version as dead for later transactions, and each transaction sees a consistent snapshot. Dead versions pile up until VACUUM, which autovacuum runs automatically, reclaims them, so a table with heavy updates and a lagging autovacuum becomes bloated and slow. Long-running transactions hold back that cleanup, which is why they should be avoided.",
    "difficulty": "Hard",
    "tags": [
      "PostgreSQL",
      "MVCC",
      "VACUUM",
      "Autovacuum"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-two-customers-last-item",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "Two customers buy the last item at the exact same moment. How do you prevent overselling?",
    "answer": "The check and the update must be one atomic operation. In SQL I would run `UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock > 0` and check that exactly one row was affected, or use `SELECT ... FOR UPDATE` inside a transaction, or use optimistic locking with a `version` column and retry on a conflict. In MongoDB I would use `findOneAndUpdate` with a condition that the stock is greater than zero and an `$inc` of minus one. I would never read the stock in code and write it back, because two requests can read the same value, and I would add an idempotency key so that a retried request does not buy twice.",
    "difficulty": "Hard",
    "tags": [
      "Concurrency",
      "Row Locking",
      "Optimistic Locking",
      "PostgreSQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "sql-what-is-sql-rw96ku",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "What is SQL?",
    "answer": "SQL (Structured Query Language) is the standard declarative language for defining schemas, querying, and managing data in relational databases like PostgreSQL and MySQL.",
    "difficulty": "Easy",
    "aliases": [
      "Explain SQL"
    ],
    "tags": [
      "SQL",
      "PostgreSQL",
      "Database"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "mongodb-database-selection-1vhpk9q",
    "topic": "MongoDB",
    "category": "Database Selection",
    "question": "When do you choose MongoDB?",
    "answer": "I choose MongoDB when records are naturally self-contained hierarchical documents, schemas vary per item type (like dynamic CMS blocks or heterogeneous catalog specs), or high write throughput benefits from horizontal sharding. For strongly relational domains—orders, billing, inventory, or complex ad-hoc joins—I prefer PostgreSQL.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mongodb-database-selection-12f96m4",
    "topic": "MongoDB",
    "category": "Database Selection",
    "question": "PostgreSQL vs MongoDB?",
    "answer": "PostgreSQL excels at structured relational schemas, ACID multi-table transactions, strict constraints, and complex reporting joins—plus `jsonb` covers semi-structured attributes surprisingly well. MongoDB fits document-centric models with varying shapes, single-document atomic writes, and built-in sharding. Unless we have a clear document-model need, Postgres is my safer default.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-mongo-schema-indexes-sharding",
    "topic": "MongoDB",
    "category": "Database Selection",
    "question": "How do you design MongoDB schemas, indexes and shard keys?",
    "answer": "I embed data that is read together and has a bounded size, such as order items inside an order, and I reference data that is large, shared or changes independently. For compound indexes I follow the equality, sort, range guideline, which puts equality fields first, then sort fields, then range fields. Multi-document transactions exist but need a replica set and add overhead, so a schema that keeps related data in one document usually avoids them. For sharding, I choose a key with high cardinality and an even distribution that appears in most queries, because a poor shard key creates hot shards.",
    "difficulty": "Medium",
    "tags": [
      "MongoDB",
      "Indexes",
      "Sharding",
      "Schema Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "mongodb-what-is-mongodb-10c4yta",
    "topic": "MongoDB",
    "category": "Database Selection",
    "question": "What is MongoDB?",
    "answer": "MongoDB is a document-oriented NoSQL database that stores flexible JSON-like BSON documents with dynamic schemas, indexing, aggregation pipelines, and horizontal sharding.",
    "difficulty": "Easy",
    "aliases": [
      "Explain MongoDB",
      "What is mongo db?"
    ],
    "tags": [
      "MongoDB",
      "NoSQL",
      "Database"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "docker-docker-basics-1b6yt7l",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "Why Docker?",
    "answer": "Docker packages an application together with its exact runtime, libraries, and OS dependencies into an immutable, portable container image—eliminating 'works on my machine' drift across dev, CI, and Kubernetes. Combined with multi-stage builds and healthchecks, we get reproducible deployments, fast scaling, and clean rollbacks by image tag.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-yl2a52",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "Image vs Container?",
    "answer": "A Docker **image** is an immutable, read-only template built from layered filesystem snapshots (Node runtime, compiled code, entrypoint). A **container** is a live, isolated running process instantiated from that image with its own writable layer, environment variables, and network/volume mounts—just like a class vs an object instance, so many containers can run from one image.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-1pwljub",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "What goes in a Dockerfile?",
    "answer": "A production `Dockerfile` typically starts from a pinned slim/distroless base image, copies `package*.json` first and runs `npm ci` for layer caching, builds in a builder stage, copies only runtime artifacts into a clean second stage, runs as a non-root user (`USER node`), exposes a healthcheck, and uses exec-form `CMD` so `SIGTERM` reaches Node directly.",
    "difficulty": "Medium",
    "tags": [
      "Docker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-1xiid8k",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "CMD vs ENTRYPOINT?",
    "answer": "`ENTRYPOINT` defines the fixed main executable a container always runs, whereas `CMD` supplies default arguments to `ENTRYPOINT` (or a default command) that `docker run ... <args>` can easily override. Using `ENTRYPOINT [\"node\", \"dist/main.js\"]` or `CMD [\"node\", \"dist/main.js\"]` in JSON exec form ensures OS signals like `SIGTERM` reach the process directly instead of getting swallowed by `/bin/sh`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-d09529",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "How does Docker layer caching work?",
    "answer": "Each Dockerfile instruction creates a layer. Docker reuses cached layers when the instruction and prior layers are unchanged. Put rarely changing steps (dependency install) before frequently changing ones (COPY source) to speed builds.",
    "difficulty": "Medium",
    "tags": [
      "Docker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-w4afrk",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "Why multi-stage builds?",
    "answer": "Multi-stage builds use one heavy stage (TypeScript compiler, devDependencies, build tools) to compile artifacts and copy *only* the built `dist/` and production dependencies into a slim final runtime image. That routinely shrinks Node.js images from ~1 GB down to ~150 MB, speeding up pulls and removing compilers/build tools from the production attack surface.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-1w84o50",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "Why use .dockerignore?",
    "answer": "`.dockerignore` prevents local files like `node_modules`, `.git`, build outputs, logs, and `.env` secrets from being sent to the Docker daemon during `docker build`. Excluding those folders dramatically speeds up build-context upload, improves layer cache hits, and ensures local credentials never leak into image layers.",
    "difficulty": "Easy",
    "tags": [
      "Docker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-gunxnn",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "What are Volumes and Docker Compose?",
    "answer": "Docker **Volumes** are managed persistent storage mounted into containers so database or upload data survives container restarts and recreations. **Docker Compose** defines and wires a multi-container stack (API, PostgreSQL, Redis, worker) in one `compose.yml` file with shared networking and healthchecks—my go-to for consistent local development and integration tests.",
    "difficulty": "Easy",
    "tags": [
      "Docker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-1m6edpu",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "Bind mount vs volume?",
    "answer": "A **bind mount** maps a specific host directory directly into the container—ideal in local development so code edits reflect immediately inside the container. A **Docker volume** lives in Docker-managed storage, works portably across OSes with better I/O performance on Windows/macOS, and is preferred for persistent database files.",
    "difficulty": "Medium",
    "tags": [
      "Docker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-1aesr8n",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "What is Docker networking / bridge network?",
    "answer": "A user-defined bridge network gives containers isolated virtual networking with built-in Docker DNS, so your API container can connect directly to `postgres:5432` or `redis:6379` by service name instead of fragile IP addresses. Only ports published with `-p` or `ports:` are exposed to the host, keeping internal databases off the public interface.",
    "difficulty": "Medium",
    "tags": [
      "Docker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-og9wnm",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "What are Docker healthchecks?",
    "answer": "A `HEALTHCHECK` instruction (or Compose `healthcheck`) periodically runs a fast command or HTTP probe inside the container (e.g., checking `/ready`) so Docker knows whether the process is genuinely serving, not merely alive. Dependent services (`depends_on: condition: service_healthy`) and orchestrators wait for healthy status before routing traffic or restarting stuck containers.",
    "difficulty": "Easy",
    "tags": [
      "Docker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-u4sli1",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "What are container restart policies?",
    "answer": "Docker restart policies (`no`, `on-failure[:max-retries]`, `always`, `unless-stopped`) tell the Docker daemon when to automatically restart an exited container—for instance `unless-stopped` brings services back after crashes or host reboots in Compose. In Kubernetes, container restarts are instead controlled by Pod `restartPolicy` alongside Deployment/ReplicaSet controllers and backoff.",
    "difficulty": "Easy",
    "tags": [
      "Docker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-docker-nodejs-best-practices",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "What are your Docker best practices for Node.js services?",
    "answer": "I use multi-stage builds, so that build tools stay out of the final image, a slim base image with a pinned version, `npm ci` for reproducible installs, copying the dependency files first so that Docker caches that layer, a non-root user, a `.dockerignore` file, and no secrets in the image. The container runs `node` directly so that termination signals reach the process, exposes a health endpoint, and images are scanned in the pipeline and rebuilt regularly to pick up security fixes.",
    "difficulty": "Medium",
    "tags": [
      "Docker",
      "Node.js",
      "Multi-stage",
      "Non-root"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-what-is-docker-15rk0tq",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "What is Docker?",
    "answer": "Docker is a containerization platform that packages an application and its dependencies into lightweight, portable images that run consistently across development and production.",
    "difficulty": "Easy",
    "aliases": [
      "Explain Docker"
    ],
    "tags": [
      "Docker",
      "Containers"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "devops-int-role-fit-01",
    "topic": "DevOps",
    "category": "Role Fit",
    "question": "Tell me about yourself.",
    "answer": "“I’m a Senior Software Engineer with about six years of experience, mostly full stack: React and Next.js, Node.js with NestJS, TypeScript and PostgreSQL. A good part of my work is around delivery. I containerise applications with Docker, deploy to Kubernetes and set up CI with GitHub Actions. For example, on the ServiceNow RAG application at Hexaware, a FastAPI service, I worked with the Docker setup, a GitHub Actions pipeline and a weekly scheduled ingestion job. I enjoy the part of engineering that makes developers faster and releases safer, which is why this role interested me. My application stack has been Node and Python rather than .NET, so I’d be learning the .NET specifics, but the container, pipeline and Kubernetes concepts are the same.”\n\n**Adjust the RAG details to what you personally did.**",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-role-fit-02",
    "topic": "DevOps",
    "category": "Role Fit",
    "question": "Why do you want to move into DevOps?",
    "answer": "(use only if it is true for you) “I’m at my best when I’m unblocking other developers: a faster pipeline, a reliable deployment, a clear dashboard when something breaks. As a developer I’ve felt the pain of slow or flaky pipelines and unclear production errors, and I want to own that side: pipelines, Helm releases, monitoring and coaching teams on good practice.”",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-role-fit-03",
    "topic": "DevOps",
    "category": "Role Fit",
    "question": "What hands-on DevOps experience do you have, and where are you weaker?",
    "answer": "“Hands-on: writing Dockerfiles and building images in CI, deploying and debugging applications on Kubernetes, and GitHub Actions pipelines. Less experienced: authoring Helm charts at scale, Azure DevOps pipelines, and the specific tools in your stack such as ClickStack and Rapid7. I know the concepts behind each, I’ve prepared for this interview, and I pick up tooling quickly because the underlying ideas, like pipelines as code, declarative deployment and telemetry, carry over.”",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-role-fit-04",
    "topic": "DevOps",
    "category": "Role Fit",
    "question": "Your background isn’t .NET. How would you support .NET teams?",
    "answer": "“For DevOps, .NET is mostly a build and runtime question. The build is `dotnet restore`, `build`, `test` and `publish`. The container is a multi-stage Dockerfile: the SDK image builds and the smaller ASP.NET runtime image runs. Configuration comes from environment variables, where a double underscore maps to nesting, so `ConnectionStrings__Default` overrides `ConnectionStrings:Default` in appsettings. Since .NET 8 the official images listen on port 8080 and include a non-root `app` user. For observability there is an OpenTelemetry .NET SDK with auto-instrumentation. I’d pair with a .NET developer for application internals.”",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-role-fit-05",
    "topic": "DevOps",
    "category": "Role Fit",
    "question": "What should you ask the interviewer for this DevOps role?",
    "answer": "1. How many teams and applications would I support, and how are they split between on-premises and Azure?\n2. Which ingress controller and Kubernetes distribution do you run, and how do you handle upgrades?\n3. How are pipelines standardised today: shared templates, or each team has its own?\n4. How is on-call handled for the platform?\n5. What would a successful first three months look like?",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-11mejy4",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Why Kubernetes?",
    "answer": "Kubernetes gives teams a declarative control plane to run containerized microservices reliably at scale: automated bin-packing across nodes, self-healing restarts, rolling zero-downtime deployments, service discovery, ConfigMaps/Secrets, and autoscaling (HPA). I adopt it when managing multiple services and scaling environments, avoiding it for a single small app where a managed PaaS is simpler.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-1res70y",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "What is a Pod?",
    "answer": "A Pod is the smallest deployable unit in Kubernetes—an execution wrapper around one (or tightly coupled sidecar) containers that share the same network namespace (`localhost`), IP address, and mounted volumes. Because Pods are ephemeral and get new IPs when rescheduled, we manage them via Deployments and expose them behind stable Services.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-l3qchy",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Deployment vs ReplicaSet?",
    "answer": "A **ReplicaSet** maintains a fixed number of identical Pod replicas for a single Pod template version. A **Deployment** sits one level higher, declaratively managing ReplicaSets to orchestrate rolling updates, maxSurge/maxUnavailable limits, revision history, and instant `kubectl rollout undo` rollbacks. In day-to-day work we always define Deployments rather than bare ReplicaSets.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-in544z",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Explain Pod, Deployment and Service in Kubernetes.",
    "answer": "A **Pod** runs the container instance; a **Deployment** ensures the desired number of healthy Pod replicas stay running and handles zero-downtime rolling updates; and a **Service** provides a stable virtual IP, DNS name, and load balancer across matching Pods via label selectors even as Pods scale or get replaced.",
    "difficulty": "Medium",
    "tags": [
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-1dedrcg",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "What are Kubernetes Service types?",
    "answer": "**ClusterIP** (default) exposes a Service only inside the cluster for internal service-to-service traffic. **NodePort** opens a static port on every worker node's IP. **LoadBalancer** provisions an external cloud load balancer with a public IP. For HTTP APIs I expose Services as `ClusterIP` and route external TLS traffic through an **Ingress** controller.",
    "difficulty": "Easy",
    "tags": [
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-qt3tjx",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "ConfigMap vs Secret?",
    "answer": "A **ConfigMap** holds non-sensitive runtime settings (URLs, feature flags, ports), while a **Secret** holds sensitive values like DB passwords, TLS certs, and API keys. Crucially, Kubernetes Secrets are only Base64-encoded by default—not encrypted—so in production I store secrets in Azure Key Vault / AWS Secrets Manager and sync them via Workload Identity + CSI/External Secrets with strict RBAC.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-1kv48jz",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Ingress vs Service?",
    "answer": "A Service gives Pods a stable internal IP/DNS name and load-balances across them (ClusterIP, NodePort, LoadBalancer). Ingress sits in front of Services and routes external HTTP/HTTPS traffic by host and path rules, with TLS termination, through an ingress controller. Use a Service to expose or reach Pods; use Ingress to put many HTTP services behind one entry point.",
    "difficulty": "Medium",
    "tags": [
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-1waarjd",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Liveness vs readiness probes?",
    "answer": "Liveness: if it fails, kubelet restarts the container (app is stuck). Readiness: if it fails, the Pod is removed from Service endpoints (app not ready for traffic yet). Use both thoughtfully — aggressive liveness can cause restart storms.",
    "difficulty": "Medium",
    "tags": [
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-1yu8txe",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Rolling update vs recreate?",
    "answer": "A rolling update is a deployment strategy that gradually replaces old Pods with new ones to minimise downtime and keep availability. Recreate terminates all old Pods before starting new ones — simpler but causes downtime. Prefer rolling updates for production APIs.",
    "difficulty": "Medium",
    "tags": [
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-1881j69",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "What is HPA?",
    "answer": "The Horizontal Pod Autoscaler (HPA) periodically reads Pod CPU, memory, or custom metrics (like queue lag or requests/sec) and automatically scales Deployment replicas between `minReplicas` and `maxReplicas`. For HPA to work safely, every Pod needs accurate CPU/memory `requests`, readiness probes, and fast startup times so new pods absorb load quickly.",
    "difficulty": "Easy",
    "tags": [
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-3j4d7x",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Why use Namespaces?",
    "answer": "Namespaces partition cluster resources for teams/environments (dev/stage/prod), apply ResourceQuotas, and avoid name collisions. They don't provide full security isolation by themselves — combine with RBAC and network policies.",
    "difficulty": "Easy",
    "tags": [
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-kubernetes-core-1727jil",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Jobs vs CronJobs?",
    "answer": "A **Job** creates one or more Pods and ensures they run to successful completion—ideal for one-off DB migrations or batch backfills. A **CronJob** spawns Jobs on a cron schedule (like nightly cleanups or reports). Neither replaces a `Deployment` for long-running web APIs, and both should set `backoffLimit`, deadlines, and `concurrencyPolicy`.",
    "difficulty": "Medium",
    "tags": [
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "docker-docker-basics-17itbcw",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Docker vs Kubernetes?",
    "answer": "Docker packages and runs containers on a host. Kubernetes orchestrates containers across a cluster: scheduling, scaling, self-healing, service discovery, and rollouts. Use Docker (or another runtime) to build/run images; use Kubernetes when you need multi-node production orchestration.",
    "difficulty": "Medium",
    "tags": [
      "Docker",
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-01",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Explain the Kubernetes architecture.",
    "answer": "The **control plane** has the API server (the front door; everything talks to it), etcd (the key-value store holding cluster state), the scheduler (assigns pods to nodes) and the controller manager (runs control loops that move actual state toward desired state). Each **worker node** runs the kubelet (starts and monitors containers), kube-proxy (implements Service networking rules) and a container runtime such as containerd. You declare desired state in YAML, the API server stores it in etcd, and controllers keep reconciling reality to match.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-02",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "What are Pod, ReplicaSet, Deployment, StatefulSet, DaemonSet, Job and CronJob?",
    "answer": "A **Pod** is the smallest unit: one or more containers sharing network and storage. A **ReplicaSet** keeps a set number of identical pods running. A **Deployment** manages ReplicaSets and gives rolling updates and rollbacks; it is the default for stateless apps. A **StatefulSet** gives pods stable names and per-pod storage, for databases and similar. A **DaemonSet** runs one pod per node (log or monitoring agents). A **Job** runs a task to completion and a **CronJob** runs Jobs on a schedule.\n\n```yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata: { name: orders-api }\nspec:\n  replicas: 3\n  strategy: { type: RollingUpdate, rollingUpdate: { maxSurge: 1, maxUnavailable: 0 } }\n  selector: { matchLabels: { app: orders-api } }\n  template:\n    metadata: { labels: { app: orders-api } }\n    spec:\n      containers:\n        - name: api\n          image: registry.local/orders-api:1.4.2\n          ports: [{ containerPort: 8080 }]\n          resources:\n            requests: { cpu: 250m, memory: 256Mi }\n            limits: { memory: 512Mi }\n          readinessProbe: { httpGet: { path: /health/ready, port: 8080 }, periodSeconds: 5 }\n          livenessProbe: { httpGet: { path: /health/live, port: 8080 }, initialDelaySeconds: 15 }\n```",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-03",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "What are the Service types?",
    "answer": "A Service gives pods a stable virtual IP and DNS name and load-balances across matching pods. **ClusterIP** (default) is reachable only inside the cluster. **NodePort** opens a port on every node. **LoadBalancer** asks the cloud (or on-premises, a tool like MetalLB) for an external IP. **Headless** (`clusterIP: None`) returns pod IPs directly, used with StatefulSets. **ExternalName** maps to an external DNS name.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-04",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "What is an Ingress and an Ingress Controller? How does traffic routing work?",
    "answer": "An Ingress is a set of HTTP and HTTPS routing rules (host and path to a Service). On its own it does nothing: an **Ingress Controller** (NGINX, Traefik, HAProxy and others) watches Ingress resources and configures a reverse proxy to implement them. Traffic flows: client, DNS, the controller’s external IP (a LoadBalancer or MetalLB address on-premises), the controller routes by host and path, to the Service, to a pod. TLS is terminated at the controller using a certificate in a Secret, often issued and renewed by cert-manager. Common settings are annotations for body size, timeouts, rewrites and rate limits.\n\n```yaml\napiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: orders-api\n  annotations: { nginx.ingress.kubernetes.io/proxy-body-size: 10m }\nspec:\n  ingressClassName: nginx\n  tls: [{ hosts: [orders.example.com], secretName: orders-tls }]\n  rules:\n    - host: orders.example.com\n      http:\n        paths:\n          - { path: /, pathType: Prefix, backend: { service: { name: orders-api, port: { number: 80 } } } }\n```\n\nOne point worth knowing: as far as I know, the community ingress-nginx project was announced for retirement in 2026, so many teams are evaluating alternatives (Traefik, HAProxy, Envoy-based controllers) and the newer Gateway API. Ask which controller they use and whether a migration is planned.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-05",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "How does Kubernetes networking work?",
    "answer": "Every pod gets its own IP, and any pod can reach any other pod without NAT. That flat network is implemented by a CNI plugin (Calico, Cilium, Flannel). Services get virtual IPs that kube-proxy turns into iptables or IPVS rules pointing at healthy pods. CoreDNS gives names like `orders-api.dev.svc.cluster.local`. By default all pods can talk to all pods, so **NetworkPolicies** are used to restrict traffic (for example, only the API pods may reach the database pods), which needs a CNI that enforces them.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-06",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "ConfigMap vs Secret? Are Secrets secure?",
    "answer": "ConfigMaps hold non-sensitive configuration; Secrets hold sensitive values. Both can be injected as environment variables or mounted files. Secrets are only base64 encoded by default, not encrypted, so protect them with RBAC, enable encryption at rest in etcd, and prefer an external store: Azure Key Vault with the CSI driver or External Secrets Operator, or Sealed Secrets so encrypted secrets can live in Git. Never commit plain secrets to a repository.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-07",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Liveness, readiness and startup probes?",
    "answer": "**Readiness** decides whether a pod receives traffic; failing it removes the pod from the Service endpoints without restarting it. **Liveness** decides whether the container is stuck and must be restarted. **Startup** protects slow-starting apps by delaying the other two. A common mistake is a liveness probe that checks the database: when the database is slow, every pod restarts and makes things worse. Keep liveness cheap and local; put dependency checks in readiness.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-08",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "How do you optimise resources (requests, limits, autoscaling)?",
    "answer": "**Requests** are what the scheduler reserves; **limits** are the ceiling. Exceeding the memory limit gets the container OOMKilled; exceeding the CPU limit throttles it. Right-size from real data: look at actual CPU and memory usage in Grafana over a typical week, set requests near typical use plus headroom, set a memory limit above the peak, and be careful with CPU limits because throttling can add latency (many teams set CPU requests but no CPU limit). The Vertical Pod Autoscaler in recommendation mode shows suggested values. The **Horizontal Pod Autoscaler** adds pods based on CPU, memory or custom metrics. Also use ResourceQuotas and LimitRanges per namespace, remove idle workloads and keep images small. Pods get a QoS class from this: Guaranteed (requests equal limits), Burstable, or BestEffort (evicted first).",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-09",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "How do rolling updates and rollbacks work? What other release strategies exist?",
    "answer": "A Deployment creates a new ReplicaSet and shifts pods gradually, governed by `maxSurge` and `maxUnavailable`. Readiness probes stop traffic reaching new pods until they are healthy. Check with `kubectl rollout status deployment/orders-api`, roll back with `kubectl rollout undo deployment/orders-api`, and inspect with `kubectl rollout history`. **Blue/green** runs two full environments and switches traffic. **Canary** sends a small share of traffic to the new version first (done with ingress weights or a service mesh). With Helm, `helm upgrade --atomic` rolls back automatically on failure.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-10",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "How do you handle storage on-premises?",
    "answer": "A **PersistentVolume** is the storage, a **PersistentVolumeClaim** is a pod’s request for it, and a **StorageClass** provisions volumes dynamically. On-premises that is usually NFS, a CSI driver for the SAN, or a distributed system like Longhorn or Ceph. Check access modes (ReadWriteOnce versus ReadWriteMany), the reclaim policy (Delete or Retain), and plan backups, for example with Velero. Databases generally belong on managed or dedicated servers, or in a StatefulSet only with a solid backup and recovery plan.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-kubernetes-core-11",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "RBAC and namespaces?",
    "answer": "Namespaces separate teams or environments inside a cluster. **RBAC** controls who can do what: a Role (or ClusterRole) lists allowed verbs on resources, and a RoleBinding attaches it to a user, group or ServiceAccount. Principle of least privilege: pipelines get a ServiceAccount that can deploy to one namespace only, not cluster-admin. Check access with `kubectl auth can-i create deployments -n dev --as=...`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-k8s-developer-essentials",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Which Kubernetes concepts must a developer know well?",
    "answer": "A Deployment keeps the desired number of pods running and performs rolling updates, a Service gives pods a stable address, and an Ingress routes external traffic. ConfigMaps and Secrets provide configuration, readiness probes decide which pods receive traffic, liveness probes restart stuck containers, and startup probes protect slow starters. Resource requests and limits keep workloads predictable, a Horizontal Pod Autoscaler adds replicas under load, a PodDisruptionBudget protects availability during maintenance, and namespaces with RBAC separate teams and environments.",
    "difficulty": "Medium",
    "tags": [
      "Kubernetes",
      "Probes",
      "HPA",
      "PDB",
      "RBAC"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-what-is-kubernetes-14au9j3",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "What is Kubernetes?",
    "answer": "Kubernetes (K8s) is a container orchestration platform that automates scheduling, scaling, self-healing, service discovery, and rolling deployments for containerized workloads.",
    "difficulty": "Easy",
    "aliases": [
      "Explain Kubernetes",
      "What is K8s?",
      "What is k eight s?"
    ],
    "tags": [
      "Kubernetes",
      "K8s",
      "DevOps"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "devops-int-helm-01",
    "topic": "DevOps",
    "category": "Helm",
    "question": "What is Helm and what does a chart contain?",
    "answer": "Helm is the package manager for Kubernetes. A **chart** is a package of templated manifests; a **release** is one installed instance of a chart. Structure: `Chart.yaml` (name, version, appVersion), `values.yaml` (defaults), `templates/` (deployment, service, ingress, configmap, `_helpers.tpl`), and `charts/` (dependencies). Helm renders the templates with the values and applies the result, and stores release history so you can roll back.\n\n```yaml\n# values.yaml\nreplicaCount: 2\nimage: { repository: registry.local/orders-api, tag: '1.4.2' }\nresources:\n  requests: { cpu: 250m, memory: 256Mi }\n  limits: { memory: 512Mi }\ningress: { enabled: true, host: orders.example.com }\n\n# templates/deployment.yaml (excerpt)\nreplicas: {{ .Values.replicaCount }}\nimage: '{{ .Values.image.repository }}:{{ .Values.image.tag }}'\nresources:\n  {{- toYaml .Values.resources | nindent 12 }}\n```",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-helm-02",
    "topic": "DevOps",
    "category": "Helm",
    "question": "How do you manage different environments with Helm?",
    "answer": "One chart, one values file per environment (`values-dev.yaml`, `values-staging.yaml`, `values-prod.yaml`) passed with `-f`, plus `--set image.tag=$(Build.BuildId)` from the pipeline. Later `-f` files override earlier ones. Secrets do not go in values files in Git; reference an existing Secret created by Key Vault or External Secrets, or use helm-secrets with SOPS.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-helm-03",
    "topic": "DevOps",
    "category": "Helm",
    "question": "Which Helm commands do you use daily?",
    "answer": "`helm lint` (check the chart), `helm template` (render locally without installing), `helm upgrade --install release ./chart -n ns -f values.yaml --atomic --wait --timeout 5m` (idempotent deploy that rolls back on failure), `helm list -n ns`, `helm history release`, `helm rollback release 3`, `helm get values release` and `helm get manifest release` (see what is actually deployed). The `helm diff` plugin shows what an upgrade will change before applying it.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-helm-04",
    "topic": "DevOps",
    "category": "Helm",
    "question": "A Helm upgrade failed or the release is stuck. What do you do?",
    "answer": "Check `helm status` and `helm history` for the state (`failed`, or `pending-upgrade` if an earlier run was interrupted). Look at `kubectl get pods` and `kubectl describe` for the real cause (image pull error, failing probe, quota). Fix the cause, then run the upgrade again or `helm rollback` to the last good revision. Using `--atomic` prevents most half-deployed states. For a stuck `pending` release, roll back to the last deployed revision or, as a last resort, clean the release secret after confirming nobody is mid-deployment.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-helm-05",
    "topic": "DevOps",
    "category": "Helm",
    "question": "Helm vs Kustomize?",
    "answer": "Helm templates manifests with values and adds packaging, versioning, dependencies and release history, which suits reusable charts that many teams deploy. Kustomize patches plain YAML with overlays and has no templating language, so it is simpler for small variations. They are often combined, and GitOps tools such as Argo CD or Flux support both.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-docker-01",
    "topic": "DevOps",
    "category": "Docker",
    "question": "Write a good Dockerfile for a .NET API.",
    "answer": "```dockerfile\nFROM mcr.microsoft.com/dotnet/sdk:8.0 AS build\nWORKDIR /src\nCOPY *.csproj ./\nRUN dotnet restore\nCOPY . .\nRUN dotnet publish -c Release -o /app --no-restore\n\nFROM mcr.microsoft.com/dotnet/aspnet:8.0\nWORKDIR /app\nCOPY --from=build /app .\nUSER app\nENV ASPNETCORE_HTTP_PORTS=8080\nEXPOSE 8080\nENTRYPOINT [\"dotnet\", \"Orders.Api.dll\"]\n```\n\n**Why:** multi-stage keeps the SDK out of the final image (smaller, fewer vulnerabilities); copying the `.csproj` and restoring first lets Docker cache the package layer so rebuilds are fast when only code changes; a non-root user limits damage if the app is compromised; add a `.dockerignore` (`bin/`, `obj/`, `.git`); pin versions instead of `latest`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-docker-02",
    "topic": "DevOps",
    "category": "Docker",
    "question": "Image vs container, and how do layers and caching work?",
    "answer": "An image is a read-only template made of layers, one per instruction. A container is a running instance with a thin writable layer on top. If an instruction and everything before it is unchanged, Docker reuses the cached layer; once one layer changes, all later layers rebuild. So put rarely changing steps (dependency restore) before frequently changing ones (copying source).",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-docker-03",
    "topic": "DevOps",
    "category": "Docker",
    "question": "How do you reduce image size and improve container security?",
    "answer": "Multi-stage builds, slim or Alpine/chiseled base images, no build tools in the final image, `.dockerignore`, non-root user, pinned base image versions (or digests), scanning images in CI (Trivy or Rapid7), no secrets baked into layers (use build secrets or runtime injection), read-only root filesystem where possible, and dropping extra Linux capabilities. Also: `CMD` provides default arguments that are easy to override, `ENTRYPOINT` defines the main executable; prefer `COPY` over `ADD`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-ci-cd-1d1bwvy",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "What is CI/CD?",
    "answer": "**CI (Continuous Integration)** automatically runs linting, type checking, unit/integration tests, and security scans on every pull request so main stays deployable. **CD (Continuous Delivery/Deployment)** builds immutable versioned images, promotes the exact tested artifact through dev/staging/production with automated health gates, and supports safe rollouts (rolling, canary) plus fast rollbacks.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-ci-cd-b73lb2",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "What does a typical pipeline include?",
    "answer": "A solid pipeline runs PR checks first—dependency cache, lint, typecheck, unit/integration tests, secret & SAST/dependency scans—failing fast in minutes. On merge to `main`, it builds and scans a Docker image tagged by commit SHA, pushes to a registry, runs DB migrations/expand steps safely, deploys via Helm/GitOps with smoke tests, and alerts or rolls back on errors.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-ci-cd-o716n0",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "What is a deployment pipeline health check?",
    "answer": "A deployment pipeline health check runs right after a rollout to verify the new version actually works before declaring success or shifting 100% traffic: Kubernetes readiness probes passing, automated HTTP smoke tests on critical endpoints, and watching error rate (`5xx`) and p95 latency vs baseline. If checks fail, the pipeline halts promotion and triggers an automatic rollback.",
    "difficulty": "Medium",
    "tags": [
      "CI/CD"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-ci-cd-1uxiwtp",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "Blue-green vs canary deployments?",
    "answer": "Blue-green: two full environments; switch traffic at once — fast rollback, needs double capacity. Canary: gradually shift a small % of traffic to the new version — safer validation, more complex routing/metrics. Both reduce release risk vs big-bang deploys.",
    "difficulty": "Medium",
    "tags": [
      "CI/CD"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-ci-cd-1g26kqs",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "What is infrastructure as code?",
    "answer": "Infrastructure as Code (IaC) defines servers, VPCs, AKS/EKS clusters, managed databases, and IAM permissions in version-controlled declarative files (Terraform, Bicep, Pulumi) rather than manual cloud-console clicks. That gives us peer-reviewed `plan` diffs before applying, reproducible staging/prod parity, drift detection, and clean auditability.",
    "difficulty": "Easy",
    "tags": [
      "DevOps"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-ci-cd-01",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "Design a CI/CD pipeline for a .NET app deployed to Kubernetes with Helm.",
    "answer": "Stages, in order: restore and build; unit tests with coverage; static analysis (SonarQube) with a quality gate that fails the build; build the Docker image tagged with the build ID or commit SHA (never only `latest`); scan the image; push to the registry; deploy to dev automatically with `helm upgrade --install --atomic`; run smoke tests; promote to staging, then production behind an approval, deploying the **same image** each time (build once, deploy many). Keep the pipeline in the repository as YAML, with secrets in variable groups or Key Vault, and notify the team on failure.\n\n```yaml\n# azure-pipelines.yml (task versions may differ in your organisation)\ntrigger: { branches: { include: [main] } }\npool: { name: onprem-agents }\nstages:\n- stage: Build\n  jobs:\n  - job: build_test\n    steps:\n    - task: SonarQubePrepare@6\n      inputs: { SonarQube: sonar-conn, scannerMode: dotnet, projectKey: orders-api }\n    - script: dotnet build -c Release\n    - script: dotnet test -c Release --no-build --collect:'XPlat Code Coverage'\n    - task: SonarQubeAnalyze@6\n    - task: SonarQubePublish@6\n    - script: docker build -t $(registry)/orders-api:$(Build.BuildId) .\n    - script: docker push $(registry)/orders-api:$(Build.BuildId)\n- stage: DeployDev\n  dependsOn: Build\n  jobs:\n  - deployment: dev\n    environment: dev\n    strategy:\n      runOnce:\n        deploy:\n          steps:\n          - script: helm upgrade --install orders-api ./chart -n dev -f values-dev.yaml --set image.tag=$(Build.BuildId) --atomic --wait\n```",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-ci-cd-02",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "Key Azure DevOps concepts?",
    "answer": "**Pipelines** are YAML (preferred, versioned with the code) or classic (UI). Structure: stages contain jobs, jobs contain steps (tasks or scripts). **Agents** run jobs: Microsoft-hosted, or **self-hosted** (likely here, since the infrastructure is mostly on-premises, and needed to reach internal clusters). **Service connections** hold credentials to external systems (Kubernetes, registry, SonarQube, Azure). **Variable groups** and Key Vault integration hold configuration and secrets. **Environments** with approvals and checks gate deployments. **Templates** let teams reuse pipeline logic, which is how you standardise across many teams. Azure Repos or GitHub can be the source. Branch policies and required reviews protect `main`.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-ci-cd-03",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "GitHub Actions: how does it work?",
    "answer": "A workflow is a YAML file in `.github/workflows`, triggered by events (push, pull request, schedule, manual). It has jobs made of steps, running on GitHub-hosted or self-hosted runners. Secrets are stored per repository, environment or organisation; **environments** add required approvals. **Reusable workflows** and composite actions remove duplication.\n\n```yaml\nname: ci\non: { push: { branches: [main] }, pull_request: {} }\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-dotnet@v4\n        with: { dotnet-version: 8.0.x }\n      - uses: actions/cache@v4\n        with:\n          path: ~/.nuget/packages\n          key: nuget-${{ hashFiles('**/*.csproj') }}\n      - run: dotnet test -c Release\n```",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-ci-cd-04",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "A pipeline takes 40 minutes. How do you speed it up?",
    "answer": "Measure first: look at the time per stage and step. Then, in order of usual payoff: cache dependencies (NuGet, npm) and Docker layers; run independent jobs in parallel (tests, lint, scans); split a long test suite across parallel jobs; use path filters so docs-only changes do not trigger a full build; do a shallow clone; use faster or better-sized agents; run slow tests (end-to-end, full security scans) on merge or nightly instead of on every commit; and remove steps nobody uses. Report before and after times so the improvement is visible.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-ci-cd-05",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "How do you do releases and rollbacks safely?",
    "answer": "Build once, version the artifact immutably (image tag by commit SHA), promote the same artifact through environments, and use approvals before production. Deploy with a rolling strategy and readiness probes, run smoke tests after deploy, and keep rollback one command away (`helm rollback` or re-deploying the previous tag). For higher confidence, use canary releases and feature flags. Database changes should be backward compatible so an application rollback does not break against the new schema. A GitOps tool (Argo CD or Flux) adds a Git-based audit trail: the Git repository is the desired state, and the tool keeps the cluster matching it.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-ci-cd-06",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "A pipeline that worked yesterday now fails. How do you troubleshoot?",
    "answer": "Read the first error in the log, not the last. Then ask what changed: code, pipeline YAML, agent image or tool version, a base image tag, an expired secret or service connection token, a full disk on the agent, or an outage of an external dependency (registry, package feed). Re-run to check for flakiness. Compare with the last green run (diff the commits and the tool versions). Run the failing step locally or on the agent. Fix the root cause, then prevent a repeat: pin versions, add an alert on token expiry, and clean agent disks on a schedule.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-ci-cd-84f195d",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "What is rolling update?",
    "answer": "A rolling update gradually replaces old Pod instances with new ones in controlled batches (`maxUnavailable: 0`, `maxSurge: 1` for zero downtime), waiting for each new Pod's readiness probe to pass before draining old connections. Paired with graceful `SIGTERM` handling and backward-compatible DB migrations, users experience zero interruption.",
    "difficulty": "Medium",
    "tags": [
      "DevOps"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "prep-cicd-react-nestjs-aks-pipeline",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "Describe a CI/CD pipeline for React and NestJS microservices running on Kubernetes.",
    "answer": "On every pull request, the pipeline installs dependencies with a cache, runs the linter, the type check, unit tests with coverage on new code, integration tests, dependency and secret scans, and a build. On merge to the main branch, it builds a Docker image for each changed service, tags it with the commit SHA, scans it, pushes it to Azure Container Registry, and deploys automatically to a development environment with Helm, followed by smoke tests. The same image is promoted to staging and then to production behind an approval, with a rolling or canary release and automatic rollback if health checks fail. Secrets come from Key Vault, and the team is notified when a stage fails.",
    "difficulty": "Medium",
    "tags": [
      "CI/CD",
      "React",
      "NestJS",
      "AKS",
      "Helm"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-test-microservices-strategy",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "What is your testing strategy for a microservices platform?",
    "answer": "I follow the test pyramid. There are many fast unit tests for business logic, integration tests for each service against real dependencies such as PostgreSQL in Docker or Testcontainers, contract tests between services, for example with Pact or protobuf compatibility checks, so that one team cannot silently break another, and a small number of end-to-end tests for critical journeys. I add load tests with a tool such as k6 for key endpoints, and security tests in the pipeline. Tests must be fast and reliable, flaky tests are fixed or quarantined, and coverage is judged on risky behaviour, not on the percentage alone.",
    "difficulty": "Medium",
    "tags": [
      "Testing Strategy",
      "Contract Testing",
      "Testcontainers",
      "k6"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-k8s-zero-downtime-rollback",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "How do you achieve zero-downtime deployments and quick rollbacks?",
    "answer": "I use rolling updates with `maxUnavailable` set to zero, readiness probes so that traffic reaches only ready pods, graceful shutdown in the application so that in-flight requests finish, a short `preStop` delay so that the load balancer removes the pod first, and at least two replicas with a PodDisruptionBudget. Database changes follow the expand and contract approach so that the old and new versions work with the same schema. For risky changes I use canary or blue-green releases and feature flags, and a rollback is one command, such as `kubectl rollout undo` or `helm rollback`.",
    "difficulty": "Medium",
    "tags": [
      "Zero-Downtime",
      "Rolling Update",
      "preStop",
      "Rollback"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-cicd-branching-release-strategy",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "What branching and release strategy do you prefer?",
    "answer": "I prefer trunk-based development with short-lived branches, small pull requests, and feature flags to merge unfinished work safely, because long-lived branches create painful merges and delay feedback. Each merge to the main branch is deployable, releases are versioned and tagged, and a release train or scheduled promotion can coordinate teams in different locations. Hotfixes follow the same pipeline, with a fast path for urgent security fixes.",
    "difficulty": "Medium",
    "tags": [
      "Trunk-Based",
      "Feature Flags",
      "Release Strategy"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-delivery-fast-without-breaking",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "How do you deliver fast without breaking quality?",
    "answer": "Fast delivery comes from small, frequent changes and strong safety nets. That means small pull requests that are reviewed quickly, a pipeline that finishes in about ten minutes, feature flags that let code be released before it is enabled, gradual rollouts such as canary releases, automated rollback, and monitoring that shows within minutes whether a release hurts users. Automated tests and observability are what make speed safe, which is why the job description lists them together.",
    "difficulty": "Medium",
    "tags": [
      "CI/CD",
      "Feature Flags",
      "Canary",
      "DORA"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-bug-missed-by-tests",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "A bug reaches production that the test suite did not catch. What do you do?",
    "answer": "I would mitigate first by rolling back or switching off a feature flag. Then I would reproduce the bug and write a failing test that captures it before fixing it, so that the fix is proven and the bug cannot return. I would also ask why the bug was missed, whether because of a missing level of testing, test data that was too clean, or an environment difference, and close that gap instead of fixing only the single case.",
    "difficulty": "Medium",
    "tags": [
      "Post-Mortem",
      "Regression Test",
      "Feature Flags",
      "Quality"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-188o299",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "What is Nginx used for?",
    "answer": "Nginx is a high-performance web server commonly used as a reverse proxy, load balancer, TLS terminator, and static file server. In modern stacks it sits in front of app servers (Node/Nest, etc.) to handle traffic, SSL, and routing.",
    "difficulty": "Easy",
    "tags": [
      "Nginx",
      "DevOps"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-157pzt6",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "What is a reverse proxy?",
    "answer": "A reverse proxy accepts client requests and forwards them to backend servers, then returns the response. Benefits: hide internal services, terminate TLS, add caching/rate limits, and route by path/host. Nginx is a common reverse proxy.",
    "difficulty": "Easy",
    "tags": [
      "Nginx"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-62epl4",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "How does Nginx load balancing work?",
    "answer": "Nginx distributes requests across upstream servers using methods like round-robin (default), least_conn, or ip_hash. Health checks / max_fails help avoid unhealthy backends. Useful for horizontal scaling of API instances.",
    "difficulty": "Medium",
    "tags": [
      "Nginx"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-1gl78fd",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "Explain upstream in Nginx.",
    "answer": "An `upstream` block in Nginx defines a named group of backend server endpoints—for example `upstream api_pool { server 10.0.1.10:3000; server 10.0.1.11:3000; }`—which `proxy_pass http://api_pool;` targets. It lets Nginx configure load-balancing strategies (`least_conn`, `round_robin`), passive health checks (`max_fails`/`fail_timeout`), and HTTP keep-alive connection pooling to backends.",
    "difficulty": "Easy",
    "tags": [
      "Nginx"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-81h6rv",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "proxy_pass vs rewrite in Nginx?",
    "answer": "proxy_pass forwards the request to another server/upstream. rewrite changes the request URI before further processing. Use rewrite for path transforms; proxy_pass for sending traffic to backends. Path slash rules in proxy_pass matter for URI joining.",
    "difficulty": "Medium",
    "tags": [
      "Nginx"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-1qk6eqy",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "How do you terminate SSL/TLS with Nginx?",
    "answer": "Configure listen 443 ssl with certificate and key, optionally redirect HTTP→HTTPS. Nginx handles TLS; backends can speak plain HTTP on a private network. Keep certs rotated (Let's Encrypt/ACM) and enable modern TLS protocols/ciphers.",
    "difficulty": "Medium",
    "tags": [
      "Nginx",
      "Security"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-la6ze5",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "What are common Nginx performance settings?",
    "answer": "worker_processes (often auto), worker_connections, keepalive to upstreams, sendfile/gzip for static, buffering controls for proxies, and caching where appropriate. Tune based on traffic and measure — don't copy magic numbers blindly.",
    "difficulty": "Medium",
    "tags": [
      "Nginx"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-1bpjajl",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "How do you configure rate limiting in Nginx?",
    "answer": "In Nginx I define `limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;` in the `http` block and attach `limit_req zone=api burst=20 nodelay;` inside target `location` blocks, plus `limit_req_status 429;` so clients get proper rate-limit status codes. It provides a fast C-level shield at the edge before requests ever hit Node.js event loops.",
    "difficulty": "Medium",
    "tags": [
      "Nginx"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-zpiaai",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "Nginx vs Apache?",
    "answer": "Nginx uses an event-driven model and excels at concurrent connections, reverse proxying, and static serving with lower memory. Apache is process/thread oriented and historically stronger for .htaccess/module ecosystems. Many modern APIs prefer Nginx (or cloud LB + Ingress) at the edge.",
    "difficulty": "Medium",
    "tags": [
      "Nginx"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-nginx-x264p",
    "topic": "DevOps",
    "category": "Nginx",
    "question": "How does Nginx relate to Kubernetes Ingress?",
    "answer": "Ingress Controllers (often Nginx Ingress) implement Kubernetes Ingress rules using Nginx under the hood: host/path routing, TLS, and load balancing to Services. You configure Ingress YAML; the controller renders Nginx config.",
    "difficulty": "Medium",
    "tags": [
      "Nginx",
      "Kubernetes"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-twt4od",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "What is an ETL pipeline?",
    "answer": "An ETL (Extract, Transform, Load) pipeline ingests raw data from operational sources (databases, SaaS APIs like ServiceNow, event streams), validates/cleanses and reshapes it (deduplication, joins, aggregations), and loads it into a target analytics store or search index. In production, pipelines need idempotent writes, incremental watermarks/checkpoints, dead-letter handling, and freshness monitoring.",
    "difficulty": "Easy",
    "tags": [
      "ETL",
      "DevOps"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-1r0oz60",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "ETL vs ELT?",
    "answer": "ETL transforms before loading (classic warehouses). ELT loads raw data first, then transforms inside the warehouse (modern cloud warehouses like BigQuery/Snowflake). ELT scales compute with the warehouse; ETL gives tighter control before landing data.",
    "difficulty": "Medium",
    "tags": [
      "ETL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-1pf82qu",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "What are the stages of an ETL pipeline?",
    "answer": "An ETL pipeline progresses through four stages: **Extract** (pulling incremental deltas via timestamps or CDC), **Validate & Clean** (schema checks, null/duplicate handling), **Transform** (normalizing fields, enriching, aggregating), and **Load** (idempotent upserts or partition swaps into the target store), wrapped in orchestration, alerting, and dead-letter queues for failed records.",
    "difficulty": "Medium",
    "tags": [
      "ETL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-ngwgug",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "Batch ETL vs streaming ETL?",
    "answer": "Batch: scheduled runs (hourly/daily) over windows of data — simpler, higher latency. Streaming: continuous processing (Kafka/Flink/Spark Streaming) for near-real-time. Choose based on freshness needs and operational complexity.",
    "difficulty": "Medium",
    "tags": [
      "ETL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-4eepdb",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "How do you make ETL jobs idempotent?",
    "answer": "Idempotency means re-running a failed or retried ETL job for the same window produces the exact same target state without duplicate rows. I enforce it using deterministic record IDs with `UPSERT`/`ON CONFLICT` merges, atomic partition overwrites by date, persistent watermark checkpoints updated only after load succeeds, and deduplicating source batches.",
    "difficulty": "Hard",
    "tags": [
      "ETL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-15mkbhw",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "What is data pipeline orchestration?",
    "answer": "Data pipeline orchestration coordinates multi-step workflows (Airflow, Prefect, Dagster, or Step Functions) as Directed Acyclic Graphs (DAGs) rather than brittle independent cron scripts. The orchestrator manages task dependencies, backfills, exponential retries, concurrency limits, SLA alerts, and run logs so failures pause downstream steps cleanly instead of publishing partial data.",
    "difficulty": "Easy",
    "tags": [
      "ETL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-4gteu9",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "How do you handle schema changes in ETL?",
    "answer": "Version schemas, use additive changes when possible, validate contracts at extract time, and fail fast on breaking changes. For lakes/warehouses, prefer schema evolution strategies and clear ownership of producer/consumer contracts.",
    "difficulty": "Medium",
    "tags": [
      "ETL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-n5x3hi",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "What monitoring do ETL pipelines need?",
    "answer": "Beyond simple pass/fail status, I monitor four signals on ETL pipelines: **data freshness** (time since last successful sync vs SLA), **volume anomalies** (sudden 0-row or 10× drops/spikes), **execution duration** (catching degrading source APIs early), and **dead-letter/error counts** with structured trace IDs so bad rows don't silently fail or corrupt dashboards.",
    "difficulty": "Medium",
    "tags": [
      "ETL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-etl-pipelines-j1rpap",
    "topic": "DevOps",
    "category": "ETL Pipelines",
    "question": "Where have you used ETL in backend/AI systems?",
    "answer": "Two examples. In the ServiceNow RAG service: extract kb_knowledge articles and attachments through the ServiceNow Table API, transform them into cleaned chunks with ELSER sparse vectors, and load them into Elasticsearch, with failed articles tracked and reprocessed. Re-ingest overwrites by doc_id, so it is idempotent. In Tensai V3, dashboards read daily snapshots that Tensai V2 pipelines write to Elasticsearch, for example incident daily trends refreshed on a tenant-timezone schedule, instead of querying ServiceNow live. Emphasize reliability, idempotency, and observability.",
    "difficulty": "Medium",
    "tags": [
      "ETL",
      "AI"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "devops-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-observability-01",
    "topic": "DevOps",
    "category": "Observability",
    "question": "What is observability, and how is it different from monitoring?",
    "answer": "Monitoring tells you that something is wrong using known signals and alerts. Observability lets you ask new questions about why it is wrong by exploring logs, metrics and traces, including for failures you did not predict. The three signals: **metrics** (numbers over time, cheap, good for alerting), **logs** (detailed events), **traces** (the path of one request across services, showing where time is spent).",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-observability-02",
    "topic": "DevOps",
    "category": "Observability",
    "question": "What is OpenTelemetry?",
    "answer": "OpenTelemetry (OTel) is a vendor-neutral, open-source standard for generating and exporting telemetry: APIs and SDKs for instrumenting code, the OTLP protocol, and the **Collector**. Applications send traces, metrics and logs to a Collector, which has **receivers** (take data in, such as OTLP), **processors** (batch, filter, add attributes, sample) and **exporters** (send to a backend such as ClickStack, Prometheus or Grafana Tempo). Because the format is standard, you can change backend without changing application code. For .NET there is an SDK with auto-instrumentation for ASP.NET Core, HTTP clients and SQL clients. Trace context travels between services in the W3C `traceparent` header, which is how one request is stitched into a single trace.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-observability-03",
    "topic": "DevOps",
    "category": "Observability",
    "question": "What is ClickStack?",
    "answer": "As far as I know, ClickStack is ClickHouse’s open-source observability stack, announced in 2025. It has three parts: an OpenTelemetry Collector with a preconfigured schema, ClickHouse as the storage and query engine, and the HyperDX UI for searching logs, traces and metrics, dashboards and alerts. The idea is to keep logs, metrics, traces and session data in one columnar database so you can run fast queries over high-cardinality data at lower cost than many commercial tools. In practice: applications send OTLP to the Collector, the Collector writes to ClickHouse, and engineers explore data in the UI or Grafana. If you have not used it, say: “I haven’t run ClickStack, but I understand the OpenTelemetry-to-ClickHouse model and would start with the Collector configuration and retention settings.”",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-observability-04",
    "topic": "DevOps",
    "category": "Observability",
    "question": "How do you use Grafana and Prometheus?",
    "answer": "Grafana visualises data from many sources (Prometheus, Loki, Tempo, ClickHouse, SQL databases) in dashboards and manages alert rules. Prometheus scrapes metrics and stores time series; metric types are counter (only increases, use `rate()`), gauge (goes up and down), and histogram (for latency percentiles). Example error rate query:\n\n```\nsum(rate(http_server_request_duration_seconds_count{http_response_status_code=~'5..'}[5m]))\n/\nsum(rate(http_server_request_duration_seconds_count[5m]))\n```\n\nUseful dashboard frameworks: the **golden signals** (latency, traffic, errors, saturation), **RED** for services (rate, errors, duration) and **USE** for resources (utilisation, saturation, errors).",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-observability-05",
    "topic": "DevOps",
    "category": "Observability",
    "question": "What would you monitor for a Kubernetes cluster and an application?",
    "answer": "Cluster: node CPU, memory, disk and NotReady status; pod restarts, OOMKills, pending pods; API server and etcd health; certificate expiry; persistent volume usage. Application: request rate, error rate, latency percentiles (p50, p95, p99), saturation (CPU, memory, thread pool, connection pool), dependency latency (database, downstream calls), queue depth, and business signals such as orders per minute. Add deployment markers on graphs so a regression is easy to link to a release.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-observability-06",
    "topic": "DevOps",
    "category": "Observability",
    "question": "How do you design good alerts?",
    "answer": "Alert on symptoms users feel (error rate, latency, availability against an SLO), not on every cause (CPU at 80 percent). Every alert needs an owner and a runbook with the first checks. Use thresholds over a time window to avoid flapping, route by severity (page only for urgent, ticket or chat for the rest), and review noisy alerts every week, because alert fatigue makes people ignore real incidents.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-arch-microservices-observability",
    "topic": "DevOps",
    "category": "Observability",
    "question": "What does your observability design look like for microservices?",
    "answer": "I use structured JSON logs with a correlation ID, metrics for request rate, errors, latency percentiles and saturation, and distributed tracing with OpenTelemetry, so that one request can be followed through every service. Dashboards show the health of each service and of the user journeys, and alerts fire on symptoms, such as error rate and latency compared with a service level objective, each with a runbook. Deployments are marked on the graphs, so a regression is easy to connect to a release.",
    "difficulty": "Medium",
    "tags": [
      "OpenTelemetry",
      "Structured Logging",
      "SLO",
      "Microservices"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-trace-request-five-services",
    "topic": "DevOps",
    "category": "Observability",
    "question": "One user request passes through five services and is slow or failing. How do you trace it?",
    "answer": "I would generate a correlation ID at the edge, pass it on in every call using the W3C `traceparent` header, and include it in every log line in structured JSON. I would use distributed tracing with OpenTelemetry auto-instrumentation, so that each service adds spans, and then view the full trace in Jaeger, Tempo or Grafana to find the slow or failing span. To control cost, I would sample sensibly and keep all errors and slow traces.",
    "difficulty": "Medium",
    "tags": [
      "Distributed Tracing",
      "Correlation ID",
      "OpenTelemetry"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-devsecops-01",
    "topic": "DevOps",
    "category": "DevSecOps",
    "question": "How do you integrate SonarQube into a pipeline?",
    "answer": "SonarQube performs static analysis: bugs, code smells, security vulnerabilities and security hotspots, duplication and test coverage. In Azure DevOps the sequence is Prepare (configure the analysis), build and test (with coverage reports), Analyze, then Publish, and a **quality gate** decides pass or fail. Typical gate conditions apply to **new code** (the clean-as-you-code approach): no new bugs or vulnerabilities, coverage above a threshold (for example 80 percent), duplication below a limit. Make the pipeline fail when the gate fails, and use pull request decoration so developers see issues in the review. Do not enforce the gate on legacy debt at the start, or teams will resist; gate the new code and reduce old debt gradually.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-devsecops-02",
    "topic": "DevOps",
    "category": "DevSecOps",
    "question": "What is Rapid7 and how does it fit into DevSecOps?",
    "answer": "Rapid7 provides security products including vulnerability management (InsightVM, which scans hosts, servers and container images for known vulnerabilities) and application security testing (InsightAppSec, dynamic scanning of running web apps). In a delivery process this means: scan images and hosts regularly, prioritise findings by severity and exploitability, assign fixes with deadlines by severity, and re-scan to confirm. The usual fix for image findings is updating the base image or a package. If you have not used it, say so, then explain that the practice is the same as with other scanners: automated scan, triage, fix, verify, with the results visible to developers.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-devsecops-03",
    "topic": "DevOps",
    "category": "DevSecOps",
    "question": "What does “shift-left security” involve in CI/CD?",
    "answer": "Catching problems earlier, when they are cheaper to fix. Layers: secret scanning (stop keys being committed), SAST (SonarQube) on every pull request, dependency scanning (for .NET, `dotnet list package --vulnerable`), container image scanning, infrastructure-as-code checks, then DAST against a test environment before release. Plus least-privilege pipeline credentials, signed and immutable images, non-root containers, network policies, and secrets from Key Vault instead of variables in plain text.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-devsecops-04",
    "topic": "DevOps",
    "category": "DevSecOps",
    "question": "A scan reports a critical vulnerability in your base image. What do you do?",
    "answer": "Confirm it is real and reachable (check the CVE, whether a fixed version exists and whether the vulnerable component is used). Update the base image tag or the affected package, rebuild, re-scan and redeploy through the normal pipeline. If there is no fix yet, record a time-boxed exception with mitigations (network restrictions, WAF rule). Then reduce repeat work: use slim or chiseled images, rebuild images on a schedule so patches arrive automatically, and set the pipeline to fail on new critical findings.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-azure-k8s-secrets",
    "topic": "DevOps",
    "category": "DevSecOps",
    "question": "How do you manage secrets on Azure and Kubernetes?",
    "answer": "Secrets live in Azure Key Vault and not in code, images or plain environment files. Workloads reach Key Vault with managed identities or workload identity, so there are no stored credentials, and secrets are delivered to pods through the Secrets Store CSI driver or External Secrets. Kubernetes Secrets are encrypted at rest and protected by RBAC, access follows least privilege, secrets are rotated regularly, and the pipeline scans for accidentally committed secrets.",
    "difficulty": "Medium",
    "tags": [
      "Azure Key Vault",
      "Kubernetes Secrets",
      "Workload Identity",
      "CSI"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-sdlc-pipeline",
    "topic": "DevOps",
    "category": "DevSecOps",
    "question": "What does a secure development lifecycle look like in the pipeline?",
    "answer": "It starts with threat modelling for new features, using a method such as STRIDE. In the pipeline, every pull request runs secret scanning, static analysis such as SonarQube or CodeQL, and dependency scanning, and the build produces a container image that is scanned for vulnerabilities and, ideally, signed, with a software bill of materials. Dynamic testing runs against a test environment before release, findings are triaged by severity with deadlines, and dependencies and base images are updated regularly.",
    "difficulty": "Medium",
    "tags": [
      "SDLC",
      "STRIDE",
      "SAST",
      "SBOM",
      "Container Scanning"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-cloud-iam-least-privilege",
    "topic": "DevOps",
    "category": "DevSecOps",
    "question": "How do you use IAM safely?",
    "answer": "IAM users are for people and carry long-lived credentials, while roles are for workloads: an ECS task or EC2 instance assumes a role and receives temporary credentials, so no access keys live in code or images. Policies should follow least privilege, granting only the actions and resources that a service needs, with separate roles for each service and environment. CI pipelines should use short-lived credentials by assuming a role through OpenID Connect from GitHub Actions instead of storing access keys.",
    "difficulty": "Medium",
    "tags": [
      "AWS IAM",
      "IRSA",
      "OIDC",
      "Least Privilege"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-databases-and-cloud-01",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "How do you handle database changes in a pipeline?",
    "answer": "Keep schema changes as versioned migrations in source control (EF Core migrations, Flyway or Liquibase), applied by the pipeline or a Kubernetes Job before the new application version starts. Make changes backward compatible (add a column, backfill, switch the code, remove the old column later) so rollbacks stay safe. Test migrations on a copy of production data and take a backup first.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-databases-and-cloud-02",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "SQL Server vs PostgreSQL, and how do you troubleshoot a slow query in each?",
    "answer": "Both are relational databases with ACID transactions. SQL Server is a Microsoft product with T-SQL, tight .NET and Azure integration, and tools like Query Store and SQL Server Agent. PostgreSQL is open source with rich indexing and extensions. To troubleshoot a slow query in either: get the execution plan (`EXPLAIN (ANALYZE, BUFFERS)` in PostgreSQL; the actual execution plan or Query Store in SQL Server), look for full table scans, missing indexes, bad row estimates (stale statistics) and blocking, then fix with an index, a query rewrite or an updated statistic.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-databases-and-cloud-03",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "Should databases run in Kubernetes?",
    "answer": "It is possible with StatefulSets and an operator (for PostgreSQL, CloudNativePG or Zalando), but you take on storage performance, backups, failover and upgrades. For critical data, many teams prefer a managed service or a dedicated server and run stateless applications in the cluster. If the database does run in Kubernetes, require fast storage, tested backup and restore, and resource guarantees.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-databases-and-cloud-04",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "How would you describe your Azure and cloud exposure, and on-premises vs cloud trade-offs?",
    "answer": "Be honest about your level, then show you know the map: AKS (managed Kubernetes), ACR (container registry), Key Vault (secrets and certificates), Azure Monitor and Log Analytics, VNets and NSGs, Azure SQL, and managed identities instead of stored passwords. On-premises gives control, predictable cost and data locality, but you own hardware, patching, capacity and storage. Cloud gives elasticity and managed services but needs cost control and network design. In a hybrid setup like this one, self-hosted agents inside the network deploy to on-premises clusters while Azure services such as Key Vault and ACR are reached securely.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-cloud-azure-services-platform",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "Which Azure services would you use for this platform?",
    "answer": "I would run the services on Azure Kubernetes Service with images in Azure Container Registry, store secrets in Key Vault with managed identities, use Azure Database for PostgreSQL flexible server for relational data, Azure Cache for Redis for caching, and Event Hubs, which has a Kafka-compatible endpoint, or a managed Kafka service for streaming. Azure API Management or Front Door can sit at the edge, Microsoft Entra ID handles identity, and Azure Monitor with Application Insights and OpenTelemetry provides logs, metrics and traces. Be honest about which of these you have used, and say that the concepts transfer from other clouds.",
    "difficulty": "Medium",
    "tags": [
      "Azure",
      "AKS",
      "Key Vault",
      "Event Hubs",
      "Azure PostgreSQL"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-cloud-aws-services-nodejs-react",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "Which AWS services would you use for a Node.js and React system?",
    "answer": "I would host the React build in S3 behind CloudFront, run the APIs as containers on ECS Fargate or EKS behind an Application Load Balancer, and store relational data in RDS for PostgreSQL with Multi-AZ failover. Document data can go in DynamoDB or DocumentDB, caching in ElastiCache for Redis, messaging in SQS and SNS, secrets in Secrets Manager, logs and metrics in CloudWatch, and access control through IAM roles. The infrastructure should be defined as code with Terraform or CloudFormation.",
    "difficulty": "Medium",
    "tags": [
      "AWS",
      "ECS",
      "RDS",
      "S3",
      "CloudFront"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-cloud-ecs-eks-lambda",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "ECS, EKS or Lambda?",
    "answer": "ECS with Fargate is the simplest way to run containers without managing servers. EKS gives full Kubernetes with its portability and ecosystem but needs more operational skill. Lambda suits short, event-driven tasks and spiky traffic, but it has limits on run time, cold starts, and awkward handling of long-lived connections and database pooling. For a small team, ECS Fargate is often the pragmatic choice, and EKS makes sense when the organisation already runs Kubernetes.",
    "difficulty": "Medium",
    "tags": [
      "AWS",
      "ECS",
      "EKS",
      "Lambda"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-deploy-react-node-ha-cloud",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "Deploy a React and Node.js application on the cloud so it stays highly available.",
    "answer": "For the frontend, I would put the static files on object storage with a CDN, for example S3 with CloudFront or Azure Static Web Apps. The API would run as containers on a managed orchestrator such as ECS, EKS, AKS or Cloud Run, with at least two instances in different availability zones behind a load balancer. The database would be a managed service with failover across zones and automated backups, Redis would be managed too, and secrets would live in a secrets manager. I would add autoscaling based on CPU or request count, define the infrastructure as code with Terraform, and set up logs, metrics and alerts. I would be honest about which cloud provider I have actually used, because the architecture is the same on AWS, Azure and GCP.",
    "difficulty": "Medium",
    "tags": [
      "High Availability",
      "Cloud",
      "CDN",
      "Auto Scaling"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-what-is-redis-58kete",
    "topic": "DevOps",
    "category": "Databases and Cloud",
    "question": "What is Redis?",
    "answer": "Redis is an in-memory key-value data store used for low-latency caching, rate limiting, session storage, pub/sub messaging, and distributed locks.",
    "difficulty": "Easy",
    "aliases": [
      "Explain Redis"
    ],
    "tags": [
      "Redis",
      "Caching",
      "DevOps"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "devops-int-troubleshooting-01",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "A pod is in CrashLoopBackOff.",
    "answer": "The container starts and keeps exiting. Run `kubectl get pod`, then `kubectl describe pod` (events, exit code, last state) and `kubectl logs pod --previous` to see the crash output. Common causes: application exception on startup, a wrong or missing environment variable or Secret, cannot reach the database, a failing liveness probe killing a slow app, or OOMKilled (exit code 137). Fix the cause; if a recent release caused it, roll back first with `kubectl rollout undo`.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-troubleshooting-02",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "A pod is in ImagePullBackOff or Pending.",
    "answer": "**ImagePullBackOff:** wrong image name or tag, the tag does not exist, or missing registry credentials (`imagePullSecrets`). Check the event text in `kubectl describe pod`. **Pending:** the scheduler cannot place it. `describe` shows why: insufficient CPU or memory (requests too high or cluster full), node selectors or taints, or an unbound PersistentVolumeClaim. Fix the requests, add capacity or fix the storage class.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-troubleshooting-03",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "Users get 502 or 503 right after a deployment.",
    "answer": "Check whether pods are Ready (`kubectl get pods`, `kubectl get endpoints orders-api`). If endpoints are empty, the Service selector may not match the pod labels or readiness is failing. Check the ingress controller logs and the Ingress rule (host, path, backend service and port). Check whether the new version responds on the expected port. Compare `maxUnavailable` and readiness settings to see if old pods were removed before new ones were ready. Mitigate by rolling back, then fix the readiness configuration.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-troubleshooting-04",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "A node is NotReady.",
    "answer": "`kubectl describe node` shows the conditions (memory pressure, disk pressure, network). On the node, check the kubelet and container runtime (`systemctl status kubelet`, `journalctl -u kubelet`), disk space and network connectivity to the API server. Cordon and drain the node (`kubectl drain`) so workloads move elsewhere, repair or replace it, then uncordon. Make sure workloads have multiple replicas spread across nodes so one node failure is invisible to users.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-troubleshooting-05",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "A container keeps getting OOMKilled.",
    "answer": "`kubectl describe pod` shows `OOMKilled` and exit code 137. Compare real usage in Grafana with the memory limit. If the limit is too low for normal use, raise it. If memory grows steadily, it is likely a leak: ask the developers to profile (heap dumps) and, as a stopgap, restart on schedule. For .NET, check the GC settings and that the runtime respects the container limit.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-troubleshooting-06",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "A deployment is stuck in Progressing.",
    "answer": "`kubectl rollout status` and `kubectl describe deployment` show whether new pods are failing readiness, cannot be scheduled, or cannot pull the image. A Deployment gives up after `progressDeadlineSeconds` (600 seconds by default) and marks the rollout failed. Fix the underlying pod problem or roll back.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-troubleshooting-07",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "An application is slow in production. Where do you look?",
    "answer": "Start from the dashboards: when did latency rise, and did a deployment or traffic spike coincide? Use traces to find the slow span: the application, a database query or a downstream call. Check saturation: pod CPU throttling, memory, connection pool exhaustion, node pressure. Check the database (slow queries, locks) and the ingress layer (timeouts, request queueing). Mitigate with scale-out or a rollback, then fix the root cause with the developers.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-troubleshooting-08",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "Which kubectl and Helm commands do you use to troubleshoot?",
    "answer": "```\nkubectl get pods -n dev -o wide\nkubectl describe pod <pod> -n dev\nkubectl logs <pod> -n dev --previous\nkubectl get events -n dev --sort-by=.lastTimestamp\nkubectl top pods -n dev\nkubectl exec -it <pod> -n dev -- sh\nkubectl port-forward svc/orders-api 8080:80 -n dev\nkubectl rollout status|history|undo deployment/orders-api -n dev\nkubectl get endpoints orders-api -n dev\nkubectl auth can-i <verb> <resource> -n dev\nhelm list -A | helm history <rel> | helm rollback <rel> <rev>\n```",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-504-gateway-timeout-2pct",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "About 2% of requests fail with 504 Gateway Timeout. How do you troubleshoot?",
    "answer": "A 504 means that the gateway timed out while waiting for the upstream service. I would first narrow the scope by checking which endpoints and times are affected and whether a single pod or node is responsible. Then I would look at latency percentiles and saturation, such as CPU, thread pool and database connections, and use traces to find the slow span. I would compare the timeouts across the load balancer, the application, the database and the downstream calls, because a call that is slower than the gateway limit produces a 504. I would also check for keep-alive mismatches: if the load balancer's idle timeout is shorter than the server's keep-alive timeout, requests hit closed connections, so in Node I would set `server.keepAliveTimeout` above the balancer's idle timeout, for example 65 seconds for a 60-second balancer.",
    "difficulty": "Hard",
    "tags": [
      "504 Gateway Timeout",
      "Nginx",
      "Connection Pool",
      "Tracing"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-works-locally-fails-in-pod",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "An API call works from my laptop but fails from the server or pod. How do you troubleshoot at the network level?",
    "answer": "I would work through the network layer by layer. I would start with DNS, using `nslookup` or `dig`, and inside Kubernetes I would also check CoreDNS. Then I would test connectivity with `nc -zv` or `curl -v`, which shows whether it stops at DNS, connecting, TLS or HTTP, and I would check the certificate chain, expiry and hostname with `openssl s_client`. If that is fine, I would look at the path and the rules with `traceroute` or `mtr`, and review security groups, firewalls, proxies and Kubernetes NetworkPolicies. As a last step, I would capture packets with `tcpdump`, which shows unanswered connection attempts when traffic is blocked, and resets or retransmissions when packets are lost. Inside a pod, I would use `kubectl exec` to run these checks, and `kubectl get endpoints` to confirm that the Service has endpoints.",
    "difficulty": "Hard",
    "tags": [
      "Kubernetes Networking",
      "DNS",
      "NetworkPolicy",
      "mTLS",
      "curl"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-tests-pass-ci-prod-breaks",
    "topic": "DevOps",
    "category": "Troubleshooting",
    "question": "Tests pass in CI but the release breaks in production. Why does that happen and how do you fix it?",
    "answer": "I would look for differences between the environments, such as configuration and environment variables, data volume, the behaviour of third-party services, database migrations or permissions. I would reduce those differences by keeping a staging environment that mirrors production, deploying the same image everywhere, validating configuration at startup, running smoke tests after each deployment, using feature flags for risky changes, and rolling out gradually with a canary release. I would roll back first and then reproduce the difference.",
    "difficulty": "Medium",
    "tags": [
      "CI/CD",
      "Environment Drift",
      "Smoke Tests",
      "Canary"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-collaboration-01",
    "topic": "DevOps",
    "category": "Collaboration",
    "question": "How would you coach developers on DevOps practices?",
    "answer": "Make the right way the easy way: provide pipeline and Helm chart templates (a “golden path”) so a new service gets build, test, scan and deploy by default. Document it briefly with examples, run short sessions and office hours, and review pipeline changes as a pairing exercise instead of a gatekeeping step. Share dashboards so developers can see their own service’s health. Teach by solving real problems together: when a build breaks, show how to read the log and find the cause so the next one is self-service.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-collaboration-02",
    "topic": "DevOps",
    "category": "Collaboration",
    "question": "How do you handle a production incident?",
    "answer": "Declare it and name one person to lead; assess impact; mitigate first (roll back, scale, disable a feature flag), communicate status at regular intervals, and keep a timeline. After recovery, hold a blameless post-mortem: what happened, why detection or prevention failed, and concrete follow-up actions with owners. The goal is a system that is safer next time, not finding someone to blame.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-collaboration-03",
    "topic": "DevOps",
    "category": "Collaboration",
    "question": "A developer is blocked by a failing pipeline and needs a fix urgently while you are working on something else. What do you do?",
    "answer": "Unblocking a team usually has the highest value, so I would look at it quickly, give an estimate, and tell the other stakeholder about the delay. If it is a quick fix, do it and explain the cause; if it is bigger, offer a workaround so the developer can proceed, and schedule the proper fix.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "devops-int-collaboration-04",
    "topic": "DevOps",
    "category": "Collaboration",
    "question": "Tell me about a time you improved a process or fixed a hard technical problem.",
    "answer": "Use your strongest real example with the structure situation, action, result. A good fit here is the ServiceNow call optimisation in Tensai: explain the problem (too many API calls), the changes you made, and how you measured the result (calls per run before and after). Pick only what you can explain in detail.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "DevOps Engineer Interview Prep doc (internal role, prepared 3 Dec 2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-comms-outage-stakeholder",
    "topic": "DevOps",
    "category": "Collaboration",
    "question": "Explain a production outage to a non-technical stakeholder.",
    "answer": "I would use plain language and keep a fixed order. First I would say what users experienced, then the impact in terms of how many people were affected and for how long, then the cause in one sentence without jargon, then what was done to restore service, and finally what will prevent it from happening again, with a date. I would avoid blaming people and avoid internal detail that the stakeholder cannot act on.",
    "difficulty": "Medium",
    "tags": [
      "Incident Management",
      "Stakeholder Communication"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-reg-medical-device-docs",
    "topic": "DevOps",
    "category": "Regulated Compliance",
    "question": "What do you know about regulated documentation for medical device software?",
    "answer": "\"Medical device software is built under a quality management system, typically ISO 13485, and under the software life cycle standard IEC 62304. That standard classifies software as class A, B or C according to safety risk, and it requires planned, documented activities, including requirements, architecture and design, verification and testing, risk management under ISO 14971, configuration management, problem resolution and maintenance. The key idea is evidence and traceability, because every requirement must trace to the design, the code, the tests and the test results. Electronic records and signatures follow rules such as FDA 21 CFR Part 11, which covers audit trails, access control and validation, and third-party libraries are managed as SOUP, which means software of unknown provenance, and this matters for open-source dependencies. I have not worked formally under these standards, but I am comfortable working within a documented process.\"",
    "difficulty": "Medium",
    "tags": [
      "IEC 62304",
      "FDA",
      "DHF",
      "Traceability"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-reg-auditor-requirement-proof",
    "topic": "DevOps",
    "category": "Regulated Compliance",
    "question": "An auditor asks you to prove a requirement was implemented and tested. What does your process provide?",
    "answer": "I would show a traceability chain that links the requirement to the design item, then to the code change as a pull request linked to the ticket, then to the test cases and their recorded results, and finally to the release that contains it. The tools for this are Jira or a similar system for requirements and tickets, Git for history and reviews, automated test reports stored for each build, and a traceability matrix generated from those links. Documents are version-controlled, reviewed and approved before use, and changes go through change control with an audit trail that shows who changed what, when and why.",
    "difficulty": "Medium",
    "tags": [
      "Audit",
      "Traceability Matrix",
      "CI/CD",
      "Compliance"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-reg-adapt-non-regulated-bg",
    "topic": "DevOps",
    "category": "Regulated Compliance",
    "question": "You have not worked on regulated products. How would you adapt?",
    "answer": "\"Several of my normal practices already overlap with this work, such as linking every commit to a ticket, requiring code reviews, running automated tests with reports, writing release notes and recording design decisions. What changes in a regulated setting is the formality: documents are controlled and approved, evidence is kept for every verification step, and changes need an impact assessment. I would learn the company's procedures first, follow them exactly, and ask the quality team when I am unsure, because in this domain the process is part of the product.\"",
    "difficulty": "Easy",
    "tags": [
      "Regulated Software",
      "Compliance",
      "Adaptability"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-reg-agile-plus-regulated-docs",
    "topic": "DevOps",
    "category": "Regulated Compliance",
    "question": "How do agile development and regulated documentation work together?",
    "answer": "I would treat documentation as part of the definition of done, so that each story updates its requirement, design note and test evidence and links back to the ticket. Where the quality system allows it, I would keep documents as code, for example Markdown in Git with reviews, and generate traceability and test reports automatically from the tools. Each release candidate would then get a formal verification and release review, so that sprint speed never skips the required evidence.",
    "difficulty": "Medium",
    "tags": [
      "Agile",
      "IEC 62304",
      "Traceability",
      "Automation"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-reg-change-released-device-sw",
    "topic": "DevOps",
    "category": "Regulated Compliance",
    "question": "You must change code in released medical device software. What do you assess?",
    "answer": "I would do an impact analysis to find which requirements, design items and risks the change touches, and whether it changes the software safety class or creates a new hazard. Then I would update the risk file if needed, update the affected documents, write or update tests, run regression tests on the affected area, record the results, and get the change reviewed and approved under change control before release. A small code change can still require full documentation.",
    "difficulty": "Hard",
    "tags": [
      "Impact Analysis",
      "Risk Assessment",
      "Regression Testing",
      "Compliance"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-design-framework-1g1zg3x",
    "topic": "System Design",
    "category": "Design Framework",
    "question": "How do you start designing a system?",
    "answer": "I follow a structured 4-step flow: first, clarify functional and non-functional requirements (scale, QPS, latency, consistency, tenancy); second, sketch the high-level architecture and core data flow; third, model the database schema and API contracts; and fourth, deep-dive into bottlenecks—caching, queues, partitioning, resilience, and observability—explaining trade-offs at each choice.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-design-framework-1rzzwnc",
    "topic": "System Design",
    "category": "Design Framework",
    "question": "Monolith vs microservices?",
    "answer": "I start with a well-structured modular monolith when a team is small or domain boundaries are still evolving—everything runs in one process with fast local calls, single-DB ACID transactions, and zero network overhead. I split out microservices only where independent scaling, distinct release cadences, fault isolation, or separate team ownership justify the added distributed complexity.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-design-framework-1m9qfi4",
    "topic": "System Design",
    "category": "Design Framework",
    "question": "When should you avoid microservices?",
    "answer": "Avoid microservices for small teams, early-stage products, or tightly coupled CRUD apps where every feature requires changing three services in lockstep (a distributed monolith). Prematurely splitting adds network latency, distributed tracing, saga consistency headaches, and CI/CD overhead—a clean modular monolith with strong module boundaries scales much further than people think.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-9sgbs3",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Why use an API gateway?",
    "answer": "An API Gateway (or Backend-for-Frontend) gives clients a single edge entry point that centralizes cross-cutting concerns—JWT/OIDC verification, rate limiting, SSL termination, request routing, and access logging—so backend microservices don't duplicate auth and throttling logic. Keep business logic out of the gateway itself so it doesn't become a bottleneck or coupling point.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-d1l4ov",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Why use a load balancer?",
    "answer": "A load balancer distributes incoming traffic across multiple stateless backend instances (using round-robin or least-connections) so no single server bottlenecks and capacity scales horizontally. It also runs active health checks to automatically pull crashed or unready pods out of rotation, enabling zero-downtime rolling deployments and TLS termination.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-44799h",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Where would you place caches in a web architecture?",
    "answer": "I cache close to where the read cost is: **browser + CDN** (`Cache-Control`, `ETag`) for static bundles and public GETs; **Redis** in the backend layer for hot DB queries, user sessions, and rate-limit counters; and **DB read replicas** or materialized views for heavy reporting. Every cache layer needs a clear invalidation strategy (TTL + event-based delete) before adding it.",
    "difficulty": "Medium",
    "tags": [
      "Caching"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "http-auth-security-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-1djkp9c",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "What data should not be cached?",
    "answer": "Never cache raw secrets/passwords, live payment or inventory-count truth where stale reads cause overselling, or user-specific private responses in shared CDN/proxy caches (`Vary` / `Cache-Control: private, no-store`). Also skip caching high-cardinality one-off queries with near-zero hit rates—they just evict hot keys and waste Redis memory.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-1m9fn8k",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "When should you use a queue?",
    "answer": "I introduce a message queue (BullMQ/Redis, SQS, RabbitMQ, or Kafka) whenever work doesn't need to finish inside the synchronous HTTP request—like emails, webhooks, PDF/AI processing, or ServiceNow syncs—or to buffer bursty traffic spikes. Queues decouple producers from slow downstream consumers, add automatic retries with dead-letter queues, and smooth load.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-1ida8gr",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Why Microservices?",
    "answer": "Microservices pay off when a platform grows large enough that distinct business domains need independent scaling (e.g., high-volume telemetry ingestion vs low-volume billing), fault isolation, or autonomous team deployments. To succeed, each service must own its private data, communicate over clear contracts (gRPC/REST/events), and have centralized OpenTelemetry observability.",
    "difficulty": "Easy",
    "tags": [
      "Architecture"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-1dr0c8b",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "How do microservices communicate?",
    "answer": "Synchronous: REST/gRPC for request-response. Asynchronous: message queues/events for workflows and fan-out. Prefer async for cross-service side effects; keep sync calls shallow and resilient with timeouts and circuit breakers.",
    "difficulty": "Medium",
    "tags": [
      "Architecture"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-scalability-and-reliability-1z0s6fj",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "What is Event-driven architecture?",
    "answer": "In event-driven architecture, services publish immutable domain events (like `OrderPlaced` or `TelemetryAlert`) to a broker such as Kafka or EventBridge rather than chaining synchronous HTTP calls. Producers stay decoupled from consumers and multiple services can react asynchronously—provided we enforce idempotent consumers, the outbox pattern, and dead-letter handling.",
    "difficulty": "Easy",
    "tags": [
      "Architecture"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-027",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Why does CI Manager write to Elasticsearch one document at a time with immediate refresh instead of bulk, and where do you use scroll?",
    "answer": "For interactive writes, single-document indexing is deliberate. A bulk call can return success even when individual documents fail mapping, unless every item's error is parsed. A single write fails loudly and the UI shows it.\n\nImmediate refresh means the status screen sees the record on its next poll, a few seconds later. The trade-off is throughput, which is fine for operator-driven volumes.\n\nFor reading large historical sets in the scorecard, I used scroll cursors, which page through many results without one huge response.",
    "difficulty": "Hard",
    "tags": [
      "elasticsearch",
      "refresh-true",
      "scroll",
      "ci-manager",
      "Indexing & Pagination Trade-offs"
    ],
    "companies": [],
    "code": "",
    "references": [
      "elk-service/src/app.service.ts",
      "data-integration-service/src/services/scorecardAirflowInsights.service.ts",
      "data-integration-service/src/services/service-management2.service.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-038",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Where do you use parallel execution for performance, and where did the audit find sequential bottlenecks?",
    "answer": "The clearest example is the AIOps location map. It fires five Elasticsearch searches at once and correlates the results in memory, instead of making five round trips. Similar patterns cover the CI Manager wizard metadata and current-month MTTR alongside historical buckets.\n\nThe audit found two real bottlenecks. The availability endpoint awaits two independent queries one after the other, which is an easy parallel fix. On the frontend, some widget calls are deliberately staggered as a trade-off against ServiceNow's concurrency limits, not as an oversight.",
    "difficulty": "Hard",
    "tags": [
      "performance",
      "promise-all",
      "concurrency",
      "bottlenecks",
      "Parallelism vs Throttling Trade-Offs"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/services/aiops-insights.service.part6.ts",
      "data-integration-service/src/services/aiops-insights.service.part1.ts",
      "web/src/views/metaops/utils/transformQuestions.js",
      "data-integration-service/src/utils/snow-duration-agg.util.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-049",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "How would you investigate a sudden spike in Current Month MTTR or in ServiceNow 414 and 429 errors?",
    "answer": "For an MTTR jump, I would first check the weighted aggregation. Confirm zero-duration tickets are still counted and that the time window matches ServiceNow's. Earlier, dropping them inflated MTTR from about 12.2 to 18.6 hours.\n\nFor 414 or 429 spikes, I would check in order: the frontend stagger is still applied; the non-managed group filter is still an exclusion rather than a list of hundreds of IDs; batch size limits are enforced; drilldown links are still shortened; and the circuit breaker and token lock metrics in APM show whether a tenant is being throttled.",
    "difficulty": "Hard",
    "tags": [
      "troubleshooting",
      "mttr",
      "http-414",
      "http-429",
      "servicenow",
      "ITSM Metrics & Rate Limiting"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/utils/snow-duration-agg.util.ts",
      "data-integration-service/src/utils/service-now-url.util.ts",
      "web/src/views/dashboards/delivery_health/hooks/useDeliveryHealthWidgetData.jsx",
      "data-integration-service/src/services/delivery-health.service.part1.ts",
      "service-now-service/src/auth/circuit-breaker/tenant-circuit-breaker.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-054",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "A colleague's API returns very large JSON and loads slowly. How would you investigate it without knowing the code?",
    "answer": "I isolate layer by layer. First, test the endpoint outside the UI, separating time to first byte from download time, and check payload size and compression. Fast first byte but slow download means over-fetching or no compression. Slow first byte means server work or a downstream stall.\n\nSecond, use distributed traces to split the time across auth, database, downstream calls and serialisation. Third, check the database for N+1 patterns, sequential scans, missing pagination and transactions held open across slow external calls.\n\nFinally, profile CPU on large payloads, such as encryption and recursive scanning, and profile rendering in the browser. Then fix the root cause with pagination, field selection, compression or caching.",
    "difficulty": "Hard",
    "tags": [
      "troubleshooting",
      "ttfb",
      "compression",
      "n+1",
      "profiling",
      "large-json",
      "Black-Box Slow API Investigation"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/common/middleware/apm-tenant.middleware.ts",
      "data-integration-service/src/encryption/decrypt.interceptor.ts",
      "data-integration-service/src/common/interceptor/rls-context.interceptor.ts",
      "web/src/payloadEncryption/encryption.js"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-057",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "What is idempotency, and where should it apply in Tensai?",
    "answer": "Idempotency means repeating a request leaves the same state as doing it once. It protects against double clicks, proxy timeouts and queue redelivery. GET, PUT and DELETE are idempotent by definition. POST and PATCH need an idempotency key plus a unique constraint or upsert.\n\nToday the ServiceNow client never auto-retries writes, schema creation uses create-if-not-exists, and some jobs use upserts. The workflow that needs it most is the CI Manager push chain. An idempotency key per request and action, plus disabling the submit button while a request is in flight, prevents duplicate CI records on a double click or retry.",
    "difficulty": "Hard",
    "tags": [
      "idempotency",
      "retries",
      "ci-manager",
      "servicenow",
      "upsert",
      "Idempotency & Safe Retries"
    ],
    "companies": [],
    "code": "",
    "references": [
      "service-now-service/src/auth/servicenow-api.client.ts",
      "authentication-service/src/config/tenant-schema-ddl.ts",
      "data-integration-service/src/services/serviceInsights.service.part12.ts",
      "data-integration-service/src/services/service-management2.service.ts",
      "web/src/views/metaops/inventory/ReviewActionsComponent.jsx"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-070",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "How would you investigate and resolve a slow API in production?",
    "answer": "I start by bounding the scope: one tenant or all, median or tail latency, and whether the time goes to the first byte or the transfer. Then I use APM traces to split time across encryption and auth, database spans and downstream services.\n\nFor the database, I check locks, query plans and long transactions held across external calls. For downstream services, I check sequential awaits, ServiceNow throttling, token-lock contention and open circuit breakers. For Node CPU, I check the cost of scanning very large payloads.\n\nThen I apply a targeted fix such as parallel calls, shorter transactions or caching, and confirm tail latency and error rate in APM afterwards.",
    "difficulty": "Hard",
    "tags": [
      "production",
      "troubleshooting",
      "apm",
      "postgres",
      "servicenow",
      "runbook",
      "End-to-End Production Slow-API Runbook"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/common/middleware/apm-tenant.middleware.ts",
      "data-integration-service/src/common/interceptor/rls-context.interceptor.ts",
      "data-integration-service/src/services/aiops-insights.service.part1.ts",
      "data-integration-service/src/common/guards/permission.guard.ts",
      "service-now-service/src/auth/cache/redis-token-cache.ts",
      "service-now-service/src/auth/circuit-breaker/tenant-circuit-breaker.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-arch-resilience-patterns",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Which resilience patterns do you use?",
    "answer": "Every outbound call has a timeout, and retries use exponential backoff with jitter and only for idempotent operations. Circuit breakers stop calls to a failing dependency so callers fail fast, bulkheads limit the resources one dependency can consume, and fallbacks return cached or degraded results where possible. Queues absorb spikes, health checks and readiness probes remove unhealthy instances from traffic, and graceful degradation keeps the core features working when optional ones fail. I verify these with load tests and failure experiments, not by assumption.",
    "difficulty": "Medium",
    "tags": [
      "Circuit Breaker",
      "Timeouts",
      "Retries",
      "Bulkhead"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-arch-system-scalability",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "How do you make a system scalable?",
    "answer": "I keep services stateless so that they scale horizontally, move sessions and shared state into Redis or the database, and cache read-heavy data at several levels. For the database, I add the right indexes, use connection pooling, read replicas for reporting, and partitioning for large time-based tables. Slow or bursty work goes through queues, and backpressure and rate limits protect downstream systems. I measure first with load tests and metrics, because the first bottleneck is usually not the one people expect.",
    "difficulty": "Medium",
    "tags": [
      "Scalability",
      "Caching",
      "Read Replicas",
      "Queues"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-redis-uses-and-pitfalls",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Where do you use Redis, and what are the pitfalls?",
    "answer": "I use Redis for caching with the cache-aside pattern, for session data, for rate-limit counters, for publish and subscribe fan-out to WebSocket gateways, and for short-lived locks. The pitfalls are stale data, which I limit with sensible expiry times and explicit invalidation, cache stampedes when a popular key expires, which I handle with locks, jittered expiry and background refresh, and loss of data if Redis restarts without persistence, so it should not be the only copy of important data. Publish and subscribe messages are not durable, so I use Redis Streams or Kafka when messages must not be lost.",
    "difficulty": "Medium",
    "tags": [
      "Redis",
      "Caching",
      "Eviction",
      "Pub/Sub"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-rt-scale-socketio-redis",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "How do you scale Socket.IO across several servers?",
    "answer": "Each server only knows its own connections, so an event emitted on one server would not reach a client connected to another. The Redis adapter solves this by broadcasting events between servers through Redis publish and subscribe. If long polling is used as a transport, the load balancer must also use sticky sessions, so that all requests of one client reach the same server. Rooms and namespaces organise targets, for example one room for each user, the connection is authenticated during the handshake, and heartbeats and reconnection handling keep connections healthy. Each server also has a limit on open connections, so capacity planning must include it.",
    "difficulty": "Medium",
    "tags": [
      "Socket.IO",
      "Redis Adapter",
      "WebSockets",
      "Scaling"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-int-reliable-third-party-client",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "How do you design a reliable client for a third-party API?",
    "answer": "I wrap the API in one module so the rest of the code does not depend on its details. The client sets timeouts on every call, retries only transient errors with exponential backoff and jitter, respects rate limit responses and the `Retry-After` header, uses idempotency keys for writes, and opens a circuit breaker when the service keeps failing. It handles pagination, logs request IDs for support, keeps credentials in a secrets manager, and is tested with recorded responses or contract tests, so that a change by the provider is noticed early.",
    "difficulty": "Medium",
    "tags": [
      "Resilience",
      "Timeouts",
      "Retries",
      "Circuit Breaker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-cascading-failure-service-a-b",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Service A calls Service B, Service B becomes slow, and now Service A is down too. What happened and how do you prevent it?",
    "answer": "This is a cascading failure, so I would protect the caller in several ways. Every outbound call needs a timeout, and retries should be used only for idempotent calls, with exponential backoff, jitter and a limited number of attempts. A circuit breaker should stop calls to a failing service for a cool-down period, so that the caller fails fast, and bulkheads, which are separate connection pools or concurrency limits for each dependency, stop one slow service from using up all the capacity. Where possible, I would add a fallback such as cached data or a degraded response, and I would alert on dependency latency and error rate.",
    "difficulty": "Hard",
    "tags": [
      "Circuit Breaker",
      "Timeouts",
      "Bulkhead",
      "Microservices"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-perf-load-testing-capacity",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "How do you approach load testing and capacity planning?",
    "answer": "I define the target load from business expectations, such as the number of devices, messages per second and concurrent users, with a safety margin. I then test with a tool such as k6 against a production-like environment, increase the load gradually, and watch latency percentiles, error rates and saturation of CPU, memory, database connections and queue lag to find the first bottleneck. After fixing it, I repeat the test, set autoscaling and alert thresholds from the results, and rerun the tests regularly, because the system keeps changing.",
    "difficulty": "Medium",
    "tags": [
      "Load Testing",
      "k6",
      "Capacity Planning"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-10x-traffic-spike-9am",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Traffic jumps 10 times every morning at 9 AM. How do you design for it?",
    "answer": "Because the spike is predictable, I would prepare for it in advance. I would use a Horizontal Pod Autoscaler based on CPU or requests per second, and add a scheduled pre-scale shortly before nine o'clock, so that the system does not have to wait for scaling to react. I would cache hot reads in Redis or on a CDN, move non-urgent work to a queue, and rate-limit abusive clients. To protect the database, I would use connection pooling and read replicas, and I would load test at ten times the normal traffic beforehand, because the first bottleneck is usually the database.",
    "difficulty": "Hard",
    "tags": [
      "Auto Scaling",
      "HPA",
      "Caching",
      "Connection Pooling"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-cache-redis-vs-memcached",
    "topic": "System Design",
    "category": "Scalability and Reliability",
    "question": "Redis or Memcached?",
    "answer": "Memcached is a simple, multi-threaded, in-memory cache for plain key-value strings. Redis offers much more: data structures such as hashes, sets, sorted sets and streams, a time to live on every key, atomic operations such as `INCR`, publish and subscribe, Lua scripts, persistence, replication and clustering. I would choose Redis when I need rate-limit counters, sessions, queues, leaderboards or persistence, and Memcached is enough for pure caching of simple values at very high throughput.",
    "difficulty": "Easy",
    "tags": [
      "Redis",
      "Memcached",
      "Caching"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-1tcgyxu",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design a URL shortener.",
    "answer": "Requirements: create short links, redirect, optional expiry/analytics.\nArchitecture: API service, key generation (base62 id / hash), primary DB for mappings, cache for hot redirects.\nData: shortCode -> longUrl, userId, createdAt, expiresAt.\nScale: cache reads, shard DB by key, rate-limit create.\nFailures: collision handling, cache stampede, soft-delete expired links.",
    "difficulty": "Hard",
    "tags": [
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-6rb3a2",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design a rate limiter service.",
    "answer": "Requirements: limit requests per user/IP/API key over a window.\nApproach: token bucket or sliding window in Redis; API Gateway or middleware calls limiter before business logic.\nReturn 429 with retry headers.\nScale: Redis cluster; consistent key design (user+route).\nTrade-offs: local in-memory limiters fail across instances — prefer shared store.",
    "difficulty": "Hard",
    "tags": [
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-nrpz9z",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design a file upload / image service.",
    "answer": "Requirements: upload, store, download, optional image transforms.\nArchitecture: API issues pre-signed URL to object storage (S3); clients upload directly; async workers for virus scan/thumbnails; CDN for reads.\nMetadata DB stores file id, owner, size, content type, status.\nScale: direct-to-storage avoids app bottleneck.\nSecurity: authz on pre-sign, size/type limits, private buckets by default.",
    "difficulty": "Hard",
    "tags": [
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-5o2zr1",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design a chat / messaging system.",
    "answer": "Requirements: 1:1 and/or group chat, online delivery, history.\nArchitecture: websocket/gateway connections, chat service, message store, pub/sub (Redis/Kafka) for fanout across nodes.\nData: conversations, members, messages (partition by conversationId).\nScale: shard connections, async fanout, pagination for history.\nFailures: reconnect + ack/retry, at-least-once delivery with idempotent message ids.",
    "difficulty": "Hard",
    "tags": [
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-1benw8u",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design a news feed / timeline.",
    "answer": "Requirements: users post; followers see a feed.\nApproaches: pull (fan-out on read), push (fan-out on write), or hybrid for celebrities.\nStorage: posts DB + fanout lists/cache (Redis) per user timeline.\nScale: cache timelines, paginate with cursors, async fanout workers.\nTrade-offs: push = fast read/heavy write; pull = simple write/heavier read.",
    "difficulty": "Hard",
    "tags": [
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-1skpqpa",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design search autocomplete.",
    "answer": "Requirements: typeahead suggestions with low latency.\nArchitecture: edge/API -> cache -> search service (Elasticsearch/OpenSearch or trie/prefix index).\nRank by popularity/personalization; debounce on client.\nScale: cache top prefixes, limit result size, async index updates from source-of-truth DB.\nFailures: degrade to popular defaults if search is down.",
    "difficulty": "Hard",
    "tags": [
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-2se3n6",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design an e-commerce checkout with inventory consistency.",
    "answer": "Requirements: reserve stock, take payment, create order — no oversell.\nApproach: inventory service with conditional updates/reservations; idempotent checkout; outbox/events for order + payment orchestration.\nUse transactions or saga with compensating actions (release reservation on payment fail).\nScale: shard inventory by SKU; queue payment/fulfillment.\nKey: atomic reserve, timeouts on holds, exactly-once business effect via idempotency keys.",
    "difficulty": "Hard",
    "tags": [
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-q2rs2x",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design an authentication service (sessions vs JWT refresh).",
    "answer": "Requirements: login, logout, authenticated API access.\nSessions: server-side session store (Redis); cookie session id; easy revoke.\nJWT access + refresh: short-lived access token, refresh token rotated/stored; revoke via denylist or refresh-family invalidation.\nSecure cookies, HTTPS, CSRF strategy for cookies.\nChoose sessions for simpler revocation; JWT for stateless APIs with careful refresh design.",
    "difficulty": "Hard",
    "tags": [
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "dataset-expansion",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-16ix1x0",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "How would you design multi-tenant architecture?",
    "answer": "In a multi-tenant SaaS system, I derive `tenant_id` strictly from verified JWT claims on the server—never trusting client payloads. For data isolation, my default is a shared PostgreSQL database enforced with Row-Level Security (`FORCE ROW LEVEL SECURITY` + `SET LOCAL app.tenant_id`), reserving schema-per-tenant or dedicated DBs for regulated enterprise tenants, alongside tenant-prefixed Redis keys and per-tenant rate limits.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-1tqdovf",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "How do you identify tenant per request?",
    "answer": "The verified JWT or session claim (`tenant_id`) from the identity provider is the single source of truth for authorization—never a client-supplied body field. We can pair that with a tenant subdomain (`acme.app.com`) or `X-Tenant-Id` header for routing/UX, while validating in an auth guard that the authenticated user actually belongs to that tenant before running any `SET LOCAL` DB query.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-architecture-scenarios-ntv5o1",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "How would you design notification service?",
    "answer": "I decouple notification triggers from delivery: services emit notification events into a priority-partitioned queue (separating OTPs/alerts from bulk digests), workers check user preferences/quiet hours and dedupe via an idempotency key, then dispatch through provider adapters (SES/SMTP, Twilio, FCM/APNs, WebSockets) with per-channel rate limits, exponential retries, and a dead-letter queue.",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-arch-realtime-react-dashboard",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "How do you push real-time updates to a React dashboard at scale?",
    "answer": "Backend services publish updates to Kafka or Redis publish and subscribe. A gateway service holds the WebSocket or Server-Sent Events connections, authenticates them during the handshake, and subscribes each connection to the rooms or topics the user is allowed to see, such as one building. Several gateway instances share events through the Redis adapter, and the load balancer needs WebSocket support and sticky sessions if long polling is used. On the client, a hook manages the connection with reconnection and backoff, and updates are batched or throttled so that a high-frequency stream does not re-render the page for every message.",
    "difficulty": "Medium",
    "tags": [
      "WebSockets",
      "SSE",
      "Redis Pub/Sub",
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-int-email-automation",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "How would you build email automation?",
    "answer": "I would build it as a queue-based pipeline. An event creates an email job with a template and its data, a worker renders the template and sends it through a provider such as Amazon SES, SendGrid or SMTP, and a send log with a unique key prevents duplicates when a job is retried. Deliverability depends on SPF, DKIM and DMARC records, and on handling bounce and complaint webhooks by suppressing those addresses. Marketing mail needs an unsubscribe mechanism, sending should be throttled to the provider's limits, and time-based emails use a scheduler or delayed jobs.",
    "difficulty": "Medium",
    "tags": [
      "Email",
      "Queues",
      "SES",
      "Deliverability"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-rt-websockets-sse-polling",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "WebSockets, Server-Sent Events or long polling: how do you choose?",
    "answer": "WebSockets give a persistent two-way channel and suit chat, collaboration and games. Server-Sent Events give a one-way stream from server to client over plain HTTP, with automatic reconnection, which suits notifications, live feeds and progress updates, and they are simpler to operate. Long polling repeats HTTP requests that the server holds open until data is available, which works almost everywhere but is less efficient, so it is used as a fallback. I choose the simplest option that meets the need, which is often Server-Sent Events for one-way updates.",
    "difficulty": "Medium",
    "tags": [
      "WebSockets",
      "SSE",
      "Long Polling",
      "Real-Time"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-rt-web-notifications-design",
    "topic": "System Design",
    "category": "Architecture Scenarios",
    "question": "Design real-time notifications for users of a web application.",
    "answer": "Services publish events to a message broker when something happens. A notification service consumes them, stores each notification in the database so that it survives offline users, and pushes it to connected users through a gateway that holds the WebSocket or Server-Sent Events connections, using one room per user. If the user is offline, the notification waits in the database and is shown at the next login, and optionally an email or push message is sent. The gateway scales horizontally with the Redis adapter, and the system tracks delivery and read status.",
    "difficulty": "Medium",
    "tags": [
      "Notifications",
      "WebSockets",
      "Queues",
      "Push"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-arch-microservice-boundaries",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "How do you decide the boundaries of microservices?",
    "answer": "I follow business capabilities and bounded contexts, not technical layers, so that each service owns its data and can change and deploy independently. Warning signs of wrong boundaries are services that must be released together, chatty calls between them, and shared databases, which together make a distributed monolith. I would start with a modular monolith or a few coarse services and split further only where there is a clear reason, such as different scaling needs or team ownership, because every extra service adds network failures, deployment work and monitoring.",
    "difficulty": "Medium",
    "tags": [
      "Microservices",
      "Bounded Context",
      "Architecture"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-kafka-event-driven-design",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "How do you design event-driven systems with Kafka?",
    "answer": "Events are published to topics, and the key chosen for each event decides its partition, so events that must stay in order, such as all readings of one device, share a key. Consumers in a group split the partitions, so the number of partitions limits parallelism. Delivery is at least once, so consumers must be idempotent, for example by recording processed event identifiers or using upserts. I would use the outbox pattern so that a state change and its event are saved atomically, a schema registry with compatible schema evolution, dead-letter topics for messages that keep failing, and monitoring of consumer lag.",
    "difficulty": "Medium",
    "tags": [
      "Kafka",
      "Outbox Pattern",
      "Idempotency",
      "DLQ"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-arch-saga-consistency",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "How do you keep data consistent across services?",
    "answer": "A single database transaction cannot span services, so I use sagas: each service performs its local transaction and publishes an event, and if a later step fails, compensating actions undo the earlier ones. The outbox pattern makes publishing reliable, idempotent consumers make retries safe, and the state of a business process, such as an order, is stored explicitly so that it can be seen and repaired. For data that is copied between services, I accept eventual consistency where the business allows it and run reconciliation jobs to detect and repair drift.",
    "difficulty": "Hard",
    "tags": [
      "Saga",
      "Outbox Pattern",
      "Eventual Consistency",
      "Microservices"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-kafka-bursts-backpressure",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "How do you handle bursts and backpressure in a streaming ingestion pipeline?",
    "answer": "A durable log such as Kafka absorbs bursts, so producers are not slowed by slow consumers. Consumers process in batches, scale out by adding instances up to the number of partitions, and commit offsets only after the work has succeeded. I monitor consumer lag and alert on it, and when downstream systems such as the database are the limit, I batch writes, bound concurrency and, if necessary, pause consumption. Producers apply rate limits and retries with backoff, and messages that keep failing go to a dead-letter topic.",
    "difficulty": "Hard",
    "tags": [
      "Kafka",
      "Backpressure",
      "Streaming",
      "DLQ"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-kafka-duplicates-exactly-once",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "How do you deal with duplicates and exactly-once semantics in streaming?",
    "answer": "End-to-end exactly-once delivery across independent systems is very hard, so I design for at-least-once delivery with idempotent processing. For readings, a unique key on the point and timestamp lets an upsert absorb duplicates, so reprocessing changes nothing. For events that trigger side effects, I record processed event identifiers with a unique constraint, and I use the outbox pattern so that a state change and its event are saved together.",
    "difficulty": "Hard",
    "tags": [
      "Kafka",
      "Exactly-Once",
      "Idempotency",
      "Outbox"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-msg-kafka-rabbitmq-sqs",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "When would you choose Kafka, RabbitMQ or SQS?",
    "answer": "RabbitMQ is a traditional message broker with flexible routing through exchanges, per-message acknowledgements and priorities, which suits task queues and complex routing. Kafka is a distributed log that keeps messages for a configurable time, allows many independent consumer groups to read and replay the same events, and scales through partitions, which suits event streaming, audit trails and high throughput. SQS is a fully managed queue on AWS that needs almost no operation work and scales automatically, which suits simple decoupling when you already run on AWS. I would pick the simplest one that meets the need: SQS or RabbitMQ for background jobs, and Kafka when replay and streaming are real requirements.",
    "difficulty": "Medium",
    "tags": [
      "Kafka",
      "RabbitMQ",
      "SQS",
      "Messaging"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-msg-kafka-queue-ordering",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "How does ordering work in Kafka and queues?",
    "answer": "Kafka guarantees order only within a partition, so messages that must stay in order, such as all events for one order, need the same key, which sends them to the same partition. Consumers in a group each own distinct partitions, so the parallelism limit is the number of partitions. Standard queues such as SQS standard do not guarantee order, while FIFO queues do within a message group. The design rule is to partition by the entity that needs ordering and to make consumers tolerate retries.",
    "difficulty": "Medium",
    "tags": [
      "Kafka",
      "Partitions",
      "Ordering",
      "Queues"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-arch-cqrs-event-sourcing",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "What are CQRS and event sourcing?",
    "answer": "CQRS separates the model for writing data, the commands, from the model for reading it, the queries, so each can be optimised and scaled on its own, for example a normalised write database and a denormalised read store. Event sourcing stores every change as an immutable event and rebuilds the current state by replaying the events, which gives a full audit history and the ability to rebuild read models. They are often combined, but they add real complexity such as eventual consistency and event versioning, so I would use them only where the audit trail or read and write scaling clearly justifies it.",
    "difficulty": "Hard",
    "tags": [
      "CQRS",
      "Event Sourcing",
      "Architecture"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-scn-data-drift-eventual-consistency",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "Data differs between two services. How do you analyze it, and what is eventual consistency?",
    "answer": "Eventual consistency means that copies of data may differ for a short time but converge if no new changes arrive. That is acceptable for things such as search indexes or notifications, but not for money balances. To investigate a difference, I would find the first record that diverges and then check the event log for a missed event, a duplicate, a failed compensation or a consumer error in the dead-letter queue. I would repair the data with an idempotent reconciliation job, and prevent the problem with the outbox pattern, idempotent consumers, alerts on the dead-letter queue and a scheduled reconciliation check.",
    "difficulty": "Hard",
    "tags": [
      "Eventual Consistency",
      "Data Drift",
      "Reconciliation",
      "Outbox"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-what-is-websocket-io0r9k",
    "topic": "System Design",
    "category": "Distributed Systems and Messaging",
    "question": "What is WebSocket?",
    "answer": "WebSocket is a full-duplex, persistent communication protocol over a single TCP connection enabling low-latency bidirectional messaging between client and server.",
    "difficulty": "Easy",
    "aliases": [
      "Explain WebSocket",
      "What are WebSockets?",
      "What is web socket?"
    ],
    "tags": [
      "WebSocket",
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "prep-arch-rest-grpc-graphql-messaging",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "How do you choose between REST, gRPC, GraphQL and messaging?",
    "answer": "REST over JSON is the default for public and browser-facing APIs because it is simple, cacheable and widely understood. gRPC, with HTTP/2 and Protocol Buffers, suits internal service-to-service calls where latency, strong contracts and streaming matter. GraphQL suits frontends that need flexible queries across many resources, at the cost of more complex caching and performance control. Messaging with Kafka or a queue suits asynchronous work and events where the caller does not need an immediate answer, and it decouples services in time. A common design is REST or GraphQL at the edge, gRPC between internal services, and events for state changes.",
    "difficulty": "Medium",
    "tags": [
      "REST",
      "gRPC",
      "GraphQL",
      "Kafka"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-int-salesforce-nodejs-options",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "What are the options for integrating a Node.js backend with Salesforce?",
    "answer": "The REST API is the standard choice for creating, reading, updating and querying records with SOQL, and custom Apex REST endpoints let the Salesforce team expose purpose-built operations. The Bulk API handles large data loads asynchronously and is much cheaper in API calls than record-by-record requests. For near-real-time notifications from Salesforce, Platform Events and Change Data Capture publish changes to subscribers, so the backend does not have to poll. Authentication uses a Connected App with OAuth 2.0, using the client credentials flow for server-to-server integration or the authorisation code flow when a user must grant access. Using an external ID field with upsert operations makes retries safe, because the same record is updated and never duplicated.",
    "difficulty": "Medium",
    "tags": [
      "Salesforce",
      "Node.js",
      "APIs",
      "Integration"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-int-salesforce-limits",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "How do you cope with Salesforce limits in an integration?",
    "answer": "Salesforce enforces daily API request limits and per-transaction governor limits, so the integration must be economical. I would batch records with the composite or Bulk API instead of making single calls, query only the fields needed, sync incrementally using `SystemModstamp`, cache reference data, and use events instead of polling. For failures, I would respect error responses, retry with backoff only for transient errors, put failed items in a dead-letter queue, and monitor the remaining API allowance so a spike is noticed before the limit is reached.",
    "difficulty": "Medium",
    "tags": [
      "Salesforce",
      "Governor Limits",
      "Batching",
      "Queue"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-grpc-call-types",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "Explain gRPC and its call types.",
    "answer": "gRPC is a remote procedure call framework that uses HTTP/2 and Protocol Buffers, which gives compact binary messages, a strongly typed contract defined in `.proto` files, and generated clients and servers in many languages. It supports four kinds of call: unary, where the client sends one request and gets one response, server streaming, client streaming and bidirectional streaming. Every call should carry a deadline, errors use standard status codes, and metadata carries things such as authentication tokens and correlation IDs.",
    "difficulty": "Medium",
    "tags": [
      "gRPC",
      "HTTP/2",
      "Protobuf",
      "Streaming"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-grpc-nodejs-nestjs-browsers",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "How do you use gRPC with Node.js and NestJS, and what about browsers?",
    "answer": "In Node.js the usual library is `@grpc/grpc-js`, with generated TypeScript types from the proto files, and NestJS supports gRPC through its microservices package with the `@GrpcMethod` decorator. Browsers cannot speak native gRPC, so a public edge uses REST, or gRPC-Web through a proxy such as Envoy, or a gateway that translates between them. Inside the cluster, services call each other directly over gRPC, with mutual TLS, health checking and load balancing configured so that new connections are spread across pods.",
    "difficulty": "Medium",
    "tags": [
      "gRPC",
      "NestJS",
      "Node.js",
      "gRPC-Web",
      "Envoy"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-grpc-protobuf-evolution",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "How do you evolve protobuf contracts safely?",
    "answer": "Field numbers identify fields on the wire, so they must never be changed or reused. New fields are added with new numbers, removed fields are marked `reserved` so that their numbers and names cannot be reused by mistake, and field types are not changed in incompatible ways. Consumers must ignore unknown fields, and breaking changes go into a new package version such as `v2`. A compatibility check in the pipeline, using a tool such as Buf, catches accidental breaking changes before they are merged.",
    "difficulty": "Medium",
    "tags": [
      "Protobuf",
      "Backward Compatibility",
      "Buf",
      "gRPC"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-grpc-errors-retries-timeouts",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "How do you handle errors, retries and timeouts in gRPC calls?",
    "answer": "Every call sets a deadline, which propagates to downstream calls so that work stops once the caller has given up. Status codes decide the behaviour: `UNAVAILABLE` and sometimes `DEADLINE_EXCEEDED` can be retried with exponential backoff and jitter if the operation is idempotent, while `INVALID_ARGUMENT`, `NOT_FOUND` and `PERMISSION_DENIED` must not be retried. Retry policies can be configured in the client's service config, and a circuit breaker stops a failing dependency from being hammered.",
    "difficulty": "Medium",
    "tags": [
      "gRPC",
      "Deadlines",
      "Retries",
      "Circuit Breaker"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-int-payment-gateway",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "How do you integrate a payment gateway correctly?",
    "answer": "The server creates an order with the gateway for a fixed amount, and the client completes payment using the gateway's hosted checkout or secure fields, so card data never touches our servers. After payment, the client sends the result to the backend, which verifies the signature that the gateway computed with its secret. The final truth, however, comes from the gateway's webhook or from calling its API, not from the browser, because a user can fake or abandon the redirect. The backend stores the gateway payment ID, moves the order through its states, and a reconciliation job catches anything that was missed.",
    "difficulty": "Hard",
    "tags": [
      "Payments",
      "Idempotency",
      "Webhooks",
      "Stripe"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-int-payment-webhook-ordering",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "A payment webhook arrives twice, arrives out of order, or arrives before the order is saved. What do you do?",
    "answer": "I deduplicate by storing the event ID with a unique constraint in the same transaction as the state change, so a second delivery changes nothing and still receives a success response. For ordering, I do not rely on arrival order: a status may only move forward, so a late authorised event must not overwrite a captured one, and when in doubt the handler fetches the latest state from the gateway API. If the webhook arrives before the order exists, the handler returns an error or parks the event, so that the provider retries or a queue processes it once the order is saved. The handler verifies the signature, answers quickly, and does heavy work in a queue.",
    "difficulty": "Hard",
    "tags": [
      "Webhooks",
      "Idempotency",
      "State Machine",
      "Payments"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-int-prevent-double-charges",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "How do you prevent double charges and handle refunds and timeouts?",
    "answer": "Double charges are prevented by idempotency keys on payment creation, by disabling the pay button after the first click, by a unique constraint that allows only one successful payment for an order, and by checking the order's state before creating a new payment attempt. Refunds are separate records linked to the payment, limited to the captured amount minus earlier refunds, executed through the gateway with their own idempotency key and confirmed by webhook. A timeout is handled by marking the payment as pending and resolving it later from the gateway's status, instead of assuming that it failed.",
    "difficulty": "Hard",
    "tags": [
      "Payments",
      "Idempotency",
      "Refunds",
      "Timeouts"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "system-design-what-is-graphql-j1oq9u",
    "topic": "System Design",
    "category": "gRPC and Integrations",
    "question": "What is GraphQL?",
    "answer": "GraphQL is a strongly typed query language and runtime for APIs that lets clients request the exact fields they need from a single endpoint, avoiding over- and under-fetching.",
    "difficulty": "Easy",
    "aliases": [
      "Explain GraphQL",
      "What is graph q l?"
    ],
    "tags": [
      "GraphQL",
      "API",
      "System Design"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "kb-gap-proposal",
    "createdAt": "2026-12-18T06:05:06.532Z",
    "updatedAt": "2026-12-18T06:05:06.532Z"
  },
  {
    "id": "prep-openblue-overview",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "What do you know about OpenBlue?",
    "answer": "\"As I understand it, OpenBlue is Johnson Controls' suite of connected solutions and digital platform for smart buildings. It connects building equipment and systems, such as heating and cooling, security and energy systems, collects their data, and uses analytics and AI to improve comfort, energy efficiency, safety and workplace use, for customers such as hospitals, schools, data centres and airports. Products such as OpenBlue Workplace focus on workplace management. From an engineering point of view, that suggests device and telemetry data, multi-tenant customer accounts, dashboards and APIs, and I would like to hear from you which parts of the platform this team owns.\"",
    "difficulty": "Easy",
    "tags": [
      "OpenBlue",
      "Smart Buildings",
      "IoT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-iot-telemetry-platform",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "Design a platform that collects telemetry from devices in many buildings and shows it live and historically.",
    "answer": "Devices and gateways send readings by MQTT or HTTPS, with each device authenticated by a certificate or a token. An ingestion service validates and normalises the messages and publishes them to Kafka topics keyed by device or site, so that order is preserved for each device. Stream processors consume the topics to compute aggregates, detect threshold alarms and write results. Raw and aggregated time-series data go to a store suited to it, such as PostgreSQL with time-based partitioning or TimescaleDB, with retention and downsampling policies, while metadata such as buildings, equipment and tenants live in ordinary relational tables. A query API serves historical data, and a real-time layer pushes live values and alarms to the React dashboard through WebSockets or Server-Sent Events backed by Redis publish and subscribe. Every part is tenant-aware, monitored and horizontally scalable.",
    "difficulty": "Hard",
    "tags": [
      "IoT",
      "Kafka",
      "MQTT",
      "TimescaleDB",
      "WebSockets"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-iot-kafka-mqtt-eventhubs",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "How do you choose between Kafka, MQTT and a cloud event service for telemetry?",
    "answer": "MQTT is a lightweight publish and subscribe protocol designed for constrained devices and unreliable networks, so it is a good device-facing protocol. Kafka is a durable, partitioned log designed for high-throughput streaming between backend services, with replay and many independent consumers. Managed services such as Azure Event Hubs provide similar capabilities, including a Kafka-compatible endpoint, with less operational work. A typical design uses MQTT or HTTPS between devices and the edge or ingestion gateway, and Kafka or Event Hubs behind it for processing and distribution.",
    "difficulty": "Medium",
    "tags": [
      "Kafka",
      "MQTT",
      "Azure Event Hubs",
      "IoT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-iot-bms-protocols",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "What do you know about building management systems and their protocols?",
    "answer": "A building management system monitors and controls equipment such as air handling units, chillers, lighting and access control. Common protocols in buildings are BACnet and Modbus, and OPC UA in industrial settings, while MQTT is widely used to carry data to the cloud. Each piece of equipment exposes points, which are sensors such as temperature and actuators or setpoints, and gateways translate between the field protocols and the cloud platform. If you have not worked with these protocols directly, say so plainly and add that you would treat them as data sources behind an adapter layer that normalises data into the platform's model.",
    "difficulty": "Medium",
    "tags": [
      "BMS",
      "BACnet",
      "Modbus",
      "OPC-UA",
      "MQTT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-iot-digital-twin",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "How would you model a digital twin of a building?",
    "answer": "A digital twin is a data model of the building and its equipment that stays synchronised with live data. I would model spaces, equipment and points and the relationships between them, such as which equipment serves which space, as a graph or relational tables with relationship tables, and I would use a standard ontology, such as Brick Schema, for naming equipment and points, so that applications and analytics work across buildings without custom mapping. Live readings attach to the points, and the model is versioned because buildings change.",
    "difficulty": "Hard",
    "tags": [
      "Digital Twin",
      "IoT",
      "Graph Modeling",
      "Telemetry"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-iot-offline-late-out-of-order",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "How do you handle devices that go offline, late data and out-of-order data?",
    "answer": "Edge gateways buffer data locally while the connection is down and send it when it returns. Every reading carries the device timestamp, so I distinguish event time from arrival time, accept late data within a defined window, and store it by event time, which upserts make idempotent. For streaming aggregates I use windows with allowed lateness, and I track the last time each device was seen, so that an offline device raises an alert and the dashboard marks its data as stale instead of showing old values as current.",
    "difficulty": "Hard",
    "tags": [
      "IoT",
      "Out-of-Order",
      "Offline Devices",
      "Watermarks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-iot-alarm-flood-prevention",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "How would you design alarms so that users are not flooded?",
    "answer": "Alarms need clear rules: thresholds with hysteresis, so that a value hovering near the limit does not trigger repeated alarms, minimum durations before raising an alarm, deduplication of repeated occurrences into one active alarm with a count, and grouping of related alarms, so that one failed chiller does not produce hundreds of messages. Each alarm has a severity, an owner, an acknowledgement and an escalation path, and the notifications go to the right channel for the severity. I would review alarm statistics regularly, because noisy alarms train people to ignore real problems.",
    "difficulty": "Hard",
    "tags": [
      "Alerting",
      "Hysteresis",
      "Deduplication",
      "IoT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-iot-physical-control-safety",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "What changes when software controls real buildings and equipment?",
    "answer": "Reliability and safety carry more weight, because a defect can affect comfort, energy use or safety. I would favour careful, gradual rollouts, strong validation of any command sent to equipment, fail-safe defaults, so that a loss of connectivity leaves equipment in a safe state, audit trails of who changed what, and thorough testing with simulated devices. Security matters even more, because building systems are attractive targets, so every device and command path is authenticated and authorised.",
    "difficulty": "Hard",
    "tags": [
      "IoT",
      "Safety",
      "Audit Trail",
      "Idempotency"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-iot-design-alerting-service",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "How would you design the alerting service for a smart building platform?",
    "answer": "I would clarify the requirements first: the number of tenants, devices and rules, the delivery channels, and the latency target. Then I would describe the flow: readings arrive on Kafka, a rules engine evaluates each tenant's rules over windows of data with hysteresis and minimum durations, and results go to an alarm store with states such as active, acknowledged and cleared. A notification service sends messages through email, SMS or push with deduplication, escalation and rate limits, and the dashboard receives live changes through the real-time gateway. Rules and alarms are tenant-scoped, the system scales by partitioning on tenant or device, failures are retried with dead-letter handling, and I would track alarm latency, volume and false-alarm rates as the main quality measures.",
    "difficulty": "Hard",
    "tags": [
      "System Design",
      "Alerting",
      "Kafka",
      "Redis"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-sec-iot-device-connectivity",
    "topic": "System Design",
    "category": "IoT and Smart Buildings",
    "question": "How do you secure device connectivity in an IoT platform?",
    "answer": "Every device gets its own identity, such as an X.509 certificate or a unique token, so that one compromised device can be revoked without affecting the others. Connections use TLS, and topic or endpoint permissions follow least privilege, so a device can publish only its own data. The platform validates and rate limits incoming messages, firmware updates are signed, secrets are not shared across devices, and unusual device behaviour raises alerts.",
    "difficulty": "Hard",
    "tags": [
      "IoT Security",
      "X.509",
      "mTLS",
      "Least Privilege"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-xnit64",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Reverse a string.",
    "answer": "function reverseString(str) { return str.split(\"\").reverse().join(\"\"); }",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-1j9mfq9",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Reverse a string without reverse().",
    "answer": "function reverseString(str) { let result = \"\"; for (let i = str.length - 1; i >= 0; i--) { result += str[i]; } return result; }",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-11abm6t",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Check if string is palindrome.",
    "answer": "function isPalindrome(str) { return str === str.split(\"\").reverse().join(\"\"); }",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-1bj9wt4",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Two Sum in O(n).",
    "answer": "function twoSum(nums, target) { const map = new Map(); for (let i = 0; i < nums.length; i++) { const diff = target - nums[i]; if (map.has(diff)) return [map.get(diff), i]; map.set(nums[i], i); } return []; }",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-12f9gsx",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Implement groupBy for an array of objects.",
    "answer": "function groupBy(arr, key) {\n  return arr.reduce((acc, item) => {\n    const k = item[key];\n    (acc[k] ||= []).push(item);\n    return acc;\n  }, {});\n}",
    "difficulty": "Hard",
    "tags": [
      "JavaScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-1hd7kw8",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Implement deep clone.",
    "answer": "function deepClone(value) {\n  return structuredClone(value);\n}",
    "difficulty": "Hard",
    "tags": [
      "JavaScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-9dij6i",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Implement function currying.",
    "answer": "function curry(fn) {\n  return function curried(...args) {\n    if (args.length >= fn.length) return fn.apply(this, args);\n    return (...rest) => curried(...args, ...rest);\n  };\n}\n// const add = (a, b, c) => a + b + c;\n// curry(add)(1)(2)(3); // 6",
    "difficulty": "Hard",
    "tags": [
      "JavaScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-13v17cj",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Implement memoization.",
    "answer": "function memoize(fn) {\n  const cache = new Map();\n  return (...args) => {\n    const key = JSON.stringify(args);\n    if (cache.has(key)) return cache.get(key);\n    const result = fn(...args);\n    cache.set(key, result);\n    return result;\n  };\n}",
    "difficulty": "Hard",
    "tags": [
      "JavaScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-javascript-coding-1gp0pvr",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Implement Promise.all.",
    "answer": "function promiseAll(promises) {\n  return new Promise((resolve, reject) => {\n    const results = [];\n    let done = 0;\n    if (promises.length === 0) return resolve([]);\n    promises.forEach((p, i) => {\n      Promise.resolve(p).then((value) => {\n        results[i] = value;\n        done += 1;\n        if (done === promises.length) resolve(results);\n      }, reject);\n    });\n  });\n}",
    "difficulty": "Hard",
    "tags": [
      "JavaScript",
      "Promise"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-async-retry-backoff",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Retry an async function with exponential backoff.",
    "answer": "```ts\nconst sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));\n\nasync function retry<T>(fn: () => Promise<T>, attempts = 5, baseMs = 500): Promise<T> {\n  let lastError: unknown;\n  for (let i = 0; i < attempts; i++) {\n    try {\n      return await fn();\n    } catch (err) {\n      lastError = err;\n      if (i === attempts - 1) break;\n      const delay = baseMs * 2 ** i + Math.random() * 100; // jitter\n      await sleep(delay);\n    }\n  }\n  throw lastError;\n}\n```\n\nIn real code, retry only transient errors (timeouts, 429, 5xx) and pass the error to a `shouldRetry` callback.",
    "difficulty": "Medium",
    "tags": [
      "Async",
      "Retry",
      "Exponential Backoff",
      "Jitter"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-async-concurrency-limit",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Run async tasks with a concurrency limit.",
    "answer": "Process 1,000 API calls but only 5 at a time.\n\n```ts\nasync function runWithLimit<T>(tasks: (() => Promise<T>)[], limit: number): Promise<T[]> {\n  const results: T[] = new Array(tasks.length);\n  let next = 0;\n\n  async function worker() {\n    while (next < tasks.length) {\n      const i = next++;\n      results[i] = await tasks[i]();\n    }\n  }\n\n  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));\n  return results;\n}\n```\n\nEach worker pulls the next task when it finishes one, so there are never more than `limit` running. `next++` is safe because JavaScript runs one piece of synchronous code at a time.",
    "difficulty": "Hard",
    "tags": [
      "Concurrency",
      "Promises",
      "Async Pool"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-async-promise-timeout",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Add a timeout to a promise.",
    "answer": "```ts\nfunction withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {\n  let timer: NodeJS.Timeout;\n  const timeout = new Promise<never>((_, reject) => {\n    timer = setTimeout(() => reject(new Error('Timed out')), ms);\n  });\n  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));\n}\n```\n\nNote that `Promise.race` does not cancel the original work. For HTTP calls pass an `AbortController` signal so the request is really cancelled.",
    "difficulty": "Medium",
    "tags": [
      "Promises",
      "Promise.race",
      "Timeout"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-simple-event-emitter",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Build a simple EventEmitter class.",
    "answer": "```ts\nclass Emitter {\n  private handlers = new Map<string, Set<(...a: any[]) => void>>();\n\n  on(event: string, fn: (...a: any[]) => void) {\n    if (!this.handlers.has(event)) this.handlers.set(event, new Set());\n    this.handlers.get(event)!.add(fn);\n    return () => this.off(event, fn);\n  }\n  off(event: string, fn: (...a: any[]) => void) {\n    this.handlers.get(event)?.delete(fn);\n  }\n  emit(event: string, ...args: any[]) {\n    this.handlers.get(event)?.forEach((fn) => fn(...args));\n  }\n}\n```\n\nIn Node use the built-in `events` module. This version returns an unsubscribe function from `on`, which is handy in React effects.",
    "difficulty": "Medium",
    "tags": [
      "EventEmitter",
      "Pub/Sub",
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-ts-group-orders-total-spend",
    "topic": "Coding",
    "category": "JavaScript Coding",
    "question": "Group orders by customer and return total spend, highest first.",
    "answer": "```ts\ntype Order = { customerId: string; total: number; status: 'paid' | 'refunded' };\n\nfunction totalsByCustomer(orders: Order[]) {\n  const map = new Map<string, { count: number; spend: number }>();\n  for (const o of orders) {\n    if (o.status !== 'paid') continue;\n    const entry = map.get(o.customerId) ?? { count: 0, spend: 0 };\n    entry.count++;\n    entry.spend += o.total;\n    map.set(o.customerId, entry);\n  }\n  return [...map.entries()]\n    .map(([customerId, v]) => ({ customerId, ...v }))\n    .sort((a, b) => b.spend - a.spend);\n}\n```\n\n**Explanation:** One pass builds the totals in a map, which is linear time, and sorting at the end costs `n log n` in the number of customers. Using a `Map` instead of a plain object avoids problems with unusual keys. For money, mention that amounts should be stored as integers in the smallest currency unit, because floating-point addition produces rounding errors.",
    "difficulty": "Easy",
    "tags": [
      "TypeScript",
      "Map",
      "Aggregation",
      "Sorting"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-utilities-188xuw8",
    "topic": "Coding",
    "category": "Utilities",
    "question": "Remove duplicates from array.",
    "answer": "const unique = [...new Set(arr)];",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-utilities-fhul42",
    "topic": "Coding",
    "category": "Utilities",
    "question": "Flatten nested arrays.",
    "answer": "const result = arr.flat(Infinity);",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-utilities-1u3wfnf",
    "topic": "Coding",
    "category": "Utilities",
    "question": "Implement debounce.",
    "answer": "function debounce(fn, delay) { let timer; return function (...args) { clearTimeout(timer); timer = setTimeout(() => fn.apply(this, args), delay); }; }",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-utilities-pno2yq",
    "topic": "Coding",
    "category": "Utilities",
    "question": "Implement throttle.",
    "answer": "function throttle(fn, delay) { let waiting = false; return (...args) => { if (waiting) return; fn(...args); waiting = true; setTimeout(() => { waiting = false; }, delay); }; }",
    "difficulty": "Hard",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-166pz7z",
    "topic": "Coding",
    "category": "Utilities",
    "question": "Convert a flat JSON list into a nested tree.",
    "answer": "function toTree(items) {\n  const map = new Map(items.map((i) => [i.id, { ...i, children: [] }]));\n  const roots = [];\n  for (const node of map.values()) {\n    if (node.parentId == null) roots.push(node);\n    else map.get(node.parentId)?.children.push(node);\n  }\n  return roots;\n}",
    "difficulty": "Hard",
    "tags": [
      "JavaScript",
      "tree"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-td5xm4",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Build a component that fetches an API and displays data in a table.",
    "answer": "1) useState for users, loading, error\n2) useEffect(() => fetch(...), [])\n3) handle loading + error UI\n4) users.map into <table> rows with key\nFollow-ups: pagination, search, sorting",
    "difficulty": "Hard",
    "tags": [
      "React",
      "fetch",
      "useEffect"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-1a6z8e2",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Fetch an API with Context API and render a table.",
    "answer": "1) createContext + Provider\n2) fetch inside Provider useEffect\n3) put {users, loading, error} in Context value\n4) Table uses useContext and maps rows\nFollow-ups: Why Context? Why not props? AbortController to avoid duplicate calls",
    "difficulty": "Hard",
    "tags": [
      "React",
      "Context API"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-q65zv9",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Why use Context for API data instead of props?",
    "answer": "Context avoids prop drilling when many nested components need the same fetched data. Props are fine for shallow trees. For high-frequency updates across many consumers, prefer Redux/Zustand to avoid broad Context re-renders.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Context API"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-brqls7",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "How do you prevent multiple API calls in useEffect?",
    "answer": "useEffect(() => {\n  const controller = new AbortController();\n  fetch(\"/api/users\", { signal: controller.signal })\n    .then((r) => r.json())\n    .then(setUsers)\n    .catch((err) => {\n      if (err.name !== \"AbortError\") setError(err.message);\n    });\n  return () => controller.abort();\n}, []);",
    "difficulty": "Hard",
    "tags": [
      "React",
      "useEffect"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-1b45zkp",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Fetch an API using Redux Toolkit and display a table.",
    "answer": "1) createAsyncThunk for fetchUsers\n2) createSlice + extraReducers for pending/fulfilled/rejected\n3) useDispatch(fetchUsers()) in useEffect\n4) useSelector for items/status and render table",
    "difficulty": "Hard",
    "tags": [
      "Redux",
      "RTK"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-113y3nu",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Fetch an API using Zustand and display a table.",
    "answer": "1) create() store with users + loading\n2) add fetchUsers async action that set()s state\n3) component calls fetchUsers in useEffect\n4) map users from the store hook into a table",
    "difficulty": "Hard",
    "tags": [
      "Zustand"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-1qo9hfi",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Implement debounced search that calls an API after 500ms.",
    "answer": "const [query, setQuery] = useState(\"\");\nconst [results, setResults] = useState([]);\n\nuseEffect(() => {\n  const id = setTimeout(async () => {\n    if (!query) return setResults([]);\n    const data = await fetch(`/api/search?q=${query}`).then((r) => r.json());\n    setResults(data);\n  }, 500);\n  return () => clearTimeout(id);\n}, [query]);",
    "difficulty": "Hard",
    "tags": [
      "debounce",
      "React"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-zr4z89",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Write a custom useFetch hook.",
    "answer": "function useFetch(url) {\n  const [data, setData] = useState(null);\n  const [loading, setLoading] = useState(true);\n  const [error, setError] = useState(null);\n\n  useEffect(() => {\n    const controller = new AbortController();\n    setLoading(true);\n    fetch(url, { signal: controller.signal })\n      .then((r) => {\n        if (!r.ok) throw new Error(\"Request failed\");\n        return r.json();\n      })\n      .then(setData)\n      .catch((err) => {\n        if (err.name !== \"AbortError\") setError(err.message);\n      })\n      .finally(() => setLoading(false));\n    return () => controller.abort();\n  }, [url]);\n\n  return { data, loading, error };\n}",
    "difficulty": "Hard",
    "tags": [
      "React",
      "hooks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-react-usefetch-abort",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Write a data fetching hook with loading, error, and AbortController cancellation.",
    "answer": "```tsx\nimport { useEffect, useState } from 'react';\n\nfunction useFetch<T>(url: string) {\n  const [data, setData] = useState<T | null>(null);\n  const [error, setError] = useState<string | null>(null);\n  const [loading, setLoading] = useState(true);\n\n  useEffect(() => {\n    const controller = new AbortController();\n    setLoading(true);\n    setError(null);\n    fetch(url, { signal: controller.signal })\n      .then((res) => {\n        if (!res.ok) throw new Error(`HTTP ${res.status}`);\n        return res.json();\n      })\n      .then(setData)\n      .catch((err) => { if (err.name !== 'AbortError') setError(err.message); })\n      .finally(() => setLoading(false));\n    return () => controller.abort();\n  }, [url]);\n\n  return { data, error, loading };\n}\n```\n\nThe `AbortController` stops an old request from overwriting newer data when `url` changes quickly (a race condition). In a real app, mention that React Query or SWR gives caching and retries on top of this.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "useEffect",
      "AbortController",
      "Custom Hook"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-react-live-readings-hook",
    "topic": "Coding",
    "category": "Data Fetching Exercises",
    "question": "Write a React hook for live readings with reconnection and batched updates.",
    "answer": "```tsx\nimport { useEffect, useRef, useState } from 'react';\n\nexport function useLiveReadings(url: string, token: string) {\n  const [latest, setLatest] = useState<Record<string, number>>({});\n  const [connected, setConnected] = useState(false);\n  const buffer = useRef<Record<string, number>>({});\n\n  useEffect(() => {\n    let socket: WebSocket | null = null;\n    let attempt = 0;\n    let stopped = false;\n    let retryTimer: ReturnType<typeof setTimeout>;\n\n    const connect = () => {\n      socket = new WebSocket(`${url}?token=${encodeURIComponent(token)}`);\n      socket.onopen = () => { attempt = 0; setConnected(true); };\n      socket.onmessage = (e) => {\n        const { pointId, value } = JSON.parse(e.data);\n        buffer.current[pointId] = value;\n      };\n      socket.onclose = () => {\n        setConnected(false);\n        if (stopped) return;\n        const delay = Math.min(30000, 1000 * 2 ** attempt++) + Math.random() * 500;\n        retryTimer = setTimeout(connect, delay);\n      };\n    };\n    connect();\n\n    const flush = setInterval(() => {\n      if (Object.keys(buffer.current).length > 0) {\n        const updates = buffer.current;\n        buffer.current = {};\n        setLatest((prev) => ({ ...prev, ...updates }));\n      }\n    }, 500);\n\n    return () => {\n      stopped = true;\n      clearTimeout(retryTimer);\n      clearInterval(flush);\n      socket?.close();\n    };\n  }, [url, token]);\n\n  return { latest, connected };\n}\n```\n\n**Explanation:** Incoming messages are written to a buffer and flushed to state twice a second, so a fast stream causes at most two renders a second. Reconnection uses exponential backoff with jitter, and the cleanup function stops the timers and closes the socket, so nothing leaks when the component unmounts. A production improvement is to avoid putting the token in the URL, because URLs appear in logs, and to send it in the first message or through a short-lived ticket instead.",
    "difficulty": "Hard",
    "tags": [
      "React",
      "WebSockets",
      "Batching",
      "Reconnect"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-utilities-17t3vzr",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "How would you build a React JSON Table with Context API?",
    "answer": "Store table data and filters in Context so nested cells/toolbar share state without prop drilling. Fetch JSON once, normalize rows, support sort/filter/pagination in the provider, and memoize row components. Keep Context value stable (split state/dispatch if needed) to avoid full-table re-renders.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Coding"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-11z1y8r",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Implement a search filter over a table.",
    "answer": "const [query, setQuery] = useState(\"\");\nconst filtered = users.filter((u) =>\n  u.name.toLowerCase().includes(query.toLowerCase())\n);\n\nreturn (\n  <>\n    <input value={query} onChange={(e) => setQuery(e.target.value)} />\n    <ul>{filtered.map((u) => <li key={u.id}>{u.name}</li>)}</ul>\n  </>\n);",
    "difficulty": "Hard",
    "tags": [
      "React",
      "filter"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-1dp2ix7",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Implement sorting a table by name, price, or rating.",
    "answer": "const [sortKey, setSortKey] = useState(\"name\");\nconst [asc, setAsc] = useState(true);\n\nconst sorted = [...rows].sort((a, b) => {\n  if (a[sortKey] < b[sortKey]) return asc ? -1 : 1;\n  if (a[sortKey] > b[sortKey]) return asc ? 1 : -1;\n  return 0;\n});",
    "difficulty": "Hard",
    "tags": [
      "React",
      "sorting"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-udbk9k",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Explain client-side vs server-side pagination.",
    "answer": "// Client-side\nconst pageItems = items.slice((page - 1) * pageSize, page * pageSize);\n\n// Server-side\nfetch(`/api/users?page=${page}&limit=${pageSize}`)\n// Prefer server-side for large datasets.",
    "difficulty": "Medium",
    "tags": [
      "pagination"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-3inxou",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Implement infinite scroll for a list.",
    "answer": "1) state: items, page, hasMore, loading\n2) IntersectionObserver on a sentinel element\n3) when visible, fetch next page and append\n4) guard with loading/hasMore to prevent duplicate calls",
    "difficulty": "Hard",
    "tags": [
      "React",
      "infinite-scroll"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-u9a6eb",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Implement theme switching with Context API.",
    "answer": "const ThemeContext = createContext();\n\nfunction ThemeProvider({ children }) {\n  const [theme, setTheme] = useState(() => localStorage.getItem(\"theme\") || \"light\");\n  useEffect(() => {\n    document.documentElement.dataset.theme = theme;\n    localStorage.setItem(\"theme\", theme);\n  }, [theme]);\n  const toggleTheme = () => setTheme((t) => (t === \"light\" ? \"dark\" : \"light\"));\n  return (\n    <ThemeContext.Provider value={{ theme, toggleTheme }}>\n      {children}\n    </ThemeContext.Provider>\n  );\n}",
    "difficulty": "Hard",
    "tags": [
      "React",
      "Context API"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-pvauuq",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Implement a Todo CRUD in React.",
    "answer": "const [todos, setTodos] = useState([]);\nconst [text, setText] = useState(\"\");\n\nconst add = () => {\n  if (!text.trim()) return;\n  setTodos((prev) => [...prev, { id: crypto.randomUUID(), text, done: false }]);\n  setText(\"\");\n};\nconst toggle = (id) => setTodos((prev) => prev.map((t) => t.id === id ? { ...t, done: !t.done } : t));\nconst remove = (id) => setTodos((prev) => prev.filter((t) => t.id !== id));\nconst edit = (id, next) => setTodos((prev) => prev.map((t) => t.id === id ? { ...t, text: next } : t));",
    "difficulty": "Hard",
    "tags": [
      "React",
      "CRUD"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-12tk7b3",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Implement a modal with open, close, and outside click.",
    "answer": "function Modal({ open, onClose, children }) {\n  useEffect(() => {\n    if (!open) return;\n    const onKey = (e) => e.key === \"Escape\" && onClose();\n    window.addEventListener(\"keydown\", onKey);\n    return () => window.removeEventListener(\"keydown\", onKey);\n  }, [open, onClose]);\n\n  if (!open) return null;\n  return (\n    <div className=\"backdrop\" onClick={onClose}>\n      <div className=\"dialog\" onClick={(e) => e.stopPropagation()}>\n        {children}\n      </div>\n    </div>\n  );\n}",
    "difficulty": "Hard",
    "tags": [
      "React",
      "modal"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-react-coding-1usr4kg",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Build a dynamic form from a JSON schema.",
    "answer": "1) schema = [{ name, label, type, required }]\n2) values state object keyed by field name\n3) map schema to inputs bound to values\n4) validate required fields on submit",
    "difficulty": "Hard",
    "tags": [
      "React",
      "forms"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-react-optimistic-like-button",
    "topic": "Coding",
    "category": "UI Exercises",
    "question": "Build a like button with an optimistic update in React.",
    "answer": "```tsx\nimport { useState } from 'react';\n\nexport function LikeButton({ postId, initialLiked }: { postId: string; initialLiked: boolean }) {\n  const [liked, setLiked] = useState(initialLiked);\n  const [pending, setPending] = useState(false);\n\n  async function toggle() {\n    if (pending) return;\n    const next = !liked;\n    setLiked(next);\n    setPending(true);\n    try {\n      const res = await fetch(`/api/posts/${postId}/like`, { method: next ? 'PUT' : 'DELETE' });\n      if (!res.ok) throw new Error('Request failed');\n    } catch {\n      setLiked(!next);\n    } finally {\n      setPending(false);\n    }\n  }\n\n  return <button onClick={toggle} disabled={pending}>{liked ? 'Unlike' : 'Like'}</button>;\n}\n```\n\n**Explanation:** The interface updates immediately so it feels fast, the request runs in the background, and if it fails the state is rolled back. The `pending` flag prevents double clicks while a request is in flight. In a real application, I would use React Query's mutation with `onMutate` and `onError` for this, and show a small error message when the rollback happens.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Optimistic UI",
      "State"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-redux-coding-qndnz8",
    "topic": "Coding",
    "category": "Redux Coding",
    "question": "Create a Redux Toolkit counter slice.",
    "answer": "const counterSlice = createSlice({\n  name: \"counter\",\n  initialState: { value: 0 },\n  reducers: {\n    increment: (state) => { state.value += 1; },\n    decrement: (state) => { state.value -= 1; },\n    incrementByAmount: (state, action) => { state.value += action.payload; },\n  },\n});\nexport const { increment, decrement, incrementByAmount } = counterSlice.actions;\nexport default counterSlice.reducer;",
    "difficulty": "Hard",
    "tags": [
      "Redux",
      "RTK"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-redux-coding-1ynbct4",
    "topic": "Coding",
    "category": "Redux Coding",
    "question": "Implement Todo CRUD with Redux Toolkit.",
    "answer": "const todosSlice = createSlice({\n  name: \"todos\",\n  initialState: [],\n  reducers: {\n    addTodo: (state, action) => { state.push({ id: nanoid(), text: action.payload, done: false }); },\n    toggleTodo: (state, action) => {\n      const t = state.find((x) => x.id === action.payload);\n      if (t) t.done = !t.done;\n    },\n    removeTodo: (state, action) => state.filter((t) => t.id !== action.payload),\n  },\n});",
    "difficulty": "Hard",
    "tags": [
      "Redux",
      "CRUD"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-redux-coding-mocb1q",
    "topic": "Coding",
    "category": "Redux Coding",
    "question": "How do you handle async API calls in Redux Toolkit?",
    "answer": "export const fetchUsers = createAsyncThunk(\"users/fetch\", async () => {\n  const res = await fetch(\"/api/users\");\n  if (!res.ok) throw new Error(\"Failed\");\n  return res.json();\n});\n\nconst usersSlice = createSlice({\n  name: \"users\",\n  initialState: { items: [], status: \"idle\", error: null },\n  reducers: {},\n  extraReducers: (builder) => {\n    builder\n      .addCase(fetchUsers.pending, (s) => { s.status = \"loading\"; })\n      .addCase(fetchUsers.fulfilled, (s, a) => {\n        s.status = \"succeeded\";\n        s.items = a.payload;\n      })\n      .addCase(fetchUsers.rejected, (s, a) => {\n        s.status = \"failed\";\n        s.error = a.error.message;\n      });\n  },\n});",
    "difficulty": "Medium",
    "tags": [
      "Redux",
      "async"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-redux-coding-1o63isv",
    "topic": "Coding",
    "category": "Redux Coding",
    "question": "How do you persist Redux state?",
    "answer": "1) install redux-persist\n2) persistReducer(config, rootReducer) with storage + whitelist\n3) configureStore with persisted reducer\n4) wrap app in PersistGate until rehydration finishes",
    "difficulty": "Medium",
    "tags": [
      "Redux",
      "persist"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-zustand-coding-1ngjvol",
    "topic": "Coding",
    "category": "Zustand Coding",
    "question": "Create a Zustand counter store.",
    "answer": "const useCounter = create((set) => ({\n  count: 0,\n  inc: () => set((s) => ({ count: s.count + 1 })),\n  dec: () => set((s) => ({ count: s.count - 1 })),\n  reset: () => set({ count: 0 }),\n}));",
    "difficulty": "Hard",
    "tags": [
      "Zustand"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-zustand-coding-1v8w49i",
    "topic": "Coding",
    "category": "Zustand Coding",
    "question": "Implement Todo CRUD with Zustand.",
    "answer": "const useTodos = create((set) => ({\n  todos: [],\n  add: (text) => set((s) => ({ todos: [...s.todos, { id: crypto.randomUUID(), text, done: false }] })),\n  toggle: (id) => set((s) => ({\n    todos: s.todos.map((t) => t.id === id ? { ...t, done: !t.done } : t),\n  })),\n  remove: (id) => set((s) => ({ todos: s.todos.filter((t) => t.id !== id) })),\n}));",
    "difficulty": "Hard",
    "tags": [
      "Zustand",
      "CRUD"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-zustand-coding-19fovye",
    "topic": "Coding",
    "category": "Zustand Coding",
    "question": "How do you persist a Zustand store?",
    "answer": "import { create } from \"zustand\";\nimport { persist } from \"zustand/middleware\";\n\nconst useSettings = create(persist((set) => ({\n  theme: \"light\",\n  setTheme: (theme) => set({ theme }),\n}), { name: \"settings\" }));",
    "difficulty": "Medium",
    "tags": [
      "Zustand",
      "persist"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-14tlff7",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Write JWT authentication middleware.",
    "answer": "function auth(req, res, next) {\n  const header = req.headers.authorization || \"\";\n  const token = header.startsWith(\"Bearer \") ? header.slice(7) : null;\n  if (!token) return res.status(401).json({ message: \"Unauthorized\" });\n  try {\n    req.user = jwt.verify(token, process.env.JWT_SECRET);\n    next();\n  } catch {\n    return res.status(401).json({ message: \"Invalid token\" });\n  }\n}",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "JWT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-1u1mudu",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Implement a pagination API endpoint.",
    "answer": "app.get(\"/users\", async (req, res) => {\n  const page = Math.max(1, Number(req.query.page) || 1);\n  const limit = Math.min(100, Number(req.query.limit) || 10);\n  const offset = (page - 1) * limit;\n  const [items, [{ count }]] = await Promise.all([\n    db.query(\"SELECT * FROM users ORDER BY id LIMIT $1 OFFSET $2\", [limit, offset]),\n    db.query(\"SELECT COUNT(*)::int AS count FROM users\"),\n  ]);\n  res.json({ items, page, limit, total: count, hasMore: offset + items.length < count });\n});",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "pagination"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-trv4va",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Implement a login API that returns a JWT.",
    "answer": "app.post(\"/login\", async (req, res) => {\n  const { email, password } = req.body;\n  const user = await findUserByEmail(email);\n  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {\n    return res.status(401).json({ message: \"Invalid credentials\" });\n  }\n  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: \"1h\" });\n  res.json({ token });\n});",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "JWT",
      "auth"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-4v5u9w",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Implement Express CRUD routes for a resource.",
    "answer": "const router = express.Router();\n\nrouter.get(\"/\", async (req, res) => {\n  res.json(await Item.find());\n});\n\nrouter.get(\"/:id\", async (req, res) => {\n  const item = await Item.findById(req.params.id);\n  if (!item) return res.status(404).json({ message: \"Not found\" });\n  res.json(item);\n});\n\nrouter.post(\"/\", async (req, res) => {\n  const item = await Item.create(req.body);\n  res.status(201).json(item);\n});\n\nrouter.put(\"/:id\", async (req, res) => {\n  const item = await Item.findByIdAndUpdate(req.params.id, req.body, { new: true });\n  if (!item) return res.status(404).json({ message: \"Not found\" });\n  res.json(item);\n});\n\nrouter.delete(\"/:id\", async (req, res) => {\n  const item = await Item.findByIdAndDelete(req.params.id);\n  if (!item) return res.status(404).json({ message: \"Not found\" });\n  res.status(204).end();\n});\n\nmodule.exports = router;",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "CRUD"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-8s2wfo",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Implement file upload with Multer.",
    "answer": "const upload = multer({\n  storage: multer.diskStorage({\n    destination: \"uploads/\",\n    filename: (_req, file, cb) => cb(null, Date.now() + \"-\" + file.originalname),\n  }),\n  limits: { fileSize: 5 * 1024 * 1024 },\n});\n\napp.post(\"/upload\", upload.single(\"file\"), (req, res) => {\n  res.json({ filename: req.file.filename });\n});",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "Multer"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-1718afu",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Write Express error-handling middleware.",
    "answer": "function errorHandler(err, req, res, next) {\n  const status = err.status || 500;\n  console.error({ err, path: req.path });\n  res.status(status).json({\n    message: status === 500 ? \"Internal Server Error\" : err.message,\n  });\n}\napp.use(errorHandler);",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "middleware"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-fq4no2",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Write a logger middleware in Express.",
    "answer": "function logger(req, res, next) {\n  const start = Date.now();\n  res.on(\"finish\", () => {\n    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);\n  });\n  next();\n}",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "middleware"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-p7egzr",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Implement a simple rate limiter middleware.",
    "answer": "const hits = new Map();\nfunction rateLimit({ windowMs = 60000, max = 100 } = {}) {\n  return (req, res, next) => {\n    const key = req.ip;\n    const now = Date.now();\n    const entry = hits.get(key) || { count: 0, start: now };\n    if (now - entry.start > windowMs) {\n      entry.count = 0;\n      entry.start = now;\n    }\n    entry.count += 1;\n    hits.set(key, entry);\n    if (entry.count > max) return res.status(429).json({ message: \"Too many requests\" });\n    next();\n  };\n}",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "rate-limit"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-stxjpa",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "How do you validate request bodies in Express?",
    "answer": "function validateLogin(req, res, next) {\n  const { email, password } = req.body || {};\n  if (!email || !password) return res.status(400).json({ message: \"email and password required\" });\n  next();\n}",
    "difficulty": "Medium",
    "tags": [
      "Node.js",
      "validation"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-node-coding-1mpsolc",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Implement role-based authentication middleware.",
    "answer": "function requireRole(...roles) {\n  return (req, res, next) => {\n    if (!req.user || !roles.includes(req.user.role)) {\n      return res.status(403).json({ message: \"Forbidden\" });\n    }\n    next();\n  };\n}\n// app.delete(\"/admin/users/:id\", auth, requireRole(\"admin\"), handler);",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "RBAC"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-token-bucket-rate-limiter",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Implement a token bucket rate limiter.",
    "answer": "```ts\nclass TokenBucket {\n  private tokens: number;\n  private last = Date.now();\n  constructor(private capacity: number, private refillPerSec: number) {\n    this.tokens = capacity;\n  }\n  tryTake(): boolean {\n    const now = Date.now();\n    this.tokens = Math.min(this.capacity, this.tokens + ((now - this.last) / 1000) * this.refillPerSec);\n    this.last = now;\n    if (this.tokens >= 1) { this.tokens -= 1; return true; }\n    return false;\n  }\n}\n// per-user limiter: 10 requests burst, refill 2 per second\n```\n\nThe bucket allows bursts up to `capacity` and a steady rate of `refillPerSec`. With several servers the counters must live in a shared store such as Redis (a Lua script or `INCR` with `EXPIRE`) instead of in memory.",
    "difficulty": "Medium",
    "tags": [
      "Rate Limiter",
      "Token Bucket",
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-stream-count-lines",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Count lines of a huge file without loading it into memory.",
    "answer": "```ts\nimport { createReadStream } from 'fs';\nimport { createInterface } from 'readline';\n\nasync function countLines(path: string): Promise<number> {\n  const rl = createInterface({ input: createReadStream(path), crlfDelay: Infinity });\n  let count = 0;\n  for await (const _ of rl) count++;\n  return count;\n}\n```\n\nThe stream reads in small chunks, so memory stays flat whether the file is 1 MB or 10 GB.",
    "difficulty": "Medium",
    "tags": [
      "Streams",
      "readline",
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-pg-rls-transaction-wrapper",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Run tenant-scoped queries so that PostgreSQL row-level security applies.",
    "answer": "```ts\nimport { Pool, PoolClient } from 'pg';\n\nexport async function withTenant<T>(pool: Pool, tenantId: string, work: (client: PoolClient) => Promise<T>): Promise<T> {\n  const client = await pool.connect();\n  try {\n    await client.query('BEGIN');\n    await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);\n    const result = await work(client);\n    await client.query('COMMIT');\n    return result;\n  } catch (err) {\n    await client.query('ROLLBACK');\n    throw err;\n  } finally {\n    client.release();\n  }\n}\n```\n\n**Explanation:** `set_config` with the third argument set to true applies only to the current transaction, so the tenant setting cannot leak to the next request that reuses the pooled connection. The row-level security policy reads `app.tenant_id`, so even a query written without a tenant filter returns only that tenant's rows. The transaction wrapper also guarantees that the connection is released.",
    "difficulty": "Hard",
    "tags": [
      "PostgreSQL",
      "Row-Level Security",
      "Transaction",
      "Node.js"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-kafka-idempotent-consumer",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Write an idempotent Kafka consumer that stores readings.",
    "answer": "```ts\nawait consumer.run({\n  eachMessage: async ({ message }) => {\n    const reading = JSON.parse(message.value!.toString());\n    await pool.query(\n      `INSERT INTO readings (tenant_id, point_id, ts, value)\n       VALUES ($1, $2, $3, $4)\n       ON CONFLICT (point_id, ts) DO UPDATE SET value = EXCLUDED.value`,\n      [reading.tenantId, reading.pointId, reading.ts, reading.value],\n    );\n  },\n});\n```\n\n**Explanation:** The consumer commits its offset only after the handler finishes, so a crash causes the message to be delivered again, which is at-least-once delivery. The upsert on the point and timestamp makes the reprocessing harmless, so duplicates change nothing. For throughput, I would batch inserts, for correctness I would send messages that cannot be parsed to a dead-letter topic instead of blocking the partition, and I would monitor consumer lag.",
    "difficulty": "Hard",
    "tags": [
      "Kafka",
      "Idempotency",
      "PostgreSQL",
      "ON CONFLICT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-express-idempotency-middleware",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Write an idempotency middleware for POST requests.",
    "answer": "```ts\nimport { Request, Response, NextFunction } from 'express';\n\ntype Saved = { status: number; body: unknown };\nconst store = new Map<string, Saved | 'in-progress'>();\n\nexport function idempotent(req: Request, res: Response, next: NextFunction) {\n  const key = req.header('Idempotency-Key');\n  if (!key) return res.status(400).json({ message: 'Idempotency-Key header is required' });\n\n  const cacheKey = `${req.method}:${req.originalUrl}:${key}`;\n  const existing = store.get(cacheKey);\n  if (existing === 'in-progress') return res.status(409).json({ message: 'Request is still being processed' });\n  if (existing) return res.status(existing.status).json(existing.body);\n\n  store.set(cacheKey, 'in-progress');\n  const originalJson = res.json.bind(res);\n  res.json = ((body: unknown) => {\n    store.set(cacheKey, { status: res.statusCode, body });\n    return originalJson(body);\n  }) as Response['json'];\n  res.on('close', () => {\n    if (store.get(cacheKey) === 'in-progress') store.delete(cacheKey);\n  });\n  next();\n}\n```\n\n**Explanation:** The first request with a key is marked as in progress, and its response is saved when it completes. A repeat of the same key returns the saved response without repeating the work, and a repeat that arrives while the first is still running gets status 409. If the request fails before responding, the in-progress marker is removed so the client can retry. In production, the store would be Redis using `SET key value NX EX`, or a database table with a unique constraint, the entries would expire after about a day, and the middleware would also store a hash of the request body, so that reusing a key with a different payload is rejected.",
    "difficulty": "Hard",
    "tags": [
      "Express",
      "Idempotency",
      "Middleware"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-express-webhook-hmac",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Verify a webhook signature in Express.",
    "answer": "```ts\nimport express from 'express';\nimport { createHmac, timingSafeEqual } from 'crypto';\n\napp.post('/webhooks/provider', express.raw({ type: 'application/json' }), (req, res) => {\n  const received = Buffer.from(req.header('x-signature') ?? '', 'hex');\n  const expected = createHmac('sha256', process.env.WEBHOOK_SECRET!).update(req.body).digest();\n  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {\n    return res.sendStatus(401);\n  }\n  const event = JSON.parse(req.body.toString('utf8'));\n  // save event.id with a unique constraint, enqueue the work, then answer quickly\n  res.sendStatus(200);\n});\n```\n\n**Explanation:** The signature is computed over the exact raw bytes of the body, so the route must use `express.raw` instead of the JSON parser, otherwise re-serialising changes the bytes and the check fails. `timingSafeEqual` avoids leaking information through comparison time, and it throws when the two buffers differ in length, which is why the length is compared first. After verification, the handler stores the event ID with a unique constraint to ignore duplicates, hands the work to a queue and responds quickly.",
    "difficulty": "Medium",
    "tags": [
      "Express",
      "Webhooks",
      "HMAC",
      "timingSafeEqual"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-inmemory-job-queue-dlq",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Build an in-memory job queue with concurrency, retries and a dead-letter list.",
    "answer": "```ts\ntype Job<T> = { id: string; data: T; attempts: number };\n\nclass JobQueue<T> {\n  private waiting: Job<T>[] = [];\n  private active = 0;\n  readonly dead: Job<T>[] = [];\n\n  constructor(\n    private worker: (data: T) => Promise<void>,\n    private concurrency = 2,\n    private maxAttempts = 3,\n    private baseMs = 200,\n  ) {}\n\n  add(id: string, data: T) {\n    this.waiting.push({ id, data, attempts: 0 });\n    this.pump();\n  }\n\n  private pump() {\n    while (this.active < this.concurrency && this.waiting.length > 0) {\n      const job = this.waiting.shift()!;\n      this.active++;\n      this.run(job).finally(() => { this.active--; this.pump(); });\n    }\n  }\n\n  private async run(job: Job<T>) {\n    try {\n      await this.worker(job.data);\n    } catch {\n      job.attempts++;\n      if (job.attempts >= this.maxAttempts) { this.dead.push(job); return; }\n      const delay = this.baseMs * 2 ** (job.attempts - 1);\n      setTimeout(() => { this.waiting.push(job); this.pump(); }, delay);\n    }\n  }\n}\n```\n\n**Explanation:** The `pump` method starts jobs until the concurrency limit is reached, and every finished job triggers another `pump`, so the queue stays busy without exceeding the limit. A failed job is retried after an exponentially growing delay, and the retry does not hold a concurrency slot while it waits. After the maximum number of attempts, the job moves to the dead-letter list. You should say that a real system would use BullMQ with Redis, because this version loses jobs on a crash, and that handlers must be idempotent because retries can run a job more than once.",
    "difficulty": "Hard",
    "tags": [
      "Job Queue",
      "Concurrency",
      "Retries",
      "Dead-Letter Queue"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-express-paginated-validated-orders",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Build a paginated, validated orders endpoint.",
    "answer": "```ts\napp.get('/orders', async (req, res) => {\n  const limit = Math.min(Number(req.query.limit) || 20, 100);\n  const cursor = req.query.cursor === undefined ? null : Number(req.query.cursor);\n  if (cursor !== null && !Number.isInteger(cursor)) {\n    return res.status(400).json({ message: 'cursor must be an integer' });\n  }\n  const { rows } = await pool.query(\n    'SELECT id, customer_id, total FROM orders WHERE ($1::bigint IS NULL OR id < $1) ORDER BY id DESC LIMIT $2',\n    [cursor, limit + 1],\n  );\n  const hasMore = rows.length > limit;\n  const items = hasMore ? rows.slice(0, limit) : rows;\n  res.json({ items, nextCursor: hasMore ? items[items.length - 1].id : null });\n});\n```\n\n**Explanation:** This uses cursor pagination, which stays fast on large tables and is stable when new rows arrive, unlike offset pagination. The query asks for one extra row to learn whether another page exists without running a count query. The limit is capped to protect the database, input is validated, and values are passed as query parameters, which prevents SQL injection. The query is fast only if `id` is indexed, which a primary key already provides.",
    "difficulty": "Medium",
    "tags": [
      "Express",
      "Cursor Pagination",
      "Zod"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-stream-csv-to-ndjson",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Convert a huge CSV file to newline-delimited JSON without loading it into memory.",
    "answer": "```ts\nimport { createReadStream, createWriteStream } from 'fs';\nimport { createInterface } from 'readline';\n\nasync function csvToNdjson(input: string, output: string) {\n  const lines = createInterface({ input: createReadStream(input), crlfDelay: Infinity });\n  const out = createWriteStream(output);\n  let headers: string[] | null = null;\n\n  for await (const line of lines) {\n    if (!headers) { headers = line.split(','); continue; }\n    const values = line.split(',');\n    const record = Object.fromEntries(headers.map((h, i) => [h, values[i]]));\n    if (!out.write(JSON.stringify(record) + '\\n')) {\n      await new Promise((resolve) => out.once('drain', resolve));\n    }\n  }\n  out.end();\n}\n```\n\n**Explanation:** The file is read line by line, so memory use stays flat regardless of file size. When `write` returns `false`, the output buffer is full, so the loop waits for the `drain` event, which is backpressure in practice. The simple `split(',')` breaks on quoted fields that contain commas, so a real solution would use a CSV parsing library, and the error handling and closing of both streams would be done with `pipeline`.",
    "difficulty": "Medium",
    "tags": [
      "Streams",
      "CSV",
      "NDJSON",
      "Backpressure"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-payment-webhook-db-tx",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Process a payment webhook idempotently inside a database transaction.",
    "answer": "```ts\napp.post('/webhooks/payments', express.raw({ type: 'application/json' }), async (req, res) => {\n  if (!isValidSignature(req.body, req.header('x-signature'))) return res.sendStatus(401);\n  const event = JSON.parse(req.body.toString('utf8'));\n\n  const client = await pool.connect();\n  try {\n    await client.query('BEGIN');\n    const inserted = await client.query(\n      'INSERT INTO webhook_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',\n      [event.id],\n    );\n    if (inserted.rowCount === 1 && event.type === 'payment.captured') {\n      await client.query(\n        `UPDATE orders SET status = 'paid', paid_at = now()\n         WHERE gateway_order_id = $1 AND status <> 'paid'`,\n        [event.data.orderId],\n      );\n    }\n    await client.query('COMMIT');\n    res.sendStatus(200);\n  } catch (err) {\n    await client.query('ROLLBACK');\n    res.sendStatus(500);\n  } finally {\n    client.release();\n  }\n});\n```\n\n**Explanation:** The event ID is inserted with a unique constraint in the same transaction as the order update, so either both happen or neither does, and a duplicate delivery inserts nothing and changes nothing but still receives a 200 response. The update only moves an order that is not yet paid, which protects against out-of-order events. Returning 500 on failure makes the provider retry later. A more complete version would check how many rows the update touched and park the event if the order does not exist yet, and would do slow work in a queue after the commit.",
    "difficulty": "Hard",
    "tags": [
      "Webhooks",
      "Payments",
      "Transactions",
      "Idempotency"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-express-firebase-verify-middleware",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Write Express middleware that verifies a Firebase ID token.",
    "answer": "```ts\nimport { getAuth } from 'firebase-admin/auth';\nimport { Request, Response, NextFunction } from 'express';\n\nexport async function firebaseAuth(req: Request, res: Response, next: NextFunction) {\n  const header = req.header('authorization') ?? '';\n  const token = header.startsWith('Bearer ') ? header.slice(7) : null;\n  if (!token) return res.status(401).json({ message: 'Missing token' });\n  try {\n    const decoded = await getAuth().verifyIdToken(token, true);\n    (req as any).user = { uid: decoded.uid, role: decoded.role };\n    next();\n  } catch {\n    res.status(401).json({ message: 'Invalid or expired token' });\n  }\n}\n```\n\n**Explanation:** The Admin SDK checks the signature, expiry, audience and issuer of the token, and the second argument also checks whether the user's tokens were revoked, at the cost of an extra call. The user ID and the role come only from the verified token and never from the request body. Roles are custom claims that the backend sets through the Admin SDK, and a route that needs a particular role can check `req.user.role` in a second middleware.",
    "difficulty": "Medium",
    "tags": [
      "Express",
      "Firebase Auth",
      "Middleware"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-socketio-rooms-redis-adapter",
    "topic": "Coding",
    "category": "Node Coding",
    "question": "Set up authenticated Socket.IO with rooms and the Redis adapter.",
    "answer": "```ts\nimport { Server } from 'socket.io';\nimport { createAdapter } from '@socket.io/redis-adapter';\nimport { createClient } from 'redis';\n\nconst io = new Server(httpServer, { cors: { origin: process.env.APP_ORIGIN } });\nconst pub = createClient({ url: process.env.REDIS_URL });\nconst sub = pub.duplicate();\nawait Promise.all([pub.connect(), sub.connect()]);\nio.adapter(createAdapter(pub, sub));\n\nio.use(async (socket, next) => {\n  try {\n    const user = await verifyToken(socket.handshake.auth.token);\n    socket.data.userId = user.uid;\n    next();\n  } catch {\n    next(new Error('unauthorized'));\n  }\n});\n\nio.on('connection', (socket) => {\n  socket.join(`user:${socket.data.userId}`);\n});\n\n// from any server instance:\nio.to(`user:${userId}`).emit('notification', payload);\n```\n\n**Explanation:** The handshake middleware rejects unauthenticated connections before any event is processed, and the user ID is stored on the socket from the verified token. Each user joins a private room, so any server instance can notify a user with one call, and the Redis adapter delivers that event to whichever server holds the user's connection. The CORS origin is an explicit allow-list, and in production the load balancer must support WebSockets and sticky sessions if long polling is enabled.",
    "difficulty": "Hard",
    "tags": [
      "Socket.IO",
      "Redis Adapter",
      "JWT",
      "Rooms"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-sql-coding-1mvmzqx",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Write a SQL JOIN to get employees with their department names.",
    "answer": "SELECT e.name, d.name AS department\nFROM employees e\nINNER JOIN departments d ON d.id = e.department_id;",
    "difficulty": "Easy",
    "tags": [
      "SQL",
      "JOIN"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-sql-coding-20n7vz",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Write SQL to count rows per group.",
    "answer": "SELECT department_id, COUNT(*) AS employee_count\nFROM employees\nGROUP BY department_id\nHAVING COUNT(*) > 5;",
    "difficulty": "Easy",
    "tags": [
      "SQL",
      "GROUP BY"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-sql-coding-168m4fc",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Find duplicate emails.",
    "answer": "SELECT email, COUNT(*) FROM users GROUP BY email HAVING COUNT(*) > 1;",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-sql-coding-1z0ktqg",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Find the second highest salary with a subquery.",
    "answer": "SELECT MAX(salary) FROM employee WHERE salary < (SELECT MAX(salary) FROM employee);",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-sql-coding-zvs1qw",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Find the second highest salary using a window function.",
    "answer": "SELECT salary\nFROM (\n  SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk\n  FROM employees\n) t\nWHERE rnk = 2;",
    "difficulty": "Medium",
    "tags": [
      "SQL",
      "window"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-sql-coding-eq7gdb",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Get top 5 salaries.",
    "answer": "SELECT * FROM employee ORDER BY salary DESC LIMIT 5;",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-sql-coding-15k7275",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Paginate SQL results with LIMIT and OFFSET.",
    "answer": "SELECT * FROM users\nORDER BY id\nLIMIT 10 OFFSET 20;",
    "difficulty": "Easy",
    "tags": [
      "SQL",
      "pagination"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-sql-hourly-agg-latest-reading",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Write SQL for hourly aggregates and for the latest reading of each point.",
    "answer": "```sql\nSELECT date_trunc('hour', ts) AS bucket,\n       avg(value) AS avg_value,\n       min(value) AS min_value,\n       max(value) AS max_value\nFROM readings\nWHERE point_id = $1 AND ts >= now() - interval '7 days'\nGROUP BY bucket\nORDER BY bucket;\n\nSELECT DISTINCT ON (point_id) point_id, ts, value\nFROM readings\nWHERE point_id = ANY($1)\nORDER BY point_id, ts DESC;\n```\n\n**Explanation:** The first query groups readings into hourly buckets and returns the average, minimum and maximum for a week, and the time filter lets partition pruning skip old partitions. The second query uses `DISTINCT ON` to return only the newest row for each point, and it is fast with an index on the point and timestamp in descending order. For dashboards that run these queries often, I would precompute the aggregates in a rollup table or a continuous aggregate.",
    "difficulty": "Medium",
    "tags": [
      "SQL",
      "PostgreSQL",
      "DISTINCT ON",
      "date_trunc"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-sql-share-of-spend-inactive-customers",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "Write SQL for share of total spend and for customers with no recent orders.",
    "answer": "```sql\nSELECT customer_id,\n       SUM(total) AS spend,\n       ROUND(100.0 * SUM(total) / SUM(SUM(total)) OVER (), 2) AS pct_of_total,\n       RANK() OVER (ORDER BY SUM(total) DESC) AS spend_rank\nFROM orders\nGROUP BY customer_id;\n\nSELECT c.id, c.name\nFROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.id AND o.created_at >= now() - interval '30 days'\n);\n```\n\n**Explanation:** The first query groups by customer and then applies window functions over the grouped result, so `SUM(SUM(total)) OVER ()` gives the grand total for the percentage, and `RANK` orders customers by spend. The second query uses `NOT EXISTS`, which is clear and performs well with an index on `orders(customer_id, created_at)`. It also handles customers with no orders at all, which a naive inner join would miss.",
    "difficulty": "Medium",
    "tags": [
      "SQL",
      "Window Functions",
      "NOT EXISTS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-sql-customers-never-ordered",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "SQL: Find customers who have never placed an order.",
    "answer": "```sql\nSELECT c.id, c.name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL;\n```",
    "difficulty": "Easy",
    "tags": [
      "SQL",
      "LEFT JOIN",
      "NOT EXISTS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-sql-top-3-earners-dept",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "SQL: Find the top 3 earners in each department.",
    "answer": "```sql\nSELECT * FROM (\n  SELECT name, dept, salary,\n         DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS rnk\n  FROM employees\n) t\nWHERE rnk <= 3;\n```",
    "difficulty": "Medium",
    "tags": [
      "SQL",
      "DENSE_RANK",
      "Window Functions"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-sql-running-total-per-day",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "SQL: Compute a running total of order amounts per day.",
    "answer": "```sql\nSELECT created_at::date AS day,\n       SUM(total) AS daily_total,\n       SUM(SUM(total)) OVER (ORDER BY created_at::date) AS running_total\nFROM orders\nGROUP BY created_at::date\nORDER BY day;\n```",
    "difficulty": "Medium",
    "tags": [
      "SQL",
      "Window Functions",
      "SUM OVER"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-mongo-agg-total-spend",
    "topic": "Coding",
    "category": "SQL Coding",
    "question": "MongoDB aggregation: total spend and order count per customer, highest first",
    "answer": "```js\ndb.orders.aggregate([\n  { $match: { status: 'completed' } },\n  { $group: { _id: '$customerId', totalSpend: { $sum: '$total' }, orders: { $sum: 1 } } },\n  { $sort: { totalSpend: -1 } },\n  { $limit: 10 },\n  { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'customer' } },\n]);\n```\n\nPut `$match` first so it can use an index and reduce the documents the later stages process.",
    "difficulty": "Medium",
    "tags": [
      "MongoDB",
      "Aggregation Pipeline"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-debugging-vo9r7k",
    "topic": "Coding",
    "category": "Debugging",
    "question": "What is wrong with useEffect(() => { fetchUsers(); }); without a dependency array?",
    "answer": "// Broken\nuseEffect(() => {\n  fetchUsers();\n});\n\n// Fixed\nuseEffect(() => {\n  fetchUsers();\n}, []);",
    "difficulty": "Medium",
    "tags": [
      "React",
      "debugging"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-debugging-1160mka",
    "topic": "Coding",
    "category": "Debugging",
    "question": "What is wrong with users.map(user => { <div>{user.name}</div> });?",
    "answer": "// Broken\nusers.map(user => {\n  <div>{user.name}</div>\n});\n\n// Fixed\nusers.map((user) => (\n  <div key={user.id}>{user.name}</div>\n));",
    "difficulty": "Easy",
    "tags": [
      "React",
      "debugging"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "coding-debugging-505hnx",
    "topic": "Coding",
    "category": "Debugging",
    "question": "Why does setCount(count + 1); setCount(count + 1); only increment once?",
    "answer": "// Broken\nsetCount(count + 1);\nsetCount(count + 1); // still based on old count\n\n// Fixed\nsetCount((prev) => prev + 1);\nsetCount((prev) => prev + 1);",
    "difficulty": "Medium",
    "tags": [
      "React",
      "debugging"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "coding-prep-checklist",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-out-node-event-loop",
    "topic": "Coding",
    "category": "Output Prediction",
    "question": "What does this Node.js event loop snippet print (sync vs process.nextTick vs Promise vs setTimeout vs setImmediate)?",
    "answer": "```js\nconsole.log('start');\nsetTimeout(() => console.log('timeout'), 0);\nsetImmediate(() => console.log('immediate'));\nprocess.nextTick(() => console.log('nextTick'));\nPromise.resolve().then(() => console.log('promise'));\n(async () => {\n  console.log('async start');\n  await null;\n  console.log('async end');\n})();\nconsole.log('end');\n```\n\n**Explanation:** The output begins with `start`, `async start` and `end`, because all synchronous code runs first and an async function runs synchronously until its first `await`. Then the `nextTick` queue runs, which prints `nextTick`, and after that the promise microtasks run in the order they were queued, which prints `promise` and then `async end`. Finally the event loop reaches the timers and check phases, printing `timeout` and `immediate`. From the main module the order of those last two is not guaranteed, although `timeout` usually comes first, and you should say so.",
    "difficulty": "Hard",
    "tags": [
      "Node.js",
      "Event Loop",
      "nextTick",
      "Promises"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-out-var-vs-let-loop",
    "topic": "Coding",
    "category": "Output Prediction",
    "question": "What does var vs let inside a for-loop with setTimeout print, and why?",
    "answer": "```js\nfor (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 0);\n}\n```\n\n**Answer:** `3 3 3`. `var` is function scoped, so all three callbacks share one `i`, and it is already 3 when the timers fire. Changing `var` to `let` prints `0 1 2`, because `let` creates a new binding for each loop iteration.",
    "difficulty": "Easy",
    "tags": [
      "JavaScript",
      "Closures",
      "var",
      "let"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-out-hoisting-tdz",
    "topic": "Coding",
    "category": "Output Prediction",
    "question": "What does accessing var vs let before its declaration print (hoisting vs temporal dead zone)?",
    "answer": "```js\nconsole.log(a);\nvar a = 1;\n\nconsole.log(b);\nlet b = 2;\n```\n\n**Answer:** The first prints `undefined` because `var` declarations are hoisted and initialised with `undefined`. The second throws `ReferenceError`, because `let` is hoisted but sits in the temporal dead zone until its declaration line runs.",
    "difficulty": "Easy",
    "tags": [
      "JavaScript",
      "Hoisting",
      "TDZ",
      "let"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-out-coercion-quirks",
    "topic": "Coding",
    "category": "Output Prediction",
    "question": "Predict the JavaScript output of floating point math, typeof null, and array/string coercion.",
    "answer": "```js\nconsole.log(0.1 + 0.2 === 0.3);\nconsole.log(typeof null);\nconsole.log([] + []);\nconsole.log([1, 2, 3] + [4]);\nconsole.log('5' - 2, '5' + 2);\n```\n\n**Answer:** `false` (floating point error: the sum is 0.30000000000000004), `'object'` (a long-standing language quirk), `''` (both arrays become empty strings), `'1,2,34'` (arrays become strings and are concatenated), and `3 '52'` (minus converts to numbers, plus concatenates when one side is a string).",
    "difficulty": "Easy",
    "tags": [
      "JavaScript",
      "Type Coercion",
      "Floating Point"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-out-arrow-vs-regular-this",
    "topic": "Coding",
    "category": "Output Prediction",
    "question": "What does regular method vs arrow function this binding print inside an object literal?",
    "answer": "```js\nconst obj = {\n  name: 'A',\n  regular() { return this.name; },\n  arrow: () => this.name,\n};\nconsole.log(obj.regular(), obj.arrow());\n```\n\n**Answer:** `'A' undefined`. A regular method gets `this` from how it is called (`obj`). An arrow function has no `this` of its own and uses the one from where it was defined, which here is the module scope, not `obj`.",
    "difficulty": "Easy",
    "tags": [
      "JavaScript",
      "this",
      "Arrow Functions"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-out-async-await-order",
    "topic": "Coding",
    "category": "Output Prediction",
    "question": "What does calling an async function with await null log in order?",
    "answer": "```js\nasync function f() {\n  console.log('1');\n  await null;\n  console.log('2');\n}\nconsole.log('3');\nf();\nconsole.log('4');\n```\n\n**Answer:** `3 1 4 2`. `f()` runs synchronously until its first `await`, so it prints 1. The rest of the function is queued as a microtask, so 4 prints first and 2 comes last.",
    "difficulty": "Easy",
    "tags": [
      "JavaScript",
      "async/await",
      "Microtasks"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-valid-parentheses",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Valid parentheses in TypeScript/JavaScript.",
    "answer": "Given a string of `()[]{}`, check if brackets are balanced.\n\n```ts\nfunction isValid(s: string): boolean {\n  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };\n  const stack: string[] = [];\n  for (const ch of s) {\n    if (ch in pairs) {\n      if (stack.pop() !== pairs[ch]) return false;\n    } else {\n      stack.push(ch);\n    }\n  }\n  return stack.length === 0;\n}\n```\n\n**Complexity:** O(n) time, O(n) space. Push opening brackets; every closing bracket must match the most recent opening one.",
    "difficulty": "Easy",
    "tags": [
      "Stack",
      "Strings",
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-first-unique-char",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "First non-repeating character in a string.",
    "answer": "```ts\nfunction firstUnique(s: string): number {\n  const count = new Map<string, number>();\n  for (const ch of s) count.set(ch, (count.get(ch) ?? 0) + 1);\n  for (let i = 0; i < s.length; i++) {\n    if (count.get(s[i]) === 1) return i;\n  }\n  return -1;\n}\n```\n\n**Complexity:** O(n) time, O(k) space where k is the alphabet size. Two passes: count, then find the first with count 1.",
    "difficulty": "Easy",
    "tags": [
      "Hash Map",
      "Strings",
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-palindrome-alnum",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Check if a string is a palindrome ignoring case and non-alphanumeric characters.",
    "answer": "```ts\nfunction isPalindrome(s: string): boolean {\n  let l = 0, r = s.length - 1;\n  const isAlnum = (c: string) => /[a-z0-9]/i.test(c);\n  while (l < r) {\n    while (l < r && !isAlnum(s[l])) l++;\n    while (l < r && !isAlnum(s[r])) r--;\n    if (s[l].toLowerCase() !== s[r].toLowerCase()) return false;\n    l++; r--;\n  }\n  return true;\n}\n```\n\n**Complexity:** O(n) time, O(1) space. Two pointers from both ends, skipping characters that do not count.",
    "difficulty": "Easy",
    "tags": [
      "Two Pointers",
      "Strings",
      "Palindrome"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-kadane-max-subarray",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Maximum subarray sum (Kadane's algorithm).",
    "answer": "```ts\nfunction maxSubArray(nums: number[]): number {\n  let best = nums[0], current = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    current = Math.max(nums[i], current + nums[i]);\n    best = Math.max(best, current);\n  }\n  return best;\n}\n```\n\n**Complexity:** O(n) time, O(1) space. At each element decide whether to extend the running subarray or start a new one at this element. For `[-2,1,-3,4,-1,2,1,-5,4]` the answer is 6 (`[4,-1,2,1]`).",
    "difficulty": "Medium",
    "tags": [
      "Kadane",
      "Dynamic Programming",
      "Arrays"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-merge-intervals",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Merge overlapping intervals.",
    "answer": "```ts\nfunction merge(intervals: number[][]): number[][] {\n  if (intervals.length === 0) return [];\n  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);\n  const result: number[][] = [sorted[0]];\n  for (let i = 1; i < sorted.length; i++) {\n    const last = result[result.length - 1];\n    if (sorted[i][0] <= last[1]) {\n      last[1] = Math.max(last[1], sorted[i][1]);\n    } else {\n      result.push(sorted[i]);\n    }\n  }\n  return result;\n}\n```\n\n**Complexity:** O(n log n) because of the sort. `[[1,3],[2,6],[8,10]]` becomes `[[1,6],[8,10]]`.",
    "difficulty": "Medium",
    "tags": [
      "Intervals",
      "Sorting",
      "Arrays"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-binary-search",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Implement binary search.",
    "answer": "```ts\nfunction binarySearch(arr: number[], target: number): number {\n  let lo = 0, hi = arr.length - 1;\n  while (lo <= hi) {\n    const mid = lo + Math.floor((hi - lo) / 2);\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}\n```\n\n**Complexity:** O(log n) time, O(1) space. The array must be sorted. Computing `mid` as `lo + (hi - lo) / 2` avoids overflow in languages with fixed-size integers.",
    "difficulty": "Easy",
    "tags": [
      "Binary Search",
      "Arrays"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-reverse-linked-list",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Reverse a singly linked list.",
    "answer": "```ts\nclass ListNode { constructor(public val: number, public next: ListNode | null = null) {} }\n\nfunction reverseList(head: ListNode | null): ListNode | null {\n  let prev: ListNode | null = null;\n  let cur = head;\n  while (cur) {\n    const next = cur.next;\n    cur.next = prev;\n    prev = cur;\n    cur = next;\n  }\n  return prev;\n}\n```\n\n**Complexity:** O(n) time, O(1) space. Save `next`, point `cur` backwards, then move both pointers forward.",
    "difficulty": "Easy",
    "tags": [
      "Linked List",
      "Pointers"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-lru-cache",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Implement an LRU cache in O(1) time.",
    "answer": "```ts\nclass LRUCache<K, V> {\n  private map = new Map<K, V>();\n  constructor(private capacity: number) {}\n\n  get(key: K): V | undefined {\n    if (!this.map.has(key)) return undefined;\n    const value = this.map.get(key)!;\n    this.map.delete(key);\n    this.map.set(key, value); // move to most recent\n    return value;\n  }\n\n  put(key: K, value: V): void {\n    if (this.map.has(key)) this.map.delete(key);\n    else if (this.map.size >= this.capacity) {\n      const oldest = this.map.keys().next().value as K;\n      this.map.delete(oldest);\n    }\n    this.map.set(key, value);\n  }\n}\n```\n\n**Complexity:** O(1) for both operations. A JavaScript `Map` remembers insertion order, so the first key is always the least recently used. The classic alternative is a hash map plus a doubly linked list.",
    "difficulty": "Hard",
    "tags": [
      "LRU Cache",
      "Map",
      "Data Structures"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-sliding-window-average",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Compute a sliding-window average over a stream of sensor readings.",
    "answer": "```ts\nclass SlidingAverage {\n  private items: { ts: number; v: number }[] = [];\n  private head = 0;\n  private sum = 0;\n\n  constructor(private windowMs: number) {}\n\n  add(ts: number, v: number): number {\n    this.items.push({ ts, v });\n    this.sum += v;\n    while (this.items[this.head].ts <= ts - this.windowMs) {\n      this.sum -= this.items[this.head].v;\n      this.head++;\n    }\n    if (this.head > 1000 && this.head * 2 > this.items.length) {\n      this.items = this.items.slice(this.head);\n      this.head = 0;\n    }\n    return this.sum / (this.items.length - this.head);\n  }\n}\n```\n\n**Explanation:** The class keeps a running sum and moves a head pointer past expired readings, so each reading is added once and removed once, which makes the cost constant on average for each new value. Using a head index avoids the slow `shift` operation on large arrays, and the occasional slice frees old entries. The assumptions to state are that readings arrive in time order, and that for out-of-order data you would use event-time windows in a stream processor.",
    "difficulty": "Medium",
    "tags": [
      "Sliding Window",
      "Streaming",
      "IoT"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-longest-substring-no-repeat",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Find the length of the longest substring without repeating characters.",
    "answer": "```ts\nfunction lengthOfLongestSubstring(s: string): number {\n  const lastSeen = new Map<string, number>();\n  let start = 0;\n  let best = 0;\n  for (let i = 0; i < s.length; i++) {\n    const previous = lastSeen.get(s[i]);\n    if (previous !== undefined && previous >= start) start = previous + 1;\n    lastSeen.set(s[i], i);\n    best = Math.max(best, i - start + 1);\n  }\n  return best;\n}\n```\n\n**Explanation:** This is a sliding window. The window start moves just past the previous occurrence of a repeated character, and the best length is updated at every step. It runs in linear time and uses space proportional to the alphabet size. For the input `abcabcbb` the answer is 3.",
    "difficulty": "Medium",
    "tags": [
      "Sliding Window",
      "Strings",
      "TypeScript"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-dsa-top-k-frequent",
    "topic": "Coding",
    "category": "Data Structures and Algorithms",
    "question": "Return the k most frequent numbers in an array.",
    "answer": "```ts\nfunction topKFrequent(nums: number[], k: number): number[] {\n  const freq = new Map<number, number>();\n  for (const n of nums) freq.set(n, (freq.get(n) ?? 0) + 1);\n\n  const buckets: number[][] = Array.from({ length: nums.length + 1 }, () => []);\n  for (const [n, count] of freq) buckets[count].push(n);\n\n  const result: number[] = [];\n  for (let c = buckets.length - 1; c >= 0 && result.length < k; c--) {\n    result.push(...buckets[c]);\n  }\n  return result.slice(0, k);\n}\n```\n\n**Explanation:** Counting takes linear time, and the bucket array, indexed by frequency, avoids sorting, so the whole solution is linear in time and space. The straightforward alternative is sorting the entries by count, which costs `n log n`, and a min-heap of size k costs `n log k`. Mentioning all three options shows that you understand the trade-offs.",
    "difficulty": "Medium",
    "tags": [
      "Bucket Sort",
      "Hash Map",
      "Arrays"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-nestjs-tenant-guard-decorator",
    "topic": "Coding",
    "category": "NestJS Coding",
    "question": "Write a NestJS guard and decorator that give controllers the tenant from the verified token.",
    "answer": "```ts\nimport { CanActivate, Controller, ExecutionContext, ForbiddenException, Get, Injectable, UseGuards, createParamDecorator } from '@nestjs/common';\n\n@Injectable()\nexport class TenantGuard implements CanActivate {\n  canActivate(ctx: ExecutionContext): boolean {\n    const req = ctx.switchToHttp().getRequest();\n    const tenantId = req.user?.tenantId; // set by the JWT guard from the verified token\n    if (!tenantId) throw new ForbiddenException('No tenant in token');\n    req.tenantId = tenantId;\n    return true;\n  }\n}\n\nexport const TenantId = createParamDecorator((_data: unknown, ctx: ExecutionContext) =>\n  ctx.switchToHttp().getRequest().tenantId as string);\n\n@Controller('equipment')\n@UseGuards(JwtAuthGuard, TenantGuard)\nexport class EquipmentController {\n  constructor(private readonly service: EquipmentService) {}\n\n  @Get()\n  list(@TenantId() tenantId: string) {\n    return this.service.list(tenantId);\n  }\n}\n```\n\n**Explanation:** The tenant comes only from the verified token and never from the request body or query, and the guard rejects a token without a tenant. The decorator gives each handler the tenant in a clean way, and the service passes it to every query. To avoid passing the tenant through every function, I would use `AsyncLocalStorage`, for example through the `nestjs-cls` package, and to enforce isolation in the database as well, I would combine this with PostgreSQL row-level security, as in the next problem.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "Guard",
      "Decorator",
      "Multi-Tenant"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-nestjs-post-dto-validation",
    "topic": "Coding",
    "category": "NestJS Coding",
    "question": "NestJS: Create a POST endpoint with DTO validation.",
    "answer": "```ts\n// create-order.dto.ts\nexport class CreateOrderDto {\n  @IsString() @IsNotEmpty() customerId: string;\n  @IsArray() @ArrayMinSize(1) items: string[];\n  @IsNumber() @Min(1) total: number;\n}\n\n// orders.controller.ts\n@Controller('orders')\nexport class OrdersController {\n  constructor(private readonly orders: OrdersService) {}\n\n  @Post()\n  create(@Body() dto: CreateOrderDto) {\n    return this.orders.create(dto);\n  }\n}\n\n// main.ts\napp.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));\n```\n\n`whitelist: true` strips properties not in the DTO, and `transform: true` converts payloads into DTO instances and types. Invalid input returns 400 before the service runs.",
    "difficulty": "Easy",
    "tags": [
      "NestJS",
      "DTO",
      "class-validator",
      "Controller"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-nestjs-timing-interceptor",
    "topic": "Coding",
    "category": "NestJS Coding",
    "question": "NestJS: Write an interceptor that logs how long each request takes.",
    "answer": "```ts\n@Injectable()\nexport class TimingInterceptor implements NestInterceptor {\n  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {\n    const start = Date.now();\n    const req = ctx.switchToHttp().getRequest();\n    return next.handle().pipe(\n      tap(() => console.log(`${req.method} ${req.url} ${Date.now() - start}ms`)),\n    );\n  }\n}\n```\n\nRegister it with `@UseInterceptors(TimingInterceptor)` on a controller or globally with `app.useGlobalInterceptors(...)`. Request order in Nest: middleware, guards, interceptors (before), pipes, handler, interceptors (after), exception filters on errors.",
    "difficulty": "Medium",
    "tags": [
      "NestJS",
      "Interceptor",
      "RxJS"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r1",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-fastapi-di-validation",
    "topic": "Coding",
    "category": "Python and FastAPI Coding",
    "question": "Write a FastAPI endpoint with validation and dependency injection.",
    "answer": "```python\nfrom fastapi import FastAPI, Depends, HTTPException\nfrom pydantic import BaseModel, Field\n\napp = FastAPI()\n\nclass AskRequest(BaseModel):\n    question: str = Field(min_length=3, max_length=500)\n    top_k: int = Field(default=5, ge=1, le=20)\n\ndef get_retriever():\n    return retriever_instance\n\n@app.post('/ask')\nasync def ask(body: AskRequest, retriever=Depends(get_retriever)):\n    chunks = await retriever.search(body.question, body.top_k)\n    if not chunks:\n        raise HTTPException(status_code=404, detail='No reliable article found')\n    answer = await generate_answer(body.question, chunks)\n    return {'answer': answer, 'references': [c.article_number for c in chunks]}\n```\n\n**Explanation:** The Pydantic model validates the request body and FastAPI returns a 422 error automatically if the question is too short or `top_k` is out of range. `Depends` supplies the retriever, so tests can replace it with a fake. When retrieval finds nothing, the endpoint returns a clear 404 instead of letting the model guess, and every answer includes its references. The endpoint is asynchronous, so the retriever and generator must be non-blocking, otherwise they should run in a thread pool.",
    "difficulty": "Medium",
    "tags": [
      "FastAPI",
      "Pydantic",
      "Depends",
      "Python"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-code-python-async-concurrent-fetch",
    "topic": "Coding",
    "category": "Python and FastAPI Coding",
    "question": "Fetch many URLs concurrently in Python with a limit.",
    "answer": "```python\nimport asyncio\nimport httpx\n\nasync def fetch_all(urls: list[str], limit: int = 5) -> list[dict]:\n    semaphore = asyncio.Semaphore(limit)\n    async with httpx.AsyncClient(timeout=10) as client:\n        async def fetch(url: str) -> dict:\n            async with semaphore:\n                response = await client.get(url)\n                response.raise_for_status()\n                return response.json()\n        return await asyncio.gather(*(fetch(u) for u in urls))\n```\n\n**Explanation:** All fetches are started together, but the semaphore lets only five run at a time, which protects the remote service and your own resources. One shared client reuses connections, and every request has a timeout. With `gather`, the first exception propagates, so if partial results are acceptable, pass `return_exceptions=True` and handle the failures afterwards. This is the same idea as the promise pool in Node.",
    "difficulty": "Medium",
    "tags": [
      "Python",
      "asyncio",
      "Semaphore",
      "httpx"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-melonleaf-r2",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "first-round-strategy-objective-and-mindset-ef7da90",
    "topic": "First Round Strategy",
    "category": "Objective and Mindset",
    "question": "What is the main objective for the first technical round?",
    "answer": "The objective is to clear the first round confidently by demonstrating communication, ownership, technical fundamentals, and problem-solving across project, architecture, coding, and behavioral discussions.",
    "difficulty": "Medium",
    "tags": [
      "First Round Strategy"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "first-round-strategy-objective-and-mindset-f2b4533",
    "topic": "First Round Strategy",
    "category": "Objective and Mindset",
    "question": "What do interviewers evaluate more than memorization?",
    "answer": "They prioritize communication, problem solving, technical fundamentals, project ownership, and system design thinking far more than memorized definitions.",
    "difficulty": "Medium",
    "tags": [
      "First Round Strategy"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "first-round-strategy-objective-and-mindset-cededeb",
    "topic": "First Round Strategy",
    "category": "Objective and Mindset",
    "question": "How should you frame most answers as a senior engineer?",
    "answer": "Use Problem -> Approach -> Implementation -> Result. Lead with business problem and measurable impact, not tool names.",
    "difficulty": "Medium",
    "tags": [
      "First Round Strategy"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "first-round-strategy-interview-behavior-5f413cb",
    "topic": "First Round Strategy",
    "category": "Interview Behavior",
    "question": "How should you handle unknown questions?",
    "answer": "Do not stop at 'I do not know'. Say you have not implemented it directly and explain your reasoning based on fundamentals and similar production scenarios.",
    "difficulty": "Medium",
    "tags": [
      "First Round Strategy"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "first-round-strategy-interview-behavior-f5d5e00",
    "topic": "First Round Strategy",
    "category": "Interview Behavior",
    "question": "What answer duration works best in first round interviews?",
    "answer": "Keep most answers to 30-60 seconds, then pause and let the interviewer drive follow-up depth.",
    "difficulty": "Medium",
    "tags": [
      "First Round Strategy"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "first-round-strategy-interview-behavior-3d0161b",
    "topic": "First Round Strategy",
    "category": "Interview Behavior",
    "question": "What is the golden rule while explaining technical work?",
    "answer": "Never explain technology in isolation. Explain Problem -> Solution -> Result with impact.",
    "difficulty": "Medium",
    "tags": [
      "First Round Strategy"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "hr-behavioral-motivation-and-fit-173xakt",
    "topic": "HR Behavioral",
    "category": "Motivation and Fit",
    "question": "Why are you looking for a change?",
    "answer": "I've enjoyed growing on complex integrations and AI/Insights platforms at my current company, and now I'm looking for a role with deeper architecture ownership, higher-scale distributed systems, and strong engineering leadership opportunities where I can stay hands-on while mentoring and driving long-term platform quality.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-motivation-and-fit-cff5oi",
    "topic": "HR Behavioral",
    "category": "Motivation and Fit",
    "question": "Why this company?",
    "answer": "Two things stand out: first, your stack—TypeScript, React/Next.js, Node.js/NestJS, PostgreSQL, and cloud-native Kubernetes—matches what I build with every day so I can contribute immediately. Second, the scale and real-world engineering challenges around reliability, multi-tenancy, and architecture ownership match the exact step I want next in my career.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-motivation-and-fit-18q00x9",
    "topic": "HR Behavioral",
    "category": "Motivation and Fit",
    "question": "Why should we hire you?",
    "answer": "My experience in Node.js, NestJS, React, and PostgreSQL maps directly to the role. I can contribute quickly on backend delivery, performance optimization, and production issue resolution while collaborating effectively across teams.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-01",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a project you are most proud of.",
    "answer": "Lead with the outcome, then your part. Example from my work, Meta Ops (CI Manager) in Tensai:\n\n- **Situation:** operations teams changed configuration items by hand across many client environments.\n- **Task:** I owned the self-service workflow.\n- **Action:** a guided wizard with validation, bulk CSV maintenance, a check that the linked ServiceNow task is open, an automatic push to the search index, and automatic task closure.\n- **Result:** more than 60% less manual business-as-usual effort.\n\nClose with what I would improve: move the browser-driven polling into a durable queue.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-02",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a technical disagreement with a teammate and how you resolved it.",
    "answer": "Pick a technical disagreement, never a personal one. Structure:\n\n1. State both positions fairly.\n2. Agree on how to decide: prototype, benchmark or a written trade-off.\n3. Decide, then disagree and commit.\n4. Share the result with a number.\n\nTopics from my work that fit, if one really happened to you: batching versus caching ServiceNow calls, or browser polling versus a server-side queue. Never imply the other person was simply wrong.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-03",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you disagreed with your manager or pushed back on a decision.",
    "answer": "Show backbone with respect.\n\n1. Say what the decision was and why you believed it was wrong, with data.\n2. Raise it privately and early, and offer an alternative.\n3. If the decision stayed, commit fully.\n4. Say what happened afterwards.\n\nThe signal: you can disagree and commit without resentment, and you escalate only what matters.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-04",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you pushed back on an unrealistic deadline or scope.",
    "answer": "Do not say \"it can't be done\". Structure:\n\n1. Break the work into parts and show which part drives the date.\n2. Offer options: cut scope, phase delivery, or add time or people.\n3. Agree on the trade-off with the stakeholder in writing.\n4. Deliver the agreed slice and report the result.\n\nExample shape: ship the core flow first and the bulk or edge cases in a second release.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-05",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you shipped a serious bug or caused a production incident.",
    "answer": "Own it completely, with no hedging. Structure:\n\n1. What broke, who was affected, and how you found out.\n2. Your first move: contain the impact (roll back or disable) before diagnosing.\n3. Root cause, in plain terms.\n4. What you changed so it cannot repeat: a test, an alert, a guard or a review step.\n\nUse a real incident and do not invent one. The worst answers blame someone else or pick a trivial mistake.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-06",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a project that failed, or a decision you would make differently.",
    "answer": "Pick something with real stakes and own it. Example of a decision I would revisit: CI Manager completes its work from the browser, polling for status and then closing the ServiceNow task, so closing the tab can strand a task open. I would move it to a server-side job queue with idempotent steps, retries and a dead-letter queue.\n\nEnd with evidence the lesson stuck: how you design later work differently now.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-07",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you made a decision with incomplete information.",
    "answer": "Frame the uncertainty explicitly:\n\n1. What you knew, what you assumed, and what was missing.\n2. What you validated quickly before committing.\n3. The decision, made reversible where possible.\n4. How you checked the assumptions afterwards and adjusted.\n\nThe signal is structured reasoning under pressure, not certainty.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-08",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "How do you handle ambiguity in requirements?",
    "answer": "1. Restate the goal and the success measure in one sentence and confirm it.\n2. List open questions and assumptions, and get the blocking ones answered first.\n3. Build the smallest slice that tests the riskiest assumption.\n4. Keep the design easy to change where the requirement is still vague.\n5. Write down what was decided and why.\n\nShow you move forward without waiting for perfect clarity.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-09",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you took ownership of something outside your responsibilities.",
    "answer": "Show initiative with judgment:\n\n1. What you noticed, and why it mattered to the customer or the team.\n2. Who you told, so you did not step on anyone.\n3. What you did and how you kept your own work on track.\n4. The result.\n\nA fit from my work: a weakness found while building tenant onboarding, such as the background step that needs a manual re-trigger if the service restarts, raised with a proposed fix of persisted status plus a retry job.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-10",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you improved a process or automated manual work.",
    "answer": "Strong fit with my work, with numbers:\n\n- **Ingestion automation:** getting knowledge ready for the RAG assistant dropped from 2-3 days to under 4 hours.\n- **Meta Ops:** more than 60% less manual business-as-usual effort.\n- **Tenant onboarding:** about 50% less setup effort.\n- **Pipeline monitoring:** over 60% less troubleshooting effort.\n\nStructure: a recurring pain point, a solution with a clear cost and benefit, how you got buy-in, and a measured result.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-11",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you influenced a decision without authority.",
    "answer": "1. You had data or a prototype, not just an opinion.\n2. You made the trade-off visible to the decision-makers.\n3. You found the person who could say yes and gave a clear recommendation, not a list of options.\n4. The decision changed and the result was measured.\n\nThe signal: you acted like a leader before you had the title.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-12",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you mentored someone.",
    "answer": "Show you diagnosed a specific gap, not \"they needed guidance\".\n\n1. The gap, for example reading query plans or designing an API.\n2. What you did: pairing, code review comments that teach, small stretch tasks.\n3. How you tracked progress.\n4. The outcome in them, such as owning a module or shipping without help.\n\nInterviewers check that you multiply the people around you.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-13",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "How do you handle code review comments you disagree with?",
    "answer": "1. Ask for the reasoning first. I may be missing context.\n2. Explain mine with evidence, such as a benchmark, a test or a link to the standard.\n3. Move a long thread to a short call.\n4. Accept good points quickly.\n5. Escalate only what really matters, such as correctness, security or data loss.\n\nHave one example where I changed my mind and one where I persuaded the reviewer.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-14",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you delivered under a tight deadline or pressure.",
    "answer": "1. The deadline and what was at stake.\n2. How you found the critical path and protected it from distractions.\n3. What you cut or deferred, and who agreed to it.\n4. Whether the quality bar held, and the result.\n\nShow calm prioritising rather than heroics. Mention what you would do to avoid the same crunch next time.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-15",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you simplified a complex problem.",
    "answer": "Example from my work, tenant onboarding:\n\n- **Problem:** creating a tenant means an isolated schema plus about twenty tables, and one long request risked timeouts.\n- **Simplification:** split it in two. A short synchronous phase creates the core tables and the first admin, so the user can sign in. A background phase creates the remaining tables and sends a notification.\n- **Safety:** a failure in phase one rolls back the schema and tenant record, so nothing is left orphaned.\n- **Result:** about 50% less setup effort.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-star-16",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you learned a new technology quickly.",
    "answer": "Example: building the ServiceNow support assistant meant learning retrieval-augmented generation in practice: learned sparse embeddings with ELSER, hybrid search in Elasticsearch, and wiring an LLM behind a provider switch.\n\nStructure:\n\n1. The deadline and why the technology was needed.\n2. How I learned: docs, a small prototype, tests with real data.\n3. What I shipped.\n4. What I would do differently, such as adding an evaluation set earlier.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "sottena.com, calibreos.com, meetingcopilot.tech, nortal.com, interviewing.io, igotanoffer.com (2026)",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-behavioral-questions-1acxar1",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Describe a challenging situation you handled.",
    "answer": "Situation: a production API became slow. Task: quickly identify root cause and stabilize service. Action: analyzed logs and execution plans, optimized SQL and indexing, validated performance. Result: response time improved and production stabilized.",
    "difficulty": "Medium",
    "tags": [
      "HR Behavioral"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "data/questions-data.js",
    "createdAt": "2026-12-17T19:01:18.684Z",
    "updatedAt": "2026-12-17T19:01:18.684Z"
  },
  {
    "id": "prep-lead-disagreement-po-team",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "Tell me about a time you disagreed with a product owner or another team.",
    "answer": "Describe a case where you understood the other side's goal, brought evidence such as a prototype, data or a risk assessment, and proposed options with trade-offs, instead of just saying no. Show that you reached a decision that served the business, and that you committed to it even where it was not your first choice.",
    "difficulty": "Medium",
    "tags": [
      "Behavioral",
      "Conflict Resolution",
      "STAR"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-comms-bug-reaches-prod",
    "topic": "HR Behavioral",
    "category": "Behavioral Questions",
    "question": "A bug from your change reaches production. How do you handle it?",
    "answer": "I would tell the team immediately and take ownership. I would mitigate first by rolling back or switching the feature off, and then fix the bug with a test that proves it is gone. Afterwards, I would join the blameless post-mortem to explain what happened, why it was not caught, and which concrete changes, such as a new test, check or pipeline step, will prevent it. A calm and factual response builds trust.",
    "difficulty": "Medium",
    "tags": [
      "Ownership",
      "Post-Mortem",
      "Incidents"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-career-questions-t2rw1u",
    "topic": "HR Behavioral",
    "category": "Career Questions",
    "question": "Where do you see yourself in five years?",
    "answer": "Over the next five years I want to grow into a Staff / Technical Lead role where I stay hands-on on critical architecture and code while raising the engineering bar for the team—owning system boundaries, guiding reliability and observability standards, and mentoring senior and mid-level developers.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-career-questions-17l4qmd",
    "topic": "HR Behavioral",
    "category": "Career Questions",
    "question": "What are your strengths?",
    "answer": "My core strengths are end-to-end full-stack ownership across TypeScript/Node.js/React/PostgreSQL, pragmatic performance debugging—like cutting ServiceNow API/DB bottlenecks by 40%—and turning ambiguous workflows into clean, reliable automation with strong error handling and observability.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-career-questions-11omy8l",
    "topic": "HR Behavioral",
    "category": "Career Questions",
    "question": "What is one weakness and how are you improving it?",
    "answer": "Earlier in my career I sometimes spent too long polishing low-impact abstractions or trying to fix everything before asking for alignment. I actively counter that now by timeboxing investigations, aligning early on scope and acceptance criteria with product, and shipping clean iterative slices guarded by tests and feature flags.",
    "difficulty": "Medium",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-050",
    "topic": "HR Behavioral",
    "category": "Career Questions",
    "question": "Walk me through your main contributions as a Senior Software Engineer on Tensai V3.",
    "answer": "I was a Senior Software Engineer on Tensai V3. My main areas were CI Manager, AIOps Maps Overview, the automation scorecard and bot drilldown, Service Insights and aging tickets, Delivery Health, ticket analysis, and cross-stack performance work.\n\nIn CI Manager I worked on the dynamic wizard, the inventory and maintenance flows, ServiceNow task validation and closure, and Elasticsearch indexing. In AIOps Maps I worked on the world map and NOC view, the parallel Elasticsearch correlation, and fixing component remounts.\n\nAcross the dashboards I worked on the IntegrationHub and Airflow factory, timezone-aware aging buckets, the ServiceNow query rewrites, and the weighted MTTR fix.",
    "difficulty": "Hard",
    "tags": [
      "personal-contributions",
      "senior-engineer",
      "summary",
      "ownership",
      "Role & Ownership Overview"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/metaops/inventory/ViewCIComponent.jsx",
      "data-integration-service/src/services/aiops-insights.service.part6.ts",
      "web/src/views/dashboards/aiops_insights/AvailabilityTab.jsx",
      "data-integration-service/src/services/scorecard-factory.ts",
      "data-integration-service/src/utils/snow-duration-agg.util.ts",
      "data-integration-service/src/utils/service-now-url.util.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-fit-six-vs-eight-years",
    "topic": "HR Behavioral",
    "category": "Career Questions",
    "question": "The job description asks for 7 to 8+ years and you have about six. Why are you a fit?",
    "answer": "\"My experience is about six years, but it is end to end: I've owned features from the UI through the API and database to deployment. The core of your list, TypeScript, Node.js, REST APIs, SQL and NoSQL databases, Docker and Kubernetes, is what I work with every day, so I can contribute from the first week. Where I'm newer, such as Angular or regulated documentation, I learn fast and I'm upfront about it.\" Say it calmly and move on; do not apologise for the number.",
    "difficulty": "Easy",
    "tags": [
      "Experience",
      "Role Fit"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-fit-react-to-angular",
    "topic": "HR Behavioral",
    "category": "Career Questions",
    "question": "We use Angular. You have React experience. How will you cope?",
    "answer": "\"The concepts transfer well, because both frameworks are built around components, inputs and state, routing, forms and TypeScript. The main difference is that Angular is a complete framework with dependency injection, RxJS, a command-line tool and decorators, while React is a library built around hooks. In practice I would map what I know to the Angular equivalents: component state or signals instead of `useState`, injectable services instead of Context, lifecycle hooks and RxJS subscriptions instead of `useEffect`, and the Angular Router instead of React Router. I have not shipped Angular to production, so I would start with a small feature, read the team's conventions and pair with a teammate on my first pull requests.\"",
    "difficulty": "Easy",
    "tags": [
      "Angular",
      "React",
      "TypeScript",
      "Adaptability"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-test-junit-mocha-adapt",
    "topic": "HR Behavioral",
    "category": "Career Questions",
    "question": "The JD lists JUnit and Mocha. Have you used them?",
    "answer": "I would be direct and say: \"My hands-on experience is with Jest. Mocha follows the same model with a different runner, using describe and it blocks, an assertion library such as Chai and a mocking library such as Sinon, so I can use it immediately. JUnit is the Java equivalent, and I understand the same concepts of the test lifecycle, assertions, mocking with Mockito, and running tests in CI.\"",
    "difficulty": "Easy",
    "tags": [
      "JUnit",
      "Mocha",
      "Jest",
      "Testing"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-fullstack-scenarios",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-experience",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "What leadership experience do you have?",
    "answer": "\"I would describe it through what I have actually done. I've owned modules and features end to end, proposed designs and explained their trade-offs, reviewed teammates' code, helped colleagues get unblocked, and coordinated with product, QA and other teams to deliver. I've not always had the lead title, and I'm upfront about that, but the work of a lead, which is making design decisions, setting the quality bar and owning delivery, is what I have been doing and want to do formally.\" Replace the general statements with two or three real examples from your own work, and remove anything that is not true for you.",
    "difficulty": "Medium",
    "tags": [
      "Leadership",
      "Ownership"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-vs-senior-ic",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "Why a lead role, and not just a senior individual contributor?",
    "answer": "\"I enjoy the technical work, and I have found that the biggest improvements often come from decisions made before coding starts, such as the design, the boundaries and the standards, and from helping others do their best work. This role keeps me hands-on, which matters to me, while letting me own those decisions and the delivery. I see leadership here as raising the quality and speed of the whole team and not as stepping away from the code.\"",
    "difficulty": "Medium",
    "tags": [
      "Leadership",
      "Career"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-adr-decisions",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you make and record an architecture decision?",
    "answer": "I start with the problem and the constraints: the requirements, the scale, the deadline, the team's skills and the risks. Then I list two or three realistic options, compare them on the criteria that matter, such as complexity, cost, performance, security and operability, and prefer the simplest option that meets the need. For decisions that are hard to reverse, such as data stores and service boundaries, I involve the team and write an architecture decision record covering the context, the options, the decision and its consequences. For reversible decisions I decide quickly. I test risky assumptions with a short proof of concept, explain the reasoning when I communicate the decision, and revisit it if the facts change.",
    "difficulty": "Medium",
    "tags": [
      "Architecture",
      "ADR",
      "Leadership"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-proof-of-concept",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you run a proof of concept?",
    "answer": "I begin by writing down the question the proof of concept must answer and the success criteria, such as latency under a given load, developer effort or cost. I timebox it, usually to a few days, build the smallest thing that can answer the question, and measure against a baseline instead of relying on impressions. At the end I document the results, the risks and a clear recommendation, and the team decides whether to adopt, adapt or drop the idea. I also decide explicitly whether the code will be thrown away or rebuilt properly, so that proof-of-concept shortcuts do not slip into production.",
    "difficulty": "Medium",
    "tags": [
      "PoC",
      "Architecture",
      "Delivery"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-code-reviews-standards",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you run code reviews and set engineering standards?",
    "answer": "I set standards through a short written guideline and through automation, so that reviews can focus on design and not on style: linting, formatting, type checking, tests with coverage on new code, and security scanning all run in the pipeline. A pull request template reminds authors to describe the change and the testing. In reviews I look at correctness, design fit, readability, tests, error handling, security and performance, I explain the reason behind each comment, and I separate blocking issues from suggestions. I keep pull requests small so reviews are quick, I hold my own code to the same standard, and I praise good work, because reviews should teach.",
    "difficulty": "Medium",
    "tags": [
      "Code Review",
      "Engineering Standards",
      "CI/CD"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-hands-on-balance",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you balance hands-on coding with lead responsibilities?",
    "answer": "I protect focused coding time and choose the work that suits it: complex or risky items on the critical path, and not small tasks that would make me a bottleneck. I delegate with enough context for others to own the result, I keep reviews within a working day so nobody waits for me, and I use short check-ins instead of long meetings. When a design problem is hard, I pair with the person who owns it, which teaches them and keeps me close to the code.",
    "difficulty": "Medium",
    "tags": [
      "Leadership",
      "Delegation",
      "Delivery"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-distributed-teams",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you plan and deliver with product, UX, QA and DevOps teams in different locations?",
    "answer": "I rely on written, shared artefacts and clear interfaces. Features are refined with product and UX before the sprint, with acceptance criteria that QA can test, and design documents and API contracts are agreed in writing so that teams can work in parallel. QA is involved early and test automation is part of the definition of done, and DevOps joins the discussion about deployment, configuration and monitoring before the feature is built, not after. I use overlap hours for decisions, asynchronous updates for everything else, regular demos to show progress, and a decision log so that nobody has to guess what was agreed.",
    "difficulty": "Medium",
    "tags": [
      "Cross-Team",
      "Product",
      "QA",
      "DevOps"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-technical-debt",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you manage technical debt?",
    "answer": "I make it visible by tracking it in the backlog with the impact and the risk, and I tie it to business outcomes, such as slower delivery or a higher chance of incidents, so that product can prioritise it. I reserve a steady share of each sprint for it, often around fifteen to twenty percent, fix small items together with the feature that touches them, and plan larger refactors as properly scoped work with a clear benefit. Prevention matters too: standards, reviews and tests keep new debt from accumulating.",
    "difficulty": "Medium",
    "tags": [
      "Technical Debt",
      "Prioritization"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-estimates-scope",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you handle estimates, changing scope and tight deadlines?",
    "answer": "I break the work into small pieces, estimate with ranges instead of single numbers, and list the risks and dependencies. When scope changes or a deadline is tight, I tell stakeholders early and offer options, such as reducing scope, moving the date or adding help, with the consequences of each, and I protect quality on critical paths such as security, payments and data integrity, while trimming nice-to-have features. I track progress in small increments, so that a slip becomes visible in days and not at the end.",
    "difficulty": "Medium",
    "tags": [
      "Estimation",
      "Scope Management",
      "Deadlines"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-consistent-quality",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you make sure a team delivers quality consistently?",
    "answer": "Quality is built into the process: a clear definition of done that includes tests, security checks, documentation and monitoring, a test pyramid with fast automated tests, pipeline gates that block merges when checks fail, feature flags and gradual rollouts for risky changes, and monitoring that tells us quickly if a release hurts users. Regular retrospectives turn incidents and escaped defects into process improvements.",
    "difficulty": "Medium",
    "tags": [
      "Quality",
      "Testing",
      "Feature Flags"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-influence-across-teams",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you influence a technical decision across teams?",
    "answer": "I write a short design proposal with the problem, options and trade-offs, gather feedback early from the affected teams, run a small proof of concept if the risk is high, and make it easy to say yes by showing the migration path and the benefits for them. I listen to objections, change the proposal when they are right, and record the final decision and the reasons.",
    "difficulty": "Medium",
    "tags": [
      "Influence",
      "Cross-Team",
      "Architecture"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "prep-lead-difficult-feedback",
    "topic": "HR Behavioral",
    "category": "Engineering Leadership",
    "question": "How do you give and receive difficult feedback?",
    "answer": "I give feedback promptly, privately and specifically, describing the behaviour and its impact and asking for the other person's view, followed by a clear next step. When I receive feedback, I listen without defending, ask for examples, thank the person, and show a visible change afterwards.",
    "difficulty": "Medium",
    "tags": [
      "Feedback",
      "Mentoring",
      "Leadership"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "prep-jci-lead",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "hr-behavioral-motivation-and-fit-1t0s2vw",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "Do you have any questions for us?",
    "answer": "Always ask two or three. Good areas for a senior role:\n\n- **Team structure:** who owns what, and how decisions get made.\n- **Architecture ownership:** how much of the design this role owns.\n- **Tech debt and quality:** how it is tracked and paid down.\n- **Delivery:** deployment cadence and release process.\n- **Production ownership:** on-call expectations and incident handling.\n- **Success:** what a strong first 90 days looks like.\n- **Growth:** the career path for this role.\n- **Pain:** the team's biggest problem right now.",
    "difficulty": "Easy",
    "tags": [
      "HR"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-01",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "What does success look like in this role in the first 90 days?",
    "answer": "**Why ask:** shows you plan to deliver, and exposes unclear expectations.\n\n- **Good sign:** concrete outcomes, a named first project, an onboarding plan.\n- **Red flag:** vague answer, or \"we will figure it out\".",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-02",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "How is the team structured, and who would I work with day to day?",
    "answer": "**Why ask:** tells you your real scope, seniority mix and who reviews your work.\n\n- Follow up: how many engineers, QA, product and design people; who decides priorities.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-03",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "How are architecture and technical decisions made here?",
    "answer": "**Why ask:** a senior role should shape design.\n\n- **Good sign:** written design docs or ADRs, open review, trade-offs recorded.\n- **Red flag:** decisions come only from above, or nobody owns them.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-04",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "How do you handle tech debt and refactoring?",
    "answer": "**Why ask:** shows whether quality is protected or always sacrificed to deadlines.\n\n- **Good sign:** debt tracked, time reserved each sprint, rewrites justified.\n- **Red flag:** \"we will fix it later\" with no owner.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-05",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "What does your delivery process look like: CI/CD, release cadence, rollbacks?",
    "answer": "**Why ask:** release maturity predicts day-to-day pain.\n\n- Follow up: how long from merge to production, how rollbacks work, feature flags, environments.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-06",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "What are the on-call and incident-handling expectations?",
    "answer": "**Why ask:** avoids surprises about work-life balance and ownership.\n\n- Follow up: rotation size, paging volume, post-incident reviews, whether they are blameless.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-07",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "How do you approach testing and code review?",
    "answer": "**Why ask:** shows quality culture.\n\n- Follow up: required test types, review turnaround, who can approve, how disagreements are settled.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-08",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "What is the biggest technical challenge the team faces right now?",
    "answer": "**Why ask:** shows the real problems you would own, and lets you link your experience to them.\n\nListen for scaling, reliability, legacy migration or data quality. Then relate one relevant example from your own work.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-09",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "How is the team using AI tools and LLMs, in the product and in daily development?",
    "answer": "**Why ask:** shows direction and openness to modern tooling.\n\n- Follow up: approved tools, data and security policy, how AI-generated code is reviewed.\n- Fits well if the role touches RAG or LLM features.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-10",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "How do you measure engineering performance and give feedback?",
    "answer": "**Why ask:** shows how growth and promotion work.\n\n- **Good sign:** regular one-to-ones, clear expectations, outcomes over hours.\n- **Red flag:** no formal feedback until review time.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-11",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "What does the career path look like for this role?",
    "answer": "**Why ask:** shows whether senior growth (staff, lead, architect) exists.\n\n- Follow up: how people moved into those roles recently, learning budget, conference or training support.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-12",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "How do engineering and product work together on priorities and scope?",
    "answer": "**Why ask:** unclear scope causes rework.\n\n- Follow up: who can say no, how roadmap changes reach engineers, how much input engineers have.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-13",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "What do you enjoy most about working here, and what would you change?",
    "answer": "**Why ask:** gets an honest, personal view of culture.\n\nPay attention to hesitation. Specific answers are usually more trustworthy than polished ones.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ask-interviewer-14",
    "topic": "Questions to Ask Interviewers",
    "category": "Questions to Ask",
    "question": "What are the next steps in the process, and is there anything about my background that gives you pause?",
    "answer": "**Why ask:** closes the interview confidently, gives timelines, and gives you a chance to address concerns on the spot.",
    "difficulty": "Easy",
    "tags": [],
    "companies": [],
    "code": "",
    "references": [],
    "source": "common senior-engineer interview guides (calibreos, nortal, sottena), 2026",
    "createdAt": "",
    "updatedAt": ""
  }
];
