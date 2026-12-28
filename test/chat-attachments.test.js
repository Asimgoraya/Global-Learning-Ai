"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

function encoded(value) {
  return Buffer.from(value).toString("base64");
}

test("AI chat validates PDF, image and plain-text attachments before forwarding", async () => {
  const { validateAttachments, buildGeminiParts } = await import("../netlify/functions/chat.mjs");
  const checked = validateAttachments([
    { name: "worksheet.pdf", mimeType: "application/pdf", data: encoded("%PDF-1.7\nworksheet") },
    { name: "question.txt", mimeType: "text/plain", data: encoded("Please explain chapter 2.") }
  ]);
  assert.equal(checked.ok, true);
  assert.equal(checked.attachments.length, 2);
  const parts = buildGeminiParts("Solve the attached worksheet.", checked.attachments);
  assert.equal(parts[0].text, "Solve the attached worksheet.");
  assert.equal(parts[1].inline_data.mime_type, "application/pdf");
  assert.equal(parts[1].inline_data.data, encoded("%PDF-1.7\nworksheet"));
  assert.match(parts[2].text, /ATTACHED TEXT FILE \(question\.txt\)/);
  assert.match(parts[2].text, /Please explain chapter 2/);
});

test("AI chat rejects spoofed PDF, unsupported types, malformed base64 and too many attachments", async () => {
  const { validateAttachments } = await import("../netlify/functions/chat.mjs");
  assert.equal(validateAttachments([{ name: "fake.pdf", mimeType: "application/pdf", data: encoded("not a pdf") }]).ok, false);
  assert.equal(validateAttachments([{ name: "script.html", mimeType: "text/html", data: encoded("<script>") }]).ok, false);
  assert.equal(validateAttachments([{ name: "bad.pdf", mimeType: "application/pdf", data: "%%%not-base64%%%" }]).ok, false);
  assert.equal(validateAttachments(Array.from({ length: 6 }, (_, i) => ({
    name: "file" + i + ".txt", mimeType: "text/plain", data: encoded("hello")
  }))).ok, false);
});

test("AI chat enforces the combined attachment size limit", async () => {
  const { validateAttachments, MAX_ATTACHMENT_BYTES } = await import("../netlify/functions/chat.mjs");
  const oversized = Buffer.alloc(MAX_ATTACHMENT_BYTES + 1, 65);
  const result = validateAttachments([{ name: "large.txt", mimeType: "text/plain", data: oversized.toString("base64") }]);
  assert.equal(result.ok, false);
  assert.match(result.error, /3\.5 MB/);
});
