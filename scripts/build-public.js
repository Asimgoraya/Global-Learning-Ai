"use strict";

// Copies the website files into the publish directory (dist/) so that server-side source,
// configuration, tests, database migrations and internal docs are not downloadable from the
// live site. Everything else (HTML pages, browser scripts, styles, locales, validation-key.txt,
// LICENSE) is copied byte-for-byte without changes.

const fs = require("node:fs");
const path = require("node:path");

// Top-level entries that are never part of the public website.
const EXCLUDED_TOP_LEVEL = new Set([
  "dist",
  "node_modules",
  "netlify", // Netlify Functions source (deployed as functions, not as static files)
  "scripts",
  "test",
  "supabase", // database migrations
  "server.js", // local Express development server
  "supabase.js", // Node-only Supabase helper, not loaded by any page
  "package.json",
  "package-lock.json",
  "netlify.toml",
  // Unlinked Pi payment prototype: it starts the Pi SDK in sandbox mode and has its own
  // login button, while the payment functions only accept Mainnet. Kept in the repository
  // for reference, but not published, so there is a single gated Pi payment entry point.
  "index-pi-payment-prepared.html"
]);

function isExcluded(relativePath, entry) {
  const parts = relativePath.split(path.sep);
  if (parts.some(part => part.startsWith("."))) return true; // .git, .github, .env*, .netlify, .nvmrc
  if (parts.length === 1 && EXCLUDED_TOP_LEVEL.has(parts[0])) return true;
  if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) return true; // internal docs
  return false;
}

function buildPublic(root, outDir) {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const copied = [];

  function walk(relativeDir) {
    for (const entry of fs.readdirSync(path.join(root, relativeDir), { withFileTypes: true })) {
      const relativePath = path.join(relativeDir, entry.name);
      if (isExcluded(relativePath, entry)) continue;
      if (entry.isDirectory()) {
        walk(relativePath);
      } else if (entry.isFile()) {
        const target = path.join(outDir, relativePath);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(root, relativePath), target);
        copied.push(relativePath.split(path.sep).join("/"));
      }
    }
  }

  walk("");
  return copied.sort();
}

module.exports = { buildPublic, isExcluded };

if (require.main === module) {
  const root = path.join(__dirname, "..");
  const outDir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, "dist");
  const copied = buildPublic(root, outDir);
  console.log(`Copied ${copied.length} public files to ${path.relative(root, outDir) || outDir}`);
}
