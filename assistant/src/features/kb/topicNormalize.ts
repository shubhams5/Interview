/**
 * Canonical topic labels + stable keys for matching.
 * Display keeps proper casing; matching uses topicKey.
 */

export interface CanonicalTopic {
  key: string;
  label: string;
}

/** Known aliases → display label. Keys are already normalized. */
const ALIAS_TO_LABEL: Record<string, string> = {
  javascript: "JavaScript",
  js: "JavaScript",
  javascrip: "JavaScript",
  "java script": "JavaScript",
  typescript: "TypeScript",
  ts: "TypeScript",
  nodejs: "Node.js",
  "node js": "Node.js",
  node: "Node.js",
  "node.js": "Node.js",
  reactjs: "React",
  react: "React",
  "react.js": "React",
  vuejs: "Vue",
  vue: "Vue",
  angularjs: "Angular",
  angular: "Angular",
  mongodb: "MongoDB",
  mongo: "MongoDB",
  postgresql: "PostgreSQL",
  postgres: "PostgreSQL",
  mysql: "MySQL",
  sql: "SQL",
  css: "CSS",
  html: "HTML",
  graphql: "GraphQL",
  rest: "REST",
  docker: "Docker",
  kubernetes: "Kubernetes",
  k8s: "Kubernetes",
  aws: "AWS",
  gcp: "GCP",
  azure: "Azure",
  redis: "Redis",
  python: "Python",
  java: "Java",
  golang: "Go",
  go: "Go",
  rust: "Rust",
  csharp: "C#",
  "c#": "C#",
  cpp: "C++",
  "c++": "C++",
  nextjs: "Next.js",
  "next.js": "Next.js",
  express: "Express",
  nestjs: "NestJS",
  "nest.js": "NestJS",
  webpack: "Webpack",
  vite: "Vite",
  git: "Git",
  linux: "Linux",
  systemdesign: "System Design",
  "system design": "System Design",
  microservices: "Microservices",
  microservice: "Microservices",
  codingexercise: "Coding Exercise",
  "coding exercise": "Coding Exercise",
  imported: "Imported",
};

export function topicKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[_.]+/g, " ")
    .replace(/[^a-z0-9#+.\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function canonicalizeTopic(raw: string): CanonicalTopic {
  const key = topicKey(raw || "imported");
  if (!key) return { key: "imported", label: "Imported" };
  const mapped = ALIAS_TO_LABEL[key];
  if (mapped) return { key: topicKey(mapped), label: mapped };
  // Title-case unknown topics deterministically
  const label = key
    .split(" ")
    .map((w) => {
      if (/^(js|ts|api|sql|css|html|ui|ux|db|os)$/i.test(w)) return w.toUpperCase();
      if (w.includes(".")) return w; // node.js already keyed
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
  return { key, label };
}

export function topicsEquivalent(a: string, b: string): boolean {
  return canonicalizeTopic(a).key === canonicalizeTopic(b).key;
}
