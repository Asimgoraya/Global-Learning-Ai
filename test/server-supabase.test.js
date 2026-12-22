'use strict';

// Server-side Supabase (service-role) isolation: functions refuse the production Supabase project
// unless the build recorded the "production" deploy context, and never contact it otherwise.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const sharedDir = path.join(root, 'netlify/functions/_shared');
const { resolveServerSupabase, PRODUCTION_PROJECT_REF } = require('../netlify/functions/_shared/server-supabase');
const paddle = require('../netlify/functions/_shared/paddle');
const { build } = require('../scripts/build-public');

const PROD_URL = 'https://' + PRODUCTION_PROJECT_REF + '.supabase.co';
// Built from the public project ref: Netlify's secret scan fails a build when a file contains the full
// SUPABASE_URL value of the deploy context, so complete project URLs are never written as literals.
const SANDBOX_URL = 'https://' + 'vhlrcepqfpoztcsftead' + '.supabase.co';
const SERVICE = 'sb_secret_unit-test-service-key';
const jwt = (payload) => ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'signature'].join('.');
const NON_PRODUCTION = [null, undefined, 'dev', 'deploy-preview', 'branch-deploy', 'staging', 'PRODUCTION'];

async function withEnv(values, fn) {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
}

// Blocks every network call; Pi /me answers so handlers reach their database step.
async function withBlockedNetwork(fn) {
  const original = global.fetch;
  const calls = [];
  global.fetch = async (url) => {
    const href = String(url);
    calls.push(href);
    if (href.startsWith('https://api.minepi.com/v2/me')) {
      return new Response(JSON.stringify({ uid: 'pi-user-1', username: 'tester' }), { status: 200 });
    }
    throw new Error('network blocked in test: ' + href);
  };
  try {
    await fn(calls);
  } finally {
    global.fetch = original;
  }
}

test('the production Supabase project is refused in every non-production or unknown deploy context', () => {
  const env = { SUPABASE_URL: PROD_URL, SUPABASE_SERVICE_ROLE_KEY: SERVICE };
  for (const context of NON_PRODUCTION) {
    for (const url of [PROD_URL, PROD_URL + '/', PROD_URL.toUpperCase().replace('HTTPS', 'https')]) {
      const result = resolveServerSupabase({ ...env, SUPABASE_URL: url }, context);
      assert.equal(result.ok, false, String(context) + ' ' + url);
      assert.equal(result.reason, 'production-project-blocked-outside-production');
      assert.equal(result.serviceKey, undefined, 'the key is never returned when refused');
    }
  }
  const production = resolveServerSupabase(env, 'production');
  assert.equal(production.ok, true);
  assert.equal(production.url, PROD_URL);
});

test('a Sandbox project works in previews, branch deploys and production', () => {
  for (const context of ['deploy-preview', 'branch-deploy', 'dev', 'production', null]) {
    const result = resolveServerSupabase({ SUPABASE_URL: SANDBOX_URL + '/', SUPABASE_SERVICE_ROLE_KEY: SERVICE }, context);
    assert.equal(result.ok, true, String(context));
    assert.equal(result.url, SANDBOX_URL);
  }
});

test('malformed URLs and non-service keys fail closed', () => {
  const ctx = 'branch-deploy';
  const cases = [
    [{ SUPABASE_SERVICE_ROLE_KEY: SERVICE }, 'missing-supabase-url'],
    [{ SUPABASE_URL: 'http://vhlrcepqfpoztcsftead.supabase.co', SUPABASE_SERVICE_ROLE_KEY: SERVICE }, 'invalid-supabase-url'],
    [{ SUPABASE_URL: SANDBOX_URL + '/rest/v1', SUPABASE_SERVICE_ROLE_KEY: SERVICE }, 'invalid-supabase-url'],
    [{ SUPABASE_URL: 'https://user:pw@vhlrcepqfpoztcsftead.supabase.co', SUPABASE_SERVICE_ROLE_KEY: SERVICE }, 'invalid-supabase-url'],
    [{ SUPABASE_URL: SANDBOX_URL }, 'missing-service-role-key'],
    [{ SUPABASE_URL: SANDBOX_URL, SUPABASE_SERVICE_ROLE_KEY: 'sb_publishable_abcdefghijkl' }, 'publishable-key-is-not-a-service-key'],
    [{ SUPABASE_URL: SANDBOX_URL, SUPABASE_SERVICE_ROLE_KEY: jwt({ role: 'anon', ref: 'vhlrcepqfpoztcsftead' }) }, 'jwt-is-not-a-service-role-key'],
    [{ SUPABASE_URL: SANDBOX_URL, SUPABASE_SERVICE_ROLE_KEY: jwt({ role: 'service_role', ref: PRODUCTION_PROJECT_REF }) }, 'service-key-does-not-match-project']
  ];
  for (const [env, reason] of cases) assert.equal(resolveServerSupabase(env, ctx).reason, reason, reason);
  assert.equal(resolveServerSupabase({ SUPABASE_URL: SANDBOX_URL, SUPABASE_SERVICE_ROLE_KEY: jwt({ role: 'service_role', ref: 'vhlrcepqfpoztcsftead' }) }, ctx).ok, true);
});

