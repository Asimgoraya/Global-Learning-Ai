'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const submit = require('../netlify/functions/ai-video-submit');
const status = require('../netlify/functions/ai-video-status');
const root = path.join(__dirname, '..');

async function withEnv(values, fn) {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try { return await fn(); }
  finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function noNetwork() {
  const original = global.fetch;
  const calls = [];
  global.fetch = async (...args) => {
    calls.push(args[0]);
    throw new Error('Unexpected network request');
  };
  return { calls, restore: () => { global.fetch = original; } };
}

test('AI Video submit and status reject unsupported HTTP methods before any network call', async () => {
  const net = noNetwork();
  try {
    const a = await submit.handler({ httpMethod: 'GET', headers: {} });
    const b = await status.handler({ httpMethod: 'POST', headers: {} });
    assert.equal(a.statusCode, 405);
    assert.equal(b.statusCode, 405);
    assert.equal(net.calls.length, 0);
  } finally { net.restore(); }
});

test('AI Video endpoints remain fail-closed when the feature switch is absent or false', async () => {
  const net = noNetwork();
  try {
    for (const flag of [undefined, '', 'false', '0', 'yes']) {
      await withEnv({ PI_VIDEO_STUDIO_ENABLED: flag }, async () => {
        const a = await submit.handler({ httpMethod: 'POST', headers: {}, body: '{}' });
        const b = await status.handler({ httpMethod: 'GET', headers: {}, queryStringParameters: {} });
        assert.equal(a.statusCode, 503, String(flag));
        assert.equal(b.statusCode, 503, String(flag));
      });
    }
    assert.equal(net.calls.length, 0);
  } finally { net.restore(); }
});

test('AI Video provider failure statuses release credits before marking a job failed', () => {
  const source = fs.readFileSync(path.join(root, 'netlify/functions/ai-video-status.js'), 'utf8');
  const failure = source.indexOf('["FAILED","CANCELLED","CANCELED"]');
  const release = source.indexOf('finalize_ai_video_credits', failure);
  const persist = source.indexOf('status:"FAILED"', failure);
  assert.ok(failure >= 0, 'explicit provider failure statuses are handled');
  assert.ok(release > failure, 'credits are finalized after provider failure');
  assert.ok(persist > release, 'FAILED state is persisted after credit release');
  assert.match(source, /p_success:false/);
  assert.match(source, /if\(!fr\.ok\)return out\(502/);
});

test('AI Video queue URLs are restricted to HTTPS queue.fal.run before polling', () => {
  const submitSource = fs.readFileSync(path.join(root, 'netlify/functions/ai-video-submit.js'), 'utf8');
  const statusSource = fs.readFileSync(path.join(root, 'netlify/functions/ai-video-status.js'), 'utf8');
  for (const source of [submitSource, statusSource]) {
    assert.match(source, /u\.protocol==="https:"/);
    assert.match(source, /u\.hostname==="queue\.fal\.run"/);
    assert.match(source, /!u\.username&&!u\.password/);
  }
});

test('ambiguous submission outcomes are retained in error codes and never automatically resubmitted', () => {
  const submitSource = fs.readFileSync(path.join(root, 'netlify/functions/ai-video-submit.js'), 'utf8');
  const statusSource = fs.readFileSync(path.join(root, 'netlify/functions/ai-video-status.js'), 'utf8');
  assert.match(submitSource, /status:"submitting",error_code:"FAL_SUBMISSION_OUTCOME_UNKNOWN"/);
  assert.match(submitSource, /FAL_SUBMISSION_OUTCOME_UNKNOWN/);
  assert.match(statusSource, /job\.error_code/);
  assert.match(statusSource, /CREDIT_RESERVATION_OUTCOME_UNKNOWN/);
  assert.match(statusSource, /Do not submit again/);
});

test('AI Video queue rejection must confirm credit release before persisting FAILED', () => {
  const source = fs.readFileSync(path.join(root, 'netlify/functions/ai-video-submit.js'), 'utf8');
  const queueFailure = source.indexOf('if(!qr.ok||!queued.request_id');
  const releaseCall = source.indexOf('finalize_ai_video_credits', queueFailure);
  const releaseCheck = source.indexOf('if(!released)', releaseCall);
  const failedState = source.indexOf('status:"FAILED"', releaseCheck);
  assert.ok(queueFailure >= 0, 'queue rejection path exists');
  assert.ok(releaseCall > queueFailure, 'queue rejection attempts idempotent credit release');
  assert.ok(releaseCheck > releaseCall, 'release result is explicitly checked');
  assert.ok(failedState > releaseCheck, 'FAILED is only persisted after confirmed release');
  assert.match(source, /CREDIT_RELEASE_OUTCOME_UNKNOWN/);
  assert.match(source, /Do not retry; support reconciliation is required/);
});
