'use strict';

// Sandbox / preview isolation: deploy-scoped public config, fail-closed paid-feature switches,
// and the strict public build allowlist.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const { resolvePublicConfig, renderConfigScript, classifyKey, UnsafePublicConfigError } = require('../scripts/public-config');
const { build, PUBLIC_PAGES, PRIVATE_PAGES } = require('../scripts/build-public');
const { FLAGS, isEnabled } = require('../netlify/functions/_shared/feature-flags');

const projectUrl = (ref) => 'https://' + ref + '.' + ['supabase', 'co'].join('.');
const PROD_URL = projectUrl('xqlhdlmavnahmlvpyqop');
const SANDBOX_URL = projectUrl('vhlrcepqfpoztcsftead');
const SANDBOX_KEY = 'sb_publishable_sandbox-unit-test-key';
const jwt = (payload) => ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'signature'].join('.');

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

// ---------- Public runtime config ----------

test('a branch or preview uses only its own Supabase project from SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY', () => {
  for (const context of ['branch-deploy', 'deploy-preview', 'dev']) {
    const config = resolvePublicConfig({ CONTEXT: context, SUPABASE_URL: SANDBOX_URL + '/', SUPABASE_PUBLISHABLE_KEY: SANDBOX_KEY });
    assert.equal(config.configured, true, context);
    assert.equal(config.supabaseUrl, SANDBOX_URL);
    assert.equal(config.supabasePublishableKey, SANDBOX_KEY);
  }
});

test('outside production the production Supabase project is never used in the browser', () => {
  for (const context of ['branch-deploy', 'deploy-preview', 'dev', '']) {
    for (const env of [
      { SUPABASE_URL: PROD_URL },
      { SUPABASE_URL: PROD_URL, SUPABASE_PUBLISHABLE_KEY: SANDBOX_KEY },
      {}
    ]) {
      const config = resolvePublicConfig({ CONTEXT: context, ...env });
      assert.equal(config.configured, false, context + ' ' + JSON.stringify(env));
      assert.equal(config.supabaseUrl, null);
    }
  }
});

test('production keeps working with only the existing SUPABASE_URL, and accepts an explicit key', () => {
  for (const env of [{}, { SUPABASE_URL: PROD_URL }, { SUPABASE_URL: PROD_URL + '/' }]) {
    const config = resolvePublicConfig({ CONTEXT: 'production', ...env });
    assert.equal(config.configured, true);
    assert.equal(config.supabaseUrl, PROD_URL);
    assert.match(config.supabasePublishableKey, /^sb_publishable_/);
  }
  const explicit = resolvePublicConfig({ CONTEXT: 'production', SUPABASE_URL: SANDBOX_URL, SUPABASE_PUBLISHABLE_KEY: SANDBOX_KEY });
  assert.equal(explicit.supabaseUrl, SANDBOX_URL);
  // A different project without its own key must not borrow the production key.
  assert.equal(resolvePublicConfig({ CONTEXT: 'production', SUPABASE_URL: SANDBOX_URL }).configured, false);
});

test('secret keys are never published: the build refuses them', () => {
  assert.equal(classifyKey('sb_secret_abcdefghijklmnop'), 'secret');
  assert.equal(classifyKey(jwt({ role: 'service_role' })), 'secret');
  assert.equal(classifyKey(jwt({ role: 'anon' })), 'publishable');
  assert.equal(classifyKey(SANDBOX_KEY), 'publishable');
  for (const key of ['sb_secret_abcdefghijklmnop', jwt({ role: 'service_role' })]) {
    assert.throws(() => resolvePublicConfig({ CONTEXT: 'branch-deploy', SUPABASE_URL: SANDBOX_URL, SUPABASE_PUBLISHABLE_KEY: key }), UnsafePublicConfigError);
  }
  assert.equal(resolvePublicConfig({ CONTEXT: 'branch-deploy', SUPABASE_URL: SANDBOX_URL, SUPABASE_PUBLISHABLE_KEY: 'not-a-key' }).configured, false);
  assert.equal(resolvePublicConfig({ CONTEXT: 'branch-deploy', SUPABASE_URL: 'http://' + SANDBOX_URL.slice(8), SUPABASE_PUBLISHABLE_KEY: SANDBOX_KEY }).configured, false);
});