test('the build records only the deploy context name, and functions read it back', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gla-server-supabase-'));
  try {
    // A private copy of the module, so the recorded context file lives next to it in /tmp.
    fs.copyFileSync(path.join(sharedDir, 'server-supabase.js'), path.join(dir, 'server-supabase.js'));
    const load = () => {
      delete require.cache[require.resolve(path.join(dir, 'server-supabase.js'))];
      delete require.cache[path.join(dir, 'deploy-context.generated.json')];
      return require(path.join(dir, 'server-supabase.js'));
    };
    assert.equal(load().readRecordedDeployContext(), null, 'no recorded context means unknown');

    const out = path.join(dir, 'dist');
    const file = path.join(dir, 'deploy-context.generated.json');
    for (const [context, expected] of [['production', 'production'], ['deploy-preview', 'deploy-preview'], ['branch-deploy', 'branch-deploy'], ['', 'dev'], ['weird', 'dev']]) {
      const env = { CONTEXT: context, SUPABASE_URL: PROD_URL, SUPABASE_SERVICE_ROLE_KEY: SERVICE, SUPABASE_PUBLISHABLE_KEY: '' };
      const result = build({ argv: ['--out', out, '--function-context', file], env, log: () => {} });
      assert.equal(result.functionContext, expected);
      const written = fs.readFileSync(file, 'utf8');
      assert.deepEqual(JSON.parse(written), { context: expected });
      assert.doesNotMatch(written, /supabase|sb_secret|http/i, 'no URLs or keys are recorded');
      const mod = load();
      assert.equal(mod.readRecordedDeployContext(), expected);
      assert.equal(mod.resolveServerSupabase({ SUPABASE_URL: PROD_URL, SUPABASE_SERVICE_ROLE_KEY: SERVICE }).ok, expected === 'production');
    }

    fs.writeFileSync(file, '{"context":"production"');
    assert.equal(load().readRecordedDeployContext(), null, 'a malformed file is unknown, not production');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.ok(fs.readFileSync(path.join(root, '.gitignore'), 'utf8').includes('netlify/functions/_shared/deploy-context.generated.json'));
});

test('no function reads SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY directly', () => {
  const dir = path.join(root, 'netlify/functions');
  const files = [
    ...fs.readdirSync(dir).filter((f) => /\.(?:m?js)$/.test(f)).map((f) => path.join(dir, f)),
    ...fs.readdirSync(sharedDir).filter((f) => f.endsWith('.js') && f !== 'server-supabase.js').map((f) => path.join(sharedDir, f))
  ];
  for (const file of files) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /env\.SUPABASE_(?:URL|SERVICE_ROLE_KEY)|env\[\s*['"]SUPABASE_/, path.relative(root, file));
  }
});

test('outside production, service-role functions return 503 and never contact the production project', async () => {
  // The repository has no recorded context (or a local "dev" one), so this run counts as non-production.
  const env = {
    SUPABASE_URL: PROD_URL,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE,
    FAL_KEY: 'fal-unit-test',
    PHOTO_STUDIO_ENABLED: 'true',
    PI_VIDEO_STUDIO_ENABLED: 'true',
    PI_MAINNET_ENABLED: undefined,
    PADDLE_BILLING_ENABLED: undefined
  };
  await withEnv(env, () => withBlockedNetwork(async (calls) => {
    assert.equal(paddle.loadSupabaseConfig(process.env), null);
    assert.ok(paddle.loadSupabaseConfig(process.env, 'production'), 'production context still gets its project');

    const auth = { authorization: 'Bearer user-token' };
    const handlers = [
      ['premium-status', { httpMethod: 'GET', headers: auth }],
      ['subscription-status', { httpMethod: 'GET', headers: auth }],
      ['ai-photo-edit', { httpMethod: 'POST', headers: auth, body: JSON.stringify({ tool: 'upscale', image: 'data:image/png;base64,AAAA' }) }],
      ['ai-video-submit', { httpMethod: 'POST', headers: auth, body: '{}' }],
      ['ai-video-status', { httpMethod: 'GET', headers: auth, queryStringParameters: {} }]
    ];
    for (const [name, event] of handlers) {
      const response = await require('../netlify/functions/' + name).handler(event);
      assert.equal(response.statusCode, 503, name + ' -> ' + response.body);
      assert.doesNotMatch(response.body, /sb_secret|unit-test-service/, name + ' never echoes the key');
    }

    const pi = require('../netlify/functions/_shared/pi-mainnet');
    const granted = await pi.grantPremium({
      identifier: 'pay-1', amount: 1, network: 'Pi Network', metadata: { product: 'global-learning-ai' },
      status: { developer_completed: true, transaction_verified: true },
      transaction: { verified: true, txid: 'tx-1' }
    }, 'pi-user-1');
    assert.equal(granted.error && granted.error.statusCode, 503);

    assert.deepEqual(calls.filter((url) => url.includes(PRODUCTION_PROJECT_REF)), [], 'production Supabase was never contacted');
    assert.deepEqual(calls.filter((url) => !url.startsWith('https://api.minepi.com/')), [], 'no other network call was made');
  }));
});
