'use strict';

// Regression tests for Pi Payments and Pi (AI) Video Studio.
// Every external call is mocked: global.fetch is replaced and throws on any
// unexpected URL, so these tests can never reach Pi, fal.ai or Supabase and
// never create, approve or complete a real payment.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const approve = require('../netlify/functions/approve-payment');
const complete = require('../netlify/functions/complete-payment');
const cancel = require('../netlify/functions/cancel-payment');
const videoConfig = require('../netlify/functions/ai-video-config');
const { buildPublic } = require('../scripts/build-public.js');

const ENV_KEYS = ['PI_PAYMENTS_ENABLED', 'PI_MAINNET_API_KEY', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PI_VIDEO_STUDIO_ENABLED', 'FAL_KEY'];
const PAYMENT_ID = 'mock-payment-1';
const TXID = 'mock-txid-1';
const UID = 'mock-pi-uid';

async function withEnv(values, fetchImpl, fn) {
  const saved = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]));
  const savedFetch = global.fetch;
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, values);
  global.fetch = fetchImpl;
  try {
    return await fn();
  } finally {
    global.fetch = savedFetch;
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status });

function mockPayment(status, transaction = null) {
  return {
    identifier: PAYMENT_ID,
    user_uid: UID,
    amount: 1,
    direction: 'user_to_app',
    network: 'Pi Network',
    metadata: { product: 'global-learning-ai' },
    status: {
      developer_approved: false,
      transaction_verified: false,
      developer_completed: false,
      cancelled: false,
      user_cancelled: false,
      ...status
    },
    transaction
  };
}

// A mocked Pi + Supabase backend that follows the Pi payment lifecycle.
function mockPiBackend() {
  const calls = [];
  let payment = mockPayment({});
  const fetchImpl = async (url, options = {}) => {
    const target = String(url);
    calls.push({ url: target, method: options.method || 'GET', headers: options.headers || {}, body: options.body });
    if (target === 'https://api.minepi.com/v2/me') return json({ uid: UID, username: 'mock' });
    if (target === `https://api.minepi.com/v2/payments/${PAYMENT_ID}` ) return json(payment);
    if (target === `https://api.minepi.com/v2/payments/${PAYMENT_ID}/approve`) {
      payment = mockPayment({ developer_approved: true });
      return json(payment);
    }
    if (target === `https://api.minepi.com/v2/payments/${PAYMENT_ID}/complete`) {
      payment = mockPayment({ developer_approved: true, transaction_verified: true, developer_completed: true }, { txid: TXID, verified: true });
      return json(payment);
    }
    if (target === `https://api.minepi.com/v2/payments/${PAYMENT_ID}/cancel`) {
      payment = mockPayment({ cancelled: true });
      return json(payment);
    }
    if (target === 'https://supabase.mock/rest/v1/rpc/grant_pi_premium_subscription') {
      return json([{ granted: true, subscription_expires_at: '2027-01-19T00:00:00.000Z' }]);
    }
    throw new Error('Unexpected request in mocked Pi backend: ' + target);
  };
  return {
    calls,
    fetchImpl,
    setPayment(next) { payment = next; }
  };
}

const baseEnv = { PI_MAINNET_API_KEY: 'mock-key', SUPABASE_URL: 'https://supabase.mock', SUPABASE_SERVICE_ROLE_KEY: 'mock-service' };
const post = body => ({ httpMethod: 'POST', headers: { authorization: 'Bearer mock-token' }, body: JSON.stringify(body) });

test('approve-payment refuses new Pi payments without calling Pi when PI_PAYMENTS_ENABLED is not "true"', async () => {
  for (const flag of [undefined, '', 'false', 'TRUE', '1']) {
    const calls = [];
    const env = { ...baseEnv };
    if (flag !== undefined) env.PI_PAYMENTS_ENABLED = flag;
    const result = await withEnv(env, async url => { calls.push(String(url)); throw new Error('no network expected'); },
      () => approve.handler(post({ paymentId: PAYMENT_ID })));
    assert.equal(result.statusCode, 503, 'flag ' + flag);
    assert.match(JSON.parse(result.body).error, /not open yet.*no Pi was charged/i);
    assert.equal(calls.length, 0, 'no Pi API call may be made while payments are closed');
  }
});

