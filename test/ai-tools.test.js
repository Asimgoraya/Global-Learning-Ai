"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const page = fs.readFileSync(path.join(root, "ai.html"), "utf8");
const script = fs.readFileSync(path.join(root, "ai.js"), "utf8");
const legacyPhoto = fs.readFileSync(path.join(root, "ai-photo-studio.html"), "utf8");
const en = JSON.parse(fs.readFileSync(path.join(root, "locales", "en.json"), "utf8")).messages;
const ur = JSON.parse(fs.readFileSync(path.join(root, "locales", "ur.json"), "utf8")).messages;

test("AI Services has translated selector options with stable prompt values", () => {
  const options = [...page.matchAll(/<option value="([^"]+)" data-i18n="(ai\.(?:option|type)\.[^"]+)">/g)];
  assert.equal(options.length, 9);
  for (const [, value, key] of options) {
    assert.ok(value, "option value should remain stable");
    assert.equal(typeof en[key], "string", "missing English key " + key);
    assert.equal(typeof ur[key], "string", "missing Urdu key " + key);
  }
  assert.match(page, /value="Simple Urdu with common English terms" data-i18n="ai\.option\.simpleUrdu"/);
});

test("AI tool loading, validation and error messages use shared localization", () => {
  const keys = [
    "ai.error.signIn", "ai.error.session", "ai.error.unreadable", "ai.error.request", "ai.error.empty", "ai.error.generic",
    "ai.prompt.question", "ai.prompt.writing", "ai.prompt.email", "ai.prompt.application", "ai.prompt.script", "ai.prompt.technology", "ai.prompt.creative",
    "ai.loading.question", "ai.loading.writing", "ai.loading.email", "ai.loading.application", "ai.loading.script", "ai.loading.technology", "ai.loading.creative"
  ];
  for (const key of keys) {
    assert.equal(typeof en[key], "string", "missing English key " + key);
    assert.equal(typeof ur[key], "string", "missing Urdu key " + key);
    assert.ok(script.includes(key), "AI script does not use " + key);
  }
  assert.match(script, /serverMessageKey\(error\.message\)/);
  assert.match(script, /answerBox\.dataset\.glaBusy === "true"/);
  assert.match(script, /submitButton\.disabled = true/);
});

test("AI output is safely escaped and announced accessibly", () => {
  assert.match(script, /function escapeHTML/);
  assert.match(script, /answerBox\.innerHTML = formatAIResponse\(data\.reply\)/);
  for (const id of ["ai-answer", "writing-answer", "script-answer", "technology-answer", "creative-answer"]) {
    assert.match(page, new RegExp('id="' + id + '" role="status" aria-live="polite"'));
  }
});

test("AI Services shows one Photo Studio entry and legacy photo URL redirects to current studio", () => {
  assert.equal((page.match(/<a href="photo-studio\.html"/g) || []).length, 1);
  assert.doesNotMatch(page, /ai\.photoShortDescription/);
  assert.match(legacyPhoto, /http-equiv="refresh" content="0;url=photo-studio\.html"/);
  assert.match(legacyPhoto, /window\.location\.replace\("photo-studio\.html"/);
});

test("Writing Assistant actions call requestAI without an attachment argument", () => {
  for (const [name, marker, nextMarker] of [
    ["Improve Writing", "window.sendWritingQuestion = function ()", "window.writeEmail = function ()"],
    ["Write Email", "window.writeEmail = function ()", "window.writeApplication = function ()"],
    ["Write Application / Letter", "window.writeApplication = function ()", "window.generateScript = function ()"]
  ]) {
    const start = script.indexOf(marker);
    const end = script.indexOf(nextMarker, start + marker.length);
    assert.ok(start >= 0 && end > start, name + " handler should exist");
    const handler = script.slice(start, end);
    assert.match(handler, /return requestAI\\(/, name + " should call the shared AI request layer");
    assert.doesNotMatch(handler, /Writing improvement failed:|Email writing failed:|Application writing failed:/,
      name + " must not pass a label where the attachment array belongs");
  }
});
