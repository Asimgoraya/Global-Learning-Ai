"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadNormalizeMediaMime() {
  const source = fs.readFileSync(path.join(__dirname, "..", "ai-learning-suite.js"), "utf8");
  const start = source.indexOf("const normalizeMediaMime=file=>");
  const marker = ";\n  const attachments=";
  const end = source.indexOf(marker, start);
  assert.ok(start >= 0 && end > start, "media MIME normalizer is present");
  return vm.runInNewContext(source.slice(start, end + 1) + "\nnormalizeMediaMime;", {});
}

test("AI Learning Suite detects supported audio/video file extensions when browser MIME is empty", () => {
  const normalize = loadNormalizeMediaMime();
  const cases = [
    ["lesson.mp3", "audio/mpeg"],
    ["lesson.wav", "audio/wav"],
    ["lesson.ogg", "audio/ogg"],
    ["lesson.aac", "audio/aac"],
    ["lesson.flac", "audio/flac"],
    ["lesson.m4a", "audio/mp4"],
    ["lesson.mp4", "video/mp4"],
    ["lesson.mov", "video/mov"],
    ["lesson.webm", "video/webm"]
  ];
  for (const [name, expected] of cases) {
    assert.equal(normalize({ name, type: "" }), expected, name);
  }
});

test("AI Learning Suite preserves supported MIME types, normalizes aliases and rejects unknown files", () => {
  const normalize = loadNormalizeMediaMime();
  assert.equal(normalize({ name: "clip.mov", type: "video/quicktime" }), "video/mov");
  assert.equal(normalize({ name: "recording.wav", type: "audio/x-wav" }), "audio/wav");
  assert.equal(normalize({ name: "clip.mp4", type: "video/mp4" }), "video/mp4");
  assert.equal(normalize({ name: "unknown.bin", type: "application/octet-stream" }), "");
});
