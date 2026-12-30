'use strict';

// Single student account / single Supabase session across the platform.
// Covers: shared session persistence across page navigation and reloads, same-user
// identity across server modules, protected endpoint auth, and Pi flows staying separate.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const AUTH_CLIENT = read('auth-client.js');
const AUTH_PAGE = read('auth.js');
// The browser client reads its Supabase project from window.GLA_PUBLIC_CONFIG (gla-public-config.js).
const testSupabaseUrl = (ref) => 'https://' + ref + '.' + ['supabase', 'co'].join('.');
const TEST_CONFIG = Object.freeze({ configured: true, context: 'test', supabaseUrl: testSupabaseUrl('sandboxtestprojectref0'), supabasePublishableKey: 'sb_publishable_unit-test-key' });
const STORAGE_KEY = 'sb-sandboxtestprojectref0-auth-token';
const flush = () => new Promise((resolve) => setImmediate(resolve));

// ---------- Browser harness: fake supabase-js backed by a shared localStorage ----------

function makeBrowser(...args) {
  const publicConfig = args.length ? args[0] : TEST_CONFIG;
  const storage = new Map();
  const stats = { createClient: 0, clientOptions: [], signUps: [], upserts: [] };
  const faults = { getUser: null, signOut: null };
  const accounts = new Map([['student@example.com', { password: 'correct-horse', id: '11111111-2222-4333-8444-555555555555' }]]);

  function fakeSupabase() {
    return {
      createClient(url, key, options) {
        stats.createClient += 1;
        stats.clientOptions.push({ url, options });
        const load = () => (storage.has(STORAGE_KEY) ? JSON.parse(storage.get(STORAGE_KEY)) : null);
        const save = (session) => (session ? storage.set(STORAGE_KEY, JSON.stringify(session)) : storage.delete(STORAGE_KEY));
        return {
          auth: {
            async getSession() { return { data: { session: load() }, error: null }; },
            async getUser() {
              const session = load();
              if (session && faults.getUser) return { data: { user: null }, error: faults.getUser };
              return session ? { data: { user: session.user }, error: null } : { data: { user: null }, error: new Error('no session') };
            },
            async signInWithPassword({ email, password }) {
              const account = accounts.get(email);
              if (!account || account.password !== password) return { data: {}, error: new Error('Invalid login credentials') };
              const session = { access_token: 'token-for-' + account.id, user: { id: account.id, email, user_metadata: {} } };
              save(session);
              return { data: { session }, error: null };
            },
            async signUp(request) { stats.signUps.push(request); return { data: { session: null, user: null }, error: null }; },
            async signOut() {
              if (faults.signOut) return { error: faults.signOut };
              save(null);
              return { error: null };
            }
          },
          from() {
            const chain = {
              select: () => chain, eq: () => chain,
              maybeSingle: async () => ({ data: { id: 'x', full_name: 'Student', created_at: null }, error: null }),
              insert: async () => ({ error: null }), upsert: async (row) => { stats.upserts.push(row); return { error: null }; }
            };
            return chain;
          }
        };
      }
    };
  }

  // Loads a page: fresh window/document (like a navigation or reload) sharing the same storage.
  function open(url, elementIds = [], links = []) {
    const parsed = new URL(url, 'https://site.example/');
    const navigations = [];
    const elements = {};
    const element = (id) => (elements[id] = elements[id] || {
      id, value: '', textContent: '', hidden: true, className: '', disabled: false, handlers: {},
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(type, fn) { this.handlers[type] = fn; },
      querySelector() { return element(id + ':button'); },
      reset() {}
    });
    elementIds.forEach(element);
    const anchors = links.map((href) => ({ href, getAttribute() { return this.href; }, setAttribute(_, v) { this.href = v; } }));
    const window = {
      GLA_PUBLIC_CONFIG: publicConfig,
      supabase: fakeSupabase(),
      location: {
        href: parsed.href, search: parsed.search, pathname: parsed.pathname, hash: parsed.hash,
        replace: (to) => navigations.push({ type: 'replace', to }),
        assign: (to) => navigations.push({ type: 'assign', to })
      }
    };
    const document = {
      getElementById: (id) => (elementIds.includes(id) ? element(id) : null),
      querySelectorAll: () => anchors
    };
    const context = vm.createContext({ window, document, URL, URLSearchParams, setTimeout, Promise, Object, Error });
    vm.runInContext(AUTH_CLIENT, context, { filename: 'auth-client.js' });
    return { window, document, context, elements, anchors, navigations, runAuthPage: () => vm.runInContext(AUTH_PAGE, context, { filename: 'auth.js' }) };
  }

  return { storage, stats, faults, open };
}

