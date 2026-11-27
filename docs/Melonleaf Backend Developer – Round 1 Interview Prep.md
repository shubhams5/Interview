# Melonleaf Backend Developer – Round 1 Interview Prep

Prepared for Shubham Suryawanshi · Round 1 (technical, \~30 min) · Role: Backend Developer (Node.js, React, microservices)

**How to use this doc:** Answers are written to be spoken in 30–60 seconds. Replace the *\[bracketed\]* parts with real details from your own projects. Do not memorise word for word; memorise the structure.

---

## 1. Opening (first 5 minutes)

### Q1. Tell me about yourself.

**Answer:** “I’m Shubham, a Senior Software Engineer and full stack developer with about six years of experience, based in Pune. I work mostly in TypeScript: React and Next.js on the frontend, Node.js with NestJS and Express on the backend, PostgreSQL and MongoDB for data, and Docker and Kubernetes for deployment. Earlier in my career I built e-commerce, billing and WhatsApp-integrated systems, and at Harjai Computers I worked on an insurance platform for Reliance Nippon Life. Since December 2023 I’ve been at Hexaware Technologies, where I worked on a RAG chatbot that helps resolve ServiceNow tickets: it pulls knowledge base articles from ServiceNow, embeds them, and uses an LLM to suggest solutions with references to the source articles. So my recent experience is full stack plus AI integration. I’m interested in this role because it combines Node.js and React, and the integration and AI work Melonleaf does is close to what I’ve been doing.”

**Tip:** Keep it under 90 seconds. Say “full stack” in the first sentence, name React and Node together, and end by pointing at what the JD asks for. If he asks a backend question next, answer it; the full stack framing is set by your intro, not by dodging backend topics.

### Q2. Why are you looking for a change?

**Answer:** “I’ve spent about three years at Hexaware. My most recent project was a RAG chatbot for ServiceNow ticket resolution, and I learned a lot about integrating third-party systems and working with LLMs. I’m currently between project assignments, and I want to use this time to move into a role where I build and ship a product end to end with React and Node.js, and keep growing in integrations and AI. This role fits that, and Melonleaf’s mix of client projects gives me the variety I’m looking for.”

**Tip:** Stay positive. Never criticise a current or former employer.

### Q3. Why Melonleaf?

**Answer:** “Three reasons. First, the role asks for Node.js and React together, which is exactly my full stack profile. Second, Melonleaf is a Salesforce consulting and implementation partner that also builds custom software and AI solutions. My work has been integration-heavy (ServiceNow, WhatsApp, insurance systems) and I’ve been working with LLMs, so I can contribute in both areas. Third, consulting means different clients and problems, and I want that breadth. I haven’t built on Salesforce yet, but its REST APIs and OAuth work like the other integrations I’ve done, so I expect to ramp up quickly.”

---

## 2. Project deep dive

Prepare two projects with this structure: **context → your role → architecture → hardest problem → result.**

### Q4. Walk me through the architecture of your most recent project.

**Answer:** “My most recent project is a ServiceNow ticket-resolution chatbot, built at Hexaware on a retrieval-augmented generation (RAG) design. The goal is to suggest a fix for a ticket from the company’s own knowledge base instead of from the model’s general memory. It works in four steps:”

- **Ingestion:** a job pulls knowledge base records from ServiceNow through its REST API, cleans the text and splits each article into chunks. Each chunk is embedded with OpenAI embeddings and with Elastic’s ELSER model, and the vectors are stored in Elasticsearch so they can be searched.
- **Retrieval:** when a user describes an issue, the system searches the chunks for the closest matches and also looks up similar past tickets and how they were resolved.
- **Generation:** the best matches go into the prompt as context and an LLM writes the answer. I worked with OpenAI models and open-source Hugging Face models such as Qwen, so the model layer can be swapped without touching the rest.
- **Response:** the answer contains the proposed solution, references to the KB articles it used, and similar past resolutions, so the engineer can check the source instead of trusting the model.
- **Why this design:** answers stay grounded in company data, new or updated articles are picked up by re-running ingestion with no model retraining, and the references make wrong answers easy to spot.

### Q5. What was the hardest technical problem you solved?

**Answer:** “The hardest part was answer quality: making sure the bot suggests fixes that are actually supported by the knowledge base, not plausible-sounding guesses. I handled it in four ways. First, I split articles into focused chunks, because very long chunks dilute the match and very short ones lose context. Second, I used ELSER semantic retrieval so a ticket worded differently from the KB article still finds it, and paired it with keyword matching for exact terms such as error codes. Third, the prompt tells the model to answer only from the retrieved passages and to say when it can’t find a fix. Fourth, every answer returns its KB references and similar past resolutions, so the engineer can verify it. The result is that every suggestion can be traced to a source, which is what makes a tool like this trustworthy enough to use.”

### Q6. What would you do differently if you built it again?

**Answer:** “Three things. First, I’d build an evaluation set from real tickets, each paired with the KB article that should answer it, and measure the retrieval hit rate before and after every change to chunking, embeddings or prompts, so improvements are measured, not guessed. Second, I’d add observability from day one: log the query, retrieved chunks, model, latency and token cost for each request, and collect thumbs-up or thumbs-down feedback from engineers. Third, I’d add a clear fallback for low-confidence retrievals, so the bot says it found no reliable article and routes the ticket to a person instead of guessing. These also match what this JD stresses: observability and automated tests.”

### Q6a. Why RAG instead of fine-tuning the model?

**Answer:** “Support knowledge changes constantly. With fine-tuning, every new or updated KB article would need retraining, and the model could still blend facts or invent details with no source. With RAG, I re-run ingestion when articles change, the model sees the current text at question time, and I can show exactly which articles produced the answer. Fine-tuning is better for changing a model’s style or output format, not for keeping facts current.”

### Q6b. What are embeddings and how does retrieval work?

**Answer:** “An embedding turns text into a list of numbers so that texts with similar meaning end up close together. I embed every KB chunk once and store it. At query time I embed the user’s question the same way and fetch the nearest chunks. I used OpenAI’s dense embeddings and Elastic’s ELSER, which is a sparse model: it expands text into weighted related terms, so it keeps some keyword behaviour while still matching on meaning. The retrieved chunks go into the prompt as context.”

### Q6c. How did you choose between OpenAI and an open-source model like Qwen?

