'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const paddle = require('../netlify/functions/_shared/paddle');
const webhook = require('../netlify/functions/paddle-webhook');
const checkout = require('../netlify/functions/paddle-checkout');
const config = require('../netlify/functions/paddle-config');
const portal = require('../netlify/functions/paddle-portal');
const cancel = require('../netlify/functions/paddle-cancel');
const status = require('../netlify/functions/subscription-status');

const SECRET = 'pdl_ntfset_test_only_placeholder_secret';
const PRICE = 'pri_01testglobalplus0000000000';
const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';
const SUPABASE = 'https://unit-test.supabase.co';

const ENV_KEYS = [
  'PADDLE_BILLING_ENABLED', 'PADDLE_ENV', 'PADDLE_API_KEY', 'PADDLE_WEBHOOK_SECRET',
  'PADDLE_CLIENT_TOKEN', 'PADDLE_GLOBAL_PLUS_PRICE_ID', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'
];

const FULL_ENV = {
  PADDLE_BILLING_ENABLED: 'true',
  PADDLE_ENV: 'sandbox',
  PADDLE_API_KEY: 'pdl_sdbx_apikey_test_only_placeholder',
  PADDLE_WEBHOOK_SECRET: SECRET,
  PADDLE_CLIENT_TOKEN: 'test_placeholdertoken123',
  PADDLE_GLOBAL_PLUS_PRICE_ID: PRICE,
  SUPABASE_URL: SUPABASE,
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test'
};

// Runs fn with a controlled environment and fetch mock, then restores both.
async function withEnv(env, fetchMock, fn) {
  const saved = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]));
  const savedFetch = global.fetch;
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, env);
  global.fetch = fetchMock || (async (url) => { throw new Error('Unexpected network call: ' + url); });
  try {
    return await fn();
  } finally {
    global.fetch = savedFetch;
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
}

function sign(body, ts = Math.floor(Date.now() / 1000), secret = SECRET) {
  const h1 = crypto.createHmac('sha256', secret).update(ts + ':' + body).digest('hex');
  return 'ts=' + ts + ';h1=' + h1;
}

function subscriptionEvent(overrides = {}, dataOverrides = {}) {
  return JSON.stringify({
    event_id: 'evt_01testevent000000000000001',
    event_type: 'subscription.created',
    occurred_at: new Date().toISOString(),
    notification_id: 'ntf_01test',
    data: {
      id: 'sub_01testsub00000000000000001',
      status: 'active',
      customer_id: 'ctm_01testcustomer0000000001',
      transaction_id: 'txn_01testtxn00000000000000001',
      updated_at: new Date().toISOString(),
      custom_data: { supabase_user_id: USER, product_code: 'global_learning_ai', plan_code: 'global_plus' },
      items: [{ price: { id: PRICE, product_id: 'pro_01testproduct000000000001' }, quantity: 1 }],
      current_billing_period: {
        starts_at: new Date(Date.now() - 60000).toISOString(),
        ends_at: new Date(Date.now() + 30 * 86400000).toISOString()
      },
      scheduled_change: null,
      ...dataOverrides
    },
    ...overrides
  });
}

function json(data, statusCode = 200) {
  return new Response(JSON.stringify(data), { status: statusCode });
}

function supabaseUser(id = USER) {
  return (url) => String(url) === SUPABASE + '/auth/v1/user' ? json({ id, email: 'student@example.test' }) : null;
}

// ---------- signature verification ----------

test('signature: valid ts/h1 over the exact raw body is accepted', () => {
  const body = subscriptionEvent();
  assert.deepEqual(paddle.verifyPaddleSignature(Buffer.from(body), sign(body), SECRET), { ok: true });
});

test('signature: missing or malformed header is rejected', () => {
  const body = Buffer.from(subscriptionEvent());
  for (const header of ['', 'garbage', 'ts=123', 'h1=abc', 'ts=abc;h1=' + 'a'.repeat(64)]) {
    assert.equal(paddle.verifyPaddleSignature(body, header, SECRET).ok, false, header);
  }
});

test('signature: wrong secret and tampered body are rejected', () => {
  const body = subscriptionEvent();
  assert.equal(paddle.verifyPaddleSignature(Buffer.from(body), sign(body, undefined, 'another-secret-value-123'), SECRET).reason, 'signature_mismatch');
  assert.equal(paddle.verifyPaddleSignature(Buffer.from(body + ' '), sign(body), SECRET).reason, 'signature_mismatch');
});