const LOGIN_IDS = ['loginForm', 'email', 'password', 'status'];
const DASHBOARD_IDS = ['dashboard', 'accountEmail', 'fullName', 'memberSince', 'profileForm', 'saveProfile', 'signOut', 'status'];

async function signIn(browser, url) {
  const page = browser.open(url, LOGIN_IDS, ['register.html']);
  page.runAuthPage();
  await flush();
  page.elements.email.value = 'student@example.com';
  page.elements.password.value = 'correct-horse';
  await page.elements.loginForm.handlers.submit({ preventDefault() {} });
  return page;
}

test('sign-in returns the student to the intended protected page instead of always the dashboard', async () => {
  const browser = makeBrowser();
  const page = await signIn(browser, 'https://site.example/login.html?next=photo-studio.html');
  assert.deepEqual(page.navigations.at(-1), { type: 'assign', to: 'photo-studio.html' });
  const plain = await signIn(makeBrowser(), 'https://site.example/login.html');
  assert.deepEqual(plain.navigations.at(-1), { type: 'assign', to: 'dashboard.html' });
});

test('the intended destination is kept when switching from sign-in to registration', async () => {
  const page = makeBrowser().open('https://site.example/login.html?next=photo-studio.html', LOGIN_IDS, ['register.html']);
  page.runAuthPage();
  assert.equal(page.anchors[0].href, 'register.html?next=photo-studio.html');
});

test('one sign-in persists across navigation and reloads: dashboard and Photo Studio see the same session', async () => {
  const browser = makeBrowser();
  await signIn(browser, 'https://site.example/login.html?next=dashboard.html');

  // Navigate to the dashboard: no redirect back to login, same user shown.
  const dashboard = browser.open('https://site.example/dashboard.html', DASHBOARD_IDS);
  dashboard.runAuthPage();
  await flush(); await flush(); await flush();
  assert.equal(dashboard.navigations.length, 0, 'dashboard must not ask a signed-in student to sign in again');
  assert.equal(dashboard.elements.accountEmail.textContent, 'student@example.com');
  assert.equal(dashboard.elements.dashboard.hidden, false);

  // Reload / visit another module: the shared client resolves the same session and token.
  for (const pageUrl of ['https://site.example/photo-studio.html', 'https://site.example/dashboard.html', 'https://site.example/education.html']) {
    const page = browser.open(pageUrl);
    const { data } = await page.window.glaSupabase.auth.getSession();
    assert.equal(data.session.user.id, '11111111-2222-4333-8444-555555555555');
    assert.equal(data.session.access_token, 'token-for-11111111-2222-4333-8444-555555555555');
  }

  // Every page load uses the same project and persistent, auto-refreshing session settings.
  const urls = new Set(browser.stats.clientOptions.map((entry) => entry.url));
  assert.deepEqual([...urls], [TEST_CONFIG.supabaseUrl], 'the client uses the deploy-supplied project, not a hardcoded one');
  for (const { options } of browser.stats.clientOptions) {
    assert.equal(options.auth.persistSession, true);
    assert.equal(options.auth.autoRefreshToken, true);
    assert.equal(options.auth.storageKey, undefined, 'a custom storage key would split or drop existing sessions');
  }
});

test('a signed-in student opening the login or register page is sent on without a second sign-in', async () => {
  const browser = makeBrowser();
  await signIn(browser, 'https://site.example/login.html');
  const again = browser.open('https://site.example/login.html?next=photo-studio.html', LOGIN_IDS);
  again.runAuthPage();
  await flush();
  assert.deepEqual(again.navigations.at(-1), { type: 'replace', to: 'photo-studio.html' });
  const register = browser.open('https://site.example/register.html', ['registerForm', 'status']);
  register.runAuthPage();
  await flush();
  assert.deepEqual(register.navigations.at(-1), { type: 'replace', to: 'dashboard.html' });
});

test('protected dashboard redirects signed-out students to the shared sign-in page with a return path', async () => {
  const page = makeBrowser().open('https://site.example/dashboard.html', DASHBOARD_IDS);
  page.runAuthPage();
  await flush(); await flush();
  assert.deepEqual(page.navigations.at(-1), { type: 'replace', to: 'login.html?next=dashboard.html' });
});

