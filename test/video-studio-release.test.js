"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

test("Video Studio is clearly labelled as gated and cannot submit while the release flag is off", () => {
  const page = fs.readFileSync(path.join(root, "video-studio.html"), "utf8");
  assert.match(page, /role="status"/);
  assert.match(page, /aria-live="polite"/);
  assert.match(page, /data-gla-language/);
  assert.match(page, /video\.notice/);
  assert.match(page, /Sandbox testing mode/);
  assert.match(page, /real generation test will only be sent after the one-time provider test cost is approved/i);
  assert.match(page, /PI_VIDEO_STUDIO_ENABLED|ai-video-submit/);
  assert.doesNotMatch(page, /sdk\.minepi\.com|window\.Pi|id="login"/);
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
