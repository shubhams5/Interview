---

# System Design & Architecture

For a 6+ years interview, system design is more about decision making than drawing diagrams.

Interviewers evaluate

✔ How you think

✔ Can you scale applications?

✔ Trade-offs

✔ Database choices

✔ API design

✔ Communication

Don't jump into databases immediately.

Always follow this approach.

---

# System Design Framework

Whenever asked to design a system.

Always answer in this order.

1. Understand Requirements

↓

2. Estimate Scale

↓

3. High Level Architecture

↓

4. Database

↓

5. APIs

↓

6. Caching

↓

7. Security

↓

8. Scaling

↓

9. Monitoring

This alone makes you sound senior.

---

# Question

How do you start designing a system?

Expected Answer

"I first clarify the functional and non-functional requirements.

Then I identify major components, APIs, database, scalability requirements, security concerns and failure scenarios before discussing implementation."

---

# Architecture

Question

Monolith vs Microservices?

Expected Answer

Monolith

Simple

Easy deployment

Good for small teams

Microservices

Independent deployment

Independent scaling

Better for large applications

More operational complexity

---

# Follow-up

When would you NOT use Microservices?

Expected Answer

Small application

Small team

Simple requirements

Limited infrastructure

Interview Tip

Don't say

"Microservices are always better."

---

# API Gateway

Question

Why API Gateway?

Expected Answer

"API Gateway provides a single entry point for clients and handles authentication, routing, rate limiting and request aggregation."

Benefits

Authentication

Rate Limiting

Logging

Routing

Security

---

# Load Balancer

Question

Why Load Balancer?

Expected Answer

"It distributes traffic across multiple application instances to improve availability and scalability."

---

# Caching

Question

Where would you use caching?

Expected Answer

Frequently accessed

Rarely changing

Expensive database queries

Configuration

Reference Data

---

# Follow-up

What should NOT be cached?

Passwords

Payment Status

Frequently changing data

Sensitive user information

---

# Queue

Question

When would you use a Queue?

Expected Answer

"For tasks that don't need immediate responses like emails, notifications, report generation, file processing or AI jobs."

Examples

Email

PDF

Image Processing

AI Processing

Notification

---

# Notification Service

Question

Design Notification Service.

Expected Answer

Architecture

```

Application

↓

Notification Service

↓

Message Queue

↓

Email / SMS / Push Worker

↓

Provider

```

Benefits

Retry

Scalable

Asynchronous

Failure Isolation

---

# Follow-up

Why Queue?

Answer

If Email Service is slow

Application shouldn't wait.

Queue handles retries.

---

# Authentication System

Question

Design Authentication.

Expected Answer

Flow

```

User

↓

Login API

↓

JWT

↓

Redis (Optional)

↓

Protected APIs

```

Features

JWT

Refresh Token

Password Hashing

RBAC

HTTPS

---

# Multi-Tenant Architecture

Question

How would you design a Multi-Tenant System?

Expected Answer

"I would keep authentication centralized and separate tenant data using tenant identifiers. Configuration should be tenant-driven instead of hardcoded."

Options

Shared Database

Shared Schema

Separate Schema

Separate Database

Mention

Depends on scale.

---

# Follow-up

How do you identify Tenant?

Expected Answer

JWT

Subdomain

Request Header

Domain

---

# File Upload Service

Question

Design File Upload.

Expected Answer

```

Client

↓

Upload API

↓

Validation

↓

Storage

↓

Metadata Database

↓

Response

```

Validation

File Size

Extension

Virus Scan

Authentication

---

# Logging

Question

What should every application log?

Expected Answer

Request ID

User ID

API

Execution Time

Error Message

Correlation ID

Never log

Passwords

Tokens

PII

---

# Monitoring

Question

How do you monitor production?

Expected Answer

API Response Time

CPU

Memory

Database

Error Rate

Logs

Alerts

---

# High Availability

Question

How do you make application highly available?

Expected Answer