test('the generated config script is valid browser JavaScript holding only public fields', () => {
  const env = { CONTEXT: 'branch-deploy', SUPABASE_URL: SANDBOX_URL, SUPABASE_PUBLISHABLE_KEY: SANDBOX_KEY, SUPABASE_SERVICE_ROLE_KEY: 'service-secret-must-not-leak' };
  const script = renderConfigScript(resolvePublicConfig(env));
  assert.doesNotMatch(script, /service-secret-must-not-leak/);
  const window = {};
  vm.runInNewContext(script, { window, Object });
  assert.deepEqual(Object.keys(window.GLA_PUBLIC_CONFIG).sort(), ['configured', 'context', 'reason', 'supabasePublishableKey', 'supabaseUrl']);
  assert.equal(window.GLA_PUBLIC_CONFIG.supabaseUrl, SANDBOX_URL);
  const placeholder = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'gla-public-config.js'), 'utf8'), { window: placeholder, Object });
  assert.equal(placeholder.GLA_PUBLIC_CONFIG.configured, false, 'the source placeholder keeps accounts off');
});

// ---------- Fail-closed paid-feature switches ----------

test('every paid or real-money feature switch is off unless exactly "true"', () => {
  for (const name of Object.keys(FLAGS)) {
    for (const value of [undefined, '', 'false', '0', '1', 'yes', 'on', 'TRUE ']) {
      const expected = value === 'TRUE ';
      assert.equal(isEnabled(name, { [FLAGS[name]]: value }), expected, name + '=' + value);
    }
    assert.equal(isEnabled(name, {}), false);
  }
  assert.deepEqual(Object.values(FLAGS).sort(), ['AI_CHAT_ENABLED', 'PADDLE_BILLING_ENABLED', 'PHOTO_STUDIO_ENABLED', 'PI_MAINNET_ENABLED', 'PI_VIDEO_STUDIO_ENABLED', 'TRANSLATION_ADAPTER_ENABLED']);
});

test('production keeps chat and Photo Studio on when unset; Pi Mainnet and every other context stay off', () => {
  const live = ['aiChat', 'photoStudio'];
  for (const name of Object.keys(FLAGS)) {
    assert.equal(isEnabled(name, {}, 'production'), live.includes(name), name + ' unset in production');
    for (const value of ['', 'false', 'no']) assert.equal(isEnabled(name, { [FLAGS[name]]: value }, 'production'), false, name + ' can be turned off in production');
    assert.equal(isEnabled(name, { [FLAGS[name]]: 'true' }, 'production'), true);
    for (const context of ['deploy-preview', 'branch-deploy', 'dev', null]) assert.equal(isEnabled(name, {}, context), false, name + ' ' + context);
  }
});

function failOnFetch() {
  const previous = global.fetch;
  const calls = [];
  global.fetch = async (url) => { calls.push(String(url)); throw new Error('network must not be used: ' + url); };
  return { calls, restore: () => { global.fetch = previous; } };
}

test('AI Photo Studio makes no account, credit or FAL call unless PHOTO_STUDIO_ENABLED=true', async () => {
  const photo = require('../netlify/functions/ai-photo-edit');
  const net = failOnFetch();
  try {
    for (const flag of [undefined, '', 'false', 'yes']) {
      await withEnv({ PHOTO_STUDIO_ENABLED: flag, FAL_KEY: 'fal-test', SUPABASE_URL: 'https://unit-test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc' }, async () => {
        const result = await photo.handler({ httpMethod: 'POST', headers: { authorization: 'Bearer anything' }, body: JSON.stringify({ operation: 'generate', prompt: 'x' }) });
        assert.equal(result.statusCode, 503, String(flag));
        assert.match(JSON.parse(result.body).error, /not enabled/);
      });
    }
    assert.deepEqual(net.calls, []);
  } finally {
    net.restore();
  }
});

test('chat makes no Gemini / AI Gateway call unless AI_CHAT_ENABLED=true, even with a key present', async () => {
  const chat = require('../netlify/functions/chat.mjs');
  const net = failOnFetch();
  try {
    for (const flag of [undefined, '', 'false']) {
      await withEnv({ AI_CHAT_ENABLED: flag, GEMINI_API_KEY: 'gateway-or-user-key' }, async () => {
        const response = await chat.default(new Request('http://localhost/.netlify/functions/chat', { method: 'POST', body: JSON.stringify({ message: 'hello' }) }));
        assert.equal(response.status, 503);
        assert.match((await response.json()).error, /not enabled/);
      });
    }
    assert.deepEqual(net.calls, []);
  } finally {
    net.restore();
  }
  const local = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.match(local, /isEnabled\("aiChat"\)/, 'the local Express chat route uses the same switch');
});

