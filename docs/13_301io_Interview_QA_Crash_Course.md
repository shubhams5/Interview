---

# 301io Lead Full Stack – Crash Course

Concise Q&A for the 301io Lead Full Stack Developer interview.
Use this for quick revision. Deeper answers live in the topic-specific docs.

---

# Introduction

## Question

Tell me about yourself.

### Expected Answer

"I have around 6 years of Full Stack experience, primarily with Node.js, NestJS, TypeScript, React and Next.js.

I've worked on enterprise backend development, API design and database optimization, and more recently on AI-enabled solutions and production support.

I'm looking for a Lead Full Stack role where I can own architecture decisions, mentor engineers and ship scalable systems."

---

## Question

Walk me through your resume.

### Expected Answer

Follow this flow and keep it under 3–4 minutes:

Experience → Current Company → Previous Experience → Projects → Tech Stack → Career Goal.

Don't read every bullet. Highlight impact, ownership and the stack relevant to this role.

---

## Question

Explain your current project.

### Expected Answer

Cover these six points:

1. Business problem
2. Architecture
3. Your role
4. Challenges
5. Optimizations
6. Business impact

Keep each point concrete. End with measurable impact when possible.

---

# React

## Question

What is useEffect used for?

### Expected Answer

"useEffect runs side effects after render — API calls, subscriptions, timers and DOM sync. The dependency array controls when it re-runs. Cleanup runs on unmount or before the next effect."

---

## Question

useMemo vs useCallback?

### Expected Answer

"useMemo memoizes a computed value. useCallback memoizes a function reference.

Use useMemo for expensive calculations. Use useCallback when passing stable callbacks to memoized children to avoid unnecessary re-renders."

---

## Question

Context API vs Redux?

### Expected Answer

"Context is good for low-frequency shared state like theme, auth or locale. Redux (or similar) fits complex, high-frequency global state with predictable updates, middleware and debugging.

Don't use Context as a replacement for Redux when many consumers update often — it can cause broad re-renders."

---

## Question

What is React.memo?

### Expected Answer

"React.memo is a higher-order component that skips re-rendering a component when its props are shallowly equal. Pair it with stable props and useCallback when needed."

---

## Question

What is the Virtual DOM?

### Expected Answer

"The Virtual DOM is a lightweight in-memory representation of the UI. React diffs previous and next trees and commits only the necessary real DOM updates."

---

## Question

SSR vs CSR vs SSG vs ISR?

### Expected Answer

"CSR renders in the browser after JS loads — flexible, slower first paint.

SSR renders HTML on each request — better SEO and first paint, more server cost.

SSG builds HTML at build time — fastest for static content.

ISR regenerates static pages in the background after a revalidation interval — static speed with fresher data."

---

## Question

How do you optimize React performance?

### Expected Answer

"Profile first. Then: memoize expensive components and values, split code with lazy/Suspense, avoid unnecessary state, virtualize long lists, debounce expensive inputs, and keep Context scoped so updates don't re-render the whole tree."

---

## Question

What are Core Web Vitals?

### Expected Answer

"Core Web Vitals measure user-centric performance:

- LCP (Largest Contentful Paint) — loading
- INP (Interaction to Next Paint) — responsiveness
- CLS (Cumulative Layout Shift) — visual stability

Improve them with faster assets, less main-thread work, stable layouts and good caching/CDN strategy."

---

# Node.js

## Question

Explain the Event Loop.

### Expected Answer

"Node.js is single-threaded for JS. The Event Loop takes completed async callbacks from queues and runs them when the call stack is empty, enabling non-blocking I/O via libuv."

---

## Question

What are Streams and Buffers?

### Expected Answer

"Streams process data in chunks instead of loading everything into memory — useful for files, HTTP and large payloads.

Buffers hold raw binary data in memory. Streams often work with Buffer chunks under the hood."

---

## Question

Cluster vs Worker Threads?

### Expected Answer

"Cluster forks processes to use multiple CPU cores, each with its own event loop — good for scaling HTTP servers.

Worker Threads share memory within one process for CPU-bound work without blocking the main event loop.

Prefer Cluster/process scaling for I/O servers; Worker Threads for parallel CPU tasks."

---

## Question

Express vs NestJS?

### Expected Answer

"Express is minimal and flexible. NestJS adds modular architecture, DI, decorators and TypeScript-first structure — better for large enterprise apps and team consistency."

---

## Question

Explain JWT.

### Expected Answer

"JWT is a signed token with header, payload and signature. The server issues it after login; the client sends it on later requests. It enables stateless auth, but tokens must be short-lived, validated and protected from XSS/theft."

---

## Question

What is OAuth2?

### Expected Answer

"OAuth2 is an authorization framework that lets users grant limited access without sharing passwords. Common flows: Authorization Code (web apps), Client Credentials (service-to-service).

Typically: redirect to provider → user consents → app gets an access token (and often a refresh token) to call APIs."

---

## Question

Authentication vs Authorization?

### Expected Answer

