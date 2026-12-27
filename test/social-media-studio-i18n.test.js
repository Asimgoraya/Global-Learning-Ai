"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const page = fs.readFileSync(path.join(root, "social-media-studio.html"), "utf8");
const en = JSON.parse(fs.readFileSync(path.join(root, "locales", "en.json"), "utf8")).messages;
const ur = JSON.parse(fs.readFileSync(path.join(root, "locales", "ur.json"), "utf8")).messages;

test("Social Creator Studio controls have English and Urdu translations", () => {
  const keys = [...page.matchAll(/data-i18n="(social\.(?:platform|type|language|tone)\.[^"]+)"/g)].map((match) => match[1]);
  assert.ok(keys.length >= 30, "expected translated select options");
  for (const key of keys) {
    assert.equal(typeof en[key], "string", "missing English key: " + key);
    assert.equal(typeof ur[key], "string", "missing Urdu key: " + key);
  }
  assert.match(page, /<option value="TikTok" data-i18n="social\\.platform\\.tiktok">/);
  assert.match(page, /<option value="Urdu" data-i18n="social\\.language\\.urdu">/);
  assert.match(page, /<option value="Friendly and engaging" data-i18n="social\\.tone\\.friendly">/);
});

test("Social Creator Studio dynamic feedback uses live localization keys", () => {
  for (const key of ["social.errorTopic", "social.loading", "social.errorAccountUnavailable", "social.errorGeneric", "social.errorEmpty", "social.success", "social.cleared", "social.copied", "social.copyUnavailable", "social.outputPlaceholder"]) {
    assert.equal(typeof en[key], "string", "missing English key: " + key);
    assert.equal(typeof ur[key], "string", "missing Urdu key: " + key);
    assert.ok(page.includes(key), "page does not use key: " + key);
  }
  assert.match(page, /setServerMessage\(\$\("status"\),data\.error,"social\.errorGeneric"\)/);
  assert.doesNotMatch(page, /setStatus\("AI is preparing|setStatus\("Content generated|setStatus\("Copied to clipboard|setStatus\("Workspace cleared/);
});

test("Social Creator Studio keeps its public language selector and valid script structure", () => {
  assert.match(page, /data-gla-language/);
  assert.equal((page.match(/<script>/g) || []).length, 1);
  assert.equal((page.match(/<\/script>/g) || []).length, 5);
  assert.doesNotMatch(page, /<\/script>>/);
});
