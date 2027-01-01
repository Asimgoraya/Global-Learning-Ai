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

test("AI chat validates and forwards supported audio and video for transcription", async () => {
  const { validateAttachments, buildGeminiParts } = await import("../netlify/functions/chat.mjs");
  const mp3 = Buffer.from("ID3\u0004\u0000\u0000\u0000\u0000\u0000\u0000audio");
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(16)]);
  const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("webm")]);
  const checked = validateAttachments([
    { name: "lesson.mp3", mimeType: "audio/mpeg", data: encoded(mp3) },
    { name: "lesson.mp4", mimeType: "video/mp4", data: encoded(mp4) },
    { name: "iphone.mov", mimeType: "video/mov", data: encoded(mp4) },
    { name: "lesson.webm", mimeType: "video/webm", data: encoded(webm) }
  ]);
  assert.equal(checked.ok, true);
  const parts = buildGeminiParts("Transcribe the attached lesson.", checked.attachments);
  assert.equal(parts[1].inline_data.mime_type, "audio/mpeg");
  assert.equal(parts[2].inline_data.mime_type, "video/mp4");
  assert.equal(parts[3].inline_data.mime_type, "video/mov");
  assert.equal(parts[4].inline_data.mime_type, "video/webm");
  assert.equal(parts[2].inline_data.data, encoded(mp4));
});

test("AI chat rejects spoofed media signatures and keeps the shared 3.5 MB limit", async () => {
  const { validateAttachments, MAX_ATTACHMENT_BYTES } = await import("../netlify/functions/chat.mjs");
  assert.equal(validateAttachments([{ name: "fake.mp4", mimeType: "video/mp4", data: encoded("not an mp4") }]).ok, false);
  assert.equal(validateAttachments([{ name: "fake.mp3", mimeType: "audio/mpeg", data: encoded("not an mp3") }]).ok, false);
  const oversized = Buffer.alloc(MAX_ATTACHMENT_BYTES + 1, 65);
  assert.equal(validateAttachments([{ name: "large.mp4", mimeType: "video/mp4", data: oversized.toString("base64") }]).ok, false);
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
  process.env.SUPABASE_URL = "https://unit-test.supabase.co";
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
test("AI chat validates every advertised audio/video container and preserves MIME types", async () => {
  const { validateAttachments, buildGeminiParts } = await import("../netlify/functions/chat.mjs");
  const wav = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WAVE"), Buffer.from("fmt ")]);
  const ogg = Buffer.from("OggS\u0000\u0002audio");
  const aac = Buffer.from([0xff, 0xf1, 0x50, 0x80, 0x00, 0x1f, 0xfc]);
  const flac = Buffer.from("fLaCaudio");
  const m4a = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypM4A "), Buffer.alloc(16)]);
  const files = [
    ["lesson.wav", "audio/wav", wav],
    ["lesson.ogg", "audio/ogg", ogg],
    ["lesson.aac", "audio/aac", aac],
    ["lesson.flac", "audio/flac", flac],
    ["lesson.m4a", "audio/mp4", m4a]
  ];
  const checked = validateAttachments(files.map(([name, mimeType, bytes]) => ({ name, mimeType, data: encoded(bytes) })));
  assert.equal(checked.ok, true);
  const parts = buildGeminiParts("Transcribe these recordings.", checked.attachments);
  assert.deepEqual(parts.slice(1).map(part => part.inline_data.mime_type), files.map(file => file[1]));
});

test("AI chat enforces the combined audio/video attachment limit", async () => {
  const { validateAttachments, MAX_ATTACHMENT_BYTES } = await import("../netlify/functions/chat.mjs");
  const withinLimit = Buffer.alloc(Math.floor(MAX_ATTACHMENT_BYTES / 2) - 2, 65);
  withinLimit.set(Buffer.from("ID3"));
  const accepted = validateAttachments([
    { name: "one.mp3", mimeType: "audio/mpeg", data: encoded(withinLimit) },
    { name: "two.mp3", mimeType: "audio/mpeg", data: encoded(withinLimit) }
  ]);
  assert.equal(accepted.ok, true);
  const overLimit = Buffer.alloc(Math.floor(MAX_ATTACHMENT_BYTES / 2) + 1, 65);
  overLimit.set(Buffer.from("ID3"));
  const rejected = validateAttachments([
    { name: "one.mp3", mimeType: "audio/mpeg", data: encoded(overLimit) },
    { name: "two.mp3", mimeType: "audio/mpeg", data: encoded(overLimit) }
  ]);
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /3\.5 MB/);
});
test("AI chat accepts valid HEIC and HEIF images and rejects spoofed ISO-BMFF files", async () => {
  const { validateAttachments } = await import("../netlify/functions/chat.mjs");
  const makeImage = brand => Buffer.concat([
    Buffer.from([0, 0, 0, 24]), Buffer.from("ftyp"), Buffer.from(brand), Buffer.alloc(12)
  ]);
  for (const [name, mimeType, brand] of [
    ["photo.heic", "image/heic", "heic"],
    ["photo.heif", "image/heif", "mif1"]
  ]) {
    const result = validateAttachments([{ name, mimeType, data: encoded(makeImage(brand)) }]);
    assert.equal(result.ok, true);
  }
  const spoofed = validateAttachments([{
    name: "fake.heic", mimeType: "image/heic", data: encoded(Buffer.from("not an image"))
  }]);
  assert.equal(spoofed.ok, false);
});


test("authenticated AI chat sends media with an explicit original-language transcription instruction", async () => {
  const handler = (await import("../netlify/functions/chat.mjs")).default;
  const envKeys = ["AI_CHAT_ENABLED", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "GEMINI_API_KEY"];
  const previous = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  const originalFetch = global.fetch;
  const geminiRequests = [];
  process.env.AI_CHAT_ENABLED = "true";
  process.env.SUPABASE_URL = "https://unit-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-sandbox-service-key";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  const mp3 = Buffer.from("ID3\\u0004\\u0000\\u0000\\u0000\\u0000\\u0000\\u0000sample audio");
  global.fetch = async (url, options = {}) => {
    if (String(url).includes("/auth/v1/user")) {
      return new Response(JSON.stringify({ id: "sandbox-media-student" }), { status: 200 });
    }
    if (String(url).includes("/rest/v1/rpc/consume_ai_chat_request")) {
      return new Response(JSON.stringify([{ allowed: true }]), { status: 200 });
    }
    if (String(url).includes(":generateContent")) {
      geminiRequests.push(JSON.parse(options.body));
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Transcript: Welcome to the lesson." }] } }] }), { status: 200 });
    }
    throw new Error("Unexpected test request: " + url);
  };
  try {
    const request = new Request("https://sandbox.example/.netlify/functions/chat", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer test-student-token" },
      body: JSON.stringify({
        message: "Transcribe this lesson in its original language and summarize it in Urdu.",
        attachments: [{ name: "lesson.mp3", mimeType: "audio/mpeg", data: encoded(mp3) }]
      })
    });
    const response = await handler(request);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.reply, "Transcript: Welcome to the lesson.");
    assert.equal(geminiRequests.length, 1);
    const parts = geminiRequests[0].contents[0].parts;
    assert.match(parts[0].text, /MEDIA TRANSCRIPTION/);
    assert.match(parts[0].text, /original language/);
    assert.match(parts[0].text, /Never invent speech/);
    assert.equal(parts[1].inline_data.mime_type, "audio/mpeg");
    assert.equal(parts[1].inline_data.data, encoded(mp3));
  } finally {
    global.fetch = originalFetch;
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});


