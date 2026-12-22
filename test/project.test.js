const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pi = require('../netlify/functions/_shared/pi-mainnet');
const chat = require('../netlify/functions/chat.mjs');
const callChat = (method, body) => chat.default(new Request('http://localhost/.netlify/functions/chat', { method, body }));

function payment(overrides = {}) {
  return {
    identifier: 'payment-123',
    user_uid: 'pi-user-1',
    direction: 'user_to_app',
    network: 'Pi Network',
    amount: 1,
    metadata: { product: 'global-learning-ai' },
    status: {},
    ...overrides
  };
}

test('Pi request body parser rejects malformed JSON', () => {
  assert.equal(pi.parseBody({ body: '{bad json' }), null);
});

test('Pi request body parser accepts JSON objects', () => {
  assert.deepEqual(pi.parseBody({ body: '{"paymentId":"p1"}' }), { paymentId: 'p1' });
});

test('Pi payment validation accepts the configured product and amount', () => {
  assert.equal(pi.validatePayment(payment(), 'pi-user-1'), null);
});

test('Pi payment validation rejects a different user', () => {
  assert.equal(pi.validatePayment(payment(), 'another-user').statusCode, 403);
});

test('Pi payment validation rejects wrong amount, network, direction, and product', () => {
  for (const changed of [
    { amount: 2 },
    { network: 'Pi Testnet' },
    { direction: 'app_to_user' },
    { metadata: { product: 'other-product' } }
  ]) {
    assert.ok(pi.validatePayment(payment(changed), 'pi-user-1'));
  }
});

test('chat endpoint rejects non-POST methods', async () => {
  const result = await callChat('GET');
  assert.equal(result.status, 405);
});

test('chat endpoint rejects malformed JSON', async () => {
  const result = await callChat('POST', '{oops');
  assert.equal(result.status, 400);
});

test('chat endpoint rejects empty and oversized messages before provider access', async () => {
  const empty = await callChat('POST', JSON.stringify({ message: '  ' }));
  assert.equal(empty.status, 400);
  const long = await callChat('POST', JSON.stringify({ message: 'x'.repeat(12001) }));
  assert.equal(long.status, 413);
});

test('education links resolve with exact case on deployment filesystem', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'education.html'), 'utf8');
  const links = [...html.matchAll(/href="([^"]+\.html)"/gi)].map(match => match[1]);
  for (const link of links) assert.ok(fs.existsSync(path.join(__dirname, '..', link)), `Missing link: ${link}`);
});