test('a session Supabase rejects is forgotten, so the student can sign in again instead of looping', async () => {
  const rejected = [
    Object.assign(new Error('User from sub claim in JWT does not exist'), { status: 403 }),
    Object.assign(new Error('invalid JWT'), { status: 401 }),
    Object.assign(new Error('Auth session missing!'), { name: 'AuthSessionMissingError', status: 400 })
  ];
  for (const error of rejected) {
    const browser = makeBrowser();
    await signIn(browser, 'https://site.example/login.html');
    browser.faults.getUser = error;
    const page = browser.open('https://site.example/dashboard.html', DASHBOARD_IDS);
    page.runAuthPage();
    await flush(); await flush();
    assert.deepEqual(page.navigations, [{ type: 'replace', to: 'login.html?next=dashboard.html' }], error.message);
    assert.equal(browser.storage.has(STORAGE_KEY), false, 'a kept session would send the sign-in page straight back');
  }
});

test('a service problem, or a session that cannot be cleared, shows an error and never redirects', async () => {
  for (const [getUser, signOut] of [
    [Object.assign(new Error('Failed to fetch'), { status: 0 }), null],
    [Object.assign(new Error('unavailable'), { status: 503 }), null],
    [Object.assign(new Error('rejected'), { status: 403 }), new Error('storage failure')]
  ]) {
    const browser = makeBrowser();
    await signIn(browser, 'https://site.example/login.html');
    Object.assign(browser.faults, { getUser, signOut });
    const page = browser.open('https://site.example/dashboard.html', DASHBOARD_IDS);
    page.runAuthPage();
    await flush(); await flush();
    assert.equal(page.navigations.length, 0, getUser.message);
    assert.equal(page.elements.status.className, 'status error');
    assert.equal(browser.storage.has(STORAGE_KEY), true);
  }
});

test('a blank profile name is refused and never overwrites the saved name', async () => {
  const browser = makeBrowser();
  await signIn(browser, 'https://site.example/login.html');
  const page = browser.open('https://site.example/dashboard.html', DASHBOARD_IDS);
  page.runAuthPage();
  await flush(); await flush(); await flush();
  const save = () => page.elements.profileForm.handlers.submit({ preventDefault() {} });
  page.elements.fullName.value = '   ';
  await save();
  assert.equal(browser.stats.upserts.length, 0);
  assert.equal(page.elements.status.className, 'status error');
  page.elements.fullName.value = '  Ayesha ';
  await save();
  assert.equal(browser.stats.upserts[0].full_name, 'Ayesha');
});

test('the confirmation email returns to the sign-in page of the site the student registered on', async () => {
  for (const [query, expected] of [
    ['', 'https://sandbox.example/login.html'],
    ['?next=photo-studio.html', 'https://sandbox.example/login.html?next=photo-studio.html'],
    ['?next=https://evil.example/x.html', 'https://sandbox.example/login.html']
  ]) {
    const browser = makeBrowser();
    const page = browser.open('https://sandbox.example/register.html' + query, ['registerForm', 'fullName', 'email', 'password', 'status']);
    page.runAuthPage();
    Object.assign(page.elements.fullName, { value: 'Ayesha' });
    Object.assign(page.elements.email, { value: 'new@example.com' });
    Object.assign(page.elements.password, { value: 'long-enough' });
    await page.elements.registerForm.handlers.submit({ preventDefault() {} });
    assert.equal(browser.stats.signUps[0].options.emailRedirectTo, expected);
  }
});

test('signing out anywhere ends the one shared session for every module', async () => {
  const browser = makeBrowser();
  await signIn(browser, 'https://site.example/login.html');
  await browser.open('https://site.example/photo-studio.html').window.glaSupabase.auth.signOut();
  const { data } = await browser.open('https://site.example/dashboard.html').window.glaSupabase.auth.getSession();
  assert.equal(data.session, null);
});

test('loading the shared client twice reuses one Supabase client', () => {
  const page = makeBrowser().open('https://site.example/dashboard.html');
  const first = page.window.glaSupabase;
  vm.runInContext(AUTH_CLIENT, page.context);
  assert.equal(page.window.glaSupabase, first);
});