test("authenticated AI chat accepts an attachment without a typed message", async () => {
  const handler = (await import("../netlify/functions/chat.mjs")).default;
  const envKeys = ["AI_CHAT_ENABLED", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "GEMINI_API_KEY"];
  const previous = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  const originalFetch = global.fetch;
  const geminiRequests = [];
  process.env.AI_CHAT_ENABLED = "true";
  process.env.SUPABASE_URL = "https://unit-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-sandbox-service-key";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  global.fetch = async (url, options = {}) => {
    if (String(url).includes("/auth/v1/user")) {
      return new Response(JSON.stringify({ id: "sandbox-attachment-only-student" }), { status: 200 });
    }
    if (String(url).includes("/rest/v1/rpc/consume_ai_chat_request")) {
      return new Response(JSON.stringify([{ allowed: true }]), { status: 200 });
    }
    if (String(url).includes(":generateContent")) {
      geminiRequests.push(JSON.parse(options.body));
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Here is a summary of your worksheet." }] } }] }), { status: 200 });
    }
    throw new Error("Unexpected test request: " + url);
  };
  try {
    const request = new Request("https://sandbox.example/.netlify/functions/chat", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer test-student-token" },
      body: JSON.stringify({
        attachments: [{ name: "worksheet.pdf", mimeType: "application/pdf", data: encoded("%PDF-1.7\\nworksheet") }]
      })
    });
    const response = await handler(request);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.reply, "Here is a summary of your worksheet.");
    assert.equal(geminiRequests.length, 1);
    assert.match(geminiRequests[0].contents[0].parts[0].text, /Please read the attached file/);
    assert.equal(geminiRequests[0].contents[0].parts[1].inline_data.mime_type, "application/pdf");
  } finally {
    global.fetch = originalFetch;
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
