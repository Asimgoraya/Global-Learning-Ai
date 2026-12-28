'use strict';

// End-to-end regression for the 503 / 401 responses seen in Sandbox telemetry.
// The real handlers run from a copy of netlify/functions whose deploy context was recorded by the
// real build helper, with no feature switch set and the network blocked:
//   - production keeps chat and Photo Studio answering normally (never 503);
//   - real Pi payment endpoints stay off (503) in every context until switched on explicitly;
//   - every other context keeps chat and Photo Studio off (503) before any outside call;
//   - the status endpoints refuse callers without a session (401) in every context.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
const { writeFunctionContext } = require('../scripts/build-public');
const { FLAGS } = require('../netlify/functions/_shared/feature-flags');

const supabaseProjectUrl = (ref) => 'https://' + ref + '.' + ['supabase', 'co'].join('.');
const PROD_URL = supabaseProjectUrl('xqlhdlmavnahmlvpyqop');
const SANDBOX_URL = supabaseProjectUrl('vhlrcepqfpoztcsftead');

// Requests are the same shape as the telemetry probes: no credentials and an empty JSON body.
const EXPECTED = {
  chat: { method: 'POST', production: 401, elsewhere: 503 },
  'ai-photo-edit': { method: 'POST', production: 401, elsewhere: 503 },
  'approve-payment': { method: 'POST', production: 503, elsewhere: 503 }, // needs an explicit PI_MAINNET_ENABLED=true
  'complete-payment': { method: 'POST', production: 503, elsewhere: 503 }, // needs an explicit PI_MAINNET_ENABLED=true
  'cancel-payment': { method: 'POST', production: 503, elsewhere: 503 }, // needs an explicit PI_MAINNET_ENABLED=true
  'ai-video-submit': { method: 'POST', production: 503, elsewhere: 503 }, // not launched anywhere
  'premium-status': { method: 'GET', production: 401, elsewhere: 401 },
  'subscription-status': { method: 'GET', production: 401, elsewhere: 401 }
};

async function call(dir, name, method) {
  if (name === 'chat') {
    const { default: handler } = await import(pathToFileURL(path.join(dir, 'chat.mjs')).href);
    return (await handler(new Request('http://localhost/api/chat', { method, body: '{}' }))).status;
  }
  const { handler } = require(path.join(dir, name + '.js'));
  return (await handler({ httpMethod: method, headers: {}, body: method === 'POST' ? '{}' : null, queryStringParameters: {} })).statusCode;
}

for (const context of ['production', 'deploy-preview', 'branch-deploy', 'dev']) {
  test('unset switches, no credentials: every endpoint answers as intended in ' + context, async () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'gla-context-'));
    const dir = path.join(temp, 'functions');
    const previousEnv = { ...process.env };
    const previousFetch = global.fetch;
    const calls = [];
    try {
      fs.cpSync(path.join(root, 'netlify/functions'), dir, { recursive: true });
      writeFunctionContext(path.join(dir, '_shared', 'deploy-context.generated.json'), { CONTEXT: context });
      for (const variable of Object.values(FLAGS)) delete process.env[variable];
      Object.assign(process.env, {
        SUPABASE_URL: context === 'production' ? PROD_URL : SANDBOX_URL,
        SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_unit-test',
        FAL_KEY: 'fal-test',
        PI_MAINNET_API_KEY: 'pi-test',
        GEMINI_API_KEY: 'gemini-test'
      });
      global.fetch = async (url) => { calls.push(String(url)); throw new Error('network must not be used: ' + url); };

      const actual = {};
      const expected = {};
      for (const [name, rule] of Object.entries(EXPECTED)) {
        actual[name] = await call(dir, name, rule.method);
        expected[name] = context === 'production' ? rule.production : rule.elsewhere;
      }
      assert.deepEqual(actual, expected);
      assert.deepEqual(calls, [], 'no outside call may be made for these requests');
    } finally {
      global.fetch = previousFetch;
      for (const key of Object.keys(process.env)) if (!(key in previousEnv)) delete process.env[key];
      Object.assign(process.env, previousEnv);
      fs.rmSync(temp, { recursive: true, force: true });
    }
  });
}

// The Sandbox branch deploy had a mistyped service key. Supabase answers 401 for that too, so it was
// reported to users as an expired session. A deployment fault must be 503; a bad session stays 401.
test('a rejected server key is reported as 503, a rejected user session as 401, and neither gets access', async () => {
  const env = {
    SUPABASE_URL: SANDBOX_URL,
    SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_unit-test',
    PHOTO_STUDIO_ENABLED: 'true',
    FAL_KEY: 'fal-test'
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  const previousFetch = global.fetch;
  const previousError = console.error;
  const logged = [];
  Object.assign(process.env, env);
  console.error = (...args) => logged.push(args.join(' '));
  const headers = { authorization: 'Bearer user-session-token' };
  const requests = {
    'subscription-status': { httpMethod: 'GET', headers },
    'ai-photo-edit': { httpMethod: 'POST', headers, body: '{"operation":"generate","prompt":"x"}' }
  };
  const cases = [
    { status: 401, code: 'UNAUTHORIZED_INVALID_API_KEY', expected: 503 },
    { status: 401, code: null, expected: 401 },
    { status: 403, code: null, expected: 401 }
  ];
  try {
    for (const [name, event] of Object.entries(requests)) {
      const { handler } = require('../netlify/functions/' + name);
      for (const { status, code, expected } of cases) {
        const calls = [];
        logged.length = 0;
        global.fetch = async (url) => {
          calls.push(String(url));
          return new Response('{"message":"refused"}', { status, headers: code ? { 'sb-error-code': code } : {} });
        };
        assert.equal((await handler(event)).statusCode, expected, name + ' ' + status + ' ' + code);
        assert.deepEqual(calls, [SANDBOX_URL + '/auth/v1/user'], 'nothing may run after a refused check');
        assert.equal(logged.length, code ? 1 : 0);
        assert.doesNotMatch(logged.join(' '), /sb_secret_|user-session-token/);
      }
    }
  } finally {
    global.fetch = previousFetch;
    console.error = previousError;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