**Answer:** “OpenAI models gave stronger answers with less tuning, but they cost money per token and mean sending ticket text to an external API, which is a data-privacy question for enterprise clients. Open-source models such as Qwen can run on your own infrastructure, which keeps data inside and removes per-call fees, but you manage hosting, hardware capacity and quality yourself. Because retrieval and generation are separate layers, I could swap the model without changing the rest of the pipeline.”

### Q6d. How do you reduce hallucinations?

**Answer:** “I can’t eliminate them, but I reduce them. I ground the model in retrieved text, instruct it to answer only from that context and to say so when the context doesn’t contain the answer, keep chunks focused so the right passage is retrieved, return KB references with every answer so a person can verify, and use a low temperature for factual answers. I measure it with an evaluation set instead of relying on impressions.”

### Q6e. This is an AI project. How does it relate to a Node.js and React role?

**Answer:** “A RAG chatbot is mostly backend and integration work: calling ServiceNow APIs, scheduled jobs for ingestion, an API for the chat, authentication, and a frontend for the conversation with loading and error states. Those are the same skills this role needs: API design, third-party integration, async jobs and a React UI. The AI part is one more service that my APIs call.”

---

## 3. Node.js and TypeScript

### Q7. How does the Node.js event loop work?

**Answer:** Node runs your JavaScript on a single thread. The event loop picks up callbacks in phases: timers (`setTimeout`/`setInterval`), pending callbacks, poll (I/O), check (`setImmediate`), and close callbacks. Between phases, Node drains `process.nextTick` first, then promise microtasks. Slow I/O such as file and DNS work goes to the libuv thread pool, and network I/O uses the OS, so the main thread stays free. The key rule is to never block the loop with heavy synchronous work.

### Q8. What is the output of this code?

```js
console.log('1');
setTimeout(() => console.log('2'), 0);
Promise.resolve().then(() => console.log('3'));
process.nextTick(() => console.log('4'));
console.log('5');
```

**Answer:** `1, 5, 4, 3, 2`. Synchronous code runs first (1, 5). Then `nextTick` (4), then the promise microtask (3), then the timer (2).

### Q9. Callbacks vs Promises vs async/await?

**Answer:** Callbacks led to deeply nested code and awkward error handling. Promises give chaining and a single `.catch`. `async/await` is syntax on top of promises that reads like synchronous code and works with `try/catch`. For independent work I use `Promise.all` to run in parallel instead of awaiting one by one, and `Promise.allSettled` when I don’t want one failure to cancel the rest.

### Q10. How do you handle CPU-intensive tasks in Node?

**Answer:** I move them off the main thread: worker threads for in-process parallelism, a job queue (such as BullMQ) with separate worker processes, or a separate service. The `cluster` module or running multiple containers lets me use all CPU cores for request handling.

### Q11. How do you handle errors in an Express/NestJS app?

**Answer:** Validate input at the edge (DTOs with class-validator in NestJS), throw typed errors from services, and handle them centrally: a global exception filter in NestJS or error-handling middleware in Express. Log with a correlation ID and return consistent error shapes. For unhandled rejections and uncaught exceptions I log, then shut down gracefully and let the orchestrator restart the process.

### Q12. What are streams and when would you use them?

**Answer:** Streams process data in chunks instead of loading everything into memory. I use them for large file uploads and downloads, CSV exports and piping data between sources. The benefit is low memory use and backpressure handling, which stops a fast producer from overwhelming a slow consumer.

### Q13. How would you find a memory leak in Node?

**Answer:** Watch memory over time in monitoring, then take heap snapshots at intervals (Chrome DevTools or `--inspect`) and compare them to see which objects keep growing. Common causes are unbounded caches, listeners that are never removed, global variables and closures holding references. The fix is usually adding limits (an LRU cache), removing listeners or cleaning up timers.

### Q14. `any` vs `unknown`, and `interface` vs `type` in TypeScript?

**Answer:** `any` turns off type checking. `unknown` is the safe version: you must narrow it (with a type guard) before use. Interfaces can be extended and merged and suit object shapes and class contracts. Type aliases can express unions, intersections and mapped types. I use interfaces for object shapes and types for unions and utility types.

### Q15. What are generics? Give an example.

```ts
function first<T>(items: T[]): T | undefined {
  return items[0];
}
```

**Answer:** Generics let you write reusable code that keeps type information. Here the return type follows the array type, so `first([1,2])` is `number | undefined`. I use them for API response wrappers, repositories and utility functions.

### Q16. What are DTOs and why use them in NestJS?

**Answer:** A DTO defines the shape and validation rules of incoming and outgoing data. With `ValidationPipe` and class-validator, invalid requests are rejected before reaching business logic. It also keeps the internal database model separate from the public API contract.

### Q17. Explain dependency injection in NestJS.

**Answer:** Classes declare dependencies in the constructor, and Nest’s container creates and supplies them as providers. This makes code loosely coupled and easy to test, because in tests I can substitute a mock provider. Modules group related controllers and providers, and scopes (singleton by default) control provider lifetime.

---

## 4. API design and microservices

### Q18. What makes a good REST API?

**Answer:** Resource-based URLs (`/orders/{id}`), correct HTTP verbs and status codes, consistent error format, pagination and filtering for lists, versioning (`/v1`), input validation, and good documentation (OpenAPI/Swagger). Also idempotency for retry-prone operations and rate limiting for protection.

### Q19. PUT vs PATCH? What does idempotent mean?

**Answer:** PUT replaces the whole resource, PATCH updates part of it. An operation is idempotent if repeating it gives the same result as doing it once. GET, PUT and DELETE are idempotent; POST is not by default.

### Q20. How do you make a payment or order API idempotent?

**Answer:** The client sends a unique `Idempotency-Key` header. The server stores the key with the request result (in the database with a unique constraint). If the same key arrives again, I return the stored response instead of processing again. This protects against double charges caused by retries or network timeouts. It’s equally important for webhooks, which are often delivered more than once.

### Q21. Offset vs cursor pagination?

**Answer:** Offset (`page`/`limit`) is simple, but it gets slow on large tables and can skip or duplicate rows when data changes. Cursor pagination uses the last seen ID or timestamp (`WHERE id > :cursor LIMIT n`), stays fast and is stable, but doesn’t allow jumping to an arbitrary page.

### Q22. Monolith vs microservices?

**Answer:** A monolith is simpler to build, test and deploy, and is a good start for small teams. Microservices allow independent scaling and deployment and team autonomy, but add network failures, distributed data consistency, and operational overhead. I’d start with a well-structured modular monolith and split out services when there’s a clear scaling or team boundary reason.

### Q23. How do microservices communicate?

