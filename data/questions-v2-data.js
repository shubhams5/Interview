window.QUESTIONS_V2_DATA = [
  {
    "id": "first-round-intro-two-minute-introduction-gs4rpi",
    "topic": "First Round Intro",
    "category": "Two Minute Introduction",
    "question": "Tell me about yourself.",
    "answer": "I am a Senior Software Engineer with around six years of full-stack experience, mainly in Node.js, NestJS, TypeScript, React, and PostgreSQL. At Hexaware, I work on Tensai V3, a multi-tenant enterprise IT operations and ITSM analytics platform built on a React frontend and NestJS microservices, integrated with ServiceNow and Elasticsearch. My work covers backend APIs, ServiceNow query performance optimization, and CI Manager, a self-service module that automated CI onboarding, maintenance updates, and ServiceNow task closure and cut manual effort by around 60%. I have also built a ServiceNow knowledge-base RAG service using FastAPI, Elasticsearch ELSER, and an LLM, plus personal LLM automation projects. I am now looking for larger technical challenges with stronger architecture ownership.",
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
    "id": "first-round-intro-two-minute-introduction-8ibdyp",
    "topic": "First Round Intro",
    "category": "Two Minute Introduction",
    "question": "How should you summarize your current project in intro round?",
    "answer": "Tensai V3 gives enterprise customers role-scoped dashboards for IT operations, ITSM analytics, AIOps, CMDB governance, and automation ROI, pulling data from ServiceNow and Elasticsearch. It is a React frontend with NestJS microservices and PostgreSQL schema-per-tenant isolation. I contributed to modules such as CI Manager, AIOps Maps, Automation Scorecard, Service Insights, and Delivery Health, mainly on backend APIs, ServiceNow query optimization, and automation. Keep it to 30-60 seconds and end with the measurable impact.",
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
    "id": "first-round-intro-resume-walkthrough-1gul1gk",
    "topic": "First Round Intro",
    "category": "Resume Walkthrough",
    "question": "Walk me through your resume.",
    "answer": "I have around six years of experience. Currently at Hexaware I work on Tensai V3, an enterprise IT operations platform, covering CI Manager automation, ServiceNow-backed dashboards, and performance work, and I built a ServiceNow knowledge-base RAG service. Before that, I worked at Reliance Nippon Life Insurance on onboarding systems including Video KYC and DigiLocker integration. Earlier I worked on full-stack products like e-commerce, LMS, and billing systems. My stack includes Node.js, NestJS, React, PostgreSQL, MongoDB, Docker, and Kubernetes, and recently I have also worked with RAG and local LLMs.",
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
    "id": "first-round-intro-resume-walkthrough-1sptbg1",
    "topic": "First Round Intro",
    "category": "Resume Walkthrough",
    "question": "What are your current responsibilities?",
    "answer": "On Tensai V3 I handle API design and backend features in NestJS microservices, ServiceNow and Elasticsearch query optimization, production debugging, code reviews, frontend collaboration in React, and architecture discussions on topics like multi-tenancy and ServiceNow integration.",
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
    "id": "first-round-intro-resume-walkthrough-1aro8fy",
    "topic": "First Round Intro",
    "category": "Resume Walkthrough",
    "question": "Do you work independently end-to-end?",
    "answer": "Yes. I usually handle requirement understanding, API design, implementation, testing, and deployment support for assigned features.",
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
    "id": "TENSAI-001",
    "topic": "Current Project",
    "category": "Project Deep Dive",
    "question": "Can you give an overview of Tensai V3's business purpose and overall technical architecture?",
    "answer": "Tensai V3 is a multi-tenant enterprise IT operations platform covering ITSM analytics, AIOps, CMDB governance and automation ROI. It pulls data from ServiceNow, Elasticsearch, automation orchestrators, cloud providers and security tools into role- and business-unit-scoped dashboards. Architecturally it is a single-page React frontend over a set of backend services. Each service owns one concern: identity and tenant provisioning, widget orchestration over domain connectors, search access, a resilient ServiceNow gateway, notifications and an AI assistant. Data is isolated per tenant at the database schema level, secrets come from a managed vault, and cached authorization keeps requests fast.",
    "difficulty": "Hard",
    "tags": [
      "architecture",
      "microservices",
      "nestjs",
      "react",
      "multi-tenancy",
      "Platform Topology"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/package.json",
      "authentication-service/src/main.ts",
      "data-integration-service/src/main.ts",
      "elk-service/src/main.ts",
      "service-now-service/src/main.ts",
      "product-companion-service/src/main.ts",
      "notification-service/src/main.ts",
      "secureworks-service/src/main.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-002",
    "topic": "Current Project",
    "category": "Project Deep Dive",
    "question": "How does Tensai V3 route and execute System View widgets versus Custom or 360 View widgets?",
    "answer": "Two widget paths share one orchestration layer, kept separate on purpose. Curated System View dashboards each map to a dedicated connector that applies domain-specific aggregation and business rules on top of tenant configuration. Custom, BYOD and 360 View widgets are configuration-driven: each widget stores its data source and a transform spec, and a generic connector fetches the data and applies that spec. Curated dashboards can carry complex domain logic, while customer-defined widgets can be added without a code release.",
    "difficulty": "Hard",
    "tags": [
      "widget-pipeline",
      "connector-pattern",
      "system-view",
      "custom-view",
      "Widget Orchestration"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/controllers/data-integration-controller.ts",
      "data-integration-service/src/services/data-integration.service.ts",
      "data-integration-service/src/connectors/system-view-connector.ts",
      "data-integration-service/src/connectors/custom-view-connector.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-009",
    "topic": "Current Project",
    "category": "Platform Modules",
    "question": "How was AIOps Maps Overview implemented across the frontend and backend, including customer-specific features?",
    "answer": "AIOps Maps Overview shows infrastructure health on a world map. Tenant configuration decides whether the tab appears, so customer-specific features ship without forking the product. The backend runs several independent search queries in parallel for host locations, server locations, active incidents, and site and vessel metadata, then correlates down hosts with open incidents. A second map covers SD-WAN health and is parallelised the same way. The frontend draws health-coloured markers on an interactive geographic chart with zoom and export, and handles maritime customers with vessel markers.",
    "difficulty": "Hard",
    "tags": [
      "aiops",
      "maps-overview",
      "amcharts",
      "elasticsearch",
      "parallelism",
      "AIOps Maps Overview"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/dashboards/aiops_insights/MapsOverviewTab.jsx",
      "web/src/views/dashboards/aiops_insights/components/MapsChart.jsx",
      "web/src/views/dashboards/aiops_insights/multiMapView/MultiMapView.jsx",
      "web/src/views/dashboards/aiops_insights/multiMapView/DrillDownMap.jsx",
      "web/src/views/dashboards/aiops_insights/multiMapView/MapIncidents.jsx",
      "web/src/config/tenantWidgetConfig.js",
      "data-integration-service/src/services/aiops-insights.service.part6.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-010",
    "topic": "Current Project",
    "category": "Platform Modules",
    "question": "How do Automation Scorecard and Bot Drilldown route between IntegrationHub and Airflow, and how are ROI metrics calculated?",
    "answer": "The scorecard uses a factory keyed by each tenant's orchestrator. Tenants on IntegrationHub and tenants on Airflow get different data-access services that both feed one shared scorecard model. That model combines execution history with bot configuration such as manual hours and labour rates, then derives the ROI figures. Cost saved is manual hours times the rate. Time saved is total manual hours converted to seconds. Effort reduced compares the manual baseline against the automated mean time to resolve. Airflow history is read in pages, so large histories do not load at once.",
    "difficulty": "Hard",
    "tags": [
      "automation-scorecard",
      "bot-drilldown",
      "factory-pattern",
      "roi",
      "airflow",
      "Automation Scorecard & Bot Drilldown"
    ],
    "companies": [],
    "code": "",
    "references": [
      "data-integration-service/src/connectors/scorecard-insights-connector.ts",
      "data-integration-service/src/services/scorecard-factory.ts",
      "data-integration-service/src/services/scorecard.service.ts",
      "data-integration-service/src/services/scorecardIhubInsights.service.ts",
      "data-integration-service/src/services/scorecardAirflowInsights.service.ts",
      "web/src/views/automation/Scorecard/Home.jsx",
      "web/src/views/automation/Scorecard/subtabs/ROIInsights.jsx",
      "web/src/views/automation/Scorecard/subtabs/CategoryBotSavingsDrillDown.jsx",
      "web/src/views/automation/Scorecard/BotDrilldown.jsx",
      "web/src/views/automation/Scorecard/services/currencyService.js"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-011",
    "topic": "Current Project",
    "category": "Platform Modules",
    "question": "How do Service Insights and Aging Incidents & Tasks compute aging buckets and trend data, and what legacy pitfalls exist in the codebase?",
    "answer": "Aging buckets are computed on the server in the tenant's own timezone, so a ticket opened late in the evening does not shift a day. Buckets run from 0-2 days up to over 30 days. The frontend loads widgets in small staggered batches with long cache lifetimes, so a dashboard full of tabs does not flood ServiceNow. Legacy pitfall: an older aging tab was a mock with hard-coded rows and stayed reachable until it was explicitly blocked, while the real tab sat beside it. Lesson: remove old views from navigation and code in the same change, and check each view against live data.",
    "difficulty": "Hard",
    "tags": [
      "service-insights",
      "aging-tickets",
      "timezone",
      "cron",
      "servicenow",
      "Service Insights & Aging"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/dashboards/service_insights/ServiceInsights.jsx",
      "web/src/views/dashboards/service_insights/AgingIncidentsAndTasksTab.jsx",
      "web/src/views/dashboards/service_insights/AgingTicketsTab.jsx",
      "web/src/views/dashboards/service_insights/services/serviceInsightsWidgetDataService.jsx",
      "data-integration-service/src/services/serviceInsights.service.part1.ts",
      "data-integration-service/src/services/serviceInsights.service.part2.ts",
      "data-integration-service/src/services/serviceInsights.service.part12.ts",
      "data-integration-service/src/utils/snow-date.util.ts",
      "data-integration-service/docs/servicenow-dashboard-background-jobs.md"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-004",
    "topic": "Current Project",
    "category": "MetaOps and Optimization",
    "question": "What is Meta Ops (CI Manager), and how does it fit inside Tensai V3?",
    "answer": "Meta Ops is the module of Tensai I worked on most, and CI Manager is its self-service tool for managing configuration items: servers, devices and their monitoring settings. It is not a separate app. It reuses the same shell, authentication, encryption and backend services. Operations teams can onboard devices, change monitoring thresholds singly or in bulk, decommission items and schedule maintenance windows. Governance is built in: every change must link to an open ServiceNow change task, changes are reviewed before they go out, and the task is closed automatically once processing finishes. Impact: more than 60% less manual business-as-usual effort across client environments. Some customer domains hide the module by configuration.",
    "difficulty": "Hard",
    "tags": [
      "ci-manager",
      "metaops",
      "itsm",
      "governance",
      "Business Context & Integration"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/metaops/MetaOpsManager.jsx",
      "web/src/layouts/full/vertical/sidebar/MenuItems.js",
      "data-integration-service/src/connectors/service-managment-connector.ts",
      "data-integration-service/src/common/widget-code/service-management-widget-codes.enum.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-006",
    "topic": "Current Project",
    "category": "MetaOps and Optimization",
    "question": "Trace an end-to-end CI Manager action from ServiceNow SR validation through Elasticsearch push and ServiceNow task closure.",
    "answer": "The change request itself is created by a person in ServiceNow. The platform checks that it is open. The operator then fills in a dynamic, data-driven wizard whose steps, questions and tenant conditions come from shared reference data, and reviews a diff. Items under an active maintenance window stay locked until it ends. On submit, the change set is written to the search index where downstream automation picks it up. The platform then tracks the ServiceNow task, and once processing is complete it closes the task with a generated work note that records what changed. Each hop is a separate service, so each can fail and retry on its own.",
    "difficulty": "Hard",
    "tags": [
      "ci-manager",
      "servicenow",
      "elasticsearch",
      "polling",
      "workflow",
      "End-to-End Runtime Workflow"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/metaops/utils/guidEnums.js",
      "web/src/views/metaops/inventory/ReviewActionsComponent.jsx",
      "web/src/views/metaops/inventory/SRStatusDialog.jsx",
      "data-integration-service/src/services/service-management2.service.ts",
      "elk-service/src/app.service.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-007",
    "topic": "Current Project",
    "category": "MetaOps and Optimization",
    "question": "What production quirks, data-integrity bugs, and failure-handling mechanisms exist in CI Manager?",
    "answer": "Three areas. Data shape: the dynamic form can carry keys with stray whitespace or newlines, so keys are normalised and the form picks the non-empty match. Writes: each record is indexed with an immediate refresh, which makes results visible at once but costs throughput at scale. Partial failure: there is no two-phase commit across the search index and ServiceNow, so one system can show completed while the other lags. Troubleshooting follows the chain, not the symptom: check the index first to confirm the push arrived, then the ServiceNow task state to see whether closure ran, failed or never ran, then look for duplicate fields caused by key mismatch. The stronger fix for partial failure is an outbox pattern.",
    "difficulty": "Hard",
    "tags": [
      "ci-manager",
      "error-handling",
      "distributed-systems",
      "bugfix",
      "Error Handling & Edge Cases"
    ],
    "companies": [],
    "code": "",
    "references": [
      "web/src/views/metaops/inventory/ViewCIComponent.jsx",
      "web/src/views/metaops/inventory/CIManagementTable.jsx",
      "web/src/views/metaops/inventory/ReviewActionsComponent.jsx",
      "web/src/views/metaops/inventory/SRStatusDialog.jsx",
      "data-integration-service/src/services/service-management2.service.ts",
      "elk-service/src/app.service.ts"
    ],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-063",
    "topic": "Current Project",
    "category": "MetaOps and Optimization",
    "question": "How did you improve API and database query response times by up to 40%?",
    "answer": "The slowness came from too many large calls to ServiceNow and repeated work in the browser, so I fixed it in four layers.\n\n- **Query shape:** when a user picked the large non-managed queue group, the request listed hundreds of IDs and hit URL-length limits. I turned it into an exclusion filter against the small managed set, split unavoidable large ID lists into small parallel batches, and shortened over-long query URLs.\n- **Aggregation:** fixed the weighted MTTR calculation so zero-duration tickets no longer skewed the averages.\n- **Frontend:** removed duplicate fetches, staggered widget requests about a second apart, and cached results with long lifetimes so tab switches did not refetch.\n- **Backend:** ran independent Elasticsearch queries in parallel, read pre-computed snapshots instead of live ServiceNow queries for heavy trends, cached auth and permission lookups in Redis, and shared one OAuth token behind a distributed lock so scaled pods do not refresh at once.\n\nThe gain is a best case of up to 40%. Be ready to say whether you measured response time or outbound call count.",
    "difficulty": "Hard",
    "tags": [
      "optimization",
      "40-percent",
      "api-performance",
      "caching",
      "promise-all",
      "Full-Stack API Optimization Breakdown"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "TENSAI-065",
    "topic": "Current Project",
    "category": "MetaOps and Optimization",
    "question": "How did you calculate and validate the 40% and 60% figures?",
    "answer": "These are before-and-after comparisons of the same work, not a formal benchmark study, and I say so up front.\n\n- **40% on APIs:** compare response time, or outbound ServiceNow calls, for the same dashboards and tenants before and after the changes: (baseline - optimised) / baseline. Fewer URL-length and rate-limit errors from ServiceNow backs it up. It is a best case, hence \"up to\".\n- **60% on Meta Ops:** compare handling time per request, manual flow versus automated flow, across the stages that were automated. Request creation and exception review stay manual and count in the after time, so the number is not inflated.\n- **50% on tenant onboarding:** same method, setup effort per tenant, manual versus the automated flow.",
    "difficulty": "Hard",
    "tags": [
      "metrics",
      "validation",
      "apm",
      "aht",
      "40-percent",
      "60-percent",
      "Measurement & Validation Rigor"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "difficulty": "Hard",
    "tags": [
      "meta-ops",
      "automation"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "createdAt": "",
    "updatedAt": "",
    "id": "TENSAI-064",
    "topic": "Current Project",
    "category": "MetaOps and Optimization",
    "source": "tensai",
    "question": "What exactly did you do to reduce manual work by 60% in Meta Ops (CI Manager)?",
    "answer": "I automated five stages that used to be manual.\n\n1. **Guided data entry:** a data-driven wizard validates input and cleans malformed keys.\n2. **Bulk maintenance:** a CSV import handles up to 500 rows, enriches IP addresses, reports missing ones and neutralises formula injection.\n3. **Safety checks:** items under an active maintenance window are locked, and the linked ServiceNow task is verified open before anything is pushed.\n4. **Delivery:** the validated change set is normalised and written to the search index.\n5. **Closure:** the platform polls the task status and closes the ServiceNow task automatically with a structured work note.\n\nCreating the request and reviewing exceptions stay human. The result is more than 60% less manual business-as-usual effort across client environments."
  },
  {
    "id": "TENSAI-023",
    "topic": "Current Project",
    "category": "Tenant Onboarding",
    "question": "How does the tenant onboarding automation work, and how did it cut setup effort by about 50%?",
    "answer": "Onboarding a tenant means an isolated database schema plus users, roles, business units and about twenty operational tables. I automated it as a two-phase flow so an admin does it in one action.\n\n1. **Phase one, synchronous:** check the tenant name is unique, create the schema and core tables (business units, users, roles and their mappings), save the tenant record, seed a default business unit, an admin role and the first admin user, and write an audit entry. The request returns quickly and the admin can sign in at once.\n2. **Rollback:** if any step fails, a compensating rollback drops the schema and removes the tenant record, so no orphaned schema is left.\n3. **Phase two, background:** create the remaining operational tables, such as bots, dashboards, widgets, queues and audit logs, then send a notification with the result. This avoids HTTP timeouts on a long create.\n\nSetup effort fell by about 50% because the manual steps became one automated flow. Known weak spot: if the service restarts during phase two, it must be re-triggered. A persisted provisioning status with a retry job would fix that.",
    "difficulty": "Hard",
    "tags": [
      "provisioning",
      "saga",
      "ddl",
      "postgresql",
      "async",
      "Tenant Provisioning"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "tensai",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "ai-experience-ai-discussion-nfrvl2",
    "topic": "AI Experience",
    "category": "AI Discussion",
    "question": "Tell me about your AI experience.",
    "answer": "I built a ServiceNow knowledge-base RAG service in FastAPI. It ingests KB articles into Elasticsearch with ELSER sparse vectors per chunk, retrieves with hybrid sparse plus lexical search, and generates answers with Hugging Face by default or Azure OpenAI. I know the Sensei assistant in Tensai, which uses CopilotKit with OpenAI or Azure OpenAI and Langfuse for observability. I also built a personal interview-preparation project using LLM workflows. I understand RAG, embeddings, vector search, and prompt design.",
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
    "id": "ai-experience-ai-discussion-48iba8",
    "topic": "AI Experience",
    "category": "AI Discussion",
    "question": "What is RAG?",
    "answer": "RAG means Retrieval Augmented Generation. Instead of only relying on model training data, we retrieve relevant documents and provide that context to the model before generating responses.",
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
    "id": "ai-experience-ai-discussion-ue1ted",
    "topic": "AI Experience",
    "category": "AI Discussion",
    "question": "Why use RAG?",
    "answer": "It improves answer accuracy, uses latest company knowledge, reduces hallucinations, and avoids frequent model retraining.",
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
    "id": "ai-experience-pipeline-components-s7hn8t",
    "topic": "AI Experience",
    "category": "Pipeline Components",
    "question": "Explain your AI knowledge pipeline.",
    "answer": "Ingestion: fetch active, published kb_knowledge articles through the ServiceNow Table API, download attachments, split text into word-window chunks (default 512 words, 50 overlap) that keep sys_id, article number, chunk number and prev/next links, run ELSER on cleaned text, title and tags, bulk index into Elasticsearch, and reprocess failed articles. Query: one hybrid search combining three ELSER sparse_vector clauses with a lexical multi_match, tag filter and keyword rerank, top 3 articles, then an IT-support prompt to the LLM with each KB body truncated to 1500 characters. The API returns related_articles with the generated answer.",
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
    "id": "ai-experience-pipeline-components-w8dn9u",
    "topic": "AI Experience",
    "category": "Pipeline Components",
    "question": "What are embeddings?",
    "answer": "Embeddings are vector representations of text that capture semantic meaning, enabling similarity search by meaning rather than exact keyword matches.",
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
    "id": "ai-experience-pipeline-components-5sl7ko",
    "topic": "AI Experience",
    "category": "Pipeline Components",
    "question": "What is chunking and why is it needed?",
    "answer": "Chunking splits large documents into smaller meaningful parts before embedding. This improves retrieval precision and reduces irrelevant context.",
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
    "id": "ai-experience-pipeline-components-ogsva6",
    "topic": "AI Experience",
    "category": "Pipeline Components",
    "question": "Why Elasticsearch for AI retrieval workloads?",
    "answer": "Elasticsearch supports strong text search plus vector search at scale, making it suitable for hybrid keyword and semantic retrieval in enterprise systems.",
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
    "id": "snr-arch-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Architecture",
    "question": "Describe the ServiceNow RAG architecture in this repository.",
    "answer": "A backend-only retrieval-augmented generation service. ServiceNow knowledge articles are ingested into Elasticsearch, with learned sparse embeddings per chunk. For a ticket, the service runs hybrid retrieval over those chunks, then sends the top matches to an LLM that writes a reply grounded in them. The LLM provider is configurable: an open model by default, or Azure OpenAI. There is no frontend and no separate vector database. Retrieval and generation are the two stages to scale and tune.",
    "difficulty": "Medium",
    "tags": [
      "architecture",
      "rag",
      "overview"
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
    "updatedAt": ""
  },
  {
    "id": "snr-ingest-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Ingestion",
    "question": "How does ServiceNow ingestion work?",
    "answer": "Articles are pulled from the ServiceNow knowledge base, filtered to active, published articles with content. Attachments are downloaded, each article is split into chunks, and the chunks are embedded and bulk-indexed into Elasticsearch. Articles that fail are recorded and retried on the next run. Each run is capped at 20 articles, so a full sync takes several runs. An older ingestion version is still in the repo but is legacy and broken, so the pipeline job is the only live path.",
    "difficulty": "Medium",
    "tags": [
      "ingestion",
      "servicenow"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/run_pipeline.py",
      "src/servicenow/fetch_kb.py",
      "src/servicenow/fetch_attachments.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-ingest-02",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Ingestion",
    "question": "Do you have incremental sync and deletion detection?",
    "answer": "No. The job does not track what changed since the last run, and it does not detect deleted articles. Re-ingesting overwrites existing chunks by document ID, so updates land but removals stay in the index. A last-updated watermark and delete tracking are the next step. A weekly schedule covers refreshes until then.",
    "difficulty": "Medium",
    "tags": [
      "sync"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/run_pipeline.py",
      "src/run_scheduler.py",
      "SERVICENOW_INGESTION.md"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "difficulty": "Hard",
    "tags": [
      "ingestion",
      "automation"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "createdAt": "",
    "updatedAt": "",
    "id": "snr-ingest-04",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Ingestion",
    "source": "servicenow-rag",
    "question": "How did you automate KB ingestion, and how did it cut readiness from 2-3 days to under 4 hours?",
    "answer": "Getting new knowledge ready for the assistant used to take two to three days. I made it one automated pipeline that brings it under four hours.\n\n- Pull published articles and their attachments from ServiceNow.\n- Clean the HTML and split the text into overlapping chunks.\n- Run the sparse embedding model on body, title and keywords.\n- Bulk-index the results into Elasticsearch.\n- Four worker threads process chunks in parallel.\n- Failed articles go to a failure index with the reason and are reprocessed, so one bad article does not block the run.\n- A scheduled job runs it, so nobody starts it by hand.\n\nLimits: each run is capped, and there is no incremental sync or deletion detection yet."
  },
  {
    "id": "snr-chunk-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Document Processing",
    "question": "How do you chunk KB articles and keep parent relationships?",
    "answer": "Articles are split into fixed-size word windows with a small overlap between neighbours, so context carries across boundaries. Each chunk keeps its link to the parent article and to the chunks before and after it, and its ID is built from the article and chunk number. That makes re-ingestion idempotent: the same chunk always overwrites the same document.",
    "difficulty": "Medium",
    "tags": [
      "chunking"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/embeddings/chunk_and_embed.py",
      "src/rag/kb_fields.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "difficulty": "Hard",
    "tags": [
      "chunking",
      "optimization"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "createdAt": "",
    "updatedAt": "",
    "id": "snr-chunk-03",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Document Processing",
    "source": "servicenow-rag",
    "question": "How did you optimize chunking?",
    "answer": "**Done:**\n\n- Chunk size and overlap are configurable, so tuning needs no code change.\n- Overlap keeps context across chunk boundaries.\n- HTML is stripped before embedding so markup does not waste model capacity.\n- Empty or placeholder attachments are skipped.\n- Chunk IDs combine article and position, so reruns overwrite instead of duplicating.\n- A guard stops the window from looping when overlap is misconfigured.\n\n**Not done:** structure-aware chunking by headings, token-accurate sizing against the LLM context window, content hashing to skip unchanged chunks, and batching embedding calls. Each would be validated against a labelled evaluation set before shipping."
  },
  {
    "id": "snr-embed-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Embeddings",
    "question": "Which fields are used for ELSER embedding and where are vectors stored?",
    "answer": "Three text fields are embedded with the learned sparse model: chunk body, title and keyword tags. The sparse vectors sit on the same document as the chunk text in one Elasticsearch index, which avoids a second store and a join at query time. Identifiers such as the record ID and article number are metadata for linking and display, not embedded. Several fields, such as category and author, are fetched but not stored today; storing category would enable filtering.",
    "difficulty": "Hard",
    "tags": [
      "elser",
      "fields"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/embeddings/chunk_and_embed.py",
      "src/storage/elasticsearch.py",
      "src/rag/kb_fields.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-embed-02",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Embeddings",
    "question": "Why not OpenAI embeddings alone in this repo?",
    "answer": "The live design uses learned sparse vectors plus keyword matching inside Elasticsearch. Dense vectors are not indexed. An OpenAI embedding client exists, but ingestion does not use it. The trade-off: sparse retrieval keeps everything in one engine with good keyword precision and covers exact error codes and product names alongside paraphrased questions, while dense embeddings would add a second index and an external call per chunk.",
    "difficulty": "Medium",
    "tags": [
      "openai"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/embeddings/azure_openai.py",
      "src/rag/ticket_retrieval.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "difficulty": "Hard",
    "tags": [
      "elser",
      "openai"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "createdAt": "",
    "updatedAt": "",
    "id": "snr-embed-05",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Embeddings",
    "source": "servicenow-rag",
    "question": "Why did you use both OpenAI and ELSER?",
    "answer": "They do different jobs. ELSER, running inside Elasticsearch, is the embedding and retrieval layer: each chunk gets learned sparse vectors for body, title and keywords at ingest, and the query uses them together with a lexical match. OpenAI is on the generation side, available through Azure OpenAI as an alternative to the local open-source model.\n\nAn OpenAI embedding client exists in the code, but ingestion does not call it, so dense OpenAI vectors are not in the index.\n\nIf asked about using both for retrieval: a dense plus sparse hybrid fused with RRF is a good next step, but it adds a second index and an external call per chunk, and it needs an evaluation set first to prove the gain."
  },
  {
    "id": "snr-ret-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Retrieval",
    "question": "Explain hybrid search and whether you use RRF.",
    "answer": "Hybrid search runs as one query: several weighted learned-sparse clauses plus a lexical match over chunk text, title and tags. Scores are combined with boosts. Reciprocal rank fusion is not used. The boosts are the first thing I would tune.",
    "difficulty": "Hard",
    "tags": [
      "hybrid",
      "rrf"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/rag/ticket_retrieval.py",
      "RETRIEVAL_AND_RERANKING.md"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-ret-02",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Retrieval",
    "question": "How does reranking work?",
    "answer": "After retrieval, results are filtered by tag match and reordered by keyword overlap with the tags. It is a light rerank. There is no learned cross-encoder reranker, which would be the next upgrade if relevance needs more lift. The ticket path returns the top three articles, and the model sees at most those three.",
    "difficulty": "Medium",
    "tags": [
      "rerank",
      "reranking"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/rag/pipeline.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "difficulty": "Hard",
    "tags": [
      "optimization",
      "retrieval",
      "summarization"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "createdAt": "",
    "updatedAt": "",
    "id": "snr-ret-04",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Retrieval",
    "source": "servicenow-rag",
    "question": "How did you optimize retrieval, embedding and summarization?",
    "answer": "- **Retrieval:** one hybrid query combines three weighted learned-sparse clauses (keywords highest, then title, then body) with a lexical match, so exact error codes and paraphrased questions both hit. A small top-k keeps the prompt short, and a light tag filter and keyword rerank tidy the order.\n- **Embedding:** chunks are bulk-indexed, work runs in parallel threads, and calls have timeouts so one slow article does not stall a run.\n- **Summarization:** there is no separate summarisation model. The prompt asks the LLM to summarise the retrieved articles, and article text is truncated to fit the model window.\n\nNot built: RRF, cross-encoder reranking, embedding cache, similarity thresholds, and grouping chunks by parent article."
  },
  {
    "id": "snr-llm-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Generation",
    "question": "Which LLMs does the assistant use, and how is the provider selected?",
    "answer": "The provider is a configuration switch: a local open-source model through Hugging Face by default, or Azure OpenAI for managed hosting. The model name is a setting, so swapping in a compatible model needs no code change. The repo default is a small flan-t5 model that is light to run, and a larger model is the lever when answer quality demands it. Which one runs in a given environment depends on configuration.",
    "difficulty": "Medium",
    "tags": [
      "llm",
      "huggingface",
      "azure",
      "providers"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/generation/llm.py",
      "src/config.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-llm-02",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Generation",
    "question": "How do you construct the RAG prompt and limit context?",
    "answer": "The prompt sets an IT-support role, includes the ticket text, then lists the matched articles with titles and bodies. Each article body is cut at a fixed length, so total context stays inside the model's window. The Azure path runs at low temperature for steadier answers.",
    "difficulty": "Medium",
    "tags": [
      "prompt",
      "prompting"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/generation/llm.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-llm-03",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Generation",
    "question": "How do you prevent hallucinations?",
    "answer": "Three layers. The prompt tells the model to answer only from the supplied articles and to say when they do not cover the question. Results come back with their source articles, so a person can check them. If retrieval finds nothing, the service returns not found instead of letting the model guess. There is no automated faithfulness check, which is the gap I would close next.",
    "difficulty": "Medium",
    "tags": [
      "hallucination",
      "grounding"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/generation/llm.py",
      "src/rag/pipeline.py",
      "src/api/main.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-eval-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Operations",
    "question": "How did you decide the LLM response was good, and did you implement an evaluation scoring system?",
    "answer": "No automated scoring is implemented. None of the standard metrics are computed, such as precision or recall at K, MRR, NDCG or faithfulness. Tests cover configuration, API behaviour and operations with placeholder credentials, not answer quality.\n\nQuality is judged by hand today: check that the steps follow the retrieved articles and that the cited sources are right. When an answer is bad, inspect retrieval first, then generation.\n\nThe proposal, not shipped: a labelled set of tickets with known good articles would unlock precision and recall at K and MRR for retrieval, and faithfulness, relevance and citation accuracy for answers, ideally as a CI gate.",
    "difficulty": "Medium",
    "tags": [
      "evaluation",
      "metrics"
    ],
    "companies": [],
    "code": "",
    "references": [
      "tests/",
      "INTERVIEW_QA.md"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-sec-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Operations",
    "question": "How is the API secured?",
    "answer": "The retrieval and generation endpoints require an API key when one is configured, and the key is compared in constant time. Health endpoints stay open for orchestration. Interactive API docs can be turned off in production. Secrets are kept out of source control.",
    "difficulty": "Medium",
    "tags": [
      "security",
      "api"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/api/auth.py",
      "src/api/main.py",
      "SECURITY.md"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-ops-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Operations",
    "question": "How do you deploy and test this service?",
    "answer": "Pinned dependencies, a container image for the API, and a compose setup that can include a local Elasticsearch. Continuous integration runs the test suite on every change with placeholder credentials, so no real secrets are needed in CI.",
    "difficulty": "Medium",
    "tags": [
      "docker",
      "ci",
      "deployment"
    ],
    "companies": [],
    "code": "",
    "references": [
      "Dockerfile",
      "docker-compose.yml",
      ".github/workflows/ci.yml"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-ops-02",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Operations",
    "question": "How do you troubleshoot empty or bad RAG answers?",
    "answer": "Split the problem in two. A search-backend error is a service failure, which is different from a search that finds nothing. Next, confirm the sparse model endpoint, index fields and ingestion limits. Then compare the retrieved articles with the answer: if the right articles came back and the answer is still wrong, it is a generation fault; if they did not, it is a retrieval fault.",
    "difficulty": "Hard",
    "tags": [
      "troubleshooting"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/api/main.py",
      "src/rag/retrieval.py",
      "src/rag/pipeline.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "id": "snr-scale-01",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Operations",
    "question": "What are the main scaling and cost constraints?",
    "answer": "Ingestion is capped per run, and each chunk needs several serial calls to the embedding model, so throughput is the first limit. Memory is the next, since the local model loads on first use. The LLM is the main cost driver if a managed provider is used. Nothing is measured in dollars yet, so cost is an estimate until it is instrumented.",
    "difficulty": "Medium",
    "tags": [
      "scale",
      "cost"
    ],
    "companies": [],
    "code": "",
    "references": [
      "src/run_pipeline.py",
      "src/embeddings/chunk_and_embed.py"
    ],
    "source": "servicenow-rag",
    "createdAt": "",
    "updatedAt": ""
  },
  {
    "difficulty": "Hard",
    "tags": [
      "monitoring",
      "failures"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "createdAt": "",
    "updatedAt": "",
    "id": "snr-ops-03",
    "topic": "AI Experience",
    "category": "ServiceNow RAG Operations",
    "source": "servicenow-rag",
    "question": "How do you monitor the ingestion pipeline and find out why an article failed?",
    "answer": "Every article that fails is written to a separate failure index with the article number, the error message and a timestamp, so failures are queryable and do not disappear into logs. A reprocess pass fetches the failed articles again and retries them.\n\nThe API exposes liveness and readiness endpoints for orchestration, and logs from each stage show where a run stopped. Troubleshooting goes by stage: fetch from ServiceNow, chunk and embed, then index. The failure record tells you the article and the stage, so you fix that one instead of rerunning everything.\n\nGap: no metrics dashboard or alerting on failure counts yet."
  },
  {
    "id": "javascript-javascript-execution-2j9lyc",
    "topic": "JavaScript",
    "category": "JavaScript Execution",
    "question": "How does JavaScript execute code?",
    "answer": "JavaScript executes synchronously on a single thread using the call stack. Async tasks are delegated to browser APIs or libuv and callbacks are scheduled through the event loop.",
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
    "answer": "Hoisting moves declarations to top of scope before execution. var is initialized as undefined, while let/const remain in temporal dead zone until declaration.",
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
    "answer": "A closure lets an inner function access outer lexical scope variables even after outer function execution has completed.",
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
    "answer": "== does type coercion and loose comparison. === checks both type and value strictly and is preferred in production code.",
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
    "answer": "call invokes immediately with individual args, apply invokes immediately with args array, and bind returns a new function with bound context without immediate invocation.",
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
    "id": "javascript-async-and-utilities-1kriewm",
    "topic": "JavaScript",
    "category": "Async and Utilities",
    "question": "What is callback hell?",
    "answer": "Callback hell is deeply nested callback-based asynchronous code that becomes hard to read, debug, and maintain.",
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
    "answer": "Use modular functions, promises, async/await, and centralized error handling instead of deeply nested callbacks.",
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
    "answer": "A Promise represents eventual completion or failure of an asynchronous operation with states pending, fulfilled, or rejected.",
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
    "answer": "async makes a function return a Promise. await pauses that async function until Promise settles, without blocking the event loop thread.",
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
    "answer": "Microtasks (for example Promise callbacks) run before the next macrotask. Macrotasks include timers, I/O callbacks, and UI events.",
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
    "answer": "Debounce waits until activity stops before triggering. Throttle enforces execution at most once per interval. Debounce suits search, throttle suits scroll/resize.",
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
    "answer": "libuv is Node.js runtime library for asynchronous I/O, event loop management, thread pool, networking, and filesystem operations.",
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
    "answer": "Callbacks are functions passed to asynchronous APIs and executed after the async operation completes.",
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
    "answer": "process.nextTick callbacks run before the event loop continues to the next phase, while setImmediate callbacks run in the check phase.",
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
    "answer": "EventEmitter is Node's publish-subscribe mechanism where listeners subscribe to named events and handlers run when those events are emitted.",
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
    "id": "node-js-node-backend-core-1jguo2z",
    "topic": "Node js",
    "category": "Node Backend Core",
    "question": "Why Node.js for backend engineering?",
    "answer": "Node.js is strong for I/O-intensive workloads due to non-blocking architecture and efficient handling of many concurrent requests.",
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
    "answer": "For CPU-heavy jobs like intensive media processing or heavy computation unless offloaded using worker threads/queues/separate services.",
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
    "answer": "Check monitoring and logs, inspect DB/query plans, verify recent deploy changes, profile bottlenecks, apply fix, and validate impact with metrics.",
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
    "answer": "For non-simple cross-origin requests, browsers send OPTIONS first to ask if the real method/headers are allowed. The server must answer with appropriate Access-Control-* headers or the browser blocks the actual request.",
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
    "id": "node-js-api-design-and-security-1yhh0hx",
    "topic": "Node js",
    "category": "API Design and Security",
    "question": "What makes a good REST API?",
    "answer": "Consistent naming, proper status codes, validation, auth, pagination, versioning, and meaningful error responses.",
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
    "answer": "It lets teams introduce changes without breaking existing clients, for example /api/v1 and /api/v2.",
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
    "answer": "Use limit-offset for simpler datasets. Use cursor-based pagination for large datasets and better consistency.",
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
    "answer": "Rate limiting protects APIs from abuse, brute force and traffic spikes. Implement at gateway or middleware with token bucket / sliding window, and return 429 with clear headers.",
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
    "answer": "Use JWT/session strategy, HTTPS, input validation, rate limiting, RBAC, parameterized queries, CORS policy, and secure headers.",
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
    "answer": "Query reads data. Mutation writes or changes data. Subscription streams real-time updates over a persistent connection. Apollo Client/Server are common tooling for schema, resolvers, caching and subscriptions.",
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
    "answer": "Apollo provides GraphQL server and client tooling — schema definition, resolvers, caching, DevTools and subscription support — so teams can build typed GraphQL APIs and consume them efficiently in React apps.",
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
    "id": "node-js-authentication-and-operations-i2bt1s",
    "topic": "Node js",
    "category": "Sessions and Cookies",
    "question": "Authentication vs Authorization?",
    "answer": "Authentication verifies identity, authorization determines permissions.",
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
    "answer": "Authentication proves identity. A session or token is how subsequent requests prove that authentication already happened. Sessions store state server-side; tokens often carry claims client-side (signed).",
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
    "answer": "Use a separate long-lived refresh/remember token stored hashed server-side, rotatable, and revocable. Do not make access tokens live forever. Bind to device when possible and allow users to revoke sessions.",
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
    "answer": "Encryption is reversible with a key (confidentiality). Hashing is one-way (integrity / password storage). Encrypt data you must read later; hash passwords and compare hashes — never 'decrypt' passwords.",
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
    "answer": "Symmetric: same key encrypts/decrypts (AES) — fast, key distribution hard. Asymmetric: public/private key pair (RSA/ECDSA) — used for TLS handshakes, signatures, key exchange. Real systems often use both (TLS).",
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
    "answer": "Fast hashes are easy to brute-force with GPUs. Use password hashing algorithms like bcrypt, scrypt, or Argon2 with salt and appropriate cost factors so verifying is slow for attackers.",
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
    "answer": "A unique random value stored with each password hash so identical passwords don't produce identical hashes and rainbow tables fail. Modern password APIs (bcrypt/Argon2) handle salt generation for you.",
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
    "answer": "Hashing verifies integrity (content unchanged) but not who produced it. A digital signature (hash encrypted/signed with a private key) proves integrity and authenticity of the signer. JWT signatures work this way.",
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
    "answer": "In transit: TLS for all network traffic. At rest: encrypt sensitive fields/disks/backups (PII, secrets, tokens). Keys must live in a proper secrets manager/KMS — not in source code.",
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
    "id": "node-js-authentication-and-operations-fzmyzm",
    "topic": "Node js",
    "category": "JWT and OAuth",
    "question": "What is JWT structure?",
    "answer": "Three Base64url parts: header (alg/type), payload (claims like sub, exp, roles), signature. The signature proves the token wasn't tampered with. Payload is readable — never put secrets/passwords in JWT claims.",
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
    "answer": "User logs in, server issues signed JWT, client sends token with requests, server verifies signature and claims before allowing access.",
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
    "answer": "sub (subject/user id), exp (expiry), iat (issued at), iss (issuer), aud (audience), jti (token id for revoke/replay control). Always validate exp/iss/aud and algorithm explicitly.",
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
    "answer": "Prefer HttpOnly cookies for browser apps. Authorization header is common for APIs. Avoid local storage for sensitive apps due to XSS risk.",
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
    "answer": "Attackers may try to force an unverified token (alg none) or confuse RS256/HS256 verification. Always explicitly allowlist algorithms in the verifier and never trust the header blindly.",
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
    "answer": "The client sends Authorization: Bearer <token> on each request. The server validates the token and extracts identity/permissions. Common with OAuth2 access tokens and JWTs.",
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
    "answer": "Many requests miss the same key at once and all hit the DB. Mitigate with locking/singleflight, soft TTL + background refresh, or probabilistic early expiration. Common under traffic spikes when a hot key expires.",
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
    "id": "nestjs-nestjs-architecture-z68v30",
    "topic": "NestJS",
    "category": "NestJS Architecture",
    "question": "Why NestJS?",
    "answer": "NestJS provides modular architecture, dependency injection, decorators, and strong TypeScript support, making enterprise services maintainable and scalable.",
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
    "answer": "A module groups related controllers and providers as a cohesive unit, for example UserModule with UserController and UserService.",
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
    "answer": "Dependencies are provided by DI container instead of manual instantiation, enabling loose coupling and easier testing.",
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
    "answer": "A provider is an injectable class (typically a service) that can be constructed by the Nest DI container and shared across modules. Mark it with @Injectable() and register it in a module's providers array.",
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
    "answer": "Request-scoped providers are created once per incoming request. Use them when you need request-bound state (e.g. request context). They cost more than singletons, so use sparingly.",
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
    "answer": "Controllers should stay thin for request/response handling while services encapsulate reusable business logic.",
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
    "answer": "Decorators attach metadata for routing, dependency injection, guards, validation, and other framework behavior.",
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
    "answer": "ConfigModule loads environment configuration (often via @nestjs/config) and exposes typed config across the app. Prefer it over scattering process.env reads so config is centralized and testable.",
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
    "id": "nestjs-nest-request-pipeline-otqakc",
    "topic": "NestJS",
    "category": "Nest Request Pipeline",
    "question": "Middleware vs Guard?",
    "answer": "Middleware executes before route handler selection for cross-cutting concerns; guards decide whether request is allowed after middleware.",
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
    "answer": "Pipes validate and transform incoming data before controller execution, for example ValidationPipe and ParseIntPipe.",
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
    "answer": "Interceptors wrap execution before/after handlers for logging, response transformation, caching, and timing.",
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
    "answer": "Exception filters catch unhandled errors and return consistent, structured error responses.",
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
    "id": "typescript-typescript-fundamentals-dkzie",
    "topic": "TypeScript",
    "category": "TypeScript Fundamentals",
    "question": "Interface vs type in TypeScript?",
    "answer": "Interface is best for object contracts/extension, while type supports unions, intersections, and advanced composition patterns.",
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
    "answer": "any disables type checks. unknown is type-safe and requires narrowing before use. Prefer unknown where possible.",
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
    "answer": "Generics provide reusable abstractions while preserving compile-time type safety.",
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
    "answer": "A union (A | B) means a value can be A or B. An intersection (A & B) means a value must satisfy both A and B. Use unions for alternatives; intersections for combining shapes.",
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
    "answer": "readonly prevents reassignment of properties on a type. as const narrows a value to its most specific literal types and makes properties readonly — useful for config objects and literal unions.",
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
    "answer": "Narrowing is when TypeScript refines a broader type inside control flow using typeof, instanceof, in, equality checks, or custom type predicates — so you can safely use the narrowed members.",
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
    "answer": "A union of object types that share a common literal field (the discriminant), e.g. type: 'success' | 'error'. Switch on that field for exhaustive, type-safe handling of each variant.",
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
    "answer": "Partial makes all properties optional — useful for updates. Pick selects a subset of properties. Omit removes specific properties from a type.",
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
    "answer": "Record<K,V> builds an object type with keys K and values V. Required<T> makes all properties required. ReturnType<typeof fn> extracts a function's return type — useful for deriving types from implementation.",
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
    "answer": "never represents values that never occur — functions that always throw or exhaustive switch checks that should be unreachable.",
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
    "answer": "satisfies checks that a value matches a type without widening the value's inferred type. You get validation against a shape while keeping precise literal inference.",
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
    "id": "react-react-core-18jg5c6",
    "topic": "React",
    "category": "React Core",
    "question": "Why React?",
    "answer": "React enables component-based reusable UI development and efficient updates through virtual DOM diffing.",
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
    "answer": "A lightweight in-memory representation of real DOM; React diffs it and updates only changed parts of the real DOM.",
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
    "answer": "Props are read-only values passed by parent. State is mutable component data that can change over time and trigger re-renders.",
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
    "answer": "Controlled components use React state as source of truth, while uncontrolled rely on DOM refs. Enterprise forms usually prefer controlled approach.",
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
    "id": "react-state-and-props-1szqpej",
    "topic": "React",
    "category": "State and Props",
    "question": "What is one-way data flow in React?",
    "answer": "Data flows down via props from parents to children. Events/callbacks flow up to update state owned higher in the tree. This predictability makes UI easier to reason about than two-way binding everywhere.",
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
    "answer": "Move shared state to the closest common parent so siblings can read and update it through props/callbacks. Keep state as low as possible, but high enough to share.",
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
    "answer": "Copying props into state and letting them drift out of sync. Prefer computing values during render from props/state, or reset state with a key when the identity truly changes.",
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
    "answer": "Local state (useState/useReducer) for UI that one component subtree owns. Global state when many distant parts need the same data/updates (auth, cart, server cache). Don't globalize everything by default.",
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
    "answer": "Context fits low-frequency shared values: theme, locale, auth user, feature flags. Avoid putting high-frequency rapidly changing state in a wide Context without splitting — it re-renders all consumers.",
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
    "answer": "useContext reads the nearest matching Context.Provider value. It avoids prop drilling for shared data like theme, auth, or locale. Any consumer re-renders when that context value changes.",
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
    "answer": "Avoid for high-frequency updates shared by many consumers — every consumer re-renders on value change. Prefer Redux/Zustand or split contexts (state vs dispatch) for hot state.",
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
    "answer": "Redux is a predictable state container: a single store holds state, actions describe changes, and pure reducers return the next state. Updates are immutable and traceable, which helps large apps and debugging.",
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
    "answer": "Actions are plain objects (usually with type and payload) describing what happened. Reducers are pure functions (state, action) => nextState. They must not mutate state or perform side effects.",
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
    "answer": "Middleware sits between dispatch and reducers to handle cross-cutting concerns: async logic, logging, analytics, crash reporting. In RTK, thunk middleware is included by default for async actions.",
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
    "answer": "configureStore creates the Redux store with good defaults: root reducer, thunk middleware, Redux DevTools, and immutability/serializability checks in development.",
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
    "answer": "createSlice generates reducer logic and action creators from a name, initial state, and reducer map. It reduces boilerplate compared to hand-written action types and switch statements.",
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
    "answer": "createAsyncThunk standardizes async request lifecycles (pending/fulfilled/rejected). Handle those cases in extraReducers to store data, loading, and error state.",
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
    "answer": "Store entities in a dictionary by id (plus id arrays) instead of deeply nested trees. Normalization makes updates O(1) by id, avoids duplication, and pairs well with selectors.",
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
    "answer": "Selectors read and derive data from the store. Memoized selectors (Reselect / RTK) avoid recomputing and help components subscribe to minimal state slices so unrelated updates don't re-render them.",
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
    "id": "react-hooks-and-optimization-32ch9o",
    "topic": "React",
    "category": "Hooks Fundamentals",
    "question": "What are React Hooks?",
    "answer": "Hooks let function components use state and React features without classes. Common ones: useState, useEffect, useContext, useRef, useMemo, useCallback, useReducer.",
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
    "answer": "1) Only call Hooks at the top level — not inside loops, conditions, or nested functions.\n2) Only call Hooks from React function components or custom Hooks.\nThis keeps Hook order consistent across renders.",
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
    "answer": "No. Hooks must be called in the same order every render. Putting them inside if/loops breaks that order and causes bugs. Put conditions inside the Hook body or effect instead of around the Hook call.",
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
    "answer": "useState lets a function component hold local UI state. Calling the setter queues a re-render with the new value. Use a functional updater (prev => next) when the new state depends on the previous state.",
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
    "answer": "Pass a function to useState when the initial value is expensive to compute (e.g. reading/parsing localStorage). React runs that function only on the first render, not on every re-render.",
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
    "answer": "useState fits simple independent values. useReducer fits complex state, multiple related updates, or when next state depends on previous state with clear action types — similar to Redux in a component.",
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
    "answer": "useId generates a unique stable ID for accessibility attributes (label/input htmlFor) that stays consistent across server and client renders. Not for list keys.",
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
    "answer": "Customizes the instance value exposed to a parent via ref when using forwardRef. Use sparingly — prefer normal props/callbacks over imperative child APIs.",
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
    "answer": "[] → run once after mount (and cleanup on unmount).\n[a, b] → run after mount and whenever a or b change.\nNo array → run after every render (usually a bug).\nAlways include values used inside the effect.",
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
    "answer": "The effect can read a stale value from an older render. Exhaustive-deps ESLint catches this. Fix by adding the dependency, memoizing the value, or restructuring the effect.",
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
    "answer": "Use correct dependency arrays and avoid unnecessary state updates inside effects.",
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
    "answer": "Effect runs → setState → re-render → effect runs again. Fix with [] or proper dependencies, and avoid updating state to the same derived value unnecessarily.",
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
    "answer": "useState updates trigger a re-render. useRef.current changes do not. Use useRef for DOM nodes, timers, previous values, or mutable flags. Use useState for UI state.",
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
    "answer": "Keep a ref and update ref.current inside useEffect after render. During render, read ref.current to get the value from the previous render. This is a common pattern for comparing previous and current props/state.",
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
    "answer": "useRef keeps the same ref object across re-renders in function components. createRef() creates a new ref every render — fine in class components, wrong for persisting values in function components.",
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
    "answer": "A function starting with use that calls other Hooks. It reuses stateful logic across components without changing the component tree (unlike HOCs/render props).",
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
    "answer": "A useToggle hook wraps boolean state with a toggle helper (and often a setter). Internally it uses useState and returns [value, toggle]. Optional: accept an initial value and expose setTrue/setFalse for convenience.",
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
    "answer": "A useLocalStorage hook initializes state from localStorage (lazy init), keeps React state in sync, and writes back to localStorage in useEffect when the value or key changes. It returns [value, setValue] like useState.",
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
    "answer": "Prefer extracting a custom Hook and using function components. For legacy classes, you can't use Hooks directly — wrap with a function child or migrate the component.",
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
    "answer": "useMemo caches an expensive computed value and recomputes it only when dependencies change. Use it for costly derived data (sorting, filtering, heavy transforms), not for cheap calculations.",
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
    "answer": "useMemo memoizes computed values; useCallback memoizes function references to reduce unnecessary child re-renders.",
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
    "answer": "React.memo is a higher-order component that skips re-rendering a component when its props are shallowly equal. Pair it with stable props and useCallback when needed.",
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
    "answer": "Core Web Vitals measure user-centric performance: LCP (Largest Contentful Paint) for loading, INP (Interaction to Next Paint) for responsiveness, and CLS (Cumulative Layout Shift) for visual stability. Improve them with faster assets, less main-thread work, stable layouts and good caching/CDN strategy.",
    "difficulty": "Medium",
    "tags": [
      "React",
      "Performance"
    ],
    "companies": [],
    "code": "",
    "references": [],
    "source": "interview-crash-course",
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
    "id": "sql-database-selection-yz74l2",
    "topic": "SQL",
    "category": "Database Selection",
    "question": "When do you choose PostgreSQL?",
    "answer": "Choose PostgreSQL when transactions, consistency, relational modeling, joins, and reporting are critical.",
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
    "answer": "Normalize to reduce redundancy and protect consistency. Denormalize selectively for read performance (precomputed joins/counts) accepting update complexity. Start normalized; denormalize with measured need.",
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
    "id": "sql-query-optimization-1cq7wuz",
    "topic": "SQL",
    "category": "Query Optimization",
    "question": "How do you optimize slow SQL queries?",
    "answer": "Identify slow query, inspect EXPLAIN ANALYZE, verify indexes, reduce unnecessary joins, fetch only needed columns, paginate, and re-measure.",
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
    "answer": "It reveals actual execution plan and timings, helping detect scans, expensive joins, and bottlenecks.",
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
    "answer": "Indexes improve reads but increase storage and slow write operations such as INSERT/UPDATE/DELETE.",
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
    "answer": "Composite index covers multiple columns queried together. Order should prioritize most selective and most frequently filtered columns.",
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
    "answer": "A covering index includes all columns needed by a query so PostgreSQL can satisfy it from the index alone (index-only scan), avoiding heap fetches. Useful for hot read paths — but wider indexes cost more on writes.",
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
    "answer": "Low selectivity (many rows match), outdated statistics, functions on indexed columns that prevent matching, or when a sequential scan is estimated cheaper for large portions of the table. Use EXPLAIN ANALYZE to verify.",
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
    "answer": "Fetching a list then running one query per item (N+1 total). Fix with JOINs, IN/ANY batches, or DataLoader-style batching. Detect via logging/APM showing repeated similar queries.",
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
    "id": "sql-transactions-and-sql-1c5konp",
    "topic": "SQL",
    "category": "Transactions and SQL",
    "question": "INNER JOIN vs LEFT JOIN vs RIGHT JOIN vs FULL JOIN?",
    "answer": "INNER: only matching rows. LEFT: all left rows + matches (nulls on right if missing). RIGHT: mirror of left. FULL: all rows from both sides with nulls where no match. Most apps use INNER and LEFT.",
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
    "answer": "Both find rows without a match. NOT EXISTS often reads clearly for anti-joins and can short-circuit. LEFT JOIN IS NULL can work well too — compare plans; avoid SELECT DISTINCT anti-join patterns that hide intent.",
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
    "answer": "NULL means unknown. Comparisons with NULL yield unknown (not true), so use IS NULL / IS NOT NULL. Aggregates ignore NULLs; UNIQUE allows multiple NULLs in PostgreSQL. Three-valued logic surprises cause many bugs.",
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
    "answer": "ROW_NUMBER: unique sequential numbers, ties broken arbitrarily. RANK: ties share a rank, then gaps. DENSE_RANK: ties share a rank, no gaps. Use for top-N, percentiles, and deduping.",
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
    "answer": "A Common Table Expression (WITH ...) names a temporary result for readability and reuse in one query. Recursive CTEs walk hierarchies (org charts, trees). Prefer CTEs for clarity; check plans if performance-critical.",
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
    "answer": "A transaction groups operations as a single unit where all succeed or all fail/rollback.",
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
    "answer": "Atomicity, Consistency, Isolation, Durability.",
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
    "answer": "A deadlock occurs when transactions wait indefinitely due to cyclic lock dependencies.",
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
    "answer": "INSERT ... ON CONFLICT updates or ignores when a unique constraint clashes. Use it for idempotent writes. Always define the conflict target (constraint/columns) and what to update.",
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
    "answer": "Use LIMIT/OFFSET for simpler cases and cursor-based pagination for large datasets with better consistency and performance.",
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
    "id": "mongodb-database-selection-1vhpk9q",
    "topic": "MongoDB",
    "category": "Database Selection",
    "question": "When do you choose MongoDB?",
    "answer": "Choose MongoDB when schema flexibility, hierarchical documents, and rapid model evolution are key requirements.",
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
    "answer": "PostgreSQL is relational and ACID-strong; MongoDB is document-oriented and schema-flexible. Choice depends on business and access patterns.",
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
    "id": "docker-docker-basics-1b6yt7l",
    "topic": "Docker",
    "category": "Docker Basics",
    "question": "Why Docker?",
    "answer": "Docker packages app and dependencies into portable containers, ensuring consistent behavior across environments.",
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
    "answer": "Image is immutable blueprint. Container is a running instance of that image.",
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
    "answer": "Base image, dependency install, source copy, build steps, runtime command and often a non-root user. Keep layers lean and use multi-stage builds for smaller production images.",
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
    "answer": "CMD provides default command and is easier to override. ENTRYPOINT defines main executable and is less commonly overridden.",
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
    "answer": "They reduce image size and attack surface by excluding build-time dependencies from final runtime image.",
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
    "answer": ".dockerignore excludes files from the build context (node_modules, .git, secrets, local env files). Smaller context means faster builds and less risk of leaking local files into the image.",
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
    "answer": "Volumes persist data beyond container lifecycle. Compose defines multi-container apps (app, DB, Redis, etc.) in one file for local/dev environments.",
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
    "answer": "Bind mounts map a host path into the container — good for local development. Volumes are managed by Docker, portable across hosts, and preferred for persistent production data.",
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
    "answer": "By default containers on the same bridge network can reach each other by container/service name. Publish ports to the host only when external access is needed. Compose creates a project network automatically.",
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
    "answer": "A HEALTHCHECK instruction or Compose healthcheck runs a command inside the container to mark it healthy/unhealthy. Orchestrators can restart or stop routing to unhealthy containers.",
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
    "answer": "Restart policies (no, on-failure, always, unless-stopped) control whether Docker restarts a container after exit. In Kubernetes, restarts are handled by the kubelet/controllers instead.",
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
    "id": "devops-kubernetes-core-11mejy4",
    "topic": "DevOps",
    "category": "Kubernetes Core",
    "question": "Why Kubernetes?",
    "answer": "Kubernetes automates deployment, scaling, self-healing, and management of containerized workloads.",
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
    "answer": "Pod is the smallest deployable Kubernetes unit and usually contains one or more tightly coupled containers.",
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
    "answer": "ReplicaSet maintains desired pod count. Deployment manages ReplicaSets and supports rollout/rollback strategies.",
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
    "answer": "Pod is the smallest deployable unit (one or more containers). Deployment manages desired replicas and rolling updates. Service gives Pods a stable network endpoint despite Pod IP changes.",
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
    "answer": "ClusterIP: internal cluster-only access (default). NodePort: exposes a port on each node. LoadBalancer: provisions an external cloud load balancer. Prefer ClusterIP + Ingress for HTTP services.",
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
    "answer": "ConfigMap stores non-sensitive settings; Secret stores sensitive values like credentials, tokens, and API keys. Secrets are only base64-encoded by default, so protect them with RBAC and encryption at rest.",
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
    "answer": "Horizontal Pod Autoscaler scales Deployment replicas based on metrics like CPU, memory, or custom metrics. It reacts to load so you don't manually resize for traffic spikes.",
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
    "answer": "A Job runs Pods to completion (batch work). A CronJob schedules Jobs on a timetable (reports, cleanup). Neither replaces long-running Deployments for always-on services.",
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
    "id": "devops-ci-cd-1d1bwvy",
    "topic": "DevOps",
    "category": "CI CD",
    "question": "What is CI/CD?",
    "answer": "CI automates build/test/integration on code changes. CD automates delivery/deployment to target environments.",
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
    "answer": "Code push -> build -> tests -> quality checks -> image build -> registry push -> deploy -> validation and monitoring.",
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
    "answer": "After deploy, automated checks verify the release: smoke tests, readiness probes, error-rate/latency monitors, and sometimes synthetic transactions. Failed checks trigger rollback or block full traffic shift.",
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
    "answer": "IaC defines infra (servers, networks, k8s, cloud resources) in versioned config (Terraform, CloudFormation, Pulumi). Enables repeatable environments, reviews, and audit trails instead of click-ops.",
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
    "answer": "An upstream block defines a pool of backend servers. location/proxy_pass points to that upstream so Nginx can load-balance and fail over across those servers.",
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
    "answer": "Use limit_req_zone (shared memory zone keyed by IP or variable) and limit_req in a location. Returns 503/429 when exceeded. Good first line of defense at the edge before app-level rate limits.",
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
    "answer": "ETL means Extract, Transform, Load: pull data from sources, clean/reshape it, then load into a destination (warehouse/lake/DB). Used for analytics, reporting, migrations, and feeding downstream systems.",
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
    "answer": "Extract from sources (DB, APIs, files, streams) → validate/cleanse → transform (join, aggregate, map types) → load to target → monitor/alert. Add idempotency and checkpointing for re-runs.",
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
    "answer": "Design so re-running the same job doesn't duplicate or corrupt data: upserts/merge by business keys, partition overwrite, checkpoint offsets, and deterministic transforms. Critical for retries after failures.",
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
    "answer": "Orchestrators (Airflow, Prefect, Dagster, Step Functions) schedule jobs, manage dependencies (DAGs), retries, and alerting. They coordinate extract/transform/load tasks rather than embedding all logic in cron scripts.",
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
    "answer": "Track freshness (data arrival time), volume anomalies, job success/failure, duration, and row-level error rates. Alert on SLA breaches. Log lineage so you can trace bad dashboards back to a failed transform.",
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
    "id": "system-design-design-framework-1g1zg3x",
    "topic": "System Design",
    "category": "Design Framework",
    "question": "How do you start designing a system?",
    "answer": "Clarify requirements, estimate scale, design high-level architecture, define data model and APIs, then discuss caching, security, scaling, and monitoring.",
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
    "answer": "Monolith is simpler for small teams and scope. Microservices offer independent deploy/scale and ownership but increase operational complexity.",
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
    "answer": "Avoid for small teams/simple requirements where distributed complexity outweighs scaling benefits.",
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
    "answer": "API gateway centralizes authentication, routing, rate limiting, aggregation, logging, and security as a single entry point.",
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
    "answer": "It distributes traffic across instances for higher availability, scalability, and fault tolerance.",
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
    "answer": "CDN for static assets, Redis/Memcached near app servers for sessions and hot queries, and HTTP cache headers for public responses. Cache close to the bottleneck you measured — don't add layers without metrics.",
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
    "answer": "Highly sensitive and rapidly changing data such as passwords, payment states, and critical user-sensitive records.",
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
    "answer": "For asynchronous, non-immediate tasks such as email, notifications, file processing, report generation, and AI jobs.",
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
    "answer": "Independent deployability, team ownership and targeted scaling. Use them when domains and team boundaries justify the operational cost. Start modular monolith if the domain is still unclear.",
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
    "answer": "Services communicate by publishing and consuming events instead of tight synchronous chains. It improves decoupling and scalability, but needs idempotency, ordering strategy and clear eventual-consistency handling.",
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
    "answer": "Centralize authentication, isolate tenant data with tenant IDs and configuration-driven behavior, and choose isolation level (shared/separate schema/db) based on scale and compliance.",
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
    "answer": "Common options are JWT claims, subdomain, request headers, or mapped domains.",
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
    "answer": "Use app -> notification service -> queue -> workers -> provider flow for retries, asynchronous processing, and failure isolation.",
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
    "id": "hr-behavioral-motivation-and-fit-173xakt",
    "topic": "HR Behavioral",
    "category": "Motivation and Fit",
    "question": "Why are you looking for a change?",
    "answer": "I am grateful for what I have learned in my current role, and now I am looking for larger technical challenges, stronger architecture ownership, and broader cloud-native exposure aligned with long-term growth.",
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
    "answer": "The role aligns with my interest in enterprise-scale engineering and modern architecture, and I am motivated by opportunities to solve complex real-world problems with strong teams.",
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
    "id": "hr-behavioral-career-questions-t2rw1u",
    "topic": "HR Behavioral",
    "category": "Career Questions",
    "question": "Where do you see yourself in five years?",
    "answer": "In a senior technical role where I contribute to architecture decisions, mentor engineers, and build scalable enterprise systems.",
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
    "answer": "Backend engineering, API design, performance optimization, ownership, and problem-solving under production constraints.",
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
    "answer": "Earlier I over-invested in implementation perfection. I now balance engineering quality with delivery timelines by prioritizing business value and iterative improvements.",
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
