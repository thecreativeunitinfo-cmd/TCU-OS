import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OPEN_NEXT_DIR = path.join(ROOT, ".open-next");
const PAGES_DIR = path.join(ROOT, ".pages-dist");
const WORKER_DIR = path.join(PAGES_DIR, "_worker.js");

if (!fs.existsSync(path.join(OPEN_NEXT_DIR, "worker.js"))) {
  console.error("Missing .open-next/worker.js — run `npx opennextjs-cloudflare build` first.");
  process.exit(1);
}

fs.rmSync(PAGES_DIR, { recursive: true, force: true });
fs.mkdirSync(WORKER_DIR, { recursive: true });

// 1. Copy static assets to Pages root (.pages-dist/)
const assetsDir = path.join(OPEN_NEXT_DIR, "assets");
if (fs.existsSync(assetsDir)) {
  fs.cpSync(assetsDir, PAGES_DIR, { recursive: true });
}

// 2. Copy runtime directories needed by OpenNext worker into _worker.js/,
// skipping unbundled node_modules (31+ MB, already bundled into handler.mjs), src, meta, and unused DO stubs.
const SKIP_SEGMENTS = new Set(["node_modules", "durable-objects", "src", "handler.mjs.meta.json"]);

for (const subdir of [".build", "cloudflare", "middleware", "server-functions", "cache"]) {
  const src = path.join(OPEN_NEXT_DIR, subdir);
  if (!fs.existsSync(src)) continue;
  fs.cpSync(src, path.join(WORKER_DIR, subdir), {
    recursive: true,
    filter: (sourcePath) => {
      const base = path.basename(sourcePath);
      return !SKIP_SEGMENTS.has(base);
    },
  });
}

// 3. Transform .open-next/worker.js -> _worker.js/index.js (strip unused DO exports for Pages compatibility)
const rawWorker = fs.readFileSync(path.join(OPEN_NEXT_DIR, "worker.js"), "utf8");
const cleanedWorker = rawWorker
  .split(/\r?\n/)
  .filter((line) => !/^export\s*\{\s*(DOQueueHandler|DOShardedTagCache|BucketCachePurge)\s*\}/.test(line.trim()))
  .join("\n");

fs.writeFileSync(path.join(WORKER_DIR, "index.js"), cleanedWorker, "utf8");

// 4. Inject node:module createRequire shim (with safe stubs for Node-only modules unavailable in workerd) into handler.mjs
const serverHandlerPath = path.join(WORKER_DIR, "server-functions/default/handler.mjs");
if (fs.existsSync(serverHandlerPath)) {
  const handlerSrc = fs.readFileSync(serverHandlerPath, "utf8");
  const lines = handlerSrc.split(/\r?\n/);
  const firstNonImportIdx = lines.findIndex((line) => !line.startsWith("import "));
  const insertAt = firstNonImportIdx === -1 ? 0 : firstNonImportIdx;
  const imports = ['import { createRequire as __tcuCreateRequire } from "node:module";', ...lines.slice(0, insertAt)];
  const shimLine = [
    'const __tcuBaseRequire = globalThis.require ?? __tcuCreateRequire("/");',
    'const __tcuStubMap = {',
    '  tty: { isatty: () => false },',
    '  child_process: { spawn: () => { throw Error("child_process unavailable"); }, exec: () => { throw Error("child_process unavailable"); }, execFile: () => { throw Error("child_process unavailable"); } },',
    '  worker_threads: { isMainThread: true, MessageChannel: globalThis.MessageChannel },',
    '  vm: { runInNewContext: () => { throw Error("vm unavailable in workerd"); } },',
    '  inspector: {},',
    '  "@aws-sdk/signature-v4-crt": {},',
    '  "@aws-sdk/signature-v4a": {},',
    '  "@builder.io/partytown/integration": {},',
    '};',
    'const require = Object.assign((id) => {',
    '  const normalized = typeof id === "string" && id.startsWith("node:") ? id.slice(5) : id;',
    '  try { return __tcuBaseRequire(id); } catch (err) {',
    '    if (Object.prototype.hasOwnProperty.call(__tcuStubMap, normalized)) return __tcuStubMap[normalized];',
    '    if (err && typeof err.message === "string" && err.message.includes("No such module")) return {};',
    '    throw err;',
    '  }',
    '}, __tcuBaseRequire);',
  ].join(" ");
  const rest = lines.slice(insertAt);
  fs.writeFileSync(serverHandlerPath, [...imports, shimLine, ...rest].join("\n"), "utf8");
}

// 5. Write _routes.json so static assets bypass Worker invocations
const routesJson = {
  version: 1,
  include: ["/*"],
  exclude: ["/_next/static/*", "/brand/*", "/favicon.ico", "/BUILD_ID"],
};
fs.writeFileSync(path.join(PAGES_DIR, "_routes.json"), JSON.stringify(routesJson, null, 2) + "\n", "utf8");

console.log("[build-pages] Built Cloudflare Pages output in .pages-dist/");