test('signature: timestamps older or newer than 5 minutes are rejected (replay protection)', () => {
  const body = subscriptionEvent();
  const now = Math.floor(Date.now() / 1000);
  assert.equal(paddle.verifyPaddleSignature(Buffer.from(body), sign(body, now - 301), SECRET, now).reason, 'timestamp_out_of_tolerance');
  assert.equal(paddle.verifyPaddleSignature(Buffer.from(body), sign(body, now + 301), SECRET, now).reason, 'timestamp_out_of_tolerance');
  assert.equal(paddle.verifyPaddleSignature(Buffer.from(body), sign(body, now - 299), SECRET, now).ok, true);
});

test('signature: any matching h1 is accepted during secret rotation', () => {
  const body = subscriptionEvent();
  const ts = Math.floor(Date.now() / 1000);
  const good = sign(body, ts).split('h1=')[1];
  assert.equal(paddle.verifyPaddleSignature(Buffer.from(body), 'ts=' + ts + ';h1=' + 'b'.repeat(64) + ';h1=' + good, SECRET).ok, true);
});

// ---------- webhook endpoint ----------

test('webhook: returns 503 without config so Paddle retries later', async () => {
  await withEnv({}, null, async () => {
    const body = subscriptionEvent();
    const result = await webhook.handler({ httpMethod: 'POST', headers: { 'paddle-signature': sign(body) }, body });
    assert.equal(result.statusCode, 503);
  });
});

test('webhook: bad or missing signature returns 401 and never touches the database', async () => {
  await withEnv(FULL_ENV, null, async () => {
    const body = subscriptionEvent();
    const missing = await webhook.handler({ httpMethod: 'POST', headers: {}, body });
    assert.equal(missing.statusCode, 401);
    const bad = await webhook.handler({ httpMethod: 'POST', headers: { 'Paddle-Signature': sign(body, undefined, 'wrong-secret-0000000') }, body });
    assert.equal(bad.statusCode, 401);
  });
});

test('webhook: replayed old timestamp returns 401', async () => {
  await withEnv(FULL_ENV, null, async () => {
    const body = subscriptionEvent();
    const result = await webhook.handler({
      httpMethod: 'POST',
      headers: { 'paddle-signature': sign(body, Math.floor(Date.now() / 1000) - 600) },
      body
    });
    assert.equal(result.statusCode, 401);
  });
});

test('webhook: verifies base64-encoded raw bodies byte-for-byte', async () => {
  let calls = 0;
  await withEnv(FULL_ENV, async (url) => {
    calls += 1;
    assert.equal(String(url), SUPABASE + '/rest/v1/rpc/gla_apply_paddle_event');
    return json([{ result_outcome: 'applied', result_reason: 'subscription_synced', result_user_id: USER }]);
  }, async () => {
    const body = subscriptionEvent({}, { custom_data: { supabase_user_id: USER, product_code: 'global_learning_ai', note: 'Ünïcødé ✓' } });
    const result = await webhook.handler({
      httpMethod: 'POST',
      isBase64Encoded: true,
      headers: { 'paddle-signature': sign(body) },
      body: Buffer.from(body, 'utf8').toString('base64')
    });
    assert.equal(result.statusCode, 200);
    assert.equal(calls, 1);
  });
});

test('webhook: valid subscription event is applied with mapped lifecycle fields', async () => {
  let args;
  await withEnv(FULL_ENV, async (url, options) => {
    args = JSON.parse(options.body);
    return json([{ result_outcome: 'applied', result_reason: 'subscription_synced', result_user_id: USER }]);
  }, async () => {
    const body = subscriptionEvent({ event_type: 'subscription.updated' }, {
      scheduled_change: { action: 'cancel', effective_at: '2027-01-20T00:00:00Z' }
    });
    const result = await webhook.handler({ httpMethod: 'POST', headers: { 'paddle-signature': sign(body) }, body });
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).outcome, 'applied');
  });
  assert.equal(args.p_entity_kind, 'subscription');
  assert.equal(args.p_status, 'active');
  assert.equal(args.p_subscription_id, 'sub_01testsub00000000000000001');
  assert.equal(args.p_customer_id, 'ctm_01testcustomer0000000001');
  assert.equal(args.p_claimed_user_id, USER);
  assert.equal(args.p_price_id, PRICE);
  assert.equal(args.p_scheduled_action, 'cancel');
  assert.equal(args.p_environment, 'sandbox');
  assert.ok(args.p_period_end);
});