test('mocked Pi lifecycle: approve, complete and Premium grant succeed only when the owner switch is on', async () => {
  const backend = mockPiBackend();
  await withEnv({ ...baseEnv, PI_PAYMENTS_ENABLED: 'true' }, backend.fetchImpl, async () => {
    const approved = await approve.handler(post({ paymentId: PAYMENT_ID }));
    assert.equal(approved.statusCode, 200);
    assert.equal(JSON.parse(approved.body).payment.status.developer_approved, true);

    // Simulate Pi verifying the blockchain transaction after the user signs it.
    backend.setPayment(mockPayment({ developer_approved: true, transaction_verified: true }, { txid: TXID, verified: true }));
    const completed = await complete.handler(post({ paymentId: PAYMENT_ID, txid: TXID }));
    assert.equal(completed.statusCode, 200);
    const body = JSON.parse(completed.body);
    assert.equal(body.success, true);
    assert.equal(body.subscription.granted, true);
  });
  const grant = backend.calls.find(call => call.url.endsWith('/rpc/grant_pi_premium_subscription'));
  assert.deepEqual(JSON.parse(grant.body), {
    p_payment_id: PAYMENT_ID, p_pi_uid: UID, p_txid: TXID, p_amount: 1, p_network: 'Pi Network', p_product: 'global-learning-ai'
  });
  assert.ok(backend.calls.every(call => call.url.startsWith('https://api.minepi.com/v2/') || call.url.startsWith('https://supabase.mock/')));
});

test('payments already in flight can still be completed or cancelled while new approvals are closed', async () => {
  const backend = mockPiBackend();
  backend.setPayment(mockPayment({ developer_approved: true, transaction_verified: true }, { txid: TXID, verified: true }));
  await withEnv({ ...baseEnv }, backend.fetchImpl, async () => {
    const completed = await complete.handler(post({ paymentId: PAYMENT_ID, txid: TXID }));
    assert.equal(completed.statusCode, 200);
  });

  const second = mockPiBackend();
  await withEnv({ ...baseEnv }, second.fetchImpl, async () => {
    const cancelled = await cancel.handler(post({ paymentId: PAYMENT_ID }));
    assert.equal(cancelled.statusCode, 200);
    assert.equal(JSON.parse(cancelled.body).payment.status.cancelled, true);
  });
});

test('a mocked Testnet payment or wrong amount is never approved, even with the switch on', async () => {
  for (const change of [{ network: 'Pi Testnet' }, { amount: 0.01 }, { metadata: { product: 'other' } }]) {
    const backend = mockPiBackend();
    backend.setPayment({ ...mockPayment({}), ...change });
    const result = await withEnv({ ...baseEnv, PI_PAYMENTS_ENABLED: 'true' }, backend.fetchImpl,
      () => approve.handler(post({ paymentId: PAYMENT_ID })));
    assert.equal(result.statusCode, 400, JSON.stringify(change));
    assert.equal(backend.calls.some(call => call.url.endsWith('/approve')), false);
  }
});

// Runs the inline payment script of index.html with a stubbed DOM and Pi SDK.
function runIndexScript({ incompletePayment }) {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  const source = scripts.find(code => code.includes('PI_PAYMENT_ENABLED'));
  assert.ok(source, 'index.html payment script not found');
  const elements = {};
  const requests = [];
  const context = {
    console,
    Date,
    Error,
    JSON,
    Promise,
    document: { getElementById: id => (elements[id] ||= { textContent: '', disabled: true }) },
    fetch: async (url, options = {}) => {
      requests.push({ url, authorization: options.headers && options.headers.Authorization, body: options.body });
      if (url.includes('premium-status')) return json({ success: true, active: false, subscription: null });
      return json({ success: true });
    }
  };
  context.window = {
    Pi: {
      init() {},
      async authenticate(scopes, onIncomplete) {
        // The real SDK reports incomplete payments before authenticate() resolves.
        if (incompletePayment) onIncomplete(incompletePayment);
        return { accessToken: 'mock-access-token', user: { username: 'mock' } };
      },
      createPayment() { throw new Error('createPayment must not run while payments are disabled'); }
    }
  };
  vm.createContext(context);
  vm.runInContext(source + '\n;globalThis.__login = loginWithPi; globalThis.__pay = startPiPayment;', context);
  return { context, elements, requests };
}

