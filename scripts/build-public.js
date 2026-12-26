"use strict";

// Publish only explicitly approved browser pages and assets.
// Netlify Functions are deployed separately from netlify/functions.
const fs = require("node:fs");
const path = require("node:path");

const PUBLIC_PAGES = [
  "index.html", "education.html", "ai.html", "photo-studio.html",
  "video-studio.html", "social-media-studio.html", "login.html",
  "register.html", "dashboard.html", "lesson1.html", "Lesson2.html",
  "Lesson3.html", "computer-topic1.html", "Computer-Lesson1.html",
  "Computer-Lesson2.html", "Computer-Lesson3.html", "Digital-Lesson1.html",
  "Digital-Lesson2.html", "Digital-Lesson3.html", "English-Lesson1.html",
  "English-Lesson2.html", "English-Lesson3.html"
];

const PUBLIC_ASSETS = [
  "ai.js", "auth-client.js", "auth.js", "auth.css",
  "i18n.js", "i18n.css", "paddle-billing.js",
  "assets/gla-home-side-art.webp", "assets/gla-home-boy.webp", "assets/gla-home-robot.svg",
  "validation-key.txt"
];

const PRIVATE_PAGES = [
  "ai-photo-studio.html", "index-backup.html",
  "index-pi-payment-prepared.html"
];

function assertPagesClassified(root) {
  const known = new Set([...PUBLIC_PAGES, ...PRIVATE_PAGES]);
  const unclassified = fs.readdirSync(root)
    .filter(name => name.toLowerCase().endsWith(".html") && !known.has(name));
  if (unclassified.length) {
    throw new Error("Unclassified HTML page(s): " + unclassified.join(", "));
  }
}

function buildPublic({ root = path.resolve(__dirname, ".."), outDir = path.join(root, "dist") } = {}) {
  root = path.resolve(root);
  outDir = path.resolve(outDir);
  const relative = path.relative(root, outDir);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("Output directory must be inside the repository and must not be its root.");
  }
  if (relative.split(path.sep)[0] !== "dist") {
    throw new Error("Output directory must be inside dist/.");
  }

  assertPagesClassified(root);
  const files = [...PUBLIC_PAGES, ...PUBLIC_ASSETS];
  const localeDir = path.join(root, "locales");
  if (fs.existsSync(localeDir)) {
    for (const name of fs.readdirSync(localeDir).sort()) {
      if (/^[A-Za-z-]+\.json$/.test(name)) files.push("locales/" + name);
    }
  }

  for (const file of files) {
    const source = path.join(root, file);
    if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
      throw new Error("Allowlisted public file is missing: " + file);
    }
  }

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  for (const file of files) {
    const target = path.join(outDir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(root, file), target);
  }

  const copied = files.slice().sort();
  console.log("Published " + copied.length + " allowlisted public files to " + path.relative(root, outDir) + ".");
  return copied;
}

if (require.main === module) {
  try {
    buildPublic();
  } catch (error) {
    console.error("Public build failed: " + error.message);
    process.exit(1);
  }
}

module.exports = { PUBLIC_PAGES, PUBLIC_ASSETS, PRIVATE_PAGES, assertPagesClassified, buildPublic };
