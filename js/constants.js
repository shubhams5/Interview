export const DEFAULT_STACK = "First Round Intro";
export const STORAGE_KEY = "interview-handbook:view-state";
export const QUESTION_META_STORAGE_KEY = "interview-handbook:question-meta";
export const FAVORITES_STORAGE_KEY = "interview-handbook:favorites";
export const SEARCH_DEBOUNCE_MS = 180;
export const MAX_SEARCH_TOKENS = 8;

export const CURATED_ANSWERS = {
  "Give your 2-minute introduction covering experience, current role, projects, and career goal.":
    "I am a Senior Software Engineer with around six years of full-stack experience, mainly in Node.js, NestJS, TypeScript, React, and PostgreSQL. In my current role, I build backend APIs and automation modules for enterprise operations platforms. I have delivered modules that reduced manual operational effort and improved reliability. Recently, I have also worked on AI-oriented initiatives using knowledge pipelines and LLM-based workflows. I am now looking for larger technical challenges where I can contribute to architecture decisions and scale distributed systems.",
  "How would you summarize your current tech stack in under 30 seconds?":
    "My core backend stack is Node.js, NestJS, and TypeScript. On frontend I use React/Next.js. For data I work with PostgreSQL and MongoDB, and for DevOps I use Docker, Kubernetes, and CI/CD pipelines. For AI-focused features I have used OpenAI/Ollama and RAG patterns.",
  "Which recent achievement are you most proud of and why?":
    "One impactful achievement was delivering an automation module that significantly reduced repetitive operational work. I am proud of it because it combined technical design, cross-team collaboration, and measurable business impact in production.",
  "What type of challenges are you looking for in your next role?":
    "I am looking for backend and system design challenges at scale, especially around performance, reliability, and clean architecture. I want to contribute as an owner, mentor teammates, and grow further in cloud-native and distributed system design.",
};

export const DEFAULT_ANSWER = "Expected answer: explain the core concept clearly, give one real example from your project experience, and mention one trade-off or best practice relevant to production systems.";
