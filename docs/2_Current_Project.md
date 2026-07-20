---

# Current Project Deep Dive

This section is extremely important.

Most interviewers spend 20-30 minutes discussing your current project.

They are NOT trying to understand your project.

They are trying to understand YOU.

They evaluate

✔ Ownership

✔ Architecture Thinking

✔ Problem Solving

✔ Decision Making

✔ Communication

---

# Expected Interview Flow

Tell me about your current project.

↓

Explain the architecture.

↓

What is your role?

↓

Explain one feature.

↓

Why did you choose this design?

↓

Production issue.

↓

Optimization.

↓

Challenges.

↓

Deployment.

↓

Questions on technologies.

---

# Question

Tell me about your current project.

Expected Answer

"I'm currently working on an Enterprise AI Operations platform.

The platform helps enterprise customers monitor their IT infrastructure, automate operational workflows and gain AI-driven insights.

It consists of multiple microservices responsible for authentication, configuration, data ingestion, notifications, reporting and AI services.

I primarily work on backend development using NestJS and TypeScript, while also contributing to React frontend modules whenever required."

---

# Interview Tip

Start with

Business

NOT

Technology

Wrong

"We use NestJS."

Correct

"Our platform helps enterprise customers automate IT operations."

---

# Question

Explain the architecture.

Expected Answer

"Our application follows a microservices architecture.

Each service has a dedicated responsibility such as authentication, notifications, configuration, reporting or AI processing.

The frontend communicates through REST APIs.

Services interact with PostgreSQL, Elasticsearch and external systems where required.

Docker is used for deployment and CI/CD pipelines handle automated deployments."

---

# Follow-up Questions

How do services communicate?

REST

Why REST instead of gRPC?

What authentication mechanism is used?

How are deployments handled?

How do you monitor failures?

---

# Question

Why Microservices?

Expected Answer

"Microservices allow independent deployment, better scalability and clear separation of responsibilities.

Different teams can work independently without affecting the entire application."

Follow-up

Disadvantages?

Expected Answer

Distributed debugging

Network latency

Deployment complexity

Monitoring

---

# Question

What is your role?

Expected Answer

"My responsibilities include requirement analysis, API design, backend development, database optimization, debugging production issues, code reviews and collaborating with frontend developers during feature implementation."

---

# Question

Do you work end-to-end?

Expected Answer

"Yes.

I usually discuss requirements with the team, design APIs, implement backend logic, optimize database queries, test APIs and support deployment."

---

# Question

How do you start a new feature?

Expected Answer

1. Understand business requirement

2. Discuss approach

3. Design APIs

4. Design database changes

5. Implement backend

6. Write unit/integration tests where applicable

7. Validate with frontend

8. Deploy

---

# Question

How do you estimate stories?

Expected Answer

"I first understand the requirements, identify dependencies, estimate API changes, database work, frontend effort and testing before providing story points."

---

# MetaOps Module

Question

Explain MetaOps.

Expected Answer

"MetaOps was developed to automate operational activities that were previously manual.

The module manages CI-related workflows, reducing manual intervention and standardizing operational processes.

I worked on backend APIs, workflow automation, database operations and integration with existing services.

The overall outcome was more than 60% reduction in manual operational effort."

---

# Follow-up

How exactly did it reduce effort?

Good Answer

"Previously engineers manually executed repetitive operational steps.

We automated those workflows, reduced manual approvals where possible and standardized the execution process through APIs."

---

# Question

Biggest challenge?

Expected Answer

"Handling multiple client environments while ensuring workflows remained configurable instead of hardcoded.

We designed reusable APIs and configuration-driven logic."

---

# Question

How did you optimize APIs?

Expected Answer

"I analyzed slow APIs using logs and database execution plans.

After identifying bottlenecks I optimized SQL queries, reduced unnecessary joins, introduced indexes and minimized repeated database calls."

---

# Follow-up

How did you identify slow queries?

Answer

Application logs

Execution time

Database execution plans

EXPLAIN ANALYZE

Monitoring dashboards

---

# Question

How did you optimize database performance?

Expected Answer

"I mainly focused on proper indexing, query optimization, reducing unnecessary joins, pagination and fetching only required columns."

---

# Interview Tip

Don't simply say

"I added indexes."

Instead explain

Problem

↓

Analysis

↓

Optimization

↓

Result

---

# Production Issue

Question

Tell me about one production issue.

Sample Answer

"A dashboard API suddenly became very slow after production deployment.

I checked application logs, identified one expensive database query, analyzed the execution plan and found missing indexes.

After adding composite indexes and optimizing joins the response time reduced significantly."

---

# Follow-up

How did users report it?

How did you debug?

How long did the fix take?

How did you verify it?

What preventive action did you take?

Prepare answers for all five.

---

# Question

How do you debug issues?

Expected Answer

"I first reproduce the issue.

Then I analyze logs, isolate the failing service, inspect API requests, check database queries and validate external integrations before implementing a fix."

---

# Interview Tip

Debugging order

Logs

↓

API

↓

Database

↓

External Service

↓

Code

Never start by changing code.

---

# Question

How do you ensure code quality?

Expected Answer

"I follow coding standards, perform code reviews, write modular code, avoid duplication, use meaningful naming conventions and validate changes through testing before deployment."

---

# Question

How do you review code?

Expected Answer

"I mainly review readability, maintainability, edge cases, performance, security and whether the implementation solves the business problem in the simplest way."

---

# Green Flags Interviewers Love

✔ I measured the impact.

✔ I considered scalability.

✔ I discussed trade-offs.

✔ I thought about maintainability.

✔ I automated repetitive work.

✔ I reduced operational effort.

✔ I optimized performance.

Notice these are all outcomes—not just technologies.

---