test('index.html completes an incomplete Pi payment only after the access token exists', async () => {
  const { context, requests } = runIndexScript({ incompletePayment: { identifier: PAYMENT_ID, transaction: { txid: TXID } } });
  await context.__login();
  const completion = requests.find(request => request.url.endsWith('/complete-payment'));
  assert.ok(completion, 'complete-payment must be called');
  assert.equal(completion.authorization, 'Bearer mock-access-token');
  assert.deepEqual(JSON.parse(completion.body), { paymentId: PAYMENT_ID, txid: TXID });
  assert.ok(requests.every(request => request.authorization !== 'Bearer null'));
});

test('index.html cancels an incomplete Pi payment that has no transaction', async () => {
  const { context, requests, elements } = runIndexScript({ incompletePayment: { identifier: PAYMENT_ID, transaction: null } });
  await context.__login();
  const cancellation = requests.find(request => request.url.endsWith('/cancel-payment'));
  assert.ok(cancellation, 'cancel-payment must be called');
  assert.equal(cancellation.authorization, 'Bearer mock-access-token');
  assert.match(elements.piPaymentStatus.textContent, /No Pi was charged/);
});

test('index.html keeps Pi checkout disabled and on Mainnet', async () => {
  const html = read('index.html');
  assert.match(html, /const PI_PAYMENT_ENABLED = false/);
  assert.match(html, /id="piPaymentButton"[^>]*disabled/);
  assert.match(html, /sandbox: false/);
  const { context, requests, elements } = runIndexScript({ incompletePayment: null });
  await context.__login();
  assert.notEqual(elements.piPaymentButton && elements.piPaymentButton.disabled, false, 'login must not unlock the payment button');
  await context.__pay();
  assert.match(elements.piPaymentStatus.textContent, /disabled/i);
  assert.equal(requests.some(request => /approve-payment|complete-payment/.test(request.url)), false);
});

test('the unlinked Pi payment prototype page is not published', () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gla-pi-'));
  try {
    const published = buildPublic(root, outDir);
    assert.equal(published.includes('index-pi-payment-prepared.html'), false);
    assert.ok(published.includes('index.html'));
    assert.ok(published.includes('video-studio.html'));
    assert.ok(fs.existsSync(path.join(root, 'index-pi-payment-prepared.html')), 'the source file stays in the repository');
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  for (const file of fs.readdirSync(root).filter(name => name.endsWith('.html'))) {
    assert.doesNotMatch(read(file), /index-pi-payment-prepared/, file + ' must not link to the prototype');
  }
});

test('ai-video-config reports availability as booleans only and needs both the gate and configuration', async () => {
  const cases = [
    [{}, false],
    [{ PI_VIDEO_STUDIO_ENABLED: 'true' }, false],
    [{ SUPABASE_URL: 'https://supabase.mock', SUPABASE_SERVICE_ROLE_KEY: 'secret-service', FAL_KEY: 'secret-fal' }, false],
    [{ PI_VIDEO_STUDIO_ENABLED: 'true', SUPABASE_URL: 'https://supabase.mock', SUPABASE_SERVICE_ROLE_KEY: 'secret-service', FAL_KEY: 'secret-fal' }, true]
  ];
  for (const [env, expected] of cases) {
    const result = await withEnv(env, async () => { throw new Error('no network expected'); }, () => videoConfig.handler({ httpMethod: 'GET' }));
    assert.equal(result.statusCode, 200);
    const body = JSON.parse(result.body);
    assert.equal(body.enabled, expected, JSON.stringify(Object.keys(env)));
    assert.doesNotMatch(result.body, /secret-|supabase\.mock/);
    assert.equal(result.headers['Cache-Control'], 'no-store');
  }
  const wrongMethod = await videoConfig.handler({ httpMethod: 'POST' });
  assert.equal(wrongMethod.statusCode, 405);
});

