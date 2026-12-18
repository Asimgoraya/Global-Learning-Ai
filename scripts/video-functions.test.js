"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

process.env.PI_VIDEO_STUDIO_ENABLED = "false";
const submit = require("../netlify/functions/ai-video-submit");
const status = require("../netlify/functions/ai-video-status");

test("video submit rejects non-POST methods without external calls", async () => {
  const result = await submit.handler({ httpMethod: "GET", headers: {} });
  assert.equal(result.statusCode, 405);
  assert.equal(JSON.parse(result.body).success, false);
});

test("video submit stays closed when the release gate is off", async () => {
  const result = await submit.handler({ httpMethod: "POST", body: "{}", headers: {} });
  assert.equal(result.statusCode, 503);
  assert.match(JSON.parse(result.body).error, /being prepared/i);
});

test("video status rejects non-GET methods", async () => {
  const result = await status.handler({ httpMethod: "POST", headers: {} });
  assert.equal(result.statusCode, 405);
});

test("video status stays closed when the release gate is off", async () => {
  const result = await status.handler({ httpMethod: "GET", headers: {} });
  assert.equal(result.statusCode, 503);
  assert.match(JSON.parse(result.body).error, /not enabled/i);
});


test("ambiguous credit RPC response keeps the job SUBMISSION_UNKNOWN and never calls fal", async () => {
  const originalFetch = global.fetch;
  const previous = {
    enabled: process.env.PI_VIDEO_STUDIO_ENABLED,
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
    fal: process.env.FAL_KEY
  };
  const calls = [];
  const jobId = "123e4567-e89b-42d3-a456-426614174000";
  process.env.PI_VIDEO_STUDIO_ENABLED = "true";
  process.env.SUPABASE_URL = "https://supabase.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
  process.env.FAL_KEY = "test-fal-key";
  global.fetch = async (url, options = {}) => {
    const target = String(url);
    calls.push({ url: target, method: options.method || "GET", body: options.body });
    if (target === "https://api.minepi.com/v2/me") {
      return new Response(JSON.stringify({ uid: "pi-test-user" }), { status: 200 });
    }
    if (target.includes("/rest/v1/ai_video_jobs?select=")) {
      return new Response("[]", { status: 200 });
    }
    if (target === "https://supabase.test/rest/v1/ai_video_jobs" && options.method === "POST") {
      return new Response(JSON.stringify([{ id: jobId }]), { status: 201 });
    }
    if (target === "https://supabase.test/rest/v1/rpc/reserve_ai_video_credits") {
      return new Response(JSON.stringify({ message: "temporary database response failure" }), { status: 500 });
    }
    if (target === "https://supabase.test/rest/v1/ai_video_jobs?id=eq." + jobId && options.method === "PATCH") {
      return new Response(null, { status: 204 });
    }
    if (target.startsWith("https://queue.fal.run/")) {
      throw new Error("fal must not be called when credit reservation is ambiguous");
    }
    throw new Error("Unexpected request: " + target);
  };

  try {
    const result = await submit.handler({
      httpMethod: "POST",
      headers: { authorization: "Bearer test-pi-token" },
      body: JSON.stringify({
        prompt: "A calm ocean sunrise",
        duration: 5,
        aspect_ratio: "16:9",
        clientJobId: "123e4567-e89b-42d3-a456-426614174001"
      })
    });
    const body = JSON.parse(result.body);
    assert.equal(result.statusCode, 202);
    assert.equal(body.status, "SUBMISSION_UNKNOWN");
    assert.match(body.error, /Do not retry this job/i);
    const patch = calls.find(call => call.method === "PATCH");
    assert.ok(patch, "job should be marked for reconciliation");
    assert.equal(JSON.parse(patch.body).status, "SUBMISSION_UNKNOWN");
    assert.equal(JSON.parse(patch.body).error_code, "CREDIT_RESERVATION_OUTCOME_UNKNOWN");
    assert.equal(calls.some(call => call.url.startsWith("https://queue.fal.run/")), false);
  } finally {
    global.fetch = originalFetch;
    for (const [key, value] of Object.entries({
      PI_VIDEO_STUDIO_ENABLED: previous.enabled,
      SUPABASE_URL: previous.url,
      SUPABASE_SERVICE_ROLE_KEY: previous.key,
      FAL_KEY: previous.fal
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("SUBMISSION_UNKNOWN status is visible only to the owning Pi user and does not poll fal", async () => {
  const originalFetch = global.fetch;
  const previous = {
    enabled: process.env.PI_VIDEO_STUDIO_ENABLED,
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
    fal: process.env.FAL_KEY
  };
  const jobId = "123e4567-e89b-42d3-a456-426614174000";
  const calls = [];
  process.env.PI_VIDEO_STUDIO_ENABLED = "true";
  process.env.SUPABASE_URL = "https://supabase.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
  process.env.FAL_KEY = "test-fal-key";
  global.fetch = async (url, options = {}) => {
    const target = String(url);
    calls.push(target);
    if (target === "https://api.minepi.com/v2/me") {
      return new Response(JSON.stringify({ uid: "pi-test-user" }), { status: 200 });
    }
    if (target.includes("/rest/v1/ai_video_jobs?select=")) {
      assert.match(target, /pi_uid=eq\.pi-test-user/);
      return new Response(JSON.stringify([{
        id: jobId,
        status: "SUBMISSION_UNKNOWN",
        video_url: null,
        fal_request_id: null,
        status_url: null,
        response_url: null,
        error_code: "CREDIT_RESERVATION_OUTCOME_UNKNOWN"
      }]), { status: 200 });
    }
    throw new Error("Unexpected request: " + target);
  };

  try {
    const result = await status.handler({
      httpMethod: "GET",
      headers: { authorization: "Bearer test-pi-token" },
      queryStringParameters: { jobId }
    });
    const body = JSON.parse(result.body);
    assert.equal(result.statusCode, 202);
    assert.equal(body.status, "SUBMISSION_UNKNOWN");
    assert.match(body.message, /support reconciliation/i);
    assert.equal(calls.some(url => url.includes("queue.fal.run")), false);
  } finally {
    global.fetch = originalFetch;
    for (const [key, value] of Object.entries({
      PI_VIDEO_STUDIO_ENABLED: previous.enabled,
      SUPABASE_URL: previous.url,
      SUPABASE_SERVICE_ROLE_KEY: previous.key,
      FAL_KEY: previous.fal
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