"Authentication verifies identity (who you are). Authorization verifies permissions (what you can do). JWT/login handles authentication; roles, scopes and policies handle authorization."

---

## Question

Why Rate Limiting?

### Expected Answer

"Rate limiting protects APIs from abuse, brute force and traffic spikes. Implement at gateway or middleware with token bucket / sliding window, and return 429 with clear headers."

---

## Question

How do you handle errors and logging in Node.js?

### Expected Answer

"Use a centralized error handler, typed/domain errors, consistent HTTP status codes and never leak internals.

Log structured events with request IDs, level and context. Log failures and slow paths; avoid logging secrets or huge payloads."

---

# TypeScript

## Question

Interface vs Type?

### Expected Answer

"Both describe shapes. Interfaces can be extended/merged and fit object contracts well. Types are more flexible for unions, intersections and mapped types.

In NestJS/enterprise code, interfaces for object contracts and types for unions is a common convention."

---

## Question

What are Generics?

### Expected Answer

"Generics let you write reusable, type-safe code that works across types — for example `Promise<T>`, `Repository<T>` or `ApiResponse<T>` — without losing type information."

---

## Question

What are Decorators?

### Expected Answer

"Decorators are functions that annotate or modify classes and members. NestJS uses them heavily for controllers, modules, injectables, guards and pipes."

---

## Question

Partial, Pick and Omit?

### Expected Answer

"Partial makes all properties optional — useful for updates.

Pick selects a subset of properties.

Omit removes specific properties from a type."

---

## Question

unknown vs any?

### Expected Answer

"any disables type checking. unknown is type-safe: you must narrow it before use. Prefer unknown for untrusted input."

---

## Question

What is the never type?

### Expected Answer

"never represents values that never occur — functions that always throw or exhaustive switch checks that should be unreachable."

---

# Databases

## Question

PostgreSQL vs MongoDB?

### Expected Answer

"PostgreSQL is relational, ACID-strong, great for complex queries and relationships.

MongoDB is document-oriented and flexible for evolving schemas and hierarchical data.

Choose based on data shape, consistency needs and query patterns — not trends."

---

## Question

What is a Composite Index?

### Expected Answer

"A composite index covers multiple columns. It helps queries that filter/sort on those columns together, following leftmost-prefix rules. Order columns by selectivity and query shape."

---

## Question

Have you used EXPLAIN ANALYZE?

### Expected Answer

"Yes. EXPLAIN ANALYZE shows the real execution plan and timings. I use it to find sequential scans, bad joins and missing indexes, then validate improvements after index or query changes."

---

## Question

Explain Transactions and ACID.

### Expected Answer

"A transaction groups operations that succeed or fail together.

ACID: Atomicity (all or nothing), Consistency (valid state), Isolation (concurrent safety), Durability (committed data survives crashes)."

---

## Question

How do you use Redis for caching?

### Expected Answer

"Cache hot reads with a clear TTL and key strategy. Invalidate or update on writes. Use Redis for sessions, rate limits and short-lived computed results — never as the only source of truth for critical data unless designed for it."

---

# Microservices

## Question

Why Microservices?

### Expected Answer

"Independent deployability, team ownership and targeted scaling. Use them when domains and team boundaries justify the operational cost. Start modular monolith if the domain is still unclear."

---

## Question

Why API Gateway?

### Expected Answer

"An API Gateway is a single entry point for routing, auth, rate limiting, aggregation and protocol translation. Clients talk to one place; services stay internal."

---

## Question

What is Event-driven architecture?

### Expected Answer

"Services communicate by publishing and consuming events instead of tight synchronous chains. It improves decoupling and scalability, but needs idempotency, ordering strategy and clear eventual-consistency handling."

---

## Question

How do microservices communicate?

### Expected Answer

"Synchronous: REST/gRPC for request-response.

Asynchronous: message queues/events for workflows and fan-out.

Prefer async for cross-service side effects; keep sync calls shallow and resilient with timeouts and circuit breakers."

---

# GraphQL

## Question

REST vs GraphQL?

### Expected Answer

"REST exposes fixed resources/endpoints. GraphQL exposes a schema where clients request exactly the fields they need in one query.

GraphQL reduces over/under-fetching and is strong for complex UIs; REST is simpler to cache and operate for many CRUD APIs."

---

## Question

What are Query, Mutation and Subscription in GraphQL?

### Expected Answer

"Query reads data.

Mutation writes or changes data.

Subscription streams real-time updates over a persistent connection.

Apollo Client/Server are common tooling for schema, resolvers, caching and subscriptions."

---

## Question

What is Apollo used for?

### Expected Answer

"Apollo provides GraphQL server and client tooling — schema definition, resolvers, caching, DevTools and subscription support — so teams can build typed GraphQL APIs and consume them efficiently in React apps."

---

# Docker and Kubernetes

## Question

Image vs Container?

### Expected Answer

"An image is an immutable package of app + dependencies. A container is a running instance of an image."

---

## Question

What goes in a Dockerfile?

### Expected Answer