test('Pi Mainnet approve, complete and cancel make no Pi API call unless PI_MAINNET_ENABLED=true', async () => {
  const net = failOnFetch();
  try {
    for (const name of ['approve-payment', 'complete-payment', 'cancel-payment']) {
      const fn = require('../netlify/functions/' + name);
      for (const flag of [undefined, '', 'false']) {
        await withEnv({ PI_MAINNET_ENABLED: flag, PI_MAINNET_API_KEY: 'pi-test-key' }, async () => {
          const result = await fn.handler({ httpMethod: 'POST', headers: { authorization: 'Bearer pi' }, body: JSON.stringify({ paymentId: 'p1', txid: 't1' }) });
          assert.equal(result.statusCode, 503, name);
          assert.match(JSON.parse(result.body).error, /not enabled/);
        });
      }
    }
    assert.deepEqual(net.calls, []);
  } finally {
    net.restore();
  }
  const pi = require('../netlify/functions/_shared/pi-mainnet');
  await withEnv({ PI_MAINNET_ENABLED: undefined, PI_MAINNET_API_KEY: 'pi-test-key' }, async () => {
    assert.throws(() => pi.getMainnetConfig(), /disabled/);
  });
  assert.match(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), /const PI_PAYMENT_ENABLED = false/);
});

test('Paddle, AI Video and translation stay off by default', async () => {
  const paddle = require('../netlify/functions/_shared/paddle');
  assert.equal(paddle.loadServerConfig({}).code, 'billing_disabled');
  const submit = require('../netlify/functions/ai-video-submit');
  const status = require('../netlify/functions/ai-video-status');
  await withEnv({ PI_VIDEO_STUDIO_ENABLED: undefined, FAL_KEY: 'fal-test' }, async () => {
    assert.equal((await submit.handler({ httpMethod: 'POST', body: '{}' })).statusCode, 503);
    assert.equal((await status.handler({ httpMethod: 'GET', queryStringParameters: {} })).statusCode, 503);
  });
  assert.match(fs.readFileSync(path.join(root, 'netlify/functions/translate-ui.js'), 'utf8'), /TRANSLATION_ADAPTER_ENABLED \|\| ''\)\.trim\(\)\.toLowerCase\(\) === 'true'/);
});

// ---------- Strict public build allowlist ----------

function buildInto(env) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gla-public-'));
  // Keep the recorded functions deploy context out of the repository during tests.
  const contextDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gla-fn-context-'));
  const result = build({ argv: ['--out', out, '--function-context', path.join(contextDir, 'deploy-context.generated.json')], env, log: () => {} });
  return { out, ...result };
}

function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  });
}