test('webhook: duplicate event id is acknowledged with 2xx and no further change', async () => {
  await withEnv(FULL_ENV, async () => json([{ result_outcome: 'duplicate', result_reason: null, result_user_id: null }]), async () => {
    const body = subscriptionEvent();
    const result = await webhook.handler({ httpMethod: 'POST', headers: { 'paddle-signature': sign(body) }, body });
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).outcome, 'duplicate');
  });
});

test('webhook: unknown user / forged custom_data is recorded as ignored, not applied', async () => {
  let args;
  await withEnv(FULL_ENV, async (url, options) => {
    args = JSON.parse(options.body);
    return json([{ result_outcome: 'ignored', result_reason: 'user_mismatch', result_user_id: null }]);
  }, async () => {
    const body = subscriptionEvent({}, { custom_data: { supabase_user_id: OTHER_USER, product_code: 'global_learning_ai' } });
    const result = await webhook.handler({ httpMethod: 'POST', headers: { 'paddle-signature': sign(body) }, body });
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).outcome, 'ignored');
  });
  // The claimed id is passed for cross-checking against the server-created checkout, never trusted on its own.
  assert.equal(args.p_claimed_user_id, OTHER_USER);
  assert.equal(args.p_transaction_id, 'txn_01testtxn00000000000000001');
});

test('webhook: a non-UUID user id in custom_data is dropped', () => {
  const args = paddle.normalizeEvent(JSON.parse(subscriptionEvent({}, {
    custom_data: { supabase_user_id: "x' or 1=1 --", product_code: 'global_learning_ai' }
  })), { environment: 'sandbox', priceId: PRICE });
  assert.equal(args.p_claimed_user_id, null);
});

test('webhook: events for another price or product are recorded but ignored', () => {
  const otherPrice = paddle.normalizeEvent(JSON.parse(subscriptionEvent({}, {
    items: [{ price: { id: 'pri_01someotherprice000000000' } }]
  })), { environment: 'sandbox', priceId: PRICE });
  assert.equal(otherPrice.p_ignore_reason, 'price_not_configured_for_global_plus');
  const otherProduct = paddle.normalizeEvent(JSON.parse(subscriptionEvent({}, {
    custom_data: { supabase_user_id: USER, product_code: 'something_else' }
  })), { environment: 'sandbox', priceId: PRICE });
  assert.equal(otherProduct.p_ignore_reason, 'product_code_mismatch');
});

test('webhook: Paddle statuses map onto gla_subscriptions statuses', () => {
  const expected = { active: 'active', trialing: 'trialing', past_due: 'past_due', canceled: 'canceled', paused: 'expired' };
  for (const [paddleStatus, local] of Object.entries(expected)) {
    const args = paddle.normalizeEvent(JSON.parse(subscriptionEvent({}, { status: paddleStatus })), { environment: 'sandbox', priceId: PRICE });
    assert.equal(args.p_status, local);
    assert.equal(args.p_provider_status, paddleStatus);
  }
  const unknown = paddle.normalizeEvent(JSON.parse(subscriptionEvent({}, { status: 'mystery' })), { environment: 'sandbox', priceId: PRICE });
  assert.equal(unknown.p_ignore_reason, 'unsupported_status');
});

test('webhook: entity updated_at is passed for out-of-order protection', () => {
  const args = paddle.normalizeEvent(JSON.parse(subscriptionEvent({}, { updated_at: '2026-12-01T10:00:00Z' })), { environment: 'sandbox', priceId: PRICE });
  assert.equal(args.p_entity_updated_at, '2026-12-01T10:00:00.000Z');
});