test('all local HTML links resolve with exact case', () => {
  const root = path.join(__dirname, '..');
  const htmlFiles = fs.readdirSync(root).filter(name => name.toLowerCase().endsWith('.html'));
  for (const file of htmlFiles) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    const links = [...source.matchAll(/(?:href|src)="([^"]+)"/gi)].map(match => match[1]);
    for (const link of links) {
      if (/^(?:https?:|mailto:|tel:|#|data:|javascript:)/i.test(link)) continue;
      const localPath = link.split(/[?#]/, 1)[0];
      if (!localPath) continue;
      assert.ok(fs.existsSync(path.join(root, localPath)), `${file} has missing local link: ${link}`);
    }
  }
});

test('Pi Mainnet checkout stays disabled until live verification is completed', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /const PI_PAYMENT_ENABLED = false/);
});


test('local environment template exists and does not require a Pi-specific Photo Studio flag', () => {
  const root = path.join(__dirname, '..');
  const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.doesNotMatch(envExample, /^PHOTO_STUDIO_ENABLED=/m);
  for (const key of ['GEMINI_API_KEY', 'FAL_KEY', 'PI_MAINNET_API_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
    assert.match(envExample, new RegExp('^' + key + '=$', 'm'));
  }
});

test('local AI frontend uses the Express chat route on localhost', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ai.js'), 'utf8');
  assert.match(source, /isLocalHost\s*\?\s*["']\/api\/chat["']/);
  assert.match(source, /:\s*["']\/\.netlify\/functions\/chat["']/);
});

test('Photo Studio is independent of Pi and requires a Global Learning AI session', async () => {
  const photoFunction = require('../netlify/functions/ai-photo-edit');
  const previousKey = process.env.FAL_KEY;
  process.env.FAL_KEY = 'test-only-placeholder';
  try {
    const result = await photoFunction.handler({
      httpMethod: 'POST',
      body: JSON.stringify({ operation: 'generate', prompt: 'test image' })
    });
    assert.equal(result.statusCode, 401);
    assert.match(JSON.parse(result.body).error, /Global Learning AI account/i);

    const backend = fs.readFileSync(path.join(__dirname, '..', 'netlify/functions/ai-photo-edit.js'), 'utf8');
    const page = fs.readFileSync(path.join(__dirname, '..', 'photo-studio.html'), 'utf8');
    assert.doesNotMatch(backend, /PHOTO_STUDIO_ENABLED|pi_premium_subscriptions|api\.minepi\.com|pi_uid/);
    assert.doesNotMatch(page, /sdk\.minepi\.com|window\.Pi|Pi Mainnet Login|piPhotoAccessToken/);
    assert.match(backend, /auth\/v1\/user/);
    assert.match(backend, /consume_photo_studio_credit/);
    assert.match(backend, /imageUrl,[\s\S]*?remaining: credit\.remaining,[\s\S]*?plan: credit\.plan_code/);
  } finally {
    if (previousKey === undefined) delete process.env.FAL_KEY;
    else process.env.FAL_KEY = previousKey;
  }
});

test('Photo Studio consumes credits against the verified Supabase user, not a client-supplied ID', async () => {
  const photoFunction = require('../netlify/functions/ai-photo-edit');
  const previous = {
    url: process.env.SUPABASE_URL,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
    fal: process.env.FAL_KEY,
    fetch: global.fetch
  };
  process.env.SUPABASE_URL = 'https://unit-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';
  process.env.FAL_KEY = 'fal-test';
  let rpcPayload;
  global.fetch = async (url, options = {}) => {
    if (String(url).endsWith('/auth/v1/user')) {
      return new Response(JSON.stringify({ id: 'verified-user-id' }), { status: 200 });
    }
    if (String(url).endsWith('/rest/v1/rpc/consume_photo_studio_credit')) {
      rpcPayload = JSON.parse(options.body);
      return new Response(JSON.stringify([{ allowed: true, remaining: 1, plan_code: 'free' }]), { status: 200 });
    }
    if (String(url).startsWith('https://fal.run/')) {
      return new Response(JSON.stringify({ images: [{ url: 'https://images.example/result.png', width: 1024, height: 1024 }] }), { status: 200 });
    }
    throw new Error('Unexpected URL in Photo Studio test: ' + url);
  };
  try {
    const result = await photoFunction.handler({
      httpMethod: 'POST',
      headers: { authorization: 'Bearer valid-user-session' },
      body: JSON.stringify({ operation: 'generate', prompt: 'a test landscape', user_id: 'attacker-chosen-id' })
    });
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).remaining, 1);
    assert.equal(JSON.parse(result.body).plan, 'free');
    assert.deepEqual(rpcPayload, { p_user_id: 'verified-user-id' });
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.service === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = previous.service;
    if (previous.fal === undefined) delete process.env.FAL_KEY; else process.env.FAL_KEY = previous.fal;
  }
});


test('AI Video Studio submit and status endpoints remain closed when the feature flag is off', async () => {
  const submit = require('../netlify/functions/ai-video-submit');
  const status = require('../netlify/functions/ai-video-status');
  const previous = process.env.PI_VIDEO_STUDIO_ENABLED;
  delete process.env.PI_VIDEO_STUDIO_ENABLED;
  try {
    const submitted = await submit.handler({ httpMethod: 'POST', body: '{}' });
    const checked = await status.handler({ httpMethod: 'GET', queryStringParameters: {} });
    assert.equal(submitted.statusCode, 503);
    assert.equal(checked.statusCode, 503);
  } finally {
    if (previous === undefined) delete process.env.PI_VIDEO_STUDIO_ENABLED;
    else process.env.PI_VIDEO_STUDIO_ENABLED = previous;
  }
});

test('AI Video credit SECURITY DEFINER functions use an empty search_path and qualified tables', () => {
  const migration = fs.readFileSync(
    path.join(__dirname, '..', 'supabase/migrations/202612170001_ai_video_credit_search_path_hardening.sql'),
    'utf8'
  );
  assert.equal((migration.match(/set search_path = ''/g) || []).length, 2);
  assert.match(migration, /public\.ai_video_credit_reservations%rowtype/);
  assert.match(migration, /public\.ai_video_credit_daily_usage/);
  assert.match(migration, /public\.ai_video_credit_global_usage/);
  assert.match(migration, /revoke all on function public\.reserve_ai_video_credits/);
  assert.match(migration, /grant execute on function public\.finalize_ai_video_credits[^\n]*to service_role/);
});


test('AI Video submission records ambiguous credit/provider outcomes instead of inviting duplicate submissions', () => {
  const submit = fs.readFileSync(path.join(__dirname, '..', 'netlify/functions/ai-video-submit.js'), 'utf8');
  const status = fs.readFileSync(path.join(__dirname, '..', 'netlify/functions/ai-video-status.js'), 'utf8');
  const migration = fs.readFileSync(
    path.join(__dirname, '..', 'supabase/migrations/202612170002_ai_video_submission_unknown_state.sql'),
    'utf8'
  );
  assert.match(submit, /status:"SUBMISSION_UNKNOWN"/);
  assert.match(submit, /FAL_SUBMISSION_OUTCOME_UNKNOWN/);
  assert.match(submit, /CREDIT_RESERVATION_OUTCOME_UNKNOWN/);
  assert.match(submit, /Do not retry this job/);
  assert.match(status, /job\.status==="SUBMISSION_UNKNOWN"/);
  assert.match(status, /support reconciliation/);
  assert.match(migration, /'SUBMISSION_UNKNOWN'/);
});

test('chat function uses modern syntax so AI Gateway credentials are injected', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'netlify/functions/chat.mjs'), 'utf8');
  assert.match(source, /export default async function handler\(req\)/);
  assert.doesNotMatch(source, /exports\.handler/);
  assert.match(source, /GOOGLE_GEMINI_BASE_URL/);
  assert.equal(fs.existsSync(path.join(__dirname, '..', 'netlify/functions/chat.js')), false);
});