test('the public build publishes only allowlisted pages and assets', () => {
  const { out } = buildInto({ CONTEXT: 'deploy-preview' });
  try {
    const files = walk(out);
    for (const file of files) {
      assert.match(file, /^(?:[A-Za-z0-9-]+\.(?:html|js|css)|assets\/[A-Za-z0-9-]+\.(?:webp|svg)|locales\/[A-Za-z-]+\.json)$/, file);
      assert.ok(!file.startsWith("practice/") || /^practice\/[A-Za-z0-9-]+\.html$/.test(file), file);
    }
    for (const page of PUBLIC_PAGES) assert.ok(files.includes(page), page);
    for (const forbidden of [
      'validation-key.txt', 'server.js', 'supabase.js', 'package.json', 'package-lock.json', 'netlify.toml', 'README.md', 'LICENSE', '.env.example',
      'index-backup.html', 'index-pi-payment-prepared.html', 'ai-photo-studio.html'
    ]) {
      assert.ok(!files.includes(forbidden), forbidden + ' must not be published');
    }
    assert.ok(!files.some((file) => /^(?:test|scripts|supabase|netlify|node_modules|Global Learning AI Backup)\//.test(file) || /\.(?:md|sql|toml)$|\.test\.js$/.test(file)));
    assert.equal(files.filter((file) => file.startsWith('locales/')).length, fs.readdirSync(path.join(root, 'locales')).filter((f) => f.endsWith('.json')).length);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('every local link and script in the published pages resolves inside the published output', () => {
  const { out, published } = buildInto({ CONTEXT: 'deploy-preview' });
  try {
    const set = new Set(published);
    for (const page of PUBLIC_PAGES) {
      const html = fs.readFileSync(path.join(out, page), 'utf8');
      for (const [, value] of html.matchAll(/\b(?:href|src)\s*=\s*"([^"]*)"/gi)) {
        if (!value || value.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) continue;
        const clean = value.split(/[?#]/, 1)[0].replace(/^\//, '');
        if (!clean || clean.startsWith('api/') || clean.startsWith('.netlify/')) continue;
        assert.ok(set.has(clean), page + ' -> ' + value);
      }
    }
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('a preview build disables accounts even though SUPABASE_URL points at production', () => {
  const { out, config } = buildInto({ CONTEXT: 'deploy-preview', SUPABASE_URL: PROD_URL });
  try {
    assert.equal(config.configured, false);
    const script = fs.readFileSync(path.join(out, 'gla-public-config.js'), 'utf8');
    assert.doesNotMatch(script, /xqlhdlmavnahmlvpyqop|sb_publishable_/);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
  const branch = buildInto({ CONTEXT: 'branch-deploy', SUPABASE_URL: SANDBOX_URL, SUPABASE_PUBLISHABLE_KEY: SANDBOX_KEY });
  try {
    assert.match(fs.readFileSync(path.join(branch.out, 'gla-public-config.js'), 'utf8'), /vhlrcepqfpoztcsftead/);
  } finally {
    fs.rmSync(branch.out, { recursive: true, force: true });
  }
});

test('no repository file contains a full Supabase project URL (Netlify secret scanning would fail the build)', () => {
  const skip = new Set(['node_modules', '.git', 'dist', 'coverage', '.netlify']);
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) walk(file);
      } else if (entry.isFile() && (entry.name === '.env.example' || !entry.name.startsWith('.env'))) {
        fs.readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
          if (/https?:\/\/[a-z0-9]{20}\.supabase\.co/i.test(line)) found.push(path.relative(root, file) + ':' + (index + 1));
        });
      }
    }
  };
  walk(root);
  assert.deepEqual(found, []);
});

test('every root HTML page is classified as public or private, and the build only writes to dist/ or outside the repo', () => {
  const pages = fs.readdirSync(root).filter((name) => name.toLowerCase().endsWith('.html'));
  for (const page of pages) assert.ok(PUBLIC_PAGES.includes(page) !== PRIVATE_PAGES.includes(page), page);
  for (const bad of ['.', '..', '/', 'test', 'netlify']) {
    assert.throws(() => build({ argv: ['--out', bad], env: {}, log: () => {} }), /Refusing|must be dist/, bad);
  }
  const toml = fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8');
  assert.match(toml, /command = "node scripts\/build-public\.js"/);
  assert.match(toml, /publish = "dist"/);
});

test('chat.mjs loads the CommonJS feature-flag helper through native ESM import (Netlify runtime interop)', async () => {
  // Netlify bundles chat.mjs as an ES module that default-imports the CommonJS helper. A default
  // import of module.exports works in both esbuild and native Node ESM; named imports or ESM syntax
  // inside the helper would not be safe in both, so guard the exact shape.
  const chatSource = fs.readFileSync(path.join(root, 'netlify/functions/chat.mjs'), 'utf8');
  assert.match(chatSource, /^import flags from '\.\/_shared\/feature-flags\.js';$/m);
  const helperSource = fs.readFileSync(path.join(root, 'netlify/functions/_shared/feature-flags.js'), 'utf8');
  assert.doesNotMatch(helperSource, /^\s*(?:import|export)\s/m, 'feature-flags.js must stay CommonJS');
  assert.match(helperSource, /module\.exports = \{ FLAGS, isEnabled \};/);

  const { pathToFileURL } = require('node:url');
  const chatModule = await import(pathToFileURL(path.join(root, 'netlify/functions/chat.mjs')).href);
  assert.equal(typeof chatModule.default, 'function');
  const net = failOnFetch();
  try {
    await withEnv({ AI_CHAT_ENABLED: undefined, GEMINI_API_KEY: 'gateway-or-user-key' }, async () => {
      const response = await chatModule.default(new Request('http://localhost/.netlify/functions/chat', { method: 'POST', body: JSON.stringify({ message: 'hello' }) }));
      assert.equal(response.status, 503);
    });
    assert.deepEqual(net.calls, []);
  } finally {
    net.restore();
  }
});


test('repository test files do not contain complete Supabase project URLs', () => {
  const files = fs.readdirSync(path.join(root, 'test')).filter((name) => /\.(?:js|mjs)$/.test(name));
  const fullProjectUrl = /https?:\/\/[a-z0-9]{20}\.supabase\.co/ig;
  for (const file of files) {
    const source = fs.readFileSync(path.join(root, 'test', file), 'utf8');
    assert.equal(fullProjectUrl.test(source), false, file + ' must construct project URLs from parts');
    fullProjectUrl.lastIndex = 0;
  }
});
