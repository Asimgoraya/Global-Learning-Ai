"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.join(__dirname, "..", "netlify", "functions");

function collectJavaScript(directory) {
  if (!fs.existsSync(directory)) {
    throw new Error("Netlify functions directory was not found: " + directory);
  }

  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectJavaScript(fullPath);
    return entry.isFile() && /\.(?:js|mjs)$/.test(entry.name) ? [fullPath] : [];
  });
}

const files = collectJavaScript(root).sort();
if (files.length === 0) {
  console.error("No JavaScript function files were found.");
  process.exit(1);
}

let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8"
  });

  if (result.status !== 0) {
    failed = true;
    console.error("\nFAIL " + path.relative(process.cwd(), file));
    if (result.stderr) process.stderr.write(result.stderr);
    if (result.stdout) process.stdout.write(result.stdout);
  } else {
    console.log("PASS " + path.relative(process.cwd(), file));
  }
}

if (failed) {
  console.error("\nJavaScript syntax checks failed.");
  process.exit(1);
}

console.log("\nAll " + files.length + " Netlify function JavaScript files passed syntax checks.");
