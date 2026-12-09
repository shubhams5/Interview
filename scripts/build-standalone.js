// Builds dist/ so index.html opens by double-click (file://), no server needed.
// Module ES imports are flattened into one classic script: each file becomes an IIFE returning its exports.
// Relies on the codebase rules: single-line `import { ... } from "./x.js";` and top-level `export` keywords.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const IMPORT_RE = /^import \{([^}]*)\} from "(\.[^"]+)";$/gm;

const deps = (file) => [...fs.readFileSync(file, "utf8").matchAll(IMPORT_RE)].map((m) => path.join(path.dirname(file), m[2]));

// Dependency order (post-order DFS from app.js) so each module is defined before use.
const order = [];
const seen = new Set();
function visit(file) {
  if (seen.has(file)) return;
  seen.add(file);
  deps(file).forEach(visit);
  order.push(file);
}
visit(path.join(ROOT, "app.js"));

const idOf = new Map(order.map((file, i) => [file, `__mod${i}`]));

function transform(file) {
  const src = fs.readFileSync(file, "utf8");
  const names = [...src.matchAll(/^export (?:async )?(?:function|const|let|var|class) (\w+)/gm)].map((m) => m[1]);
  const body = src
    .replace(IMPORT_RE, (_, specs, rel) => `const {${specs.replace(/\bas\b/g, ":")}} = ${idOf.get(path.join(path.dirname(file), rel))};`)
    .replace(/^export (?=(?:async )?(?:function|const|let|var|class) )/gm, "");
  if (/^import /m.test(body)) throw new Error(`unsupported import form in ${path.relative(ROOT, file)}`);
  return `const ${idOf.get(file)} = (() => {\n${body}\nreturn { ${names.join(", ")} };\n})();`;
}

const bundle = `"use strict";\n${order.map(transform).join("\n\n")}\n`;
new vm.Script(bundle, { filename: "app.bundle.js" }); // compile check; throws on bad output

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, "data"), { recursive: true });
fs.writeFileSync(path.join(DIST, "app.bundle.js"), bundle);
fs.copyFileSync(path.join(ROOT, "styles.css"), path.join(DIST, "styles.css"));
fs.copyFileSync(path.join(ROOT, "data", "questions-v2-data.js"), path.join(DIST, "data", "questions-v2-data.js"));

const MODULE_TAG = '<script type="module" src="app.js"></script>';
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
if (!html.includes(MODULE_TAG)) throw new Error("index.html module tag not found; update build-standalone.js");
fs.writeFileSync(path.join(DIST, "index.html"), html.replace(MODULE_TAG, '<script src="app.bundle.js"></script>'));

console.log(`Built dist/ from ${order.length} modules. Open dist/index.html directly.`);
