'use strict';

// Photo Studio server errors: students must never see the image provider's own error text (it can
// describe our provider account or balance), and a failed allowance check must not be blamed on
// the image provider. All network calls are faked.

const test = require('node:test');
const assert = require('node:assert/strict');

const { handler } = require('../netlify/functions/ai-photo-edit');

const ENV = {
  PHOTO_STUDIO_ENABLED: 'true',
  SUPABASE_URL: 'https://unit-test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test',
  FAL_KEY: 'fal-test'
};
const EDIT = { operation: 'retouch', image: 'data:image/png;base64,AAAA' };
const GENERATE = { operation: 'generate', prompt: 'a test landscape' };
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers });

async function run(body, { credit, provider, refund } = {}) {
  const previousEnv = Object.fromEntries(Object.keys(ENV).map((name) => [name, process.env[name]]));
  const previousFetch = global.fetch;
  const previousError = console.error;
  const calls = { provider: 0, refunds: 0, logs: [] };
  Object.assign(process.env, ENV);
  console.error = (...args) => calls.logs.push(args.join(' '));
  global.fetch = async (url) => {
    const target = String(url);
    if (target.endsWith('/auth/v1/user')) return json({ id: 'verified-user-id' });
    if (target.endsWith('/rpc/consume_photo_studio_credit')) {
      return credit ? credit() : json([{ allowed: true, remaining: 1, plan_code: 'free' }]);
    }
    if (target.endsWith('/rpc/refund_photo_studio_credit')) {
      calls.refunds += 1;
      return refund ? refund() : json([{ refunded: true, remaining: 2 }]);
    }
    if (target.startsWith('https://fal.run/')) {
      calls.provider += 1;
      return provider();
    }
    throw new Error('Unexpected URL: ' + target);
  };
  try {
    const result = await handler({
      httpMethod: 'POST',
      headers: { authorization: 'Bearer valid-user-session' },
      body: JSON.stringify(body)
    });
    return { status: result.statusCode, body: JSON.parse(result.body), raw: result.body, calls };
  } finally {
    global.fetch = previousFetch;
    console.error = previousError;
    for (const [name, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

for (const [label, request] of [['edit', EDIT], ['generate', GENERATE]]) {
  test(`${label}: provider account errors are logged but never shown to the student`, async () => {
    const detail = 'User is locked. Reason: Exhausted balance. Top up at fal.ai/dashboard/billing';
    for (const providerStatus of [401, 403, 500]) {
      const { status, body, raw, calls } = await run(request, { provider: () => json({ detail }, providerStatus) });
      assert.equal(status, 502);
      assert.equal(body.success, false);
      assert.doesNotMatch(raw, /locked|balance|fal\.ai|providerStatus/i);
      assert.match(calls.logs.join('\n'), /Exhausted balance/);
    }
  });

  test(`${label}: a busy provider and rejected input get their own clear answers`, async () => {
    const busy = await run(request, { provider: () => json({ detail: 'rate limited' }, 429) });
    assert.equal(busy.status, 429);
    assert.match(busy.body.error, /busy/i);
    assert.doesNotMatch(busy.body.error, /allowance/i);

    const rejected = await run(request, { provider: () => json({ detail: [{ loc: ['body'], msg: 'bad input' }] }, 422) });
    assert.equal(rejected.status, 422);
    assert.equal(typeof rejected.body.error, 'string');
    assert.doesNotMatch(rejected.raw, /bad input|loc/);
  });

  test(`${label}: a failed allowance check is a 503 account error and makes no paid provider call`, async () => {
    const failures = {
      'database error': () => json({ message: 'boom' }, 500),
      'rejected server key': () => json({}, 401, { 'sb-error-code': 'UNAUTHORIZED_INVALID_API_KEY' }),
      'malformed answer': () => json([]),
      'network failure': () => { throw new TypeError('fetch failed'); }
    };
    for (const [name, credit] of Object.entries(failures)) {
      const { status, body, calls } = await run(request, { credit });
      assert.equal(status, 503, name);
      assert.match(body.error, /allowance/i, name);
      assert.equal(calls.provider, 0, name);
    }
    const slow = await run(request, { credit: () => { throw new DOMException('slow', 'TimeoutError'); } });
    assert.equal(slow.status, 504);
    assert.match(slow.body.error, /allowance/i);
    assert.equal(slow.calls.provider, 0);
  });
}


for (const [label, request] of [['edit', EDIT], ['generate', GENERATE]]) {
  test(`${label}: credits are refunded after definitive provider rejection only`, async () => {
    for (const providerStatus of [400, 422, 429]) {
      const { status, calls } = await run(request, {
        provider: () => json({ detail: 'rejected' }, providerStatus)
      });
      assert.ok([422, 429].includes(status));
      assert.equal(calls.provider, 1);
      assert.equal(calls.refunds, 1, `provider status ${providerStatus}`);
    }

    for (const providerStatus of [401, 403, 500, 503]) {
      const { status, calls } = await run(request, {
        provider: () => json({ detail: 'ambiguous or account error' }, providerStatus)
      });
      assert.equal(status, 502);
      assert.equal(calls.refunds, 0, `provider status ${providerStatus}`);
    }
  });

  test(`${label}: failed credit refund is logged without exposing provider details`, async () => {
    const { status, body, calls } = await run(request, {
      provider: () => json({ detail: 'invalid input' }, 422),
      refund: () => json({ message: 'database unavailable' }, 500)
    });
    assert.equal(status, 422);
    assert.equal(calls.refunds, 1);
    assert.doesNotMatch(JSON.stringify(body), /database unavailable|invalid input/);
    assert.match(calls.logs.join(' '), /refund/i);
  });
}
