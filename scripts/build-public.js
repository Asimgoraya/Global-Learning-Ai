"use strict";

// Builds the public site into an output directory (default: dist/) from a STRICT allowlist.
// Only the pages and browser assets listed here are published. Private source, tests,
// migrations, scripts, docs, backups and validation-key.txt are never copied.
//
// Usage: node scripts/build-public.js [--out <dir>]     (or GLA_PUBLIC_OUT_DIR=<dir>)
// It also writes gla-public-config.js with the browser-safe Supabase settings for this deploy
// (see scripts/public-config.js), and records the deploy context for Netlify Functions in
// netlify/functions/_shared/deploy-context.generated.json (override with --function-context <file>
// or GLA_FUNCTION_CONTEXT_FILE). Netlify does not expose CONTEXT to functions at runtime; the
// recorded value lets functions refuse the production Supabase project outside production
// (see netlify/functions/_shared/server-supabase.js).

const fs = require("node:fs");
const path = require("node:path");
const { resolvePublicConfig, renderConfigScript } = require("./public-config");

const root = path.join(__dirname, "..");

const PUBLIC_PAGES = [
  "index.html",
  "education.html",
  "ai.html",
  "ai-learning-suite.html",
  "photo-studio.html",
  "video-studio.html",
  "social-media-studio.html",
  "login.html",
  "forgot-password.html",
  "reset-password.html",
  "register.html",
  "dashboard.html",
  "leaderboard.html",
  "certificates.html",
  "lesson1.html",
  "Lesson2.html",
  "Lesson3.html",
  "Computer-Lesson1.html",
  "Computer-Lesson2.html",
  "Computer-Lesson3.html",
  "Digital-Lesson1.html",
  "Digital-Lesson2.html",
  "Digital-Lesson3.html",
  "Modern-AI-Lesson1.html",
  "Modern-AI-Lesson2.html",
  "Modern-AI-Lesson3.html",
  "Modern-AI-Lesson4.html",
  "Modern-AI-Lesson5.html",
  "Modern-AI-Lesson6.html",
  "Python-Lesson1.html",
  "Python-Lesson2.html",
  "Python-Lesson3.html",
  "Python-Lesson4.html",
  "Python-Lesson5.html",
  "Python-Lesson6.html",
  "Cybersecurity-Lesson1.html",
  "Cybersecurity-Lesson2.html",
  "Cybersecurity-Lesson3.html",
  "Data-Literacy-Lesson1.html",
  "Data-Literacy-Lesson2.html",
  "Data-Literacy-Lesson3.html",
  "Web-Development-Lesson1.html",
  "Web-Development-Lesson2.html",
  "Web-Development-Lesson3.html",
  "Freelancing-Lesson1.html",
  "Freelancing-Lesson2.html",
  "Freelancing-Lesson3.html",
  "Digital-Marketing-Lesson1.html",
  "Digital-Marketing-Lesson2.html",
  "Digital-Marketing-Lesson3.html",
  "English-Lesson1.html",
  "English-Lesson2.html",
  "English-Lesson3.html"
];

const PUBLIC_ASSETS = [
  "ai.js",
  "ai-learning-suite.js",
  "voice-input.js",
  "auth-client.js",
  "auth.js",
  "auth.css",
  "i18n.js",
  "i18n.css",
  "modern-ai-lessons.css",
  "lesson-i18n.js",
  "paddle-billing.js",
  "leaderboard-client.js",
  "quiz-submit.js",
  "learning-progress.js",
  "lesson-self-check.js",
  "assets/gla-home-side-art.webp", "assets/gla-home-boy.webp",
  "assets/gla-home-robot.svg", "assets/gla-home-girl.svg"
];

// Directories whose files are published when they match the pattern.
const PUBLIC_DIRECTORIES = [
  { dir: "locales", pattern: /^[A-Za-z-]+\.json$/ },
  { dir: "practice", pattern: /^[a-z-]+-practice\.html$/ }
];

// Root HTML files that exist in the repository but must never be published.
// Legacy pages redirect to their current destinations in netlify.toml.
const PRIVATE_PAGES = [
  "ai-photo-studio.html",
  "computer-topic1.html",
  "preview-noori-urdu.html",
  "index-backup.html",
  "index-pi-payment-prepared.html"
];

const CONFIG_FILE = "gla-public-config.js";
const FUNCTION_CONTEXT_FILE = path.join(root, "netlify", "functions", "_shared", "deploy-context.generated.json");
const KNOWN_CONTEXTS = new Set(["production", "deploy-preview", "branch-deploy", "dev"]);

// Never published, whatever the allowlist says. Checked against every output path.
const FORBIDDEN = [
  /^\./,
  /(^|\/)node_modules(\/|$)/,
  /^(?:test|tests|scripts|supabase|netlify|\.github|Global Learning AI Backup)(\/|$)/i,
  /\.(?:md|sql|toml|env|sh|ts|map|lock)$/i,
  /\.test\.js$/i,
  /^validation-key\.txt$/i,
  /^(?:server|supabase)\.js$/i,
  /^package(?:-lock)?\.json$/i,
  /^LICENSE$/i,
  /backup/i
];

