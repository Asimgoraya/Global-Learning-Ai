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


test("authenticated AI chat sends a validated PDF to Gemini and returns its answer", async () => {
  const handler = (await import("../netlify/functions/chat.mjs")).default;
  const envKeys = ["AI_CHAT_ENABLED", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "GEMINI_API_KEY"];
  const previous = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  const originalFetch = global.fetch;
  const geminiRequests = [];
  process.env.AI_CHAT_ENABLED = "true";
  process.env.SUPABASE_URL = "https://" + "vhlrcepqfpoztcsftead" + ".supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-sandbox-service-key";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  global.fetch = async (url, options = {}) => {
    if (String(url).includes("/auth/v1/user")) {
      return new Response(JSON.stringify({ id: "sandbox-student-id" }), { status: 200 });
    }
    if (String(url).includes("/rest/v1/rpc/consume_ai_chat_request")) {
      return new Response(JSON.stringify([{ allowed: true }]), { status: 200 });
    }
    if (String(url).includes(":generateContent")) {
      geminiRequests.push(JSON.parse(options.body));
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "PDF summary and solutions" }] } }] }), { status: 200 });
    }
    throw new Error("Unexpected test request: " + url);
  };
  try {
    const request = new Request("https://sandbox.example/.netlify/functions/chat", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer test-student-token" },
      body: JSON.stringify({
        message: "Please summarize this worksheet and solve its questions.",
        attachments: [{ name: "worksheet.pdf", mimeType: "application/pdf", data: encoded("%PDF-1.7\\nworksheet") }]
      })
    });
    const response = await handler(request);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.reply, "PDF summary and solutions");
    assert.equal(geminiRequests.length, 1);
    assert.equal(geminiRequests[0].contents[0].parts[1].inline_data.mime_type, "application/pdf");
  } finally {
    global.fetch = originalFetch;
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
