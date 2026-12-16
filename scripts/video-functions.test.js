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
