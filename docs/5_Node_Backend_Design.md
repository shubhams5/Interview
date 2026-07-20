---

# Node.js Backend Engineering

This section focuses on backend engineering rather than JavaScript.

Interviewers usually ask these questions after JavaScript fundamentals.

Typical Flow

Node.js

↓

REST APIs

↓

Authentication

↓

Caching

↓

Performance

↓

Architecture

---

# Question

Why Node.js?

Expected Answer

"Node.js is well suited for I/O-intensive applications because of its non-blocking asynchronous architecture. It handles many concurrent requests efficiently while maintaining good performance."

Interviewer Wants To Know

✔ Why not Java?

✔ Where does Node perform well?

✔ Where doesn't it?

---

# Follow-up

When would you NOT use Node.js?

Expected Answer

"I wouldn't use Node.js for CPU-intensive workloads like heavy image processing, video encoding or scientific computations because they can block the Event Loop."

Alternative

Worker Threads

Separate Microservice

Queue-based Processing

---

# Streams

Question

What are Streams?

Expected Answer

"Streams allow processing data piece by piece instead of loading everything into memory."

Advantages

Low Memory

Fast

Suitable for Large Files

---

# Types of Streams

Readable

Writable

Duplex

Transform

Remember these four.

---

# Real Example

Question

Where have you used Streams?

Good Answer

"For large file downloads or uploads where reading the entire file into memory would be inefficient."

---

# Buffers

Question

What is Buffer?

Expected Answer

"A Buffer represents raw binary data in Node.js and is commonly used while handling files, streams and network communication."

---

# Cluster vs Worker Threads

Question

Difference?

Cluster

Multiple Node processes

Better CPU utilization

Independent memory

Worker Threads

Multiple threads

Shared memory

Best for CPU-heavy work

Interview Tip

Cluster

Scale application

Worker Threads

Heavy computation

---

# Express vs NestJS

Question

Why NestJS instead of Express?

Expected Answer

"NestJS provides a structured architecture with Dependency Injection, decorators and modular development. It improves maintainability and scalability for enterprise applications."

Follow-up

Does NestJS use Express?

Answer

Yes.

By default NestJS runs on Express.

It can also use Fastify.

---

# REST API

Question

What is REST?

Expected Answer

"REST is an architectural style where resources are accessed using standard HTTP methods such as GET, POST, PUT, PATCH and DELETE."

---

# HTTP Methods

GET

Read

POST

Create

PUT

Replace

PATCH

Partial Update

DELETE

Remove

Remember these.

---

# API Design

Question

What makes a good REST API?

Expected Answer

Consistent naming

Proper status codes

Pagination

Validation

Authentication

Versioning

Meaningful responses

---

# API Versioning

Question

Why API Versioning?

Expected Answer

"It allows introducing new functionality without breaking existing clients."

Common Example

/api/v1/users

/api/v2/users

---

# Pagination

Question

How do you implement Pagination?

Expected Answer

"I generally use limit and offset for simple pagination. For large datasets, cursor-based pagination is more efficient."

---

# Follow-up

Why Cursor Pagination?

Answer

Better Performance

No duplicate records

Works well for large datasets

---

# Authentication

Question

Authentication vs Authorization?

Authentication

Who are you?

Authorization

What are you allowed to do?

Most Common Interview Question.

---

# JWT

Question

Explain JWT.

Expected Answer

"JWT is a stateless authentication mechanism consisting of Header, Payload and Signature."

Flow

Login

↓

JWT Generated

↓

Client Stores Token

↓

Token Sent With Requests

↓

Server Verifies Signature

---

# Follow-up

Where should JWT be stored?

Best Answer

HttpOnly Cookie (preferred)

Authorization Header (common for APIs)

Avoid Local Storage for sensitive applications due to XSS risk.

---

# Question

What is Refresh Token?

Expected Answer

"Refresh Tokens allow generating a new Access Token without asking the user to log in again."

---

# Middleware

Question

What is Middleware?

Expected Answer

"Middleware executes before the request reaches the route handler. It is commonly used for logging, authentication and request preprocessing."

Examples

Authentication

Logging

Rate Limiting

Request Validation

---

# Rate Limiting

Question

Why Rate Limiting?

Expected Answer

"To prevent abuse, brute-force attacks and excessive API requests."

Common Implementation

Redis

API Gateway

NGINX

---

# Validation

Question

Where should validation happen?

Expected Answer

Client

+

Server

Never trust client validation alone.

---

# Error Handling

Question

How do you handle API errors?

Expected Answer

"I use centralized exception handling to return consistent error responses with proper HTTP status codes and logging."

Never expose stack traces.

---

# Logging

Question

What do you log?

Expected Answer

Request ID

User ID

Error Message

Execution Time

API Endpoint

Correlation ID

Never log passwords or sensitive data.

---

# Caching

Question

Why use Caching?

Expected Answer

"Caching reduces database calls and improves response time by storing frequently accessed data."

Examples

Redis

In-Memory Cache

CDN

---

# Follow-up

What should NOT be cached?

Answer

Sensitive User Data

Frequently Changing Data

Payment Information

---

# File Upload

Question

How do you upload files?

Expected Answer

"The client uploads the file using multipart/form-data. The backend validates the file, stores it locally or in cloud storage and saves metadata in the database."

Validation

File Size

Extension

Virus Scan (if applicable)

---

# Security

Question

How do you secure APIs?

Expected Answer

JWT

HTTPS

Input Validation

Parameterized Queries

Rate Limiting

RBAC

CORS

Helmet

Secure Headers

---

# SQL Injection

Question

How do you prevent SQL Injection?

Expected Answer

"Use parameterized queries or ORM query builders instead of string concatenation."

Never build SQL using user input.

---

# CORS

Question

What is CORS?

Expected Answer

"CORS controls which domains are allowed to access your backend resources."

---

# Production Debugging

Question

An API suddenly becomes slow. What do you do?

Expected Answer

1. Check monitoring dashboard

2. Check logs

3. Verify database

4. Check recent deployment

5. Profile API

6. Identify bottleneck

7. Deploy fix

Never start changing code immediately.

---

# Rapid Fire

Q. Stateless API?

A.
Server stores no client session.

---

Q. Idempotent API?

A.
Calling multiple times produces the same result.

Examples

GET

PUT

DELETE

---

Q. Safe HTTP Method?

A.
GET

---

Q. 200 vs 201?

A.
200 Success

201 Resource Created

---

Q. 401 vs 403?

A.
401 Authentication Required

403 Authenticated but Forbidden

---

Q. 404?

A.
Resource Not Found

---

Q. 500?

A.
Internal Server Error

---

# Common Backend Scenarios

Question

How would you improve API performance?

Answer

Database indexing

Caching

Pagination

Compression

Reduce payload

Connection pooling

Avoid N+1 queries

---

Question

How do you make APIs scalable?

Answer

Stateless design

Horizontal scaling

Caching

Queue-based processing

Load Balancer

Microservices

---

# Interview Revision

Revise these before interview

✔ Streams

✔ Buffers

✔ Cluster

✔ Worker Threads

✔ REST

✔ JWT

✔ Authentication

✔ Authorization

✔ Middleware

✔ Rate Limiting

✔ Pagination

✔ Caching

✔ Logging

✔ API Security

✔ Error Handling

✔ HTTP Status Codes

If you can answer these confidently, you'll cover the majority of first-round backend questions for a Senior Node.js role.

---