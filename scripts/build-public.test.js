"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PUBLIC_PAGES, PUBLIC_ASSETS, PRIVATE_PAGES, buildPublic } = require("./build-public");

test("public build copies only the explicit website allowlist", () => {
  const root = path.resolve(__dirname, "..");
  const distDir = path.join(root, "dist");
  const outDir = path.join(distDir, "test-output");
  try {
    const copied = buildPublic({ root, outDir });
    const actual = [];
    const walk = dir => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else actual.push(path.relative(outDir, full).split(path.sep).join("/"));
      }
    };
    walk(outDir);
    assert.deepEqual(actual.sort(), copied);
    assert.ok(PUBLIC_ASSETS.includes("lesson-self-check.js"), "Modern AI self-check script is allowlisted");
    assert.ok(PUBLIC_ASSETS.includes("modern-ai-lessons.css"), "shared Modern AI lesson stylesheet is allowlisted");
    for (const file of [...PUBLIC_PAGES, ...PUBLIC_ASSETS]) {
      assert.ok(fs.existsSync(path.join(outDir, file)), "missing public file: " + file);
    }
    for (const privatePath of [
      ".env.example", "validation-key.txt", "package.json", "package-lock.json",
      "server.js", "supabase.js", "netlify.toml", "README.md",
      "ai-photo-studio.html", "computer-topic1.html", "preview-noori-urdu.html", "index-backup.html", "index-pi-payment-prepared.html",
      "netlify/functions/ai-photo-edit.js", "supabase/migrations"
    ]) {
      assert.equal(fs.existsSync(path.join(outDir, privatePath)), false, "private path published: " + privatePath);
    }
    assert.ok(fs.existsSync(path.join(outDir, "locales", "ur.json")));
    for (const page of ["computer-topic1.html", "preview-noori-urdu.html"]) {
      assert.ok(PRIVATE_PAGES.includes(page), "release-only page classified private: " + page);
      assert.equal(PUBLIC_PAGES.includes(page), false, "release-only page is not public: " + page);
    }
    const redirects = fs.readFileSync(path.join(root, "netlify.toml"), "utf8");
    assert.match(redirects, /from = "\/computer-topic1\.html"[\s\S]*?to = "\/Computer-Lesson1\.html"/);
    assert.match(redirects, /from = "\/preview-noori-urdu\.html"[\s\S]*?to = "\/"/);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
    try { fs.rmdirSync(distDir); } catch {}
  }
});