**Answer:** Synchronously through REST or gRPC when the caller needs an immediate answer, and asynchronously through a message broker (RabbitMQ, Kafka, SQS) for events and background work. Async decouples services and absorbs spikes, but needs care with ordering, duplicates and eventual consistency.

### Q24. How do you handle failures between services?

**Answer:** Timeouts on every call, retries with exponential backoff and jitter (only for idempotent operations), circuit breakers to stop hammering a failing service, fallbacks where sensible, and dead-letter queues for messages that keep failing.

### Q25. What is a message queue and where have you used one?

**Answer:** A queue lets a producer hand off work to consumers asynchronously. Typical uses are sending emails or WhatsApp messages, processing webhooks, report generation and order processing. Key concepts: at-least-once delivery (so consumers must be idempotent), retries, dead-letter queues and acknowledgements. *If you haven’t used a broker in production, say so, then explain what you used instead (cron jobs, DB-backed jobs, webhooks) and how you’d design it with a queue.*

### Q26. What is an API gateway?

**Answer:** A single entry point in front of services that handles routing, authentication, rate limiting, logging and sometimes response aggregation, so individual services don’t each repeat that logic.

### Q27. How do you secure an API?

**Answer:** HTTPS everywhere, authentication and authorization on every endpoint, input validation and parameterised queries (against injection), rate limiting, CORS configured properly, secrets in environment or a secrets manager (never in code), security headers (Helmet), dependency updates and audit logging.

---

## 5. Authentication and authorization

### Q28. Authentication vs authorization?

**Answer:** Authentication verifies who you are (login). Authorization decides what you are allowed to do (permissions).

### Q29. JWT vs session-based auth?

**Answer:** Sessions store state on the server and the client holds a session ID cookie; they are easy to revoke but need shared storage when scaling. JWTs are signed, self-contained tokens that servers can verify without a lookup, which suits distributed services, but are harder to revoke before expiry. I use short-lived access tokens with longer-lived refresh tokens, stored securely (httpOnly cookies where possible), with refresh-token rotation.

### Q30. How does the refresh token flow work?

**Answer:** The access token expires quickly (for example 15 minutes). When it expires, the client sends the refresh token to a refresh endpoint, which validates it and issues a new access token (and a new refresh token with rotation). If the refresh token is stolen and reused, the server can detect the reuse and revoke the session.

### Q31. Explain OAuth 2.0 in simple terms.

**Answer:** OAuth 2.0 lets an app access a user’s resources on another service without getting their password. In the authorization code flow, the user is redirected to the provider, logs in and consents, the app receives a short-lived code and exchanges it for an access token on the back end. OpenID Connect adds an identity layer (ID token) on top. This is the flow used by many Salesforce integrations.

### Q32. RBAC vs ABAC?

**Answer:** RBAC grants permissions through roles (admin, manager, user). ABAC decides using attributes (user department, resource owner, time, location), which is more flexible for fine-grained rules. In NestJS I implement RBAC with guards and a roles decorator.

### Q33. How do you authenticate across multiple microservices?

**Answer:** Authenticate at the gateway or an auth service that issues JWTs. Each service validates the token signature (using a public key or JWKS) and checks claims and roles locally. For service-to-service calls, I use service tokens or mutual TLS.

---

## 6. Databases

### Q34. How do you debug a slow SQL query?

**Answer:** Run `EXPLAIN ANALYZE` to see the plan. Look for sequential scans on big tables, missing indexes, bad joins, or returning too many rows or columns. Fix by adding the right index (often composite, matching the filter and sort order), rewriting the query, adding pagination, or caching. Then re-measure.

### Q35. How do indexes work, and what are the downsides?

**Answer:** An index (usually a B-tree) lets the database find rows without scanning the whole table. Downsides: extra storage, slower writes (indexes must be updated), and too many indexes hurt. Index columns used in `WHERE`, `JOIN` and `ORDER BY`, and remember composite index column order matters.

### Q36. What are ACID properties and transaction isolation levels?

**Answer:** Atomicity, Consistency, Isolation, Durability. Isolation levels (read committed, repeatable read, serializable) trade off consistency against concurrency; PostgreSQL defaults to read committed. I use transactions whenever multiple writes must succeed or fail together, such as creating an order and its items and updating stock.

### Q37. SQL vs NoSQL: how do you choose?

**Answer:** SQL (PostgreSQL) for structured, relational data that needs transactions and joins, such as orders, billing and customers. NoSQL (MongoDB) for flexible or evolving schemas, document-shaped data and high write volume, such as logs, events or message payloads. Many systems use both, each for what it does best.

### Q38. What is the N+1 query problem?

**Answer:** Fetching a list with one query, then running one extra query per item (for example loading each order’s customer separately). Fix with joins, eager loading or batching (`WHERE id IN (...)`), or DataLoader in GraphQL.

### Q39. A typical SQL question: second-highest salary, or orders per customer.

```sql
-- Orders and total spend per customer, highest first
SELECT c.id, c.name, COUNT(o.id) AS orders, SUM(o.total) AS spend
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name
ORDER BY spend DESC NULLS LAST;

-- Second-highest salary
SELECT MAX(salary) FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);
```

### Q40. How do you handle database migrations safely?

**Answer:** Use a migration tool (TypeORM/Prisma/Knex migrations) with version control, make changes backward compatible (add columns first, backfill, then switch code, then remove the old ones), test on a staging copy and have a rollback plan.

---

## 7. React (2+ years level)

### Q41. How does React rendering work, and what is the virtual DOM?

**Answer:** When state or props change, React re-runs the component, compares the new virtual DOM tree with the previous one (reconciliation), and updates only the real DOM nodes that changed. Keys help React identify list items correctly.

### Q42. `useEffect` vs `useMemo` vs `useCallback`?

**Answer:** `useEffect` runs side effects (data fetching, subscriptions) after render, with cleanup and a dependency array. `useMemo` caches an expensive computed value. `useCallback` caches a function reference, useful when passing callbacks to memoised children. I use memoisation only where profiling shows a real problem.

### Q43. Why does a component re-render, and how do you prevent unnecessary renders?

**Answer:** It re-renders when its state, props or context change, or when its parent re-renders. To reduce it: `React.memo`, stable props via `useCallback`/`useMemo`, moving state closer to where it is used, splitting components and virtualising long lists.

### Q44. How do you manage state in a larger app?

**Answer:** Local state with `useState` or `useReducer` first; Context for low-frequency global values like theme or auth; Redux Toolkit or Zustand for complex shared state; and React Query or SWR for server state (caching, refetching, loading and error states), which removes a lot of boilerplate.