Multiple Instances

Load Balancer

Health Checks

Database Replication

Monitoring

Auto Scaling

---

# Scaling

Question

How do you scale backend?

Expected Answer

Stateless APIs

Caching

Database Optimization

Horizontal Scaling

Load Balancer

Microservices

Queue

---

# Database Choice

Question

SQL or MongoDB?

Expected Answer

SQL

Relationships

Transactions

Consistency

MongoDB

Flexible Schema

Documents

Analytics

Logs

Always say

"It depends on business requirements."

---

# AI Knowledge Pipeline

Question

Explain your AI architecture.

Expected Answer

```

Knowledge Source

↓

Ingestion

↓

Cleaning

↓

Chunking

↓

Embedding

↓

Vector Search

↓

LLM

↓

Response

```

Interviewer Tip

Explain business value first.

Then architecture.

---

# Why Elasticsearch?

Expected Answer

"It provides powerful full-text search and vector search capabilities, making semantic retrieval much faster than traditional relational databases."

---

# JobCopilot

Question

Explain architecture.

Expected Answer

```

Resume

↓

Analysis

↓

LLM

↓

Email Generator

↓

Job Tracker

↓

Dashboard

```

Mention

"This is still a personal learning project and under active development."

Don't oversell.

---

# Production Issue

Question

A service is timing out.

How do you debug?

Expected Answer

1.

Logs

↓

2.

Recent Deployment

↓

3.

Database

↓

4.

External APIs

↓

5.

CPU/Memory

↓

6.

Network

↓

7.

Thread Dumps (if applicable)

↓

8.

Fix

↓

9.

Postmortem

---

# Design Trade-offs

Interviewers LOVE this.

Question

Why did you choose PostgreSQL?

Answer

Consistency

Transactions

Reporting

Question

Why Elasticsearch?

Answer

Search

Analytics

Semantic Retrieval

Question

Why Docker?

Answer

Consistency

Portability

Question

Why Microservices?

Answer

Independent deployment

Scalability

Question

Why NestJS?

Answer

Maintainability

DI

Modular Architecture

---

# Architecture Principles

Mention these naturally.

Single Responsibility

Loose Coupling

High Cohesion

Stateless Services

Separation of Concerns

Configuration Driven Design

Idempotency

Scalability

Fault Tolerance

These keywords leave a strong impression.

---

# System Design Rapid Fire

Q. Stateless API?

A.

No session on server.

---

Q. Horizontal Scaling?

A.

Increase number of servers.

---

Q. Vertical Scaling?

A.

Increase server resources.

---

Q. Why Queue?

A.

Async processing.

---

Q. Why Cache?

A.

Reduce DB load.

---

Q. Why API Gateway?

A.

Centralized routing and security.

---

Q. Why Health Checks?

A.

Detect unhealthy instances.

---

Q. CAP Theorem?

A.

Consistency

Availability

Partition Tolerance

In distributed systems, you typically choose between consistency and availability during network partitions.

You don't need a deep explanation unless asked.

---

# Common Mistakes

❌ Starting with database.

❌ Talking only about technology.

❌ Forgetting scalability.

❌ Ignoring security.

❌ No monitoring strategy.

❌ No failure handling.

---

# Golden Rule

Every architecture answer should include

Business Requirement

↓

High-Level Design

↓

Technology Choice

↓

Trade-offs

↓

Scalability

↓

Monitoring

---

# Interview Revision

Revise

✔ Monolith vs Microservices

✔ API Gateway

✔ Load Balancer

✔ Queue

✔ Cache

✔ JWT

✔ Multi-Tenant

✔ Notification Service

✔ File Upload

✔ AI Pipeline

✔ PostgreSQL vs MongoDB

✔ Scaling

✔ Monitoring

✔ Logging

✔ Health Checks

✔ CAP Theorem (Basic)

If you answer system design this way, interviewers will see you as someone who understands engineering decisions rather than someone who just knows frameworks.

---