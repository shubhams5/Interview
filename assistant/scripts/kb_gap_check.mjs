#!/usr/bin/env node
/**
 * Check each topic in data/questions.v2.json for basic definition questions
 * and write findings + proposed records to data/kb-gap-proposal.json.
 * Does NOT modify data/questions.v2.json.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const V2_PATH = path.join(root, "data/questions.v2.json");
const PROPOSAL_PATH = path.join(root, "data/kb-gap-proposal.json");

const EXPECTED_BASIC_BY_TOPIC = {
  JavaScript: [
    {
      question: "What is JavaScript?",
      category: "Core JavaScript",
      answer:
        "JavaScript is a dynamically typed, single-threaded, event-driven programming language used across browsers and server runtimes like Node.js for interactive web UIs and backend services.",
      aliases: ["Explain JavaScript", "JavaScript overview", "What is java script?"],
      tags: ["JavaScript", "JS"],
    },
  ],
  "Node js": [
    {
      question: "What is Node.js?",
      category: "Node Backend Core",
      answer:
        "Node.js is an open-source, cross-platform JavaScript runtime built on Chrome's V8 engine and libuv's non-blocking event loop for scalable backend services and APIs.",
      aliases: ["Explain Node.js", "NodeJS overview", "What is node dot js?"],
      tags: ["Node.js", "JavaScript", "libuv"],
    },
  ],
  NestJS: [
    {
      question: "What is NestJS?",
      category: "NestJS Architecture",
      answer:
        "NestJS is a TypeScript-first Node.js backend framework inspired by Angular that uses modules, decorators, and dependency injection to build structured, testable APIs and microservices.",
      aliases: ["Explain NestJS", "What is Nest.js?", "What is nest js?"],
      tags: ["NestJS", "TypeScript", "Node.js"],
    },
  ],
  TypeScript: [
    {
      question: "What is TypeScript?",
      category: "TypeScript Fundamentals",
      answer:
        "TypeScript is a statically typed superset of JavaScript that compiles to plain JavaScript, catching type errors at build time and improving refactoring and IDE tooling in large codebases.",
      aliases: ["Explain TypeScript", "What is type script?"],
      tags: ["TypeScript", "JavaScript"],
    },
  ],
  React: [
    {
      question: "What is React?",
      category: "React Core",
      answer:
        "React is a declarative JavaScript library for building component-based user interfaces using a virtual DOM, unidirectional data flow, and hooks for state and side effects.",
      aliases: ["What is React.js?", "Explain React", "What is react dot js?"],
      tags: ["React", "UI", "JavaScript"],
    },
  ],
  "Next js": [
    {
      question: "What is Next.js?",
      category: "Next js Basics",
      answer:
        "Next.js is a full-stack React framework with file-based routing, Server Components, SSR, SSG, ISR, and API/Route Handlers for production web applications.",
      aliases: ["Explain Next.js", "NextJS overview", "What is next dot js?", "What is nextjs?"],
      tags: ["Next.js", "React", "SSR"],
    },
  ],
  SQL: [
    {
      question: "What is SQL?",
      category: "Transactions and SQL",
      answer:
        "SQL (Structured Query Language) is the standard declarative language for defining schemas, querying, and managing data in relational databases like PostgreSQL and MySQL.",
      aliases: ["Explain SQL"],
      tags: ["SQL", "PostgreSQL", "Database"],
    },
  ],
  MongoDB: [
    {
      question: "What is MongoDB?",
      category: "Database Selection",
      answer:
        "MongoDB is a document-oriented NoSQL database that stores flexible JSON-like BSON documents with dynamic schemas, indexing, aggregation pipelines, and horizontal sharding.",
      aliases: ["Explain MongoDB", "What is mongo db?"],
      tags: ["MongoDB", "NoSQL", "Database"],
    },
  ],
  Docker: [
    {
      question: "What is Docker?",
      category: "Docker Basics",
      answer:
        "Docker is a containerization platform that packages an application and its dependencies into lightweight, portable images that run consistently across development and production.",
      aliases: ["Explain Docker"],
      tags: ["Docker", "Containers"],
    },
  ],
  DevOps: [
    {
      question: "What is Kubernetes?",
      category: "Kubernetes Core",
      answer:
        "Kubernetes (K8s) is a container orchestration platform that automates scheduling, scaling, self-healing, service discovery, and rolling deployments for containerized workloads.",
      aliases: ["Explain Kubernetes", "What is K8s?", "What is k eight s?"],
      tags: ["Kubernetes", "K8s", "DevOps"],
    },
    {
      question: "What is CI/CD?",
      category: "CI CD",
      answer:
        "CI/CD (Continuous Integration and Continuous Delivery/Deployment) automates building, testing, and releasing code changes reliably from commit to production.",
      aliases: ["Explain CI/CD", "Continuous integration and continuous delivery"],
      tags: ["CI/CD", "DevOps"],
    },
    {
      question: "What is Redis?",
      category: "Databases and Cloud",
      answer:
        "Redis is an in-memory key-value data store used for low-latency caching, rate limiting, session storage, pub/sub messaging, and distributed locks.",
      aliases: ["Explain Redis"],
      tags: ["Redis", "Caching", "DevOps"],
    },
  ],
  "System Design": [
    {
      question: "What is GraphQL?",
      category: "gRPC and Integrations",
      answer:
        "GraphQL is a strongly typed query language and runtime for APIs that lets clients request the exact fields they need from a single endpoint, avoiding over- and under-fetching.",
      aliases: ["Explain GraphQL", "What is graph q l?"],
      tags: ["GraphQL", "API", "System Design"],
    },
    {
      question: "What is WebSocket?",
      category: "Distributed Systems and Messaging",
      answer:
        "WebSocket is a full-duplex, persistent communication protocol over a single TCP connection enabling low-latency bidirectional messaging between client and server.",
      aliases: ["Explain WebSocket", "What are WebSockets?", "What is web socket?"],
      tags: ["WebSocket", "System Design"],
    },
  ],
};

function normText(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const rows = JSON.parse(fs.readFileSync(V2_PATH, "utf8"));
const byTopic = new Map();
for (const r of rows) {
  const t = r.topic || "General";
  if (!byTopic.has(t)) byTopic.set(t, []);
  byTopic.get(t).push(r);
}

const findings = [];
const proposedRecords = [];

for (const [topic, list] of byTopic.entries()) {
  const defs = list
    .filter((r) => /^(what is|explain|why)\s+/i.test(r.question || ""))
    .map((r) => r.question);
  const allNormQuestions = new Set();
  for (const r of list) {
    allNormQuestions.add(normText(r.question));
    for (const a of r.aliases || []) allNormQuestions.add(normText(a));
  }

  const expected = EXPECTED_BASIC_BY_TOPIC[topic] || [];
  const missing = [];
  for (const spec of expected) {
    if (!allNormQuestions.has(normText(spec.question))) {
      missing.push(spec.question);
      proposedRecords.push({
        topic,
        category: spec.category,
        question: spec.question,
        answer: spec.answer,
        difficulty: "Easy",
        aliases: spec.aliases,
        tags: spec.tags,
        companies: [],
        code: "",
        references: [],
        source: "kb-gap-proposal",
      });
    }
  }

  findings.push({
    topic,
    recordCount: list.length,
    existingDefinitionSample: defs.slice(0, 5),
    missingBasicDefinitions: missing,
  });
}

const proposal = {
  generatedAt: new Date().toISOString(),
  sourceFile: "data/questions.v2.json",
  totalRecords: rows.length,
  topicsChecked: byTopic.size,
  missingCount: proposedRecords.length,
  findings,
  proposedRecords,
};

fs.writeFileSync(PROPOSAL_PATH, JSON.stringify(proposal, null, 2) + "\n", "utf8");
console.log(
  `kb_gap_check: checked ${byTopic.size} topics (${rows.length} records), found ${proposedRecords.length} missing basic definitions -> data/kb-gap-proposal.json`
);
for (const f of findings) {
  if (f.missingBasicDefinitions.length) {
    console.log(`  - ${f.topic}: missing ${f.missingBasicDefinitions.join(", ")}`);
  }
}