### Q45. Controlled vs uncontrolled components?

**Answer:** Controlled: form values live in React state and the input is driven by it. Uncontrolled: the DOM holds the value and you read it via a ref. Controlled gives validation and conditional logic more easily; uncontrolled is simpler for basic forms.

### Q46. How does your React app talk to your backend?

**Answer:** Through REST calls (fetch/axios) wrapped in a small API layer or React Query hooks. The access token goes in the Authorization header or an httpOnly cookie, with an interceptor that handles token refresh and global error handling (such as a 401 redirect to login).

---

## 8. DevOps, testing and observability (JD highlights)

### Q47. Docker vs Kubernetes?

**Answer:** Docker packages an application and its dependencies into a container that runs the same everywhere. Kubernetes orchestrates many containers across machines: scheduling, scaling, self-healing, rolling updates and service discovery. Key objects: Pod, Deployment, Service, ConfigMap, Secret, Ingress.

### Q48. Describe a CI/CD pipeline you have used or would design.

**Answer:** On every push: install, lint, run unit tests, build. On merge to main: build a Docker image, push to a registry, deploy to staging, run smoke or integration tests, then promote to production with a rolling deployment and a quick rollback option. Secrets are managed in the CI tool, not in the repository.

### Q49. What is your testing strategy?

**Answer:** Follow the test pyramid: many fast unit tests for business logic (Jest), fewer integration tests for APIs with a real or containerised database (Supertest), and a small number of end-to-end tests for critical flows. I mock external services such as payment gateways and WhatsApp APIs, and test the risky paths first: payments, auth and data consistency.

### Q50. What is observability? How do you debug a slow service in production?

**Answer:** Observability is understanding system behaviour through logs, metrics and traces. For a slow service: check dashboards (latency, error rate, CPU, memory) to see when it started and what changed (a deploy?), use traces or logs with correlation IDs to find the slow step, then check the database (slow queries, locks) and external calls. Fix, deploy, and add an alert so it’s caught earlier next time. Tools: Prometheus and Grafana, Datadog, ELK, OpenTelemetry. *Mention whichever you have actually used.*

### Q51. Which AWS services have you used or would use?

**Answer:** *Be honest about what you have used.* A solid map: EC2 or ECS/EKS for compute, S3 for files, RDS for PostgreSQL, SQS/SNS for messaging, Lambda for small event-driven tasks, CloudWatch for logs and metrics, IAM for access control, and Route 53 and CloudFront for DNS and CDN.

---

## 9. Salesforce (the “plus” item)

### Q52. Do you have Salesforce experience?

**Sample answer (if you don’t):** “I haven’t worked on Salesforce projects directly yet. But I’ve built integrations with REST APIs, OAuth and webhooks, and that’s how most backend systems connect to Salesforce. I’m comfortable picking up new platforms quickly, and I’ve started reading about objects, Apex and the Salesforce REST API.”

**Tip:** Honesty plus a learning plan beats bluffing. Interviewers who work with Salesforce will spot a bluff immediately.

### Q53. Quick Salesforce basics worth knowing (10-minute read)

- **Salesforce** is a cloud CRM platform (it’s the company and the product).
- **Objects and fields:** standard objects (Account, Contact, Lead, Opportunity) and custom objects (names end in `__c`).
- **Apex:** Salesforce’s Java-like server-side language. **Triggers** run Apex code before or after record changes (insert, update, delete).
- **SOQL** is the SQL-like query language; **SOSL** is for text search.
- **Governor limits:** Salesforce limits resources per transaction (queries, DML operations), so Apex code must be bulkified.
- **Integration:** REST and SOAP APIs, Connected Apps with OAuth 2.0, and Platform Events for event-driven integration.
- **Lightning Web Components (LWC)** is the frontend framework, which connects well with your React knowledge.

---

## 9A. Integrations, queues, webhooks and caching (likely deep-dive topics)

These are the topics the interviewer’s own projects point to. Every answer below is a direct technical answer you can give as it stands. If the question is about your experience, add one sentence tying it to a project you have actually built, and if you haven’t used a tool in production, say so and then give the design.

### Q60. Why use a queue instead of doing the work inside the API request?

**Answer:** The request should only do what the client must wait for. Slow or failure-prone work, such as calling Salesforce, sending an email or generating a PDF, goes into a queue. That way the API responds in milliseconds, a failing third party doesn’t fail the user’s request, retries happen automatically, and traffic spikes are absorbed because workers pull jobs at their own pace. The trade-off is eventual consistency: the user sees a “processing” state until the job finishes, so every job must be idempotent and its status must be visible.

### Q61. How do you configure retries and backoff in BullMQ?

**Answer:** BullMQ is a Redis-backed queue. You set `attempts` and a `backoff` strategy when adding the job. With exponential backoff and a 1-second base delay, the waits between attempts are 1s, 2s, 4s, 8s. A processor that throws triggers a retry. For permanent errors, such as a 400 validation failure from the third party, throw `UnrecoverableError` so BullMQ stops retrying immediately.

```ts
import { Queue, Worker, UnrecoverableError } from 'bullmq';

const queue = new Queue('ledger-sync', { connection });

await queue.add('sync', payload, {
  jobId: `ledger-${txnId}`,          // same id = no duplicate job
  attempts: 5,
  backoff: { type: 'exponential', delay: 1000 },
  removeOnComplete: true,
  removeOnFail: false,               // keep failed jobs for inspection
});

const worker = new Worker('ledger-sync', async (job) => {
  const res = await callExternalApi(job.data);
  if (res.status >= 400 && res.status < 500) {
    throw new UnrecoverableError(`Rejected: ${res.status}`);
  }
  if (!res.ok) throw new Error(`Retryable: ${res.status}`);
}, { connection, concurrency: 5 });
```

### Q62. How do you build a dead-letter queue with BullMQ?

**Answer:** BullMQ has no built-in dead-letter queue. A job that uses up all its attempts stays in the `failed` set. The usual pattern is to listen for the `failed` event, and when `attemptsMade` has reached `attempts`, copy the payload and error into a separate `dead-letter` queue, raise an alert, and expose an admin endpoint or script to replay those jobs after the cause is fixed.

```ts
worker.on('failed', async (job, err) => {
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    await deadLetterQueue.add('dead', {
      originalQueue: 'ledger-sync',
      data: job.data,
      error: err.message,
      failedAt: new Date().toISOString(),
    });
  }
});
```