"Base image, dependency install, source copy, build steps, runtime command and often a non-root user. Keep layers lean and use multi-stage builds for smaller production images."

---

## Question

What are Volumes and Docker Compose?

### Expected Answer

"Volumes persist data beyond container lifecycle.

Compose defines multi-container apps (app, DB, Redis, etc.) in one file for local/dev environments."

---

## Question

Explain Pod, Deployment and Service in Kubernetes.

### Expected Answer

"Pod is the smallest deployable unit (one or more containers).

Deployment manages desired replicas and rolling updates.

Service gives Pods a stable network endpoint despite Pod IP changes."

---

## Question

ConfigMap vs Secret vs Ingress?

### Expected Answer

"ConfigMap holds non-sensitive config.

Secret holds sensitive values (still base64-encoded by default — protect with RBAC/encryption).

Ingress routes external HTTP/HTTPS traffic to Services with host/path rules and TLS."

---

# Leadership

## Question

How do you approach code reviews?

### Expected Answer

"I review for correctness, readability, edge cases, security and consistency with architecture — not personal style preference.

I give specific, actionable comments, approve quickly when good enough, and coach juniors by explaining the why."

---

## Question

How do you mentor engineers?

### Expected Answer

"I pair on hard problems, review design before large PRs, share checklists for APIs/testing and give stretch tasks with support.

Goal: make the team independent, not dependent on me."

---

## Question

How do you run sprint planning?

### Expected Answer

"Clarify goals, break work into estimable stories, surface dependencies/risks and protect capacity for bugs and production support.

I push for clear acceptance criteria so estimation and delivery stay honest."

---

## Question

How do you make architecture decisions?

### Expected Answer

"Frame the problem, list constraints, compare 2–3 options with trade-offs, pick one, document the decision (context, choice, consequences) and revisit if metrics prove it wrong."

---

## Question

How do you estimate work?

### Expected Answer

"Break the task down, call out unknowns, estimate implementation + testing + buffer for integration risk.

I prefer ranges or story points with confidence notes over false precision."

---

## Question

How do you handle conflict on the team?

### Expected Answer

"Listen to both sides, restate the shared goal, separate people from the technical disagreement and decide with data or a clear owner.

If needed, escalate early with options — don't let conflict stall delivery."

---

# System Design

## Question

How do you approach a system design question?

### Expected Answer

"Requirements → Architecture → DB → APIs → Security → Scaling → Monitoring.

Clarify functional/non-functional needs, draw components, choose storage, define APIs, cover auth and abuse cases, then scale and observe."

---

## Question

Which systems should you prepare to design?

### Expected Answer

Prepare these shapes end-to-end:

- Authentication Service
- Notification Service
- File Upload
- Multi-tenant System
- Caching strategy
- Queue-based async processing
- API Gateway

For each: requirements, components, data model, failure modes and scaling path.

---

# Coding

## Question

How should you explain a coding solution in an interview?

### Expected Answer

Always walk through:

Approach → Code → Time Complexity → Space Complexity → Edge Cases.

Talk while coding. Confirm constraints before writing.

---

## Question

Which coding problems should you prepare?

### Expected Answer

Core set:

- Reverse String
- Palindrome
- Two Sum
- Flatten Array
- Debounce
- Throttle
- Promise.all
- JWT Middleware
- Pagination
- React JSON Table with Context API

Know the pattern, complexity and one clean implementation each.

---

## Question

How would you build a React JSON Table with Context API?

### Expected Answer

"Store table data and filters in Context so nested cells/toolbar share state without prop drilling.

Fetch JSON once, normalize rows, support sort/filter/pagination in the provider, and memoize row components. Keep Context value stable (split state/dispatch if needed) to avoid full-table re-renders."

---

# HR

## Question

Why are you leaving your current role?

### Expected Answer

"I'm grateful for what I've learned building enterprise and AI-enabled systems. I'm looking for larger ownership — lead-level architecture, mentoring and cloud-native product work — which aligns with this 301io role."

---

## Question

Why 301io?

### Expected Answer

"301io's focus on full-stack product engineering and lead ownership matches where I want to grow.

I want to work closer to architecture and delivery outcomes, not only feature tickets, and contribute both as a strong IC and as a technical lead for the team."

---

## Question

Why should we hire you?

### Expected Answer

"I bring 6 years of full-stack delivery with NestJS, TypeScript, React and solid backend fundamentals — APIs, databases, performance and production support.

I can contribute from day one, raise code quality through reviews and mentoring, and grow into broader architecture ownership."

---

## Question

Give a leadership example.

### Expected Answer

Use STAR:

Situation → Task → Action → Result.

Example themes: unblocking a production issue, mentoring a junior through a design, driving an API/performance improvement, or aligning the team on an architecture choice with clear trade-offs.

---

## Question

What questions do you have for the interviewer?

### Expected Answer

Ask about:

- Team structure and lead expectations
- Current tech stack and biggest engineering challenges
- How architecture decisions are made
- Success criteria for the first 90 days
- Growth path for the Lead Full Stack role

Avoid questions answered clearly on the job description.