test('webhook: transaction.completed only binds ids and never sets status', () => {
  const args = paddle.normalizeEvent({
    event_id: 'evt_01testevent000000000000009',
    event_type: 'transaction.completed',
    occurred_at: new Date().toISOString(),
    data: {
      id: 'txn_01testtxn00000000000000001',
      subscription_id: 'sub_01testsub00000000000000001',
      customer_id: 'ctm_01testcustomer0000000001',
      custom_data: { supabase_user_id: USER, product_code: 'global_learning_ai' },
      items: [{ price_id: PRICE, price: { id: PRICE } }]
    }
  }, { environment: 'sandbox', priceId: PRICE });
  assert.equal(args.p_entity_kind, 'transaction');
  assert.equal(args.p_status, null);
  assert.equal(args.p_transaction_id, 'txn_01testtxn00000000000000001');
});

test('webhook: database failure returns 5xx so Paddle retries', async () => {
  await withEnv(FULL_ENV, async () => json({ message: 'boom' }, 500), async () => {
    const body = subscriptionEvent();
    const result = await webhook.handler({ httpMethod: 'POST', headers: { 'paddle-signature': sign(body) }, body });
    assert.equal(result.statusCode, 500);
  });
});

test('webhook: signed but malformed payload returns 400', async () => {
  await withEnv(FULL_ENV, null, async () => {
    const body = JSON.stringify({ hello: 'world' });
    const result = await webhook.handler({ httpMethod: 'POST', headers: { 'paddle-signature': sign(body) }, body });
    assert.equal(result.statusCode, 400);
  });
});

// ---------- configuration ----------

test('config: invalid environment and mixed sandbox/live credentials are rejected', () => {
  assert.equal(paddle.loadServerConfig({ ...FULL_ENV, PADDLE_ENV: 'staging' }).code, 'invalid_environment');
  assert.equal(paddle.loadServerConfig({ ...FULL_ENV, PADDLE_ENV: '' }).code, 'invalid_environment');
  assert.equal(paddle.loadServerConfig({ ...FULL_ENV, PADDLE_API_KEY: 'pdl_live_apikey_placeholder' }).code, 'api_key_environment_mismatch');
  assert.equal(paddle.loadServerConfig({ ...FULL_ENV, PADDLE_CLIENT_TOKEN: 'live_placeholdertoken123' }).code, 'client_token_environment_mismatch');
  assert.equal(paddle.loadServerConfig({ ...FULL_ENV, PADDLE_ENV: 'production' }).code, 'api_key_environment_mismatch');
  assert.equal(paddle.loadServerConfig({ ...FULL_ENV, PADDLE_GLOBAL_PLUS_PRICE_ID: '9.99' }).code, 'missing_price_id');
  assert.equal(paddle.loadServerConfig({ ...FULL_ENV, PADDLE_BILLING_ENABLED: 'false' }).code, 'billing_disabled');
  const live = paddle.loadServerConfig({
    ...FULL_ENV, PADDLE_ENV: 'production', PADDLE_API_KEY: 'pdl_live_apikey_placeholder', PADDLE_CLIENT_TOKEN: 'live_placeholdertoken123'
  });
  assert.equal(live.ok, true);
  assert.equal(live.apiBase, 'https://api.paddle.com');
  assert.equal(paddle.loadServerConfig(FULL_ENV).apiBase, 'https://sandbox-api.paddle.com');
});

test('config endpoint: disabled without config and never exposes server secrets', async () => {
  await withEnv({}, null, async () => {
    const result = await config.handler({ httpMethod: 'GET' });
    assert.deepEqual(JSON.parse(result.body), { success: true, enabled: false, reason: 'admin_configuration_required' });
  });
  await withEnv(FULL_ENV, null, async () => {
    const result = await config.handler({ httpMethod: 'GET' });
    const data = JSON.parse(result.body);
    assert.equal(data.enabled, true);
    assert.equal(data.priceId, PRICE);
    assert.doesNotMatch(result.body, /pdl_sdbx_apikey|pdl_ntfset|service-role/);
  });
});

// ---------- checkout ----------

test('checkout: disabled without config, before any network call', async () => {
  await withEnv({ SUPABASE_URL: SUPABASE, SUPABASE_SERVICE_ROLE_KEY: 'x' }, null, async () => {
    const result = await checkout.handler({ httpMethod: 'POST', headers: { authorization: 'Bearer abc' }, body: '{}' });
    assert.equal(result.statusCode, 503);
    assert.equal(JSON.parse(result.body).code, 'admin_configuration_required');
  });
});

