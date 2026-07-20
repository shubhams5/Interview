---

# PostgreSQL + MongoDB + Database Interview

Database questions are usually based on your project experience.

Interviewers want to know

✔ Can you design schemas?

✔ Can you optimize queries?

✔ Can you debug performance issues?

✔ Can you choose the right database?

---

# PostgreSQL

## Question

Why PostgreSQL?

### Expected Answer

"PostgreSQL is a powerful relational database that provides ACID compliance, strong consistency, indexing, transactions and excellent support for complex queries."

Best For

Enterprise Applications

Financial Systems

Reporting

Transactional Systems

---

## Question

PostgreSQL vs MongoDB?

### Expected Answer

| PostgreSQL | MongoDB |
|------------|----------|
| Relational | Document |
| Fixed Schema | Flexible Schema |
| ACID | High Flexibility |
| Complex Joins | Nested Documents |
| SQL | BSON |

Interview Tip

Don't say one is better.

Say

"It depends on business requirements."

---

# Question

When would you choose MongoDB?

### Expected Answer

"I'd choose MongoDB when the data model changes frequently, documents are naturally hierarchical or high write throughput is required."

Examples

User Preferences

Logs

Configurations

Analytics

---

# Question

When would you choose PostgreSQL?

### Expected Answer

"I'd choose PostgreSQL when data consistency, transactions, reporting and relationships are important."

Examples

Orders

Payments

Banking

HR Systems

ERP

---

# Index

## Question

What is an Index?

### Expected Answer

"An index is a data structure that allows the database to locate rows faster without scanning the entire table."

Interviewer Wants To Know

Do you know

Trade-offs

---

# Follow-up

Why not index every column?

### Expected Answer

"Indexes improve reads but increase storage and slow down INSERT, UPDATE and DELETE operations."

---

# Types of Indexes

Know these

Primary

Unique

Composite

Partial

GIN (PostgreSQL)

B-Tree (Most Common)

Hash

---

# Composite Index

Question

What is Composite Index?

### Expected Answer

"A Composite Index contains multiple columns and is useful when queries frequently filter using those columns together."

Example

```sql
(customer_id, created_at)
```

---

# Follow-up

How do you decide index order?

Expected Answer

"Place the most selective column or the column most frequently used in filtering first."

---

# Query Optimization

Question

How do you optimize SQL queries?

### Expected Answer

"I first identify the slow query, analyze its execution plan, verify indexes, reduce unnecessary joins, fetch only required columns and paginate large datasets."

Flow

Identify

↓

Measure

↓

Optimize

↓

Measure Again

---

# EXPLAIN ANALYZE

Question

Have you used EXPLAIN ANALYZE?

### Expected Answer

"Yes. It helps understand the execution plan, identifies sequential scans and shows where the query spends most of its execution time."

---

# Production Example

Question

Tell me about a slow query you optimized.

Expected Answer

"One dashboard API was slow due to multiple joins and missing indexes.

After reviewing the execution plan, I added a composite index, reduced unnecessary joins and optimized filtering.

The API response improved significantly."

This is much stronger than saying

"I added an index."

---

# JOIN

Question

Types of JOIN?

Expected Answer

INNER JOIN

LEFT JOIN

RIGHT JOIN

FULL OUTER JOIN

Interview Tip

Know LEFT JOIN very well.

It's asked most often.

---

# INNER vs LEFT JOIN

Expected Answer

INNER JOIN

Returns matching rows only.

LEFT JOIN

Returns all rows from the left table and matching rows from the right table.

---

# Transactions

Question

What is Transaction?

Expected Answer

"A transaction is a group of operations executed as a single unit. Either all operations succeed or all are rolled back."

---

# ACID

Question

Explain ACID.

Expected Answer

Atomicity

All or nothing.

Consistency

Database remains valid.

Isolation

Transactions don't interfere.

Durability

Committed data survives failures.

Remember ACID.

---

# Isolation Levels

Question

Do you know Isolation Levels?

Expected Answer

Read Uncommitted

Read Committed ✅ (Most Common)

Repeatable Read

Serializable

Interview Tip

Just remember Read Committed is PostgreSQL's default.

---

# Deadlock

Question

What is Deadlock?

Expected Answer

