"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

test("Video Studio is a clear read-only pause page with no live generation controls", () => {
  const page = fs.readFileSync(path.join(root, "video-studio.html"), "utf8");
  assert.match(page, /role="status"/);
  assert.match(page, /aria-live="polite"/);
  assert.match(page, /data-gla-language/);
  assert.match(page, /video\.notice/);
  assert.doesNotMatch(page, /sdk\.minepi\.com|window\.Pi|ai-video-submit|ai-video-status|id="generate"|id="login"|setInterval|fetch\(/);
});

test("Video Studio pause notice is localized in English and Urdu", () => {
  const english = JSON.parse(fs.readFileSync(path.join(root, "locales", "en.json"), "utf8")).messages;
  const urdu = JSON.parse(fs.readFileSync(path.join(root, "locales", "ur.json"), "utf8")).messages;
  for (const key of ["video.intro", "video.noticeHeading", "video.notice", "video.disabled"]) {
    assert.ok(english[key], "English text exists: " + key);
    assert.ok(urdu[key], "Urdu text exists: " + key);
  }
  assert.match(english["video.notice"], /No video requests are accepted/);
  assert.match(urdu["video.notice"], /کوئی ویڈیو درخواست قبول نہیں کی جاتی/);
});