test('checkout: requires a Supabase session', async () => {
  await withEnv(FULL_ENV, null, async () => {
    const result = await checkout.handler({ httpMethod: 'POST', headers: {}, body: '{}' });
    assert.equal(result.statusCode, 401);
  });
});

test('checkout: rejects an invalid session', async () => {
  await withEnv(FULL_ENV, async () => json({ message: 'bad jwt' }, 401), async () => {
    const result = await checkout.handler({ httpMethod: 'POST', headers: { authorization: 'Bearer bad' }, body: '{}' });
    assert.equal(result.statusCode, 401);
  });
});

test('checkout: uses the verified user and server price, ignoring forged body fields', async () => {
  let transactionBody;
  let sessionRow;
  await withEnv(FULL_ENV, async (url, options = {}) => {
    const target = String(url);
    const auth = supabaseUser()(url);
    if (auth) return auth;
    if (target.startsWith(SUPABASE + '/rest/v1/gla_subscriptions?')) {
      assert.match(target, new RegExp('user_id=eq.' + USER));
      return json([]);
    }
    if (target === 'https://sandbox-api.paddle.com/transactions') {
      assert.equal(options.headers.Authorization, 'Bearer ' + FULL_ENV.PADDLE_API_KEY);
      assert.equal(options.headers['Paddle-Version'], '1');
      transactionBody = JSON.parse(options.body);
      return json({ data: { id: 'txn_01servercreated000000000001' } }, 201);
    }
    if (target === SUPABASE + '/rest/v1/gla_paddle_checkout_sessions') {
      sessionRow = JSON.parse(options.body);
      return new Response(null, { status: 201 });
    }
    throw new Error('Unexpected URL ' + target);
  }, async () => {
    const result = await checkout.handler({
      httpMethod: 'POST',
      headers: { Authorization: 'Bearer valid' },
      body: JSON.stringify({ user_id: OTHER_USER, priceId: 'pri_01attackerprice00000000000', amount: 1 })
    });
    assert.equal(result.statusCode, 200);
    const data = JSON.parse(result.body);
    assert.equal(data.transactionId, 'txn_01servercreated000000000001');
    assert.doesNotMatch(result.body, /pdl_sdbx_apikey/);
  });
  assert.deepEqual(transactionBody.items, [{ price_id: PRICE, quantity: 1 }]);
  assert.equal(transactionBody.custom_data.supabase_user_id, USER);
  assert.equal(transactionBody.custom_data.product_code, 'global_learning_ai');
  assert.equal(sessionRow.user_id, USER);
  assert.equal(sessionRow.transaction_id, 'txn_01servercreated000000000001');
});

test('checkout: refuses a second subscription while one is active', async () => {
  await withEnv(FULL_ENV, async (url) => {
    const auth = supabaseUser()(url);
    if (auth) return auth;
    return json([{
      status: 'active', provider_subscription_id: 'sub_01testsub00000000000000001',
      current_period_start: new Date(Date.now() - 1000).toISOString(),
      current_period_end: new Date(Date.now() + 86400000).toISOString()
    }]);
  }, async () => {
    const result = await checkout.handler({ httpMethod: 'POST', headers: { authorization: 'Bearer valid' }, body: '{}' });
    assert.equal(result.statusCode, 409);
  });
});

// ---------- portal ----------

test('portal: uses only the verified user\'s stored customer id', async () => {
  let portalUrl;
  await withEnv(FULL_ENV, async (url) => {
    const target = String(url);
    const auth = supabaseUser()(url);
    if (auth) return auth;
    if (target.startsWith(SUPABASE + '/rest/v1/gla_subscriptions?')) {
      assert.match(target, new RegExp('user_id=eq.' + USER + '&provider=eq.paddle'));
      return json([{ status: 'active', provider_subscription_id: 'sub_01testsub00000000000000001', provider_customer_id: 'ctm_01testcustomer0000000001' }]);
    }
    portalUrl = target;
    return json({ data: { urls: { general: { overview: 'https://customer-portal.paddle.com/cpl_test' } } } }, 201);
  }, async () => {
    const result = await portal.handler({
      httpMethod: 'POST',
      headers: { authorization: 'Bearer valid' },
      body: JSON.stringify({ customerId: 'ctm_01attacker000000000000001' })
    });
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).url, 'https://customer-portal.paddle.com/cpl_test');
  });
  assert.equal(portalUrl, 'https://sandbox-api.paddle.com/customers/ctm_01testcustomer0000000001/portal-sessions');
});