function parseOutDir(argv, env) {
  const flag = argv.indexOf("--out");
  const value = flag >= 0 ? argv[flag + 1] : env.GLA_PUBLIC_OUT_DIR;
  const out = path.resolve(root, value || "dist");
  const rel = path.relative(root, out);
  const outsideRepo = rel.startsWith("..") || path.isAbsolute(rel);
  if (!rel || (outsideRepo && !path.relative(out, root).startsWith(".."))) {
    throw new Error("Refusing to build into the repository root or a parent of it: " + out);
  }
  if (!outsideRepo && rel.split(path.sep)[0] !== "dist") {
    throw new Error("Inside the repository the output directory must be dist/ (got " + rel + ").");
  }
  return out;
}

function parseFunctionContextFile(argv, env) {
  const flag = argv.indexOf("--function-context");
  const value = flag >= 0 ? argv[flag + 1] : env.GLA_FUNCTION_CONTEXT_FILE;
  return value ? path.resolve(root, value) : FUNCTION_CONTEXT_FILE;
}

function writeFunctionContext(file, env) {
  const raw = String(env.CONTEXT || "").trim();
  const context = KNOWN_CONTEXTS.has(raw) ? raw : "dev";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ context }) + "\n");
  return context;
}

function publicFileList() {
  const files = [...PUBLIC_PAGES, ...PUBLIC_ASSETS];
  for (const { dir, pattern } of PUBLIC_DIRECTORIES) {
    for (const name of fs.readdirSync(path.join(root, dir)).sort()) {
      if (pattern.test(name)) files.push(dir + "/" + name);
    }
  }
  return files;
}

function assertAllowed(relativePath) {
  if (FORBIDDEN.some((rule) => rule.test(relativePath))) {
    throw new Error("Refusing to publish a private file: " + relativePath);
  }
}

// Every root HTML page must be classified, so a new page is never silently dropped or published.
function assertPagesClassified() {
  const known = new Set([...PUBLIC_PAGES, ...PRIVATE_PAGES]);
  const unknown = fs.readdirSync(root).filter((name) => name.toLowerCase().endsWith(".html") && !known.has(name));
  if (unknown.length) {
    throw new Error("Unclassified HTML page(s): " + unknown.join(", ") + ". Add each to PUBLIC_PAGES or PRIVATE_PAGES in scripts/build-public.js.");
  }
}

// Every local href/src in a published page must resolve to a published file.
function assertReferencesResolve(out, published) {
  const errors = [];
  for (const page of PUBLIC_PAGES) {
    const source = fs.readFileSync(path.join(out, page), "utf8");
    for (const match of source.matchAll(/\b(?:href|src)\s*=\s*"([^"]*)"/gi)) {
      const value = match[1].trim();
      if (!value || value.startsWith("#") || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) continue;
      const clean = decodeURIComponent(value.split(/[?#]/, 1)[0]).replace(/^\//, "");
      if (!clean || clean.startsWith("api/") || clean.startsWith(".netlify/")) continue;
      if (!published.has(clean)) errors.push(page + " -> " + value);
    }
  }
  if (errors.length) throw new Error("Published pages reference files that are not published:\n  " + errors.join("\n  "));
}

function build({ argv = process.argv.slice(2), env = process.env, log = console.log, recordContext = true } = {}) {
  const out = parseOutDir(argv, env);
  assertPagesClassified();
  const config = resolvePublicConfig(env);
  const files = publicFileList();
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const published = new Set();
  for (const file of files) {
    assertAllowed(file);
    const source = path.join(root, file);
    if (!fs.existsSync(source)) throw new Error("Allowlisted file is missing: " + file);
    const target = path.join(out, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
    published.add(file);
  }
  fs.writeFileSync(path.join(out, CONFIG_FILE), renderConfigScript(config));
  published.add(CONFIG_FILE);
  assertReferencesResolve(out, published);
  const functionContextFile = recordContext ? parseFunctionContextFile(argv, env) : null;
  const functionContext = recordContext ? writeFunctionContext(functionContextFile, env) : null;
  log("Published " + published.size + " allowlisted files to " + path.relative(process.cwd(), out) + ".");
  log("Student accounts (Supabase) for context '" + config.context + "': " +
    (config.configured ? "configured for " + config.supabaseUrl : "DISABLED (" + config.reason + ")"));
  if (recordContext) log("Functions deploy context recorded as '" + functionContext + "' (production Supabase project allowed only for 'production').");
  return { out, published: [...published].sort(), config, functionContext, functionContextFile };
}

// Public files only: no deploy context is recorded and the browser config is left unconfigured.
// Returns the sorted list of published paths.
function buildPublic({ outDir = path.join(root, "dist") } = {}) {
  return build({ argv: ["--out", outDir], env: {}, log: () => {}, recordContext: false }).published;
}

if (require.main === module) {
  try {
    build();
  } catch (error) {
    console.error("Public build failed: " + error.message);
    process.exit(1);
  }
}

module.exports = { PUBLIC_PAGES, PUBLIC_ASSETS, PRIVATE_PAGES, CONFIG_FILE, FUNCTION_CONTEXT_FILE, FORBIDDEN, build, buildPublic, writeFunctionContext, publicFileList };