test('return destinations only allow same-site pages (no open redirects)', () => {
  const { window } = makeBrowser().open('https://site.example/login.html');
  const { safeNext, loginUrl, requireSession } = window.glaAuth;
  assert.equal(safeNext('photo-studio.html'), 'photo-studio.html');
  assert.equal(safeNext('/English-Lesson1.html'), 'English-Lesson1.html');
  assert.equal(safeNext('dashboard.html?tab=plus#top'), 'dashboard.html?tab=plus#top');
  for (const bad of ['https://evil.example/x.html', '//evil.example/x.html', 'javascript:alert(1)', '/\\evil.example', '../x.html', 'login.html', 'register.html', '', null, 'x'.repeat(400) + '.html']) {
    assert.equal(safeNext(bad), null, String(bad));
  }
  assert.equal(loginUrl('https://evil.example/'), 'login.html');
  assert.equal(loginUrl('photo-studio.html'), 'login.html?next=photo-studio.html');
  assert.equal(typeof requireSession, 'function');
});

// ---------- Deploy-scoped configuration (fail closed) ----------

test('auth-client hardcodes no Supabase project or key; it only reads the deploy config', () => {
  assert.doesNotMatch(AUTH_CLIENT, /supabase\.co|sb_publishable_[A-Za-z0-9]|xqlhdlmavnahmlvpyqop|eyJ[A-Za-z0-9_-]{10,}/);
  assert.match(AUTH_CLIENT, /window\.GLA_PUBLIC_CONFIG/);
});

test('without a deploy config, or with an unsafe one, no Supabase client is created and sign-in fails closed', async () => {
  const unsafeConfigs = [
    undefined,
    null,
    { configured: false, reason: 'missing-supabase-config' },
    { configured: true, supabaseUrl: 'http://insecure.example', supabasePublishableKey: 'sb_publishable_unit-test-key' },
    { configured: true, supabaseUrl: TEST_CONFIG.supabaseUrl, supabasePublishableKey: 'sb_secret_should-never-be-used' },
    { configured: true, supabaseUrl: TEST_CONFIG.supabaseUrl, supabasePublishableKey: '' }
  ];
  for (const config of unsafeConfigs) {
    const browser = makeBrowser(config);
    const page = browser.open('https://site.example/login.html', LOGIN_IDS, ['register.html']);
    assert.equal(browser.stats.createClient, 0, JSON.stringify(config));
    assert.equal(page.window.glaAuth.configured, false);
    page.runAuthPage();
    await flush();
    assert.match(page.elements.status.textContent, /not available on this deployment/);
    page.elements.email.value = 'student@example.com';
    page.elements.password.value = 'correct-horse';
    await page.elements.loginForm.handlers.submit({ preventDefault() {} });
    assert.equal(page.navigations.length, 0, 'no sign-in may succeed without a configured project');
    assert.equal(browser.storage.size, 0);
    const { data } = await page.window.glaSupabase.auth.getSession();
    assert.equal(data.session, null);
  }
});

test('protected pages on an unconfigured deploy still route signed-out students to sign-in', async () => {
  const page = makeBrowser(null).open('https://site.example/dashboard.html', DASHBOARD_IDS);
  page.runAuthPage();
  await flush(); await flush();
  assert.deepEqual(page.navigations.at(-1), { type: 'replace', to: 'login.html?next=dashboard.html' });
});

test('production stays backward compatible: the production config creates the same client and session storage', () => {
  const { resolvePublicConfig } = require('../scripts/public-config');
  const production = resolvePublicConfig({ CONTEXT: 'production', SUPABASE_URL: testSupabaseUrl('xqlhdlmavnahmlvpyqop') });
  assert.equal(production.configured, true);
  const browser = makeBrowser(production);
  browser.open('https://site.example/dashboard.html');
  assert.equal(browser.stats.createClient, 1);
  assert.equal(browser.stats.clientOptions[0].url, testSupabaseUrl('xqlhdlmavnahmlvpyqop'));
  const { options } = browser.stats.clientOptions[0];
  assert.deepEqual(JSON.parse(JSON.stringify(options)), { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } },
    'same options as before, so supabase-js keeps its default storage key and existing sessions');
});

// ---------- Page wiring ----------