test('portal: returns 404 when the user has no Paddle customer', async () => {
  await withEnv(FULL_ENV, async (url) => supabaseUser()(url) || json([]), async () => {
    const result = await portal.handler({ httpMethod: 'POST', headers: { authorization: 'Bearer valid' }, body: '{}' });
    assert.equal(result.statusCode, 404);
  });
});

test('portal: requires a session', async () => {
  await withEnv(FULL_ENV, null, async () => {
    const result = await portal.handler({ httpMethod: 'POST', headers: {}, body: '{}' });
    assert.equal(result.statusCode, 401);
  });
});

// ---------- cancellation ----------

function cancelFetch(rows, onPaddle) {
  return async (url, options = {}) => {
    const target = String(url);
    const auth = supabaseUser()(url);
    if (auth) return auth;
    if (target.startsWith(SUPABASE + '/rest/v1/gla_subscriptions?')) return json(rows);
    if (target.startsWith('https://sandbox-api.paddle.com/subscriptions/')) return onPaddle(target, JSON.parse(options.body));
    throw new Error('Unexpected URL ' + target);
  };
}

const OWN_ROW = {
  status: 'active',
  provider_subscription_id: 'sub_01testsub00000000000000001',
  provider_customer_id: 'ctm_01testcustomer0000000001',
  cancel_at_period_end: false,
  current_period_end: '2027-01-20T00:00:00Z'
};

test('cancel: schedules cancellation at the next billing period for the user\'s own subscription', async () => {
  let call;
  await withEnv(FULL_ENV, cancelFetch([OWN_ROW], (target, body) => {
    call = { target, body };
    return json({ data: { scheduled_change: { action: 'cancel', effective_at: '2027-01-20T00:00:00Z' } } });
  }), async () => {
    const result = await cancel.handler({ httpMethod: 'POST', headers: { authorization: 'Bearer valid' }, body: '{}' });
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).effectiveAt, '2027-01-20T00:00:00Z');
  });
  assert.equal(call.target, 'https://sandbox-api.paddle.com/subscriptions/sub_01testsub00000000000000001/cancel');
  assert.deepEqual(call.body, { effective_from: 'next_billing_period' });
});

test('cancel: refuses a subscription id that is not owned by the user', async () => {
  await withEnv(FULL_ENV, cancelFetch([OWN_ROW], () => { throw new Error('Paddle must not be called'); }), async () => {
    const result = await cancel.handler({
      httpMethod: 'POST',
      headers: { authorization: 'Bearer valid' },
      body: JSON.stringify({ subscriptionId: 'sub_01someoneelse000000000001' })
    });
    assert.equal(result.statusCode, 404);
  });
});

test('cancel: rejects malformed subscription ids and missing sessions', async () => {
  await withEnv(FULL_ENV, cancelFetch([OWN_ROW], () => { throw new Error('no'); }), async () => {
    const bad = await cancel.handler({
      httpMethod: 'POST', headers: { authorization: 'Bearer valid' }, body: JSON.stringify({ subscriptionId: '../customers' })
    });
    assert.equal(bad.statusCode, 400);
    const anonymous = await cancel.handler({ httpMethod: 'POST', headers: {}, body: '{}' });
    assert.equal(anonymous.statusCode, 401);
  });
});

test('cancel: an already scheduled cancellation is not sent again', async () => {
  await withEnv(FULL_ENV, cancelFetch([{ ...OWN_ROW, cancel_at_period_end: true }], () => { throw new Error('no'); }), async () => {
    const result = await cancel.handler({ httpMethod: 'POST', headers: { authorization: 'Bearer valid' }, body: '{}' });
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).alreadyScheduled, true);
  });
});

// ---------- status / entitlement ----------