"A deadlock occurs when two transactions wait for each other indefinitely while holding locks."

---

# Pagination

Question

How do you paginate SQL?

Expected Answer

LIMIT

OFFSET

For very large datasets

Cursor Pagination

---

# Window Function

Question

What is ROW_NUMBER()?

Expected Answer

"ROW_NUMBER() assigns a unique sequential number to each row within a result set."

Common Uses

Ranking

Pagination

Nth Highest Salary

---

# Dense Rank vs Rank

Question

Difference?

Expected Answer

RANK

Skips numbers after ties.

DENSE_RANK

Doesn't skip numbers.

---

# CTE

Question

What is CTE?

Expected Answer

"A Common Table Expression improves readability by defining a temporary named result set."

Example

```sql
WITH active_users AS (
   SELECT * FROM users WHERE active = true
)
SELECT * FROM active_users;
```

---

# Normalization

Question

Why Normalize?

Expected Answer

"Normalization reduces redundancy and improves data consistency."

Follow-up

When Denormalize?

Reporting

Analytics

Performance

---

# MongoDB

## Question

What is MongoDB?

### Expected Answer

"MongoDB is a NoSQL document database that stores data in BSON format."

---

# Document

Question

What is Document?

Expected Answer

"A document is a JSON-like record stored inside a collection."

---

# Collection

Question

Collection vs Table?

Expected Answer

Collection

MongoDB

Table

SQL

---

# Aggregation

Question

What is Aggregation?

Expected Answer

"Aggregation processes documents through multiple stages to transform or summarize data."

Common Stages

$match

$group

$sort

$project

$lookup

Remember these five.

---

# MongoDB Index

Question

Does MongoDB support Indexes?

Expected Answer

Yes.

Indexes improve query performance similarly to relational databases.

---

# Schema Design

Question

Embed or Reference?

Expected Answer

Embed

Small related data

Reference

Large reusable data

Interview Tip

There is no universal answer.

Depends on use case.

---

# Soft Delete

Question

How do you implement Soft Delete?

Expected Answer

"Instead of deleting records, add fields like is_deleted or deleted_at and filter them in queries."

---

# Rapid Fire SQL

Q. DELETE vs TRUNCATE?

A.

DELETE

Can rollback

Removes selected rows

TRUNCATE

Removes all rows

Faster

Resets identity (DB dependent)

---

Q. WHERE vs HAVING?

A.

WHERE filters before grouping.

HAVING filters after grouping.

---

Q. UNION vs UNION ALL?

A.

UNION removes duplicates.

UNION ALL keeps duplicates.

---

Q. COUNT(*) vs COUNT(column)?

A.

COUNT(*) counts all rows.

COUNT(column) ignores NULL values.

---

# SQL Coding Questions

These are asked very frequently.

Find Second Highest Salary

```sql
SELECT MAX(salary)
FROM employee
WHERE salary <
(
SELECT MAX(salary)
FROM employee
);
```

---

Find Duplicate Emails

```sql
SELECT email, COUNT(*)
FROM users
GROUP BY email
HAVING COUNT(*) > 1;
```

---

Top 5 Highest Salary

```sql
SELECT *
FROM employee
ORDER BY salary DESC
LIMIT 5;
```

---

Employees Without Department

```sql
SELECT *
FROM employee e
LEFT JOIN department d
ON e.department_id = d.id
WHERE d.id IS NULL;
```

---

# Database Debugging Checklist

When a query is slow

✔ Check indexes

✔ Run EXPLAIN ANALYZE

✔ Reduce selected columns

✔ Avoid unnecessary joins

✔ Check execution plan

✔ Add pagination

✔ Verify statistics

✔ Measure again

Never guess.

Always measure.

---

# Interview Revision

Revise these

✔ PostgreSQL vs MongoDB

✔ Indexes

✔ Composite Index

✔ EXPLAIN ANALYZE

✔ Transactions

✔ ACID

✔ Isolation Levels

✔ Deadlocks

✔ Joins

✔ Window Functions

✔ Aggregation

✔ Soft Delete

✔ Pagination

✔ Query Optimization

✔ SQL Coding Basics

If you can explain these using examples from your current project—especially your API and database optimizations—you'll be very strong in the database discussion.

---