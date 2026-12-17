const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pi = require('../netlify/functions/_shared/pi-mainnet');
const chat = require('../netlify/functions/chat');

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
  const result = await chat.handler({ httpMethod: 'GET' });
  assert.equal(result.statusCode, 405);
});

test('chat endpoint rejects malformed JSON', async () => {
  const result = await chat.handler({ httpMethod: 'POST', body: '{oops' });
  assert.equal(result.statusCode, 400);
});

test('chat endpoint rejects empty and oversized messages before provider access', async () => {
  const empty = await chat.handler({ httpMethod: 'POST', body: JSON.stringify({ message: '  ' }) });
  assert.equal(empty.statusCode, 400);
  const long = await chat.handler({ httpMethod: 'POST', body: JSON.stringify({ message: 'x'.repeat(12001) }) });
  assert.equal(long.statusCode, 413);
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


test('local environment template exists and keeps Photo Studio disabled by default', () => {
  const root = path.join(__dirname, '..');
  const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.match(envExample, /^PHOTO_STUDIO_ENABLED=false$/m);
  for (const key of ['GEMINI_API_KEY', 'FAL_KEY', 'PI_MAINNET_API_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
    assert.match(envExample, new RegExp('^' + key + '=$', 'm'));
  }
});

test('local AI frontend uses the Express chat route on localhost', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'ai.js'), 'utf8');
  assert.match(source, /isLocalHost\s*\?\s*["']\/api\/chat["']/);
  assert.match(source, /:\s*["']\/\.netlify\/functions\/chat["']/);
});

test('Photo Studio generation and editing are both gated by PHOTO_STUDIO_ENABLED', async () => {
  const photoFunction = require('../netlify/functions/ai-photo-edit');
  const previousEnabled = process.env.PHOTO_STUDIO_ENABLED;
  const previousKey = process.env.FAL_KEY;
  process.env.PHOTO_STUDIO_ENABLED = 'false';
  process.env.FAL_KEY = 'test-only-placeholder';
  try {
    const result = await photoFunction.handler({
      httpMethod: 'POST',
      body: JSON.stringify({ prompt: 'test image' })
    });
    assert.equal(result.statusCode, 503);
    assert.match(JSON.parse(result.body).error, /بند/);
  } finally {
    if (previousEnabled === undefined) delete process.env.PHOTO_STUDIO_ENABLED;
    else process.env.PHOTO_STUDIO_ENABLED = previousEnabled;
    if (previousKey === undefined) delete process.env.FAL_KEY;
    else process.env.FAL_KEY = previousKey;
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