test('status: access only for active/trialing inside a valid period (matches the Photo Studio RPC)', () => {
  const now = Date.now();
  const period = { current_period_start: new Date(now - 1000).toISOString(), current_period_end: new Date(now + 1000).toISOString() };
  assert.equal(paddle.hasGlobalPlusAccess({ status: 'active', ...period }, now), true);
  assert.equal(paddle.hasGlobalPlusAccess({ status: 'trialing', ...period }, now), true);
  for (const blocked of ['past_due', 'canceled', 'expired', 'pending']) {
    assert.equal(paddle.hasGlobalPlusAccess({ status: blocked, ...period }, now), false, blocked);
  }
  assert.equal(paddle.hasGlobalPlusAccess({ status: 'active', current_period_start: period.current_period_start, current_period_end: null }, now), false);
  assert.equal(paddle.hasGlobalPlusAccess({ status: 'active', current_period_start: new Date(now - 5000).toISOString(), current_period_end: new Date(now - 1).toISOString() }, now), false);
});

test('status endpoint: reads the verified user\'s rows and reports free without an active row', async () => {
  await withEnv(FULL_ENV, async (url) => {
    const auth = supabaseUser()(url);
    if (auth) return auth;
    assert.match(String(url), new RegExp('user_id=eq.' + USER));
    return json([{ status: 'pending', provider: 'paddle', provider_subscription_id: 'sub_01testsub00000000000000001' }]);
  }, async () => {
    const result = await status.handler({ httpMethod: 'GET', headers: { authorization: 'Bearer valid' } });
    const data = JSON.parse(result.body);
    assert.equal(data.plan, 'free');
    assert.equal(data.hasAccess, false);
  });
});

// ---------- static safety checks ----------

test('frontend never activates access from the checkout callback and contains no Paddle secrets', () => {
  const root = path.join(__dirname, '..');
  const script = fs.readFileSync(path.join(root, 'paddle-billing.js'), 'utf8');
  const dashboard = fs.readFileSync(path.join(root, 'dashboard.html'), 'utf8');
  assert.match(script, /checkout\.completed/);
  assert.match(script, /Waiting for confirmation/);
  assert.doesNotMatch(script, /hasAccess\s*=\s*true/);
  assert.match(script, /paddle-config/);
  assert.match(dashboard, /paddle-billing\.js/);
  for (const source of [script, dashboard]) {
    assert.doesNotMatch(source, /pdl_(sdbx|live)_apikey|pdl_ntfset|PADDLE_API_KEY|PADDLE_WEBHOOK_SECRET/);
    assert.doesNotMatch(source, /(test|live)_[a-f0-9]{20,}/);
  }
});

test('Paddle migration is additive, RLS-protected and keeps the Photo Studio RPC untouched', () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/20261220040000_paddle_billing_scaffold.sql'), 'utf8');
  assert.doesNotMatch(sql, /create table[^;]*public\.gla_subscriptions\s*\(/i);
  assert.doesNotMatch(sql, /drop\s+(table|function)/i);
  assert.doesNotMatch(sql, /function public\.consume_photo_studio_credit/);
  assert.doesNotMatch(sql, /pi_premium|pi_payments|ai_video/i);
  assert.match(sql, /alter table public\.gla_billing_events enable row level security/);
  assert.match(sql, /alter table public\.gla_paddle_checkout_sessions enable row level security/);
  assert.match(sql, /revoke all on table public\.gla_billing_events from public, anon, authenticated/);
  assert.match(sql, /revoke all on table public\.gla_paddle_checkout_sessions from public, anon, authenticated/);
  assert.match(sql, /unique \(provider, event_id\)/);
  assert.match(sql, /set search_path = ''/);
  assert.match(sql, /\) from public, anon, authenticated;/);
  assert.match(sql, /provider_state_updated_at <= excluded\.provider_state_updated_at/);
});

test('env template lists Paddle placeholders without values', () => {
  const envExample = fs.readFileSync(path.join(__dirname, '..', '.env.example'), 'utf8');
  for (const key of ['PADDLE_BILLING_ENABLED', 'PADDLE_ENV', 'PADDLE_API_KEY', 'PADDLE_WEBHOOK_SECRET', 'PADDLE_CLIENT_TOKEN', 'PADDLE_GLOBAL_PLUS_PRICE_ID']) {
    assert.match(envExample, new RegExp('^' + key + '=$', 'm'));
  }
});

test('dashboard styles let the hidden attribute hide billing buttons', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'auth.css'), 'utf8');
  assert.match(css, /\[hidden\]\{display:none!important\}/);
});
