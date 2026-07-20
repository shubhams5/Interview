window.QUESTIONS_DATA = {
  "First_Round_Strategy": {
    "Objective_and_Mindset": [
      {
        "question": "What is the main objective for the first technical round?",
        "answer": "The objective is to clear the first round confidently by demonstrating communication, ownership, technical fundamentals, and problem-solving across project, architecture, coding, and behavioral discussions."
      },
      {
        "question": "What do interviewers evaluate more than memorization?",
        "answer": "They prioritize communication, problem solving, technical fundamentals, project ownership, and system design thinking far more than memorized definitions."
      },
      {
        "question": "How should you frame most answers as a senior engineer?",
        "answer": "Use Problem -> Approach -> Implementation -> Result. Lead with business problem and measurable impact, not tool names."
      }
    ],
    "Interview_Behavior": [
      {
        "question": "How should you handle unknown questions?",
        "answer": "Do not stop at 'I do not know'. Say you have not implemented it directly and explain your reasoning based on fundamentals and similar production scenarios."
      },
      {
        "question": "What answer duration works best in first round interviews?",
        "answer": "Keep most answers to 30-60 seconds, then pause and let the interviewer drive follow-up depth."
      },
      {
        "question": "What is the golden rule while explaining technical work?",
        "answer": "Never explain technology in isolation. Explain Problem -> Solution -> Result with impact."
      }
    ]
  },
  "First_Round_Intro": {
    "Two_Minute_Introduction": [
      {
        "question": "Tell me about yourself.",
        "answer": "I am a Senior Software Engineer with around six years of full-stack experience, mainly in Node.js, NestJS, TypeScript, React, and PostgreSQL. At Hexaware, I work on an enterprise AI operations platform, focusing on backend APIs, performance optimization, and automation. A key contribution was a MetaOps module that reduced manual effort significantly. I have also worked on AI knowledge pipeline use cases and personal LLM automation projects. I am now looking for larger technical challenges with stronger architecture ownership."
      },
      {
        "question": "How should you summarize your current project in intro round?",
        "answer": "Our platform helps enterprise customers monitor and manage IT operations through dashboards, analytics, automation, and AI-powered insights. My role focuses on backend development, API design, query optimization, automation modules, and AI knowledge processing."
      }
    ],
    "Resume_Walkthrough": [
      {
        "question": "Walk me through your resume.",
        "answer": "I have around six years of experience. Currently at Hexaware I build enterprise automation and AI-enabled platforms. Before that, I worked at Reliance Nippon Life Insurance on onboarding systems including Video KYC and DigiLocker integration. Earlier I worked on full-stack products like e-commerce, LMS, and billing systems. My stack includes Node.js, NestJS, React, PostgreSQL, MongoDB, Docker, and Kubernetes, and recently I have also worked with RAG and local LLMs."
      },
      {
        "question": "What are your current responsibilities?",
        "answer": "I handle API design, backend feature development, query optimization, production debugging, code reviews, frontend collaboration, and architecture discussions."
      },
      {
        "question": "Do you work independently end-to-end?",
        "answer": "Yes. I usually handle requirement understanding, API design, implementation, testing, and deployment support for assigned features."
      }
    ]
  },
  "Current_Project": {
    "Project_Deep_Dive": [
      {
        "question": "Tell me about your current project.",
        "answer": "I am working on an Enterprise AI Operations platform that helps customers monitor IT infrastructure, automate operational workflows, and gain AI-driven insights. It includes microservices for authentication, configuration, ingestion, notifications, reporting, and AI services. I mainly contribute to backend services using NestJS and TypeScript, and support frontend modules where needed."
      },
      {
        "question": "Explain the architecture.",
        "answer": "The platform uses microservices with clear service boundaries. Frontend communicates through REST APIs. Services integrate with PostgreSQL, Elasticsearch, and external systems where needed. Deployments are containerized with Docker and automated through CI/CD."
      },
      {
        "question": "Why microservices for this system?",
        "answer": "Microservices enable independent deployment, independent scaling, and team autonomy. Trade-offs include distributed debugging, network latency, and operational complexity."
      }
    ],
    "MetaOps_and_Optimization": [
      {
        "question": "Explain MetaOps.",
        "answer": "MetaOps automates operational workflows that were previously manual, including CI-related activities and tenant operations. I worked on APIs, workflow automation, database operations, and integrations. The module reduced manual effort by more than 60%."
      },
      {
        "question": "How did you optimize slow APIs?",
        "answer": "I analyzed logs and execution plans, identified bottlenecks, reduced unnecessary joins, added targeted indexes, and minimized repeated database calls."
      },
      {
        "question": "How did you identify slow queries?",
        "answer": "Using application logs, query execution time trends, EXPLAIN ANALYZE, and monitoring dashboards."
      }
    ]
  },
  "AI_Experience": {
    "AI_Discussion": [
      {
        "question": "Tell me about your AI experience.",
        "answer": "I have worked on an AI Knowledge Pipeline for enterprise document retrieval and also built a personal project for interview preparation automation using LLM workflows. I have practical understanding of RAG, embeddings, vector search, and prompt design."
      },
      {
        "question": "What is RAG?",
        "answer": "RAG means Retrieval Augmented Generation. Instead of only relying on model training data, we retrieve relevant documents and provide that context to the model before generating responses."
      },
      {
        "question": "Why use RAG?",
        "answer": "It improves answer accuracy, uses latest company knowledge, reduces hallucinations, and avoids frequent model retraining."
      }
    ],
    "Pipeline_Components": [
      {
        "question": "Explain your AI knowledge pipeline.",
        "answer": "Pipeline flow: documents -> cleaning -> chunking -> embeddings -> searchable storage -> retrieval -> LLM response generation. This makes enterprise knowledge queryable with context-aware answers."
      },
      {
        "question": "What are embeddings?",
        "answer": "Embeddings are vector representations of text that capture semantic meaning, enabling similarity search by meaning rather than exact keyword matches."
      },
      {
        "question": "What is chunking and why is it needed?",
        "answer": "Chunking splits large documents into smaller meaningful parts before embedding. This improves retrieval precision and reduces irrelevant context."
      },
      {
        "question": "Why Elasticsearch for AI retrieval workloads?",
        "answer": "Elasticsearch supports strong text search plus vector search at scale, making it suitable for hybrid keyword and semantic retrieval in enterprise systems."
      }
    ]
  },
  "JavaScript": {
    "JavaScript_Execution": [
      {
        "question": "How does JavaScript execute code?",
        "answer": "JavaScript executes synchronously on a single thread using the call stack. Async tasks are delegated to browser APIs or libuv and callbacks are scheduled through the event loop."
      },
      {
        "question": "Explain Event Loop.",
        "answer": "The event loop checks whether the call stack is empty and then moves ready callbacks from queues to the stack for execution."
      }
    ],
    "Core_JavaScript": [
      {
        "question": "Explain Hoisting.",
        "answer": "Hoisting moves declarations to top of scope before execution. var is initialized as undefined, while let/const remain in temporal dead zone until declaration."
      },
      {
        "question": "Explain Closures.",
        "answer": "A closure lets an inner function access outer lexical scope variables even after outer function execution has completed."
      },
      {
        "question": "Difference between == and ===?",
        "answer": "== does type coercion and loose comparison. === checks both type and value strictly and is preferred in production code."
      },
      {
        "question": "Difference between call, apply, and bind?",
        "answer": "call invokes immediately with individual args, apply invokes immediately with args array, and bind returns a new function with bound context without immediate invocation."
      }
    ],
    "Async_and_Utilities": [
      {
        "question": "What is callback hell?",
        "answer": "Callback hell is deeply nested callback-based asynchronous code that becomes hard to read, debug, and maintain."
      },
      {
        "question": "How do you avoid callback hell?",
        "answer": "Use modular functions, promises, async/await, and centralized error handling instead of deeply nested callbacks."
      },
      {
        "question": "What is a Promise?",
        "answer": "A Promise represents eventual completion or failure of an asynchronous operation with states pending, fulfilled, or rejected."
      },
      {
        "question": "Promise.all vs Promise.allSettled?",
        "answer": "Promise.all fails fast if any promise rejects. Promise.allSettled waits for all promises and returns each result status."
      },
      {
        "question": "How does async/await work?",
        "answer": "async makes a function return a Promise. await pauses that async function until Promise settles, without blocking the event loop thread."
      },
      {
        "question": "Microtask queue vs macrotask queue?",
        "answer": "Microtasks (for example Promise callbacks) run before the next macrotask. Macrotasks include timers, I/O callbacks, and UI events."
      },
      {
        "question": "How do you handle async errors?",
        "answer": "Use try/catch around awaited code and centralized error handling for consistent logging and response structure."
      },
      {
        "question": "Debounce vs Throttle?",
        "answer": "Debounce waits until activity stops before triggering. Throttle enforces execution at most once per interval. Debounce suits search, throttle suits scroll/resize."
      }
    ]
  },
  "Node_js": {
    "Node_Runtime": [
      {
        "question": "What is libuv?",
        "answer": "libuv is Node.js runtime library for asynchronous I/O, event loop management, thread pool, networking, and filesystem operations."
      },
      {
        "question": "What are callbacks in Node.js?",
        "answer": "Callbacks are functions passed to asynchronous APIs and executed after the async operation completes."
      },
      {
        "question": "process.nextTick vs setImmediate?",
        "answer": "process.nextTick callbacks run before the event loop continues to the next phase, while setImmediate callbacks run in the check phase."
      },
      {
        "question": "What is EventEmitter in Node.js?",
        "answer": "EventEmitter is Node's publish-subscribe mechanism where listeners subscribe to named events and handlers run when those events are emitted."
      }
    ],
    "Node_Backend_Core": [
      {
        "question": "Why Node.js for backend engineering?",
        "answer": "Node.js is strong for I/O-intensive workloads due to non-blocking architecture and efficient handling of many concurrent requests."
      },
      {
        "question": "When would you not use Node.js?",
        "answer": "For CPU-heavy jobs like intensive media processing or heavy computation unless offloaded using worker threads/queues/separate services."
      },
      {
        "question": "What are streams in Node.js?",
        "answer": "Streams process data chunk-by-chunk instead of loading everything into memory, improving memory efficiency and throughput."
      }
    ],
    "API_Design_and_Security": [
      {
        "question": "What makes a good REST API?",
        "answer": "Consistent naming, proper status codes, validation, auth, pagination, versioning, and meaningful error responses."
      },
      {
        "question": "Why API versioning?",
        "answer": "It lets teams introduce changes without breaking existing clients, for example /api/v1 and /api/v2."
      },
      {
        "question": "How do you implement pagination?",
        "answer": "Use limit-offset for simpler datasets. Use cursor-based pagination for large datasets and better consistency."
      },
      {
        "question": "How do you secure APIs?",
        "answer": "Use JWT/session strategy, HTTPS, input validation, rate limiting, RBAC, parameterized queries, CORS policy, and secure headers."
      }
    ],
    "Authentication_and_Operations": [
      {
        "question": "Authentication vs Authorization?",
        "answer": "Authentication verifies identity, authorization determines permissions."
      },
      {
        "question": "Explain JWT flow.",
        "answer": "User logs in, server issues signed JWT, client sends token with requests, server verifies signature and claims before allowing access."
      },
      {
        "question": "Where should JWT be stored?",
        "answer": "Prefer HttpOnly cookies for browser apps. Authorization header is common for APIs. Avoid local storage for sensitive apps due to XSS risk."
      },
      {
        "question": "How do you handle sudden production API slowdown?",
        "answer": "Check monitoring and logs, inspect DB/query plans, verify recent deploy changes, profile bottlenecks, apply fix, and validate impact with metrics."
      }
    ]
  },
  "React": {
    "React_Core": [
      {
        "question": "Why React?",
        "answer": "React enables component-based reusable UI development and efficient updates through virtual DOM diffing."
      },
      {
        "question": "What is Virtual DOM?",
        "answer": "A lightweight in-memory representation of real DOM; React diffs it and updates only changed parts of the real DOM."
      },
      {
        "question": "Props vs State?",
        "answer": "Props are read-only values passed by parent. State is mutable component data that can change over time and trigger re-renders."
      },
      {
        "question": "Why are keys important in lists?",
        "answer": "Keys help React identify changed items efficiently and preserve component state during list updates."
      },
      {
        "question": "Controlled vs uncontrolled components?",
        "answer": "Controlled components use React state as source of truth, while uncontrolled rely on DOM refs. Enterprise forms usually prefer controlled approach."
      },
      {
        "question": "What is lifting state up?",
        "answer": "Move shared state to the nearest common parent so multiple child components stay consistent."
      },
      {
        "question": "What is conditional rendering?",
        "answer": "Rendering different UI based on conditions using if statements, ternary operators, or logical operators."
      }
    ],
    "Hooks_and_Optimization": [
      {
        "question": "What is useEffect used for?",
        "answer": "It is used for side effects after render such as API calls, subscriptions, timers, and cleanup."
      },
      {
        "question": "How do you avoid infinite loops in useEffect?",
        "answer": "Use correct dependency arrays and avoid unnecessary state updates inside effects."
      },
      {
        "question": "What is useRef used for?",
        "answer": "It stores mutable values without triggering re-renders and is commonly used to access DOM nodes."
      },
      {
        "question": "useMemo vs useCallback?",
        "answer": "useMemo memoizes computed values; useCallback memoizes function references to reduce unnecessary child re-renders."
      },
      {
        "question": "When should React.memo be used?",
        "answer": "Use it for pure components with stable props that re-render frequently; avoid it when memoization overhead is unnecessary."
      },
      {
        "question": "How do you optimize React performance?",
        "answer": "Use memoization, lazy loading, virtualization/pagination for large lists, code splitting, and remove unnecessary re-renders."
      },
      {
        "question": "What is a custom hook?",
        "answer": "A reusable function that encapsulates hook-based logic and shares it across components."
      }
    ]
  },
  "Next_js": {
    "Next_js_Basics": [
      {
        "question": "What is SSR in Next.js?",
        "answer": "SSR renders HTML on server per request, helping SEO and first-load experience for dynamic pages."
      },
      {
        "question": "SSR vs SSG?",
        "answer": "SSR renders at request time; SSG pre-renders at build time for mostly static pages."
      },
      {
        "question": "What is ISR in Next.js?",
        "answer": "Incremental Static Regeneration refreshes static pages after deployment on a configured interval."
      },
      {
        "question": "What is hydration?",
        "answer": "Hydration attaches React interactivity on top of server-rendered HTML in browser."
      },
      {
        "question": "Server Component vs Client Component?",
        "answer": "Server Components run on the server and reduce bundle size; Client Components run in browser and can use state/effects."
      },
      {
        "question": "What is next/image used for?",
        "answer": "It optimizes images with resizing, lazy loading, and modern formats to improve page performance."
      },
      {
        "question": "How do you optimize Next.js apps?",
        "answer": "Choose rendering strategy by page type, optimize images, reduce bundle size, and use caching and code-splitting effectively."
      },
      {
        "question": "What are API routes in Next.js?",
        "answer": "Built-in backend endpoints inside a Next.js app for lightweight server-side logic and integrations."
      },
      {
        "question": "What is middleware in Next.js?",
        "answer": "Code that runs before request completion and is often used for auth checks, rewrites, and redirects."
      }
    ]
  },
  "SQL": {
    "Database_Selection": [
      {
        "question": "When do you choose PostgreSQL?",
        "answer": "Choose PostgreSQL when transactions, consistency, relational modeling, joins, and reporting are critical."
      }
    ],
    "Query_Optimization": [
      {
        "question": "How do you optimize slow SQL queries?",
        "answer": "Identify slow query, inspect EXPLAIN ANALYZE, verify indexes, reduce unnecessary joins, fetch only needed columns, paginate, and re-measure."
      },
      {
        "question": "Why not index every column?",
        "answer": "Indexes improve reads but increase storage and slow write operations such as INSERT/UPDATE/DELETE."
      },
      {
        "question": "What is a composite index and how do you order columns?",
        "answer": "Composite index covers multiple columns queried together. Order should prioritize most selective and most frequently filtered columns."
      },
      {
        "question": "What does EXPLAIN ANALYZE help with?",
        "answer": "It reveals actual execution plan and timings, helping detect scans, expensive joins, and bottlenecks."
      }
    ],
    "Transactions_and_SQL": [
      {
        "question": "What is a transaction?",
        "answer": "A transaction groups operations as a single unit where all succeed or all fail/rollback."
      },
      {
        "question": "Explain ACID.",
        "answer": "Atomicity, Consistency, Isolation, Durability."
      },
      {
        "question": "What is deadlock?",
        "answer": "A deadlock occurs when transactions wait indefinitely due to cyclic lock dependencies."
      },
      {
        "question": "How do you paginate large SQL datasets?",
        "answer": "Use LIMIT/OFFSET for simpler cases and cursor-based pagination for large datasets with better consistency and performance."
      }
    ]
  },
  "MongoDB": {
    "Database_Selection": [
      {
        "question": "When do you choose MongoDB?",
        "answer": "Choose MongoDB when schema flexibility, hierarchical documents, and rapid model evolution are key requirements."
      },
      {
        "question": "PostgreSQL vs MongoDB?",
        "answer": "PostgreSQL is relational and ACID-strong; MongoDB is document-oriented and schema-flexible. Choice depends on business and access patterns."
      }
    ],
    "Comparison": [
      {
        "question": "PostgreSQL vs MongoDB?",
        "answer": "PostgreSQL is relational and ACID-strong; MongoDB is document-oriented and schema-flexible. Choice depends on business and access patterns."
      }
    ]
  },
  "Docker": {
    "Docker_Basics": [
      {
        "question": "Why Docker?",
        "answer": "Docker packages app and dependencies into portable containers, ensuring consistent behavior across environments."
      },
      {
        "question": "Image vs Container?",
        "answer": "Image is immutable blueprint. Container is a running instance of that image."
      },
      {
        "question": "CMD vs ENTRYPOINT?",
        "answer": "CMD provides default command and is easier to override. ENTRYPOINT defines main executable and is less commonly overridden."
      },
      {
        "question": "Why multi-stage builds?",
        "answer": "They reduce image size and attack surface by excluding build-time dependencies from final runtime image."
      }
    ]
  },
  "DevOps": {
    "Kubernetes_Core": [
      {
        "question": "Why Kubernetes?",
        "answer": "Kubernetes automates deployment, scaling, self-healing, and management of containerized workloads."
      },
      {
        "question": "What is a Pod?",
        "answer": "Pod is the smallest deployable Kubernetes unit and usually contains one or more tightly coupled containers."
      },
      {
        "question": "Deployment vs ReplicaSet?",
        "answer": "ReplicaSet maintains desired pod count. Deployment manages ReplicaSets and supports rollout/rollback strategies."
      },
      {
        "question": "ConfigMap vs Secret?",
        "answer": "ConfigMap stores non-sensitive settings; Secret stores sensitive values like credentials, tokens, and API keys."
      }
    ],
    "CI_CD": [
      {
        "question": "What is CI/CD?",
        "answer": "CI automates build/test/integration on code changes. CD automates delivery/deployment to target environments."
      },
      {
        "question": "What does a typical pipeline include?",
        "answer": "Code push -> build -> tests -> quality checks -> image build -> registry push -> deploy -> validation and monitoring."
      },
      {
        "question": "What is rolling update?",
        "answer": "A deployment strategy that gradually replaces old pods with new ones to minimize downtime."
      }
    ]
  },
  "Nest_TypeScript": {
    "NestJS_Architecture": [
      {
        "question": "Why NestJS?",
        "answer": "NestJS provides modular architecture, dependency injection, decorators, and strong TypeScript support, making enterprise services maintainable and scalable."
      },
      {
        "question": "What is dependency injection in NestJS?",
        "answer": "Dependencies are provided by DI container instead of manual instantiation, enabling loose coupling and easier testing."
      },
      {
        "question": "What are providers in NestJS?",
        "answer": "Providers are classes managed by Nest's DI system, such as services, repositories, or factories that supply reusable logic."
      },
      {
        "question": "What is a module in NestJS?",
        "answer": "A module groups related controllers and providers as a cohesive unit, for example UserModule with UserController and UserService."
      },
      {
        "question": "What is the purpose of DTOs in NestJS?",
        "answer": "DTOs define input contracts for requests and help enforce validation, typing, and clean boundaries between layers."
      },
      {
        "question": "Controller vs Service responsibility?",
        "answer": "Controllers should stay thin for request/response handling while services encapsulate reusable business logic."
      }
    ],
    "Nest_Request_Pipeline": [
      {
        "question": "Middleware vs Guard?",
        "answer": "Middleware executes before route handler selection for cross-cutting concerns; guards decide whether request is allowed after middleware."
      },
      {
        "question": "Guard vs interceptor vs pipe?",
        "answer": "Guards handle authorization decisions, pipes validate/transform input, and interceptors wrap execution for cross-cutting behavior before and after handlers."
      },
      {
        "question": "What are pipes?",
        "answer": "Pipes validate and transform incoming data before controller execution, for example ValidationPipe and ParseIntPipe."
      },
      {
        "question": "What are interceptors?",
        "answer": "Interceptors wrap execution before/after handlers for logging, response transformation, caching, and timing."
      },
      {
        "question": "What are exception filters?",
        "answer": "Exception filters catch unhandled errors and return consistent, structured error responses."
      },
      {
        "question": "How do you implement validation in NestJS?",
        "answer": "Use class-validator decorators on DTOs and enable ValidationPipe globally so invalid requests are rejected consistently."
      }
    ],
    "TypeScript_Fundamentals": [
      {
        "question": "Interface vs type in TypeScript?",
        "answer": "Interface is best for object contracts/extension, while type supports unions, intersections, and advanced composition patterns."
      },
      {
        "question": "any vs unknown?",
        "answer": "any disables type checks. unknown is type-safe and requires narrowing before use. Prefer unknown where possible."
      },
      {
        "question": "What are generics?",
        "answer": "Generics provide reusable abstractions while preserving compile-time type safety."
      },
      {
        "question": "What are decorators in NestJS?",
        "answer": "Decorators attach metadata for routing, dependency injection, guards, validation, and other framework behavior."
      },
      {
        "question": "What is the difference between compile-time and runtime errors in TypeScript?",
        "answer": "Compile-time errors are caught by TypeScript type checking before execution, while runtime errors occur when code runs in JavaScript environment."
      }
    ],
    "Nest_Testing_and_Operations": [
      {
        "question": "How do you unit test a NestJS service?",
        "answer": "Use TestingModule from @nestjs/testing, provide mocks for dependencies, and test business logic in isolation."
      },
      {
        "question": "How do you structure logging in NestJS?",
        "answer": "Use a centralized logger with request context and error metadata; avoid scattered console logs in business code."
      },
      {
        "question": "How do you handle configuration across environments?",
        "answer": "Use @nestjs/config with environment files and validation so required variables are checked at startup."
      }
    ]
  },
  "System_Design": {
    "Design_Framework": [
      {
        "question": "How do you start designing a system?",
        "answer": "Clarify requirements, estimate scale, design high-level architecture, define data model and APIs, then discuss caching, security, scaling, and monitoring."
      },
      {
        "question": "Monolith vs microservices?",
        "answer": "Monolith is simpler for small teams and scope. Microservices offer independent deploy/scale and ownership but increase operational complexity."
      },
      {
        "question": "When should you avoid microservices?",
        "answer": "Avoid for small teams/simple requirements where distributed complexity outweighs scaling benefits."
      }
    ],
    "Scalability_and_Reliability": [
      {
        "question": "Why use an API gateway?",
        "answer": "API gateway centralizes authentication, routing, rate limiting, aggregation, logging, and security as a single entry point."
      },
      {
        "question": "Why use a load balancer?",
        "answer": "It distributes traffic across instances for higher availability, scalability, and fault tolerance."
      },
      {
        "question": "When should you use a queue?",
        "answer": "For asynchronous, non-immediate tasks such as email, notifications, file processing, report generation, and AI jobs."
      },
      {
        "question": "What data should not be cached?",
        "answer": "Highly sensitive and rapidly changing data such as passwords, payment states, and critical user-sensitive records."
      }
    ],
    "Architecture_Scenarios": [
      {
        "question": "How would you design multi-tenant architecture?",
        "answer": "Centralize authentication, isolate tenant data with tenant IDs and configuration-driven behavior, and choose isolation level (shared/separate schema/db) based on scale and compliance."
      },
      {
        "question": "How do you identify tenant per request?",
        "answer": "Common options are JWT claims, subdomain, request headers, or mapped domains."
      },
      {
        "question": "How would you design notification service?",
        "answer": "Use app -> notification service -> queue -> workers -> provider flow for retries, asynchronous processing, and failure isolation."
      }
    ]
  },
  "Coding": {
    "JavaScript_Coding": [
      {
        "question": "Reverse a string.",
        "answer": "function reverseString(str) { return str.split(\"\").reverse().join(\"\"); }"
      },
      {
        "question": "Reverse a string without reverse().",
        "answer": "function reverseString(str) { let result = \"\"; for (let i = str.length - 1; i >= 0; i--) { result += str[i]; } return result; }"
      },
      {
        "question": "Check if string is palindrome.",
        "answer": "function isPalindrome(str) { return str === str.split(\"\").reverse().join(\"\"); }"
      },
      {
        "question": "Two Sum in O(n).",
        "answer": "function twoSum(nums, target) { const map = new Map(); for (let i = 0; i < nums.length; i++) { const diff = target - nums[i]; if (map.has(diff)) return [map.get(diff), i]; map.set(nums[i], i); } return []; }"
      }
    ],
    "Utilities": [
      {
        "question": "Remove duplicates from array.",
        "answer": "const unique = [...new Set(arr)];"
      },
      {
        "question": "Flatten nested arrays.",
        "answer": "const result = arr.flat(Infinity);"
      },
      {
        "question": "Implement debounce.",
        "answer": "function debounce(fn, delay) { let timer; return function (...args) { clearTimeout(timer); timer = setTimeout(() => fn.apply(this, args), delay); }; }"
      },
      {
        "question": "Implement throttle.",
        "answer": "function throttle(fn, delay) { let waiting = false; return (...args) => { if (waiting) return; fn(...args); waiting = true; setTimeout(() => { waiting = false; }, delay); }; }"
      }
    ],
    "SQL_Coding": [
      {
        "question": "Find second highest salary.",
        "answer": "SELECT MAX(salary) FROM employee WHERE salary < (SELECT MAX(salary) FROM employee);"
      },
      {
        "question": "Find duplicate emails.",
        "answer": "SELECT email, COUNT(*) FROM users GROUP BY email HAVING COUNT(*) > 1;"
      },
      {
        "question": "Get top 5 salaries.",
        "answer": "SELECT * FROM employee ORDER BY salary DESC LIMIT 5;"
      }
    ]
  },
  "HR_Behavioral": {
    "Motivation_and_Fit": [
      {
        "question": "Why are you looking for a change?",
        "answer": "I am grateful for what I have learned in my current role, and now I am looking for larger technical challenges, stronger architecture ownership, and broader cloud-native exposure aligned with long-term growth."
      },
      {
        "question": "Why this company?",
        "answer": "The role aligns with my interest in enterprise-scale engineering and modern architecture, and I am motivated by opportunities to solve complex real-world problems with strong teams."
      },
      {
        "question": "Why should we hire you?",
        "answer": "My experience in Node.js, NestJS, React, and PostgreSQL maps directly to the role. I can contribute quickly on backend delivery, performance optimization, and production issue resolution while collaborating effectively across teams."
      }
    ],
    "Behavioral_Questions": [
      {
        "question": "Describe a challenging situation you handled.",
        "answer": "Situation: a production API became slow. Task: quickly identify root cause and stabilize service. Action: analyzed logs and execution plans, optimized SQL and indexing, validated performance. Result: response time improved and production stabilized."
      },
      {
        "question": "How do you handle disagreements with teammates?",
        "answer": "I first understand the other perspective, discuss technical trade-offs objectively, and align on the approach that best fits project constraints and maintainability."
      },
      {
        "question": "How do you handle pressure?",
        "answer": "I prioritize based on impact, break work into smaller steps, and communicate risks early when timelines may be affected."
      }
    ],
    "Career_Questions": [
      {
        "question": "Where do you see yourself in five years?",
        "answer": "In a senior technical role where I contribute to architecture decisions, mentor engineers, and build scalable enterprise systems."
      },
      {
        "question": "What are your strengths?",
        "answer": "Backend engineering, API design, performance optimization, ownership, and problem-solving under production constraints."
      },
      {
        "question": "What is one weakness and how are you improving it?",
        "answer": "Earlier I over-invested in implementation perfection. I now balance engineering quality with delivery timelines by prioritizing business value and iterative improvements."
      }
    ]
  }
}
;
