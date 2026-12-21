"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { PUBLIC_PAGES, PUBLIC_ASSETS, buildPublic } = require("./build-public");

test("public build copies only the explicit website allowlist", () => {
  const root = path.resolve(__dirname, "..");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "gla-public-build-"));
  const outDir = path.join(temp, "dist");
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
    for (const file of [...PUBLIC_PAGES, ...PUBLIC_ASSETS]) {
      assert.ok(fs.existsSync(path.join(outDir, file)), "missing public file: " + file);
    }
    for (const privatePath of [
      ".env.example", "validation-key.txt", "package.json", "package-lock.json",
      "server.js", "supabase.js", "netlify.toml", "README.md",
      "ai-photo-studio.html", "index-backup.html", "index-pi-payment-prepared.html",
      "netlify/functions/ai-photo-edit.js", "supabase/migrations"
    ]) {
      assert.equal(fs.existsSync(path.join(outDir, privatePath)), false, "private path published: " + privatePath);
    }
    assert.ok(fs.existsSync(path.join(outDir, "locales", "ur.json")));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