### Q63. At-least-once vs exactly-once delivery?

**Answer:** Queues give at-least-once delivery. A job can run twice, for example when a worker crashes after the side effect but before acknowledging, or when a job lock expires. True exactly-once across separate systems isn’t practical, so the approach is at-least-once delivery plus idempotent consumers, which gives an effectively-once result. Idempotency means each business operation has a unique key (order ID, event ID), the consumer records or checks that key before the side effect, writes use upserts, and the key is passed on to external APIs that accept an idempotency key.

### Q64. How do you verify a webhook signature?

**Answer:** The provider signs the raw request body with a shared secret using HMAC-SHA256 and sends the result in a header. You recompute the HMAC over the exact raw bytes you received and compare it to the header using a constant-time comparison. Three details matter: use the raw body, not re-serialised JSON, because any whitespace change breaks the signature; use `crypto.timingSafeEqual` to avoid timing attacks; and if the provider sends a timestamp, reject old ones to stop replay attacks. Header encoding (hex or base64) varies by provider, so check their docs.

```ts
// main.ts
const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

// webhook.controller.ts
@Post('webhooks/provider')
async handle(@Req() req: RawBodyRequest<Request>, @Headers('x-signature') sig: string) {
  const expected = crypto
    .createHmac('sha256', process.env.WEBHOOK_SECRET!)
    .update(req.rawBody!)
    .digest('hex');

  const a = Buffer.from(sig ?? '', 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new UnauthorizedException('Invalid signature');
  }
  // ...then process
}
```

### Q65. How do you make a webhook handler idempotent?

**Answer:** Providers retry on timeouts and often send the same event more than once. The handler does four things in order: verify the signature, insert the event ID into a `webhook_events` collection that has a unique index on `eventId`, return 200 right away if the insert hits a duplicate-key error, and otherwise enqueue a job (using the event ID as the job ID) and return 200 immediately. The heavy processing happens in the worker, so the provider never times out waiting for you.

```ts
try {
  await this.events.create({ eventId: body.id, receivedAt: new Date() }); // unique index on eventId
} catch (e: any) {
  if (e.code === 11000) return { ok: true, duplicate: true }; // already seen
  throw e;
}
await this.queue.add('process-event', body, { jobId: body.id });
return { ok: true };
```

### Q66. Which Salesforce OAuth 2.0 flow do you use from a Node.js backend?

**Answer:** It depends on who the call acts as. For server-to-server integration with no user present, use the client credentials flow (the Connected App needs that flow enabled and a run-as user) or the JWT bearer flow with a certificate. When the call must act as a specific logged-in user, use the authorization code flow with PKCE. In all cases the secrets stay on the backend and never reach the browser. Cache the access token until shortly before it expires, and if a call returns 401, fetch a new token and retry once.