test('every page that uses the student account loads the one shared auth client and no other', () => {
  const pages = fs.readdirSync(root).filter((name) => name.endsWith('.html'));
  for (const name of pages) {
    const html = read(name);
    if (/glaSupabase|auth\.js|paddle-billing\.js/.test(html)) {
      assert.match(html, /<script src="gla-public-config\.js"><\/script><script src="auth-client\.js"><\/script>/, name + ' must load the deploy config right before the shared auth client');
    }
    assert.doesNotMatch(html, /supabase\.createClient\s*\(/, name + ' must not create its own Supabase client');
  }
  for (const file of ['auth.js', 'paddle-billing.js', 'ai.js']) {
    assert.doesNotMatch(read(file), /createClient\s*\(/, file);
  }
  assert.equal((AUTH_CLIENT.match(/createClient\(/g) || []).length, 1);
});

test('Photo Studio sign-in links return to Photo Studio and AI Services links to the account-based studio', () => {
  const photo = read('photo-studio.html');
  assert.match(photo, /href="login\.html\?next=photo-studio\.html"/);
  assert.match(photo, /href="register\.html\?next=photo-studio\.html"/);
  assert.match(photo, /\$\('photoSignIn'\)\.classList\.add\('hidden'\)/);
  assert.doesNotMatch(read('ai.html'), /href="ai-photo-studio\.html"/);
  assert.match(read('netlify.toml'), /from = "\/ai-photo-studio\.html"\s*\n\s*to = "\/photo-studio\.html"/);
});

// ---------- Server side: one identity source, verified bearer token ----------

const USERS = { 'session-A': 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'session-B': 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' };

async function withServerEnv(run) {
  const previous = { url: process.env.SUPABASE_URL, service: process.env.SUPABASE_SERVICE_ROLE_KEY, fal: process.env.FAL_KEY, flag: process.env.PHOTO_STUDIO_ENABLED, fetch: global.fetch };
  process.env.PHOTO_STUDIO_ENABLED = 'true';
  process.env.SUPABASE_URL = 'https://unit-test.supabase.co/';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';
  process.env.FAL_KEY = 'fal-test';
  const calls = { authHosts: new Set(), photoUser: null, subscriptionQuery: null };
  global.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith('/auth/v1/user')) {
      calls.authHosts.add(new URL(target).host);
      const token = String(options.headers.Authorization || '').replace(/^Bearer /, '');
      return USERS[token]
        ? new Response(JSON.stringify({ id: USERS[token], email: 'x@example.com' }), { status: 200 })
        : new Response(JSON.stringify({ msg: 'invalid JWT' }), { status: 401 });
    }
    if (target.endsWith('/rest/v1/rpc/consume_photo_studio_credit')) {
      calls.photoUser = JSON.parse(options.body).p_user_id;
      return new Response(JSON.stringify([{ allowed: true, remaining: 1, plan_code: 'free' }]), { status: 200 });
    }
    if (target.includes('/rest/v1/gla_subscriptions')) {
      calls.subscriptionQuery = target;
      return new Response('[]', { status: 200 });
    }
    if (target.startsWith('https://fal.run/')) {
      return new Response(JSON.stringify({ images: [{ url: 'https://images.example/r.png' }] }), { status: 200 });
    }
    throw new Error('Unexpected URL: ' + target);
  };
  try {
    await run(calls);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [['SUPABASE_URL', previous.url], ['SUPABASE_SERVICE_ROLE_KEY', previous.service], ['FAL_KEY', previous.fal], ['PHOTO_STUDIO_ENABLED', previous.flag]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
}

test('Photo Studio and Global Plus status resolve the same verified Supabase user from one session', async () => {
  const photo = require('../netlify/functions/ai-photo-edit');
  const status = require('../netlify/functions/subscription-status');
  await withServerEnv(async (calls) => {
    const photoResult = await photo.handler({
      httpMethod: 'POST',
      headers: { authorization: 'Bearer session-A' },
      body: JSON.stringify({ operation: 'generate', prompt: 'mountains', user_id: USERS['session-B'] })
    });
    assert.equal(photoResult.statusCode, 200);
    const statusResult = await status.handler({
      httpMethod: 'GET',
      headers: { authorization: 'Bearer session-A' },
      queryStringParameters: { user_id: USERS['session-B'] }
    });
    assert.equal(statusResult.statusCode, 200);
    assert.equal(calls.photoUser, USERS['session-A'], 'credits are charged to the verified user, not a body user_id');
    assert.match(calls.subscriptionQuery, new RegExp('user_id=eq\\.' + USERS['session-A']));
    assert.doesNotMatch(calls.subscriptionQuery, new RegExp(USERS['session-B']));
    assert.deepEqual([...calls.authHosts], ['unit-test.supabase.co'], 'all modules verify against the same Supabase project');
  });
});

test('protected endpoints reject missing, malformed and invalid sessions', async () => {
  const photo = require('../netlify/functions/ai-photo-edit');
  const status = require('../netlify/functions/subscription-status');
  await withServerEnv(async (calls) => {
    for (const headers of [{}, { authorization: 'session-A' }, { authorization: 'Bearer forged-token' }, { authorization: 'Basic session-A' }]) {
      const photoResult = await photo.handler({ httpMethod: 'POST', headers, body: JSON.stringify({ operation: 'generate', prompt: 'x', user_id: USERS['session-A'] }) });
      assert.equal(photoResult.statusCode, 401, JSON.stringify(headers));
      const statusResult = await status.handler({ httpMethod: 'GET', headers });
      assert.equal(statusResult.statusCode, 401, JSON.stringify(headers));
    }
    assert.equal(calls.photoUser, null);
    assert.equal(calls.subscriptionQuery, null);
  });
});

test('every Supabase-account endpoint verifies the bearer token with Supabase Auth and never reads a body user id', () => {
  const dir = path.join(root, 'netlify/functions');
  const accountFunctions = ['ai-photo-edit.js', 'subscription-status.js', 'paddle-checkout.js', 'paddle-portal.js', 'paddle-cancel.js'];
  for (const file of accountFunctions) {
    const source = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.match(source, /auth\/v1\/user|verifySupabaseUser\(event/, file);
    assert.doesNotMatch(source, /body\.(?:user_id|userId)|queryStringParameters\.(?:user_id|userId)/, file);
  }
  for (const file of fs.readdirSync(dir).filter((name) => /\.(?:js|mjs)$/.test(name))) {
    const source = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.doesNotMatch(source, /SUPABASE_ANON_KEY|SUPABASE_PUBLISHABLE_KEY|createClient\(/, file + ' must use the single server-side Supabase configuration');
  }
});

// ---------- Pi flows stay separate and untouched ----------

test('Pi Payments and Pi login keep their own identity; AI Video uses the Global Learning AI account', () => {
  for (const file of ['netlify/functions/approve-payment.js', 'netlify/functions/complete-payment.js', 'netlify/functions/cancel-payment.js', 'netlify/functions/premium-status.js', 'netlify/functions/_shared/pi-mainnet.js', 'netlify/functions/ai-video-submit.js', 'netlify/functions/ai-video-status.js']) {
    const source = read(file);
    if (file.startsWith('netlify/functions/ai-video-')) assert.match(source, /auth\/v1\/user|accountUser/);
    else assert.doesNotMatch(source, /auth\/v1\/user|gla_subscriptions|glaSupabase/, file);
  }
  assert.match(read('netlify/functions/_shared/pi-mainnet.js'), /api\.minepi\.com\/v2/);
  assert.match(read('netlify/functions/ai-video-submit.js'), /auth\/v1\/user/);
  assert.match(read('netlify/functions/ai-video-status.js'), /auth\/v1\/user/);
  const home = read('index.html');
  assert.match(home, /Pi\.authenticate/, 'index.html');
  assert.doesNotMatch(home, /auth-client\.js|glaSupabase/, 'index.html');
  const video = read('video-studio.html');
  assert.doesNotMatch(video, /Pi\.authenticate|sdk\.minepi\.com/, 'Video Studio does not use Pi login');
  assert.match(read('index.html'), /const PI_PAYMENT_ENABLED = false/);
});

test('legacy Pi and AI Video migrations are unchanged', () => {
  const expected = {
    '20261223155030_pi_premium_subscriptions.sql': 'ed9033bbb2139f3284eb13c73100c7a81e26d9a383f6aa3f6fc0cfb6fdd80d9d',
    '20261223155034_pi_premium_idempotency.sql': '7139fd586bb9e1e0a620e9a5f250bbd85351f616afd4fbc86b13666943766b83',
    '20261223155044_ai_video_jobs.sql': '2ed88d2f2195b36a657f159b0de814b089ae6c1055cd79268b2c34135f837aab',
    '20261223155049_ai_video_credits.sql': '4608b99fce7a730a26f9572d015426832e6033936e4803fa04609702373b32b5',
    '20261223155052_ai_video_credit_search_path_hardening.sql': 'a3f9af5f1c136b2b75619dcec8c36e7aec19b4f7a0fbc602a2a2742e1929f00e',
    '20261223155056_ai_video_submission_unknown_state.sql': '013b598a47112b5faae4ba5b0d76cfd22ff004c463aaf3c1d45335b161bd67fa'
  };
  for (const [file, hash] of Object.entries(expected)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'supabase/migrations', file))).digest('hex');
    assert.equal(actual, hash, file);
  }
});
