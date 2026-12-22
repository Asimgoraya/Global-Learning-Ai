"use strict";

// Ported from main (aa5fa330) to this branch's build(), which also writes gla-public-config.js.
// Everything is written to a temporary folder, so dist/ and the functions context are untouched.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { PUBLIC_PAGES, PUBLIC_ASSETS, CONFIG_FILE, build } = require("./build-public");

test("public build copies only the explicit website allowlist", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gla-public-build-"));
  const outDir = path.join(tmp, "public");
  try {
    const { published } = build({
      argv: ["--out", outDir, "--function-context", path.join(tmp, "context.json")],
      env: { CONTEXT: "deploy-preview" },
      log: () => {}
    });
    const actual = fs.readdirSync(outDir, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => path.relative(outDir, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
    assert.deepEqual(actual.sort(), published);
    for (const file of [...PUBLIC_PAGES, ...PUBLIC_ASSETS, CONFIG_FILE, "locales/ur.json"]) {
      assert.ok(actual.includes(file), "missing public file: " + file);
    }
    for (const privatePath of [
      ".env.example", "validation-key.txt", "package.json", "package-lock.json",
      "server.js", "supabase.js", "netlify.toml", "README.md",
      "ai-photo-studio.html", "index-backup.html", "index-pi-payment-prepared.html",
      "netlify/functions/ai-photo-edit.js", "supabase/migrations"
    ]) {
      assert.equal(fs.existsSync(path.join(outDir, privatePath)), false, "private path published: " + privatePath);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
