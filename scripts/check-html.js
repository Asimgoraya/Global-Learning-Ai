"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const ignoredRoutes = ["/api/", "/.netlify/"];

function collectHtml(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if ([".git", "node_modules", ".netlify", "dist"].includes(entry.name)) return [];
      return collectHtml(fullPath);
    }
    return entry.isFile() && entry.name.toLowerCase().endsWith(".html") ? [fullPath] : [];
  });
}

function attributes(tag) {
  const found = {};
  const pattern = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)[ ]*=[ ]*(?:"([^"]*)"|'([^']*)'|([^ "'=<>]+))/g;
  let match;
  while ((match = pattern.exec(tag))) {
    found[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return found;
}

const htmlFiles = collectHtml(root);
const errors = [];
let checkedReferences = 0;

for (const file of htmlFiles) {
  const source = fs.readFileSync(file, "utf8");
  const relative = path.relative(root, file);
  for (const scriptMatch of source.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      new vm.Script(scriptMatch[1], { filename: relative + ":inline-script" });
    } catch (error) {
      errors.push(relative + ": inline JavaScript syntax error: " + error.message);
    }
  }

  const ids = new Set();
  const duplicateIds = new Set();

  for (const match of source.matchAll(/id[ ]*=[ ]*(?:"([^"]+)"|'([^']+)'|([^ >]+))/gi)) {
    const id = match[1] ?? match[2] ?? match[3];
    if (ids.has(id)) duplicateIds.add(id);
    ids.add(id);
  }

  for (const id of duplicateIds) errors.push(relative + ": duplicate id " + JSON.stringify(id));

  for (const match of source.matchAll(/<(a|area|link|script|img|source|iframe|form)(?:[ >])/gi)) {
    const start = match.index;
    const end = source.indexOf(">", start);
    if (end < 0) continue;
    const tag = source.slice(start, end + 1);
    const attrs = attributes(tag);
    const raw = attrs.href ?? attrs.src ?? attrs.action;
    if (raw === undefined) continue;
    const value = raw.trim();
    if (!value || value === "#") {
      if (value === "#") errors.push(relative + ": empty anchor target (#)");
      continue;
    }
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) continue;

    const clean = value.split(/[?#]/, 1)[0];
    if (!clean) {
      if (value.startsWith("#")) {
        const anchor = decodeURIComponent(value.slice(1));
        if (!ids.has(anchor)) errors.push(relative + ": missing in-page anchor #" + anchor);
      }
      continue;
    }
    if (ignoredRoutes.some(route => clean.startsWith(route))) continue;

    let target;
    try {
      const decoded = decodeURIComponent(clean);
      target = path.resolve(clean.startsWith("/") ? root : path.dirname(file), "." + (clean.startsWith("/") ? decoded : path.sep + decoded));
    } catch {
      errors.push(relative + ": invalid URL encoding in " + value);
      continue;
    }
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, "index.html");
    checkedReferences++;

    if (!fs.existsSync(target)) {
      errors.push(relative + ": missing local target " + value);
      continue;
    }

    const hashIndex = value.indexOf("#");
    if (hashIndex >= 0 && target.toLowerCase().endsWith(".html")) {
      const anchor = decodeURIComponent(value.slice(hashIndex + 1));
      if (anchor) {
        const targetSource = fs.readFileSync(target, "utf8");
        const targetIds = new Set(
          [...targetSource.matchAll(/id[ ]*=[ ]*(?:"([^"]+)"|'([^']+)'|([^ >]+))/gi)]
            .map(item => item[1] ?? item[2] ?? item[3])
        );
        if (!targetIds.has(anchor)) errors.push(relative + ": target " + value + " has no matching id");
      }
    }
  }
}

if (htmlFiles.length === 0) {
  console.error("No HTML files were found.");
  process.exit(1);
}

if (errors.length) {
  console.error(errors.join("\n"));
  console.error("\nHTML audit found " + errors.length + " issue(s) across " + htmlFiles.length + " HTML files.");
  process.exit(1);
}

console.log("PASS: " + htmlFiles.length + " HTML files; " + checkedReferences + " local references; no duplicate IDs or broken local links.");