async function withMockedGemini(candidate, run) {
  const previousFetch = globalThis.fetch;
  const previousKey = process.env.GEMINI_API_KEY;
  const requests = [];
  process.env.GEMINI_API_KEY = 'test-only-placeholder';
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ candidates: [candidate] }), { status: 200 });
  };
  try {
    return await run(requests);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
}

test('chat endpoint allows long answers so Urdu scripts are not cut off mid-sentence', async () => {
  await withMockedGemini({ content: { parts: [{ text: 'مکمل جواب' }] }, finishReason: 'STOP' }, async requests => {
    const result = await callChat('POST', JSON.stringify({ message: 'Write a long Urdu script' }));
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(data.reply, 'مکمل جواب');
    assert.equal(data.truncated, false);
    assert.equal(requests.length, 1);
    assert.ok(requests[0].body.generationConfig.maxOutputTokens >= 4096);
  });
});

test('chat endpoint flags answers that still hit the length limit', async () => {
  await withMockedGemini({ content: { parts: [{ text: 'partial' }] }, finishReason: 'MAX_TOKENS' }, async () => {
    const result = await callChat('POST', JSON.stringify({ message: 'Very long request' }));
    assert.equal(result.status, 200);
    assert.equal((await result.json()).truncated, true);
  });
});

test('AI page shows a bilingual notice when an answer is truncated', () => {
  const root = path.join(__dirname, '..');
  const source = fs.readFileSync(path.join(root, 'ai.js'), 'utf8');
  assert.match(source, /data\.truncated === true/);
  assert.match(source, /maximum length/);
  assert.match(source, /continue/);
  assert.doesNotMatch(source, /innerHTML\s*\+?=\s*TRUNCATED_NOTE/);
});

test('AI page keeps all content before the footer and loads the current ai.js', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'ai.html'), 'utf8');
  const afterFooter = page.slice(page.indexOf('</footer>'));
  assert.doesNotMatch(afterFooter, /class="card"/);
  assert.match(afterFooter, /<script src="ai\.js\?v=20261220-long-answers" defer><\/script>/);
});