```ts
const res = await axios.post(
  `https://${MY_DOMAIN}.my.salesforce.com/services/oauth2/token`,
  new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: process.env.SF_CLIENT_ID!,
    client_secret: process.env.SF_CLIENT_SECRET!,
  }),
);
const { access_token, instance_url } = res.data;
```

### Q67. How does Node.js call a custom Apex REST endpoint?

**Answer:** On the Salesforce side, an Apex class annotated with `@RestResource(urlMapping='/orders/*')` exposes methods such as `@HttpPost`. From Node, you send a request to `{instance_url}/services/apexrest/orders` with the header `Authorization: Bearer <access_token>`. Use custom Apex REST when you need custom logic or several objects updated in one Salesforce transaction. Use the standard REST API (`/services/data/vXX.0/sobjects/Account/<id>`, or `/query?q=<SOQL>`) for plain create, read, update and delete.

```ts
await axios.post(
  `${instance_url}/services/apexrest/orders`,
  { orderId: 'A-1001', customerId: 'C-77', total: 250 },
  { headers: { Authorization: `Bearer ${access_token}` } },
);
```

### Q68. What Salesforce limits should you design for?

**Answer:** There are two kinds. Org-level API request limits apply per 24 hours depending on edition and licences, and when you exceed them Salesforce returns `REQUEST_LIMIT_EXCEEDED`, so the integration should back off and retry later. Inside Apex, governor limits apply per transaction, for example 100 SOQL queries and 150 DML statements in a synchronous transaction, so Apex code must be bulkified (handle lists, not single records). To reduce API calls from Node, batch records with composite requests, or use the Bulk API for large loads.

### Q69. How do you design an incremental (watermark) sync with an external system?

**Answer:** Store a watermark, the timestamp of the last successful sync, per integration. Each run asks the source for records changed since that watermark, processes them with idempotent upserts keyed by the external ID, and advances the watermark only after the whole batch succeeds. Subtract a small overlap (for example a few minutes) from the watermark when querying, so clock skew can’t cause missed records; upserts make the duplicates harmless. Failed records are retried with backoff and moved to a dead-letter queue after the last attempt, and a daily full reconciliation catches anything missed.

### Q70. How do you handle failed syncs to Salesforce in production?

**Answer:** Classify the error. Temporary failures (timeouts, 429, 5xx, expired token) are retried with exponential backoff. Permanent failures (validation errors, missing required fields) skip retries and go straight to the dead-letter queue with the payload and error message. Alerts fire when the dead-letter count rises, and a replay script re-queues those jobs after the cause is fixed. Every job carries a correlation ID so one record can be traced through logs from the request to Salesforce.

### Q71. Explain the cache-aside pattern with Redis.

**Answer:** The application checks Redis first. On a hit it returns the cached value. On a miss it reads the database, stores the result in Redis with a TTL, and returns it. On writes it updates the database and deletes the cache key, so the next read repopulates it. The TTL limits how long stale data can live if an invalidation is missed. To prevent a cache stampede, when a popular key expires and many requests hit the database together, use a short lock or add random jitter to TTLs.

```ts
async function getProduct(id: string) {
  const key = `product:${id}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const product = await db.product.findById(id);
  if (product) await redis.set(key, JSON.stringify(product), 'EX', 300);
  return product;
}

async function updateProduct(id: string, data: Partial<Product>) {
  await db.product.updateOne({ _id: id }, data);
  await redis.del(`product:${id}`);
}
```

### Q72. How do MongoDB multi-document transactions work?

**Answer:** Single-document operations in MongoDB are already atomic. When several documents must change together, such as creating an order and decrementing stock, you use a session and a transaction. Transactions need a replica set (MongoDB Atlas qualifies). `withTransaction` automatically retries on transient transaction errors. Keep transactions short, and put the stock check in the update filter so it can’t go negative; if nothing was modified, throw to abort the transaction.

```ts
const session = await this.connection.startSession();
try {
  await session.withTransaction(async () => {
    const stock = await this.productModel.updateOne(
      { _id: productId, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { session },
    );
    if (stock.modifiedCount === 0) throw new BadRequestException('Out of stock');
    await this.orderModel.create([{ productId, qty, userId }], { session });
  });
} finally {
  await session.endSession();
}
```

### Q73. How do S3 pre-signed URLs work, and why use them?

**Answer:** The backend generates a temporary signed URL for one specific object and operation, and the client uploads or downloads directly to S3 with it. The file never passes through your server, which saves bandwidth, memory and server load. The URL expires after a short time (for example 5 minutes), and you can restrict the key and content type. After the upload, the client calls your API (or an S3 event triggers a Lambda) to record the file.

```ts
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand } from '@aws-sdk/client-s3';

const url = await getSignedUrl(
  s3,
  new PutObjectCommand({ Bucket, Key: `uploads/${userId}/${fileName}`, ContentType: contentType }),
  { expiresIn: 300 },
);
```

### Q74. AWS Lambda vs a long-running server (ECS/EC2)?

**Answer:** Lambda suits short, spiky or event-driven work: S3 triggers, scheduled jobs, small API endpoints, and a thin token-exchange function behind API Gateway. You pay per execution and don’t manage servers, but there are cold starts, a 15-minute maximum run time and no long-lived connections. A server on ECS or EC2 suits steady traffic, WebSockets, connection pools to databases and queue workers that run continuously.

### Q75. How do you scale Socket.IO across multiple server instances?

**Answer:** Each instance only knows its own connected sockets, so an event emitted on instance A won’t reach clients on instance B. Fix it with the Redis adapter (`@socket.io/redis-adapter`), which broadcasts events between instances through Redis pub/sub. Also enable sticky sessions at the load balancer if long-polling is allowed, because the polling requests must hit the same instance. Use rooms (for example one room per event or per user) to target messages, and namespaces to separate features such as chat, Q&A and polls.

### Q76. How do you implement role-based access control in NestJS?

**Answer:** Put the user’s roles in the JWT, attach required roles to routes with a decorator, and enforce them in a guard that reads that metadata.

```ts
export const Roles = (...roles: string[]) => SetMetadata('roles', roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>('roles', [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (!required) return true;
    const { user } = ctx.switchToHttp().getRequest();
    return required.includes(user.role);
  }
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Delete(':id')
remove(@Param('id') id: string) { /* ... */ }
```

### Q77. Coding warm-up: Two Sum.

**Answer:** Use a hash map from value to index. For each number, check whether its complement is already in the map. One pass, O(n) time, O(n) space.

```ts
function twoSum(nums: number[], target: number): number[] {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need)!, i];
    seen.set(nums[i], i);
  }
  return [];
}
```

### Q78. Coding warm-up: write a retry helper with exponential backoff.

**Answer:** Try the function; on failure wait `base * 2^attempt` (plus random jitter to avoid many clients retrying together), and give up after the maximum attempts by rethrowing the last error.

```ts
async function retry<T>(fn: () => Promise<T>, maxAttempts = 5, baseMs = 500): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts - 1) break;
      const delay = baseMs * 2 ** attempt + Math.random() * 100;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError;
}
```

---

## 10. Behavioral questions

### Q54. Tell me about a time you disagreed with a product manager or designer.

**Structure:** Explain the disagreement, how you listened to their goal, what data or trade-off you presented, and the outcome. End with what you learned about collaboration.

### Q55. How do you handle tight deadlines?

**Sample answer:** “I clarify what is must-have versus nice-to-have, break the work into small deliverables, flag risks early instead of at the deadline, and protect quality on critical paths like payments while trimming scope elsewhere.”

### Q56. How do you keep your code clean and maintainable?

**Sample answer:** “Clear module boundaries, small functions with single responsibility, consistent naming and linting (ESLint, Prettier), TypeScript types, tests for business logic, and code reviews. I also document non-obvious decisions.”

### Q57. How do you keep learning?

**Sample answer:** “I build side projects to try tools hands-on, read documentation and release notes, and I’ve recently been exploring AI tooling and certifications.” *(Mention only what is true.)*

### Q58. Where do you see yourself in five years?

**Sample answer:** “Growing into a technical lead who designs systems and mentors other engineers, while staying hands-on with code.”

### Q59. Expected salary and notice period?

**Tip:** Know your number and notice period beforehand. Give a range based on market research and say you’re open to discussion based on the full role and responsibilities.

---

## 11. Questions to ask them

1. What kinds of projects would this role work on: Salesforce integrations, custom applications, or both?
2. What does the team’s release, code review and testing process look like?
3. How do teams handle monitoring and production issues?
4. Is there a learning path for Salesforce for someone joining from a Node.js background?
5. What are the next steps in the interview process?

---

## 12. Last-minute checklist

- Intro rehearsed out loud (under 90 seconds).
- Two projects ready: architecture, your role, one hard problem, result.
- Event loop, async/await, JWT vs sessions, idempotency and indexing explained out loud once.
- One real example each for testing and observability.
- Salesforce answer prepared honestly.
- Short answers: 30–60 seconds, then pause and let them ask for more.
- Camera, mic, internet and a notebook ready 10 minutes early.

Good luck!

---

## 13. Interviewer-focused deep dive: queues, webhooks, Salesforce, Redis, MongoDB, AWS

These answers are written as complete technical answers. Where a question depends on your own experience, the answer says exactly what to claim and what not to.

### Q60. What is BullMQ and why would you use it?

BullMQ is a Node.js job queue library built on Redis. A producer adds a job to a named queue, Redis stores it, and a separate worker process picks it up and runs it. You use it to take slow or unreliable work out of the request cycle: sending emails or WhatsApp messages, calling third-party APIs, generating reports, processing uploaded files. The API responds immediately and the work happens in the background. You get retries, delays, rate limiting, priorities, concurrency control and job history without building them yourself.

```ts
// producer (inside a NestJS service)
await this.syncQueue.add(
  'push-order',
  { orderId },
  { attempts: 5, backoff: { type: 'exponential', delay: 2000 }, jobId: `order-${orderId}` },
);

// worker
const worker = new Worker('sync', async (job) => {
  await salesforce.upsertOrder(job.data.orderId);
}, { connection, concurrency: 5 });
```

If you have not used BullMQ in production, say that plainly, then say you have used (or understand) the same pattern with another tool, and that the concepts (attempts, backoff, failed jobs, idempotent handlers) are the same across BullMQ, SQS and RabbitMQ.

### Q61. How do retries with exponential backoff work, and what is a dead-letter queue?

When a job throws, the queue waits and tries again. With exponential backoff the wait doubles each time: with a 2-second base delay the retries happen after about 2s, 4s, 8s, 16s. Adding random jitter stops many failed jobs from retrying at the same instant and hammering a recovering service. Retry only errors that can succeed later (timeouts, 429, 5xx). Do not retry permanent errors like 400 or 404; fail those immediately.

A dead-letter queue (DLQ) holds jobs that failed all their attempts, so they are not lost and do not block other work. In BullMQ, failed jobs stay in the failed set; a common pattern is to listen for the `failed` event and, when `job.attemptsMade >= job.opts.attempts`, copy the job to a dedicated `dead-letter` queue and raise an alert. Someone then inspects the cause, fixes it, and replays the job.

```ts
worker.on('failed', async (job, err) => {
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    await deadLetterQueue.add('dead', { original: job.data, error: err.message });
  }
});
```

### Q62. How do you make a queue job idempotent?

Because delivery is at-least-once, a job can run twice (a worker crashes after finishing but before acknowledging, or a retry overlaps). Three techniques, usually combined:

1. **Deterministic job ID:** `jobId: order-123` means adding the same job twice does not create a duplicate while the first still exists.
2. **Unique constraint in the database:** store a processed-event or idempotency key in a table with a unique index. The first insert succeeds, the duplicate fails and the handler exits quietly.
3. **Idempotent operations:** use upserts (`INSERT ... ON CONFLICT DO UPDATE`, Mongo `updateOne` with `upsert: true`) and set absolute values instead of incrementing, so running twice gives the same final state.

### Q63. How do you handle a webhook safely?

Five rules:

1. **Verify the signature.** The provider signs the raw request body with a shared secret (HMAC-SHA256). Recompute it and compare with a constant-time comparison.
2. **Use the raw body.** If a JSON parser runs first, re-serialising changes the bytes and the signature will not match. In NestJS, enable `rawBody: true` in `NestFactory.create` and read `req.rawBody`.
3. **Reject old requests.** If the provider sends a timestamp, refuse anything older than about 5 minutes to block replay attacks.
4. **Respond fast.** Return 200 immediately after verification and storing the event, and do the real work in a queue. Providers retry if you respond slowly.
5. **Deduplicate.** Store the event ID with a unique constraint; ignore events you have already processed.

```ts
import { createHmac, timingSafeEqual } from 'crypto';

function isValid(rawBody: Buffer, signatureHex: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const received = Buffer.from(signatureHex, 'hex');
  return received.length === expected.length && timingSafeEqual(received, expected);
}
```

Plain `===` string comparison leaks timing information, which is why `timingSafeEqual` is used. Note that it throws if the two buffers have different lengths, hence the length check first.

### Q64. A provider sends the same webhook three times. What happens in your system?

The handler verifies the signature each time, then tries to insert the event ID into a `webhook_events` table with a unique index. The first request inserts the row, enqueues the processing job and returns 200. The second and third requests hit the unique-constraint error, which the handler catches and answers with 200 as well (returning an error would make the provider keep retrying). The job runs once. Even if the job itself is retried, its writes are upserts, so the end state is the same.

### Q65. How do you integrate a Node.js backend with Salesforce using OAuth 2.0?

Salesforce uses a **Connected App**, which gives you a client ID and client secret. Which OAuth flow you use depends on who is acting:

- **Client credentials flow** for server-to-server integration with no user involved. The backend posts `grant_type=client_credentials` with its client ID and secret to `https://<my-domain>.my.salesforce.com/services/oauth2/token` and receives an access token and the instance URL. This is the right choice for a backend syncing orders and customers.
- **Web server (authorization code) flow** when a real user must log in and grant access. The user is redirected to Salesforce, comes back with a code, and the backend exchanges the code for access and refresh tokens.

Then call REST endpoints with `Authorization: Bearer <token>`. Cache the token in memory or Redis until just before it expires; on a 401, fetch a new token once and retry the call. Never expose the client secret or Salesforce tokens to the browser.

```ts
const res = await axios.post(`${SF_URL}/services/oauth2/token`, new URLSearchParams({
  grant_type: 'client_credentials',
  client_id: process.env.SF_CLIENT_ID!,
  client_secret: process.env.SF_CLIENT_SECRET!,
}));
const { access_token, instance_url } = res.data;
```

### Q66. What is an Apex REST endpoint and how does Node call it?

Apex REST lets Salesforce developers expose custom HTTP endpoints written in Apex, using the `@RestResource(urlMapping='/orders/*')` annotation with methods like `@HttpPost` and `@HttpGet`. They are served under `/services/apexrest/`. From Node it is an ordinary authenticated HTTP call: `POST {instance_url}/services/apexrest/orders` with the Bearer token and a JSON body. This is useful when a standard REST API call is not enough and the Salesforce team needs custom validation or multi-object logic on their side, so the two teams agree on a contract (request and response shape, error codes) and each side implements its half.

### Q67. How would you design a reliable two-way sync between your system and Salesforce?

- **Outbound (your app to Salesforce):** when an order or customer changes, write a job to a queue. The worker calls Salesforce with retries and backoff. Use an external ID field in Salesforce and an upsert call, so a retry updates the same record instead of creating a duplicate.
- **Inbound (Salesforce to your app):** either an API-key-protected endpoint that Salesforce calls, or a scheduled pull. For pulling, use an incremental watermark: store the last successful sync time and query only records where `SystemModstamp` (or `LastModifiedDate`) is greater than it, then advance the watermark only after the batch is saved. For large volumes use the Bulk API instead of one-record calls.
- **Failures:** failed items go to a dead-letter queue with the error and payload, and an alert fires. Respect Salesforce API limits and governor limits by batching and rate limiting.
- **Conflicts:** decide one source of truth per field, or compare modified timestamps, so the two systems do not overwrite each other in a loop.

### Q68. Explain cache-aside with Redis, TTL and invalidation.

With cache-aside the application checks Redis first. On a hit it returns the cached value. On a miss it reads the database, stores the result in Redis with a TTL, and returns it. Writes go to the database and then delete (invalidate) the cached key so the next read reloads fresh data.

```ts
async getProduct(id: string) {
  const key = `product:${id}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const product = await this.productModel.findById(id).lean();
  await redis.set(key, JSON.stringify(product), 'EX', 300); // 5 minutes
  return product;
}
```

The TTL limits how stale data can get even if an invalidation is missed. The main risks are stale data and a **cache stampede** (many requests miss at once when a popular key expires and all hit the database). Mitigate with a short lock so only one request rebuilds the value, with staggered random TTLs, or by refreshing popular keys in the background. Redis suits data that is read often and changes rarely: product catalogues, config, rate-limit counters, sessions.

### Q69. How do MongoDB multi-document transactions work, and when do you need them?

MongoDB operations on a single document are always atomic. A transaction is needed only when several documents or collections must change together, for example creating an order, its items and reducing stock. Transactions require a replica set (or sharded cluster); they do not work on a standalone server. Start a session, run operations with that session, and commit or abort.

```ts
const session = await mongoose.startSession();
try {
  await session.withTransaction(async () => {
    const [order] = await Order.create([{ userId, total }], { session });
    await OrderItem.insertMany(items.map(i => ({ ...i, orderId: order._id })), { session });
    await Product.updateOne({ _id: productId, stock: { $gte: qty } }, { $inc: { stock: -qty } }, { session });
  });
} finally {
  await session.endSession();
}
```

`withTransaction` automatically retries on transient errors. Transactions add overhead, so a good Mongo design often avoids them by embedding related data in one document (for example order items inside the order), which makes the write atomic with no transaction.

### Q70. MongoDB or PostgreSQL: how do you decide?

Choose PostgreSQL when the data is relational and consistency matters: orders, payments, ledgers, anything with joins, constraints and strict transactions. Choose MongoDB when documents are naturally nested, the shape varies between records or changes often, and you read a whole document at once: catalogues with varied attributes, event or log data, CMS content. Mongo has transactions and Postgres has JSONB, so the line is blurry; the practical question is how relational the data is and how much you need joins, foreign keys and reporting queries. In a financial or leasing system I would lean towards Postgres; for flexible content or attendee and event data Mongo is a reasonable fit.

### Q71. How do S3 pre-signed URLs work, and why use them?

A pre-signed URL is a temporary URL, signed with your AWS credentials, that lets a client upload or download one specific object without having AWS credentials. The backend authenticates the user, generates a URL valid for a short time (for example 5 minutes) for a specific key and operation, and returns it. The browser or app then uploads the file straight to S3. The benefits: large files do not pass through your server (saving bandwidth, memory and CPU), the bucket stays private, and access is limited by time and key.

```ts
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const url = await getSignedUrl(
  s3,
  new PutObjectCommand({ Bucket: 'my-bucket', Key: `uploads/${userId}/${fileName}`, ContentType: contentType }),
  { expiresIn: 300 },
);
```

### Q72. Lambda or a long-running server?

Lambda runs a function on demand and bills per execution, with no servers to manage and automatic scaling. It fits small, event-driven or spiky work: handling an S3 upload event, a scheduled task, a small token-exchange endpoint behind API Gateway. Its limits are a maximum run time of 15 minutes, cold starts that add latency, and awkward handling of long-lived connections such as WebSockets and database connection pooling. A long-running server (EC2, ECS, or a container on Kubernetes) suits an always-on API with steady traffic, persistent connections and heavy in-memory state. A common split is a main NestJS API on a server plus a few Lambdas for small isolated jobs.

### Q73. How do you implement JWT-based RBAC in NestJS?

A JWT auth guard verifies the token and attaches the user to the request. A roles decorator marks which roles may access a route. A roles guard reads that metadata and compares it with the user's role from the token.

```ts
export const Roles = (...roles: string[]) => SetMetadata('roles', roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>('roles', [ctx.getHandler(), ctx.getClass()]);
    if (!required) return true;
    const { user } = ctx.switchToHttp().getRequest();
    return required.includes(user.role);
  }
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Delete(':id')
remove(@Param('id') id: string) { ... }
```

The JWT guard must run before the roles guard so `request.user` exists. Never trust a role sent by the client in the request body; it must come from the verified token or the database.

### Q74. What is the difference between a signed JWT and an encrypted JWT (JWE)?

A normal signed JWT (JWS) is only signed: anyone who has the token can base64-decode and read the claims, but nobody can change them without breaking the signature. A JWE encrypts the payload, so only the holder of the key can read the claims. Use JWE when the token carries information that must not be visible to the client or to anyone intercepting it, for example a token that embeds an internal identifier or credentials-related data that should stay hidden. If the claims are harmless (user ID, role, expiry), a signed JWT is enough.

### Q75. How do you scale Socket.IO across multiple servers?

By default each server only knows its own connected clients, so a message emitted on server A will not reach a client connected to server B. Two things fix this. First, use the **Redis adapter** (`@socket.io/redis-adapter`), which broadcasts events between instances through Redis pub/sub. Second, enable **sticky sessions** at the load balancer when long-polling is used, so that all requests from one client reach the same server. Use **namespaces** to separate features (chat, Q&A, polls) and **rooms** to target a group, such as everyone in one event: `io.to('event-42').emit('poll:update', data)`. Authenticate the socket during the handshake by verifying the JWT in `socket.handshake.auth`.

### Q76. Coding warm-ups that fit a 30-minute round

**Two Sum (hash map, O(n)):**

```ts
function twoSum(nums: number[], target: number): number[] {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need)!, i];
    seen.set(nums[i], i);
  }
  return [];
}
```

**Group anagrams:**

```ts
function groupAnagrams(words: string[]): string[][] {
  const groups = new Map<string, string[]>();
  for (const w of words) {
    const key = w.split('').sort().join('');
    groups.set(key, [...(groups.get(key) ?? []), w]);
  }
  return [...groups.values()];
}
```

**Find duplicates in an array:**

```ts
function duplicates(nums: number[]): number[] {
  const seen = new Set<number>();
  const dup = new Set<number>();
  for (const n of nums) (seen.has(n) ? dup : seen).add(n);
  return [...dup];
}
```

**Debounce:**

```ts
function debounce<T extends (...a: any[]) => void>(fn: T, ms: number) {
  let t: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}
```

While coding, say your approach and its time complexity out loud before you write, and test with one example and one edge case (empty input) afterwards.

### Q77. Good questions to ask him about his work

1. How do you handle a Salesforce sync that fails halfway, and who gets alerted?
2. How do you manage Salesforce API limits when order volume spikes?
3. How do you structure the NestJS projects: one service or several, and how do you share code between them?
