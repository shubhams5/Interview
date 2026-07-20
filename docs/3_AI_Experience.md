---

# AI Discussion

Interviewers don't expect you to know every AI model.

They want to know

✔ Have you built AI features?

✔ Do you understand RAG?

✔ Can you integrate LLMs?

✔ Can you design AI workflows?

Keep answers practical.

---

# Question

Tell me about your AI experience.

Expected Answer

"In my current role I've worked on an AI Knowledge Pipeline where enterprise knowledge is processed and prepared for AI-based retrieval.

I've also been building a personal project called JobCopilot where I'm exploring local LLMs, resume analysis, interview preparation and automation.

Apart from implementation, I've learned concepts like RAG, embeddings, vector search and prompt engineering."

---

# Interview Tip

Don't claim

"I'm an AI expert."

Instead say

"I've been building AI-powered applications and learning by implementing real-world use cases."

Much stronger.

---

# Question

What is RAG?

Expected Answer

"RAG stands for Retrieval Augmented Generation.

Instead of relying only on an LLM's training data, we first retrieve relevant documents from a knowledge base and provide them as context to the model before generating a response."

---

# Follow-up

Why use RAG?

Answer

Keeps responses accurate

Uses latest company data

Reduces hallucinations

No model retraining required

---

# Question

Explain your AI Knowledge Pipeline.

Expected Answer

"Our goal was to make enterprise knowledge searchable by AI.

The pipeline collects documents, processes them into smaller chunks, generates embeddings, stores them in a searchable index and retrieves relevant information whenever users ask questions."

---

# Interview Tip

Always explain as a pipeline.

Documents

↓

Cleaning

↓

Chunking

↓

Embeddings

↓

Storage

↓

Retrieval

↓

LLM

---

# Question

What are Embeddings?

Expected Answer

"Embeddings are numerical vector representations of text.

They capture semantic meaning so similar sentences are located close together in vector space."

---

# Follow-up

Why not keyword search?

Answer

Keyword search matches exact words.

Embeddings match meaning.

---

# Example

User searches

"How can I reset my password?"

Document contains

"Credential recovery process"

Keyword Search

No match

Embedding Search

Correct match

---

# Question

What is Chunking?

Expected Answer

"Chunking means dividing large documents into smaller meaningful pieces before generating embeddings.

Smaller chunks improve retrieval accuracy."

---

# Follow-up

Why not embed the whole document?

Answer

Large documents reduce retrieval quality.

Only relevant information should be retrieved.

---

# Question

What is Vector Search?

Expected Answer

"Vector Search finds documents whose embeddings are mathematically closest to the query embedding instead of searching exact keywords."

---

# Question

Why Elasticsearch?

Expected Answer

"Elasticsearch provides powerful search capabilities and supports vector search along with traditional keyword search.

It also scales well for enterprise search applications."

---

# Follow-up

Why not PostgreSQL?

Answer

PostgreSQL stores data well.

Elasticsearch is optimized for fast full-text and vector search.

---

# Question

What is Prompt Engineering?

Expected Answer

"Prompt Engineering is designing prompts so the LLM receives enough context and instructions to generate consistent and accurate responses."

---

# Good Prompt

Role

↓

Task

↓

Context

↓

Rules

↓

Expected Output

---

# Question

Which LLM have you used?

Expected Answer

"I've worked with OpenAI APIs and also experimented with local models using Ollama.

For personal learning I prefer local models because they provide privacy and low cost."

---

# Follow-up

Why Ollama?

Answer

Runs locally

No API cost

Good for experimentation

Supports multiple open-source models

---

# Question

Have you worked with AI Agents?

Expected Answer

"I'm currently learning Agent-based workflows.

My understanding is that an AI Agent combines an LLM with tools, memory and decision making so it can perform multi-step tasks instead of generating a single response."

---

# Question

What is MCP?

Expected Answer

"MCP, or Model Context Protocol, is a standardized way for AI models to interact with external tools and data sources without requiring custom integrations for each tool."

---

# Interview Tip

If interviewer asks

"Have you implemented MCP?"

Be honest.

Good Answer

"I've studied it and understand its purpose, but I haven't yet implemented it in production."

---

# Question

What AI project are you currently working on?

Expected Answer

"I'm building JobCopilot as a personal learning project.

The goal is to automate resume analysis, interview preparation and parts of the job application workflow.

I'm using local LLMs to experiment with AI features while keeping the project lightweight."

---

# IMPORTANT

Do NOT oversell JobCopilot.

Since it is still under development.

Treat it as

Learning Project

not

Production Product

---

# Possible Follow-up

Why local models?

Answer

Lower cost

Privacy

Offline usage

Easy experimentation

---

# Possible Follow-up

What challenges did you face?

Expected Answer

"Prompt consistency, model performance, selecting the right context and handling structured outputs were some of the challenges I encountered."

---

# Question

What is Hallucination?

Expected Answer

"Hallucination occurs when an LLM generates incorrect information while presenting it confidently as factual."

---

# How do you reduce hallucinations?

Expected Answer

Use RAG

Better prompts

Ground responses using enterprise documents

Limit model creativity where accuracy is required

---

# Question

What's the difference between AI, ML and LLM?

Expected Answer

AI

Broad field of creating intelligent systems.

ML

Subset of AI where models learn from data.

LLM

A machine learning model trained on massive amounts of text for language understanding and generation.

---

# Question

Where do you think AI fits into enterprise applications?

Expected Answer

"I see AI as an assistant rather than a replacement.

The biggest value comes from knowledge search, summarization, recommendations, automation and improving developer productivity."

---

# Green Flags

Say

"I focused on integrating AI into business workflows."

Instead of

"I built ChatGPT."

Interviewers prefer practical business value over buzzwords.

---

# AI Revision Sheet

Know these topics:

✔ RAG

✔ LLM

✔ Prompt Engineering

✔ Embeddings

✔ Vector Search

✔ Chunking

✔ Hallucination

✔ Context Window

✔ Token

✔ Ollama

✔ OpenAI

✔ AI Agent

✔ MCP

✔ Semantic Search

If you can explain these in simple language with one real example from your work, you're well prepared for the AI discussion in a first-round interview.

---