// Runs the AI Video Studio page script with a stubbed DOM, Pi SDK and fetch.
function runVideoPage({ enabled, submitResponses = [] }) {
  const html = read('video-studio.html');
  const source = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]).find(code => code.includes('ai-video-submit'));
  const elements = {};
  const listeners = {};
  const submitted = [];
  const element = id => (elements[id] ||= {
    id, textContent: '', disabled: false, value: '', checked: false, files: [],
    addEventListener(type, fn) { listeners[id + ':' + type] = fn; },
    replaceChildren() {}, append() {}
  });
  element('prompt').value = 'A calm ocean sunrise';
  element('duration').value = '5';
  element('ratio').value = '16:9';
  const responses = [...submitResponses];
  const context = {
    console, JSON, Promise, Error, setInterval: () => 1, clearInterval() {},
    crypto: { randomUUID: (() => { let n = 0; return () => `123e4567-e89b-42d3-a456-42661417400${n++}`; })() },
    localStorage: { getItem: () => null, setItem() {} },
    document: { getElementById: element, createElement: () => element('tmp' + Math.random()) },
    fetch: async (url, options = {}) => {
      if (url.includes('ai-video-config')) return json({ success: true, enabled, message: enabled ? 'open' : 'not open' });
      if (url.includes('ai-video-submit')) {
        submitted.push(JSON.parse(options.body));
        const next = responses.shift() || [202, { success: true, jobId: 'job', status: 'IN_QUEUE' }];
        return json(next[1], next[0]);
      }
      throw new Error('Unexpected request: ' + url);
    }
  };
  context.window = { Pi: { init() {}, authenticate: async () => ({ accessToken: 'mock-token', user: { username: 'mock' } }) } };
  vm.createContext(context);
  vm.runInContext(source, context);
  const flush = () => new Promise(resolve => setImmediate(resolve));
  return { elements, listeners, submitted, flush };
}

test('AI Video Studio keeps Generate disabled after Pi sign-in while the server gate is closed', async () => {
  const page = runVideoPage({ enabled: false });
  await page.flush();
  assert.equal(page.elements.generate.disabled, true);
  assert.match(page.elements.generate.textContent, /not open yet/i);
  await page.listeners['login:click']();
  await page.flush();
  assert.equal(page.elements.generate.disabled, true, 'sign-in must not unlock a closed service');
  await page.listeners['generate:click']();
  assert.equal(page.submitted.length, 0);
});

test('AI Video Studio enables Generate only when open and signed in, and does not reuse a refused job ID', async () => {
  const page = runVideoPage({ enabled: true, submitResponses: [
    [429, { success: false, error: 'Daily credits are used up.' }],
    [502, { success: false, error: 'Temporary failure.' }],
    [202, { success: true, jobId: 'job', status: 'IN_QUEUE' }]
  ] });
  await page.flush();
  assert.equal(page.elements.generate.disabled, true, 'signed out');
  await page.listeners['login:click']();
  await page.flush();
  assert.equal(page.elements.generate.disabled, false);
  assert.equal(page.elements.generate.textContent, 'Generate video');

  await page.listeners['generate:click'](); // 429: definitive refusal, a new ID is used next time
  await page.listeners['generate:click'](); // 502: outcome unclear, the same ID must be retried
  await page.listeners['generate:click']();
  const ids = page.submitted.map(body => body.clientJobId);
  assert.equal(ids.length, 3);
  assert.notEqual(ids[0], ids[1]);
  assert.equal(ids[1], ids[2]);
});
