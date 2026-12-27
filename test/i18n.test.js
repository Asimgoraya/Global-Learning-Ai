'use strict';

// Interface languages: locale persistence, English fallback, switching, RTL/LTR,
// shared-account preference (metadata only), catalog integrity, the optional
// server-side translation adapter, and no regressions to auth/payment flows.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const I18N = read('i18n.js');
const AUTH_CLIENT = read('auth-client.js');
const AUTH_PAGE = read('auth.js');
const catalog = (code) => JSON.parse(read('locales/' + code + '.json'));
const EN = catalog('en');
const flush = async () => { for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setImmediate(resolve)); };

// ---------- minimal DOM ----------

class Element {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase();
    this.ownerDocument = doc;
    this.attributes = new Map();
    this.children = [];
    this.parentNode = null;
    this._text = '';
    this.handlers = {};
    this.hidden = false;
    this.value = '';
    this.disabled = false;
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      toggle: (name, force) => ((force === undefined ? !classes.has(name) : force) ? classes.add(name) : classes.delete(name)),
      contains: (name) => classes.has(name)
    };
  }
  get id() { return this.getAttribute('id') || ''; }
  set id(value) { this.setAttribute('id', value); }
  get className() { return this.getAttribute('class') || ''; }
  set className(value) { this.setAttribute('class', value); }
  get type() { return this.getAttribute('type') || ''; }
  set type(value) { this.setAttribute('type', value); }
  get placeholder() { return this.getAttribute('placeholder') || ''; }
  set placeholder(value) { this.setAttribute('placeholder', value); }
  get textContent() { return this._text + this.children.map((child) => child.textContent).join(''); }
  set textContent(value) { this._text = String(value); this.children = []; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  hasAttribute(name) { return this.attributes.has(name); }
  removeAttribute(name) { this.attributes.delete(name); }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  append(...nodes) { nodes.forEach((node) => (typeof node === 'string' ? (this._text += node) : this.appendChild(node))); }
  insertBefore(child) { child.parentNode = this; this.children.unshift(child); return child; }
  replaceChildren(...nodes) { this.children = []; this._text = ''; this.append(...nodes); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((node) => node !== this); this.parentNode = null; }
  addEventListener(type, fn) { this.handlers[type] = fn; }
  descendants() { return this.children.flatMap((child) => [child, ...child.descendants()]); }
  matches(selector) {
    return selector.split(',').map((part) => part.trim()).some((part) => {
      const attr = part.match(/^\[([\w-]+)\]$/);
      if (attr) return this.hasAttribute(attr[1]);
      return this.tagName === part.toUpperCase();
    });
  }
  querySelectorAll(selector) { return this.descendants().filter((node) => node.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function makeDocument() {
  const doc = {
    readyState: 'complete',
    title: '',
    listeners: {},
    events: [],
    createElement: (tag) => new Element(tag, doc),
    addEventListener(type, fn) { (doc.listeners[type] = doc.listeners[type] || []).push(fn); },
    dispatchEvent(event) { doc.events.push(event); (doc.listeners[event.type] || []).forEach((fn) => fn(event)); },
    getElementById: (id) => [doc.documentElement, ...doc.documentElement.descendants()].find((node) => node.id === id) || null,
    querySelectorAll: (selector) => doc.documentElement.querySelectorAll(selector),
    querySelector: (selector) => doc.documentElement.querySelector(selector)
  };
  doc.documentElement = new Element('html', doc);
  doc.documentElement.setAttribute('lang', 'en');
  doc.documentElement.setAttribute('dir', 'ltr');
  doc.body = doc.documentElement.appendChild(new Element('body', doc));
  return doc;
}

const el = (doc, tag, attrs = {}, text = '') => {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.textContent = text;
  return doc.body.appendChild(node);
};

// ---------- browser harness: shared localStorage + optional signed-in account ----------

function makeProfile({ languages = ['en-US'], account = null } = {}) {
  const storage = new Map();
  const state = { account, updates: [], catalogRequests: [], signOuts: 0 };
  return { storage, state, languages };
}

async function openPage(profile, { build, missingCatalogs = [], withAccount = true } = {}) {
  const doc = makeDocument();
  if (build) build(doc);
  else {
    el(doc, 'div', { 'data-gla-language': '' });
    el(doc, 'h1', { 'data-i18n': 'photo.heading', id: 'heading' }, 'Photo Studio');
    el(doc, 'textarea', { id: 'prompt', 'data-i18n-attr': 'placeholder:photo.placeholder.generate' });
    el(doc, 'button', { id: 'signOut', 'data-i18n': 'common.signOut' }, 'Sign out');
  }
  const { state, storage } = profile;
  const window = {
    document: doc,
    navigator: { languages: profile.languages, language: profile.languages[0] },
    localStorage: {
      getItem: (key) => (storage.has(key) ? storage.get(key) : null),
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: (key) => storage.delete(key)
    },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    async fetch(url) {
      state.catalogRequests.push(url);
      const match = String(url).match(/^\/locales\/([\w-]+)\.json$/);
      const code = match && decodeURIComponent(match[1]);
      if (!code || missingCatalogs.includes(code) || !fs.existsSync(path.join(root, 'locales', code + '.json'))) {
        return { ok: false, status: 404, json: async () => ({}) };
      }
      const data = typeof missingCatalogs === 'object' && profile.override && profile.override[code] ? profile.override[code] : catalog(code);
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(data)) };
    },
    setTimeout, clearTimeout
  };
  if (withAccount) {
    window.glaSupabase = {
      auth: {
        async getSession() {
          return { data: { session: state.account ? { access_token: 'tok', user: state.account } : null }, error: null };
        },
        async updateUser({ data }) {
          state.updates.push(data);
          state.account.user_metadata = Object.assign({}, state.account.user_metadata, data);
          return { data: { user: state.account }, error: null };
        },
        async signOut() { state.signOuts += 1; return { error: null }; }
      }
    };
  }
  window.window = window;
  vm.runInNewContext(I18N, window);
  await window.glaI18n.ready;
  await flush();
  return { window, doc, i18n: window.glaI18n };
}

// ---------- language list ----------

const REQUIRED = ['en', 'ur', 'ar', 'fa', 'he', 'hi', 'pa-Guru', 'pa-Arab', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'th', 'vi', 'id', 'ms', 'fil', 'sw', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'pl', 'uk', 'ru', 'si', 'tr', 'ne', 'bn', 'mr', 'gu', 'ta', 'te'];
const RTL = ['ur', 'ar', 'fa', 'he', 'pa-Arab'];

test('every requested language is selectable with the right text direction', async () => {
  const { i18n } = await openPage(makeProfile());
  const codes = i18n.languages.map((language) => language.code);
  for (const code of REQUIRED) assert.ok(codes.includes(code), code + ' is selectable');
  for (const language of i18n.languages) {
    assert.equal(language.dir, RTL.includes(language.code) ? 'rtl' : 'ltr', language.code + ' direction');
    assert.ok(language.native && language.name, language.code + ' has native and English names');
  }
});

test('browser language tags map to supported languages, scripts and regions', async () => {
  const { i18n } = await openPage(makeProfile());
  const cases = {
    'en-GB': 'en', 'ur-PK': 'ur', 'ar-EG': 'ar', 'fa-IR': 'fa', 'he-IL': 'he', iw: 'he', 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant',
    'zh-Hant-HK': 'zh-Hant', zh: 'zh-Hans', 'pa-PK': 'pa-Arab', 'pa-Arab': 'pa-Arab', 'pa-IN': 'pa-Guru', pa: 'pa-Guru', tl: 'fil',
    'pt-BR': 'pt', 'es_MX': 'es', 'sw-KE': 'sw', 'xx-YY': null, '<script>': null, '': null
  };
  for (const [tag, expected] of Object.entries(cases)) assert.equal(i18n.resolve(tag), expected, tag);
});

// ---------- browser suggestion ----------

test('a browser language is suggested, not forced, and the page stays in English until chosen', async () => {
  const profile = makeProfile({ languages: ['ar-SA', 'en'] });
  const { i18n, doc } = await openPage(profile);
  assert.equal(i18n.suggestion, 'ar');
  assert.equal(i18n.language, 'en');
  assert.equal(doc.documentElement.getAttribute('dir'), 'ltr');
  const bar = doc.getElementById('glaLanguageSuggestion');
  assert.ok(bar, 'suggestion bar is shown');
  assert.equal(bar.getAttribute('lang'), 'ar');
  assert.equal(bar.getAttribute('dir'), 'rtl');
  const [, use] = bar.children;
  use.handlers.click();
  await flush();
  assert.equal(i18n.language, 'ar');
  assert.equal(doc.documentElement.getAttribute('dir'), 'rtl');
  assert.equal(JSON.parse(profile.storage.get('gla.language')).code, 'ar');
  assert.equal(doc.getElementById('glaLanguageSuggestion'), null);
});

test('dismissing the suggestion is remembered across pages', async () => {
  const profile = makeProfile({ languages: ['ja-JP'] });
  const first = await openPage(profile);
  first.doc.getElementById('glaLanguageSuggestion').children[2].handlers.click();
  const second = await openPage(profile);
  assert.equal(second.doc.getElementById('glaLanguageSuggestion'), null);
  assert.equal(second.i18n.language, 'en');
});

// ---------- manual switching + persistence ----------

test('manual selection translates text, attributes and the title, and persists across reloads and pages', async () => {
  const profile = makeProfile();
  const page = await openPage(profile);
  const select = page.doc.querySelector('select');
  assert.ok(select, 'selector is rendered');
  assert.equal(select.children.length, page.i18n.languages.length);
  select.value = 'es';
  select.handlers.change();
  await flush();
  const es = catalog('es').messages;
  assert.equal(page.doc.getElementById('heading').textContent, es['photo.heading']);
  assert.equal(page.doc.getElementById('prompt').getAttribute('placeholder'), es['photo.placeholder.generate']);
  assert.equal(page.doc.documentElement.getAttribute('lang'), 'es');

  // Reload and a different page: same language with no flash and no suggestion.
  const reload = await openPage(profile, {
    build(doc) {
      el(doc, 'title', { 'data-i18n': 'login.pageTitle' }, 'Student Sign In');
      el(doc, 'label', { id: 'emailLabel', 'data-i18n': 'form.email' }, 'Email address');
    }
  });
  assert.equal(reload.i18n.language, 'es');
  assert.equal(reload.doc.getElementById('emailLabel').textContent, es['form.email']);
  assert.equal(reload.doc.title, es['login.pageTitle']);
  assert.equal(reload.doc.getElementById('glaLanguageSuggestion'), null);
});

test('switching back and forth updates direction consistently (RTL ↔ LTR)', async () => {
  const page = await openPage(makeProfile());
  for (const code of ['ur', 'fr', 'he', 'hi', 'fa', 'pa-Arab', 'pa-Guru', 'ar', 'en']) {
    await page.i18n.setLanguage(code, { source: 'user' });
    assert.equal(page.doc.documentElement.getAttribute('dir'), RTL.includes(code) ? 'rtl' : 'ltr', code);
    assert.equal(page.doc.documentElement.getAttribute('lang'), code);
    assert.equal(page.i18n.dir, RTL.includes(code) ? 'rtl' : 'ltr');
  }
});

test('an RTL preference sets dir before the page body is revealed', async () => {
  const profile = makeProfile();
  profile.storage.set('gla.language', JSON.stringify({ code: 'ur', source: 'user' }));
  const doc = makeDocument();
  doc.readyState = 'loading';
  const window = { document: doc, navigator: { languages: ['en'] }, localStorage: { getItem: (k) => profile.storage.get(k) ?? null, setItem() {}, removeItem() {} }, fetch: async () => ({ ok: true, json: async () => catalog('ur') }), setTimeout, clearTimeout };
  window.window = window;
  vm.runInNewContext(I18N, window);
  // Synchronously, before DOMContentLoaded: already RTL and hidden until translated.
  assert.equal(doc.documentElement.getAttribute('dir'), 'rtl');
  assert.equal(doc.documentElement.getAttribute('lang'), 'ur');
  assert.ok(doc.documentElement.classList.contains('gla-i18n-pending'));
  doc.readyState = 'complete';
  doc.listeners.DOMContentLoaded.forEach((fn) => fn());
  await window.glaI18n.ready;
  assert.ok(!doc.documentElement.classList.contains('gla-i18n-pending'));
});

test('a corrupted or unknown stored preference falls back to English safely', async () => {
  for (const raw of ['not json', JSON.stringify({ code: 'klingon' }), JSON.stringify({ code: '<img onerror=x>' })]) {
    const profile = makeProfile();
    profile.storage.set('gla.language', raw);
    const page = await openPage(profile);
    assert.equal(page.i18n.language, 'en', raw);
    assert.equal(page.doc.documentElement.getAttribute('dir'), 'ltr');
  }
});

// ---------- fallback ----------

test('missing strings fall back to English and are marked lang="en"', async () => {
  const profile = makeProfile();
  const partial = catalog('fr');
  delete partial.messages['photo.heading'];
  profile.override = { fr: partial };
  const page = await openPage(profile, { missingCatalogs: [] });
  await page.i18n.setLanguage('fr', { source: 'user' });
  const heading = page.doc.getElementById('heading');
  assert.equal(heading.textContent, EN.messages['photo.heading']);
  assert.equal(heading.getAttribute('lang'), 'en');
  assert.ok(heading.hasAttribute('data-i18n-fallback'));
  const signOut = page.doc.getElementById('signOut');
  assert.equal(signOut.textContent, catalog('fr').messages['common.signOut']);
  assert.ok(!signOut.hasAttribute('data-i18n-fallback'));
});

test('an unavailable catalog falls back to English for the whole page without breaking', async () => {
  const profile = makeProfile();
  const page = await openPage(profile, { missingCatalogs: ['de'] });
  await page.i18n.setLanguage('de', { source: 'user' });
  assert.equal(page.i18n.language, 'de');
  assert.equal(page.i18n.status('de'), 'unavailable');
  assert.equal(page.doc.getElementById('heading').textContent, EN.messages['photo.heading']);
  assert.equal(page.doc.getElementById('heading').getAttribute('lang'), 'en');
});

test('AI-drafted catalogs show an honest public notice while English does not', async () => {
  const page = await openPage(makeProfile());
  const note = page.doc.querySelector('[data-gla-language-note]');
  assert.ok(note);
  assert.equal(note.hidden, true);
  assert.equal(catalog('ko')._meta.status, 'ai-draft');
  assert.equal(catalog('ko')._meta.reviewed, false);
  await page.i18n.setLanguage('ko', { source: 'user' });
  assert.equal(page.i18n.language, 'ko');
  assert.equal(note.hidden, false);
  assert.equal(note.textContent, catalog('ko').messages['lang.draftNotice']);
  await page.i18n.setLanguage('en', { source: 'user' });
  assert.equal(note.hidden, true);
});

test('known English server messages are shown translated; unknown ones stay English and marked', async () => {
  const page = await openPage(makeProfile());
  await page.i18n.setLanguage('fr', { source: 'user' });
  const serverKey = Object.keys(EN.messages).find((key) => key.startsWith('server.'));
  const node = page.doc.createElement('p');
  if (serverKey) {
    page.i18n.setServerMessage(node, EN.messages[serverKey], 'error.generic');
    assert.equal(node.textContent, catalog('fr').messages[serverKey]);
  }
  page.i18n.setServerMessage(node, 'Some brand new upstream error', 'error.generic');
  assert.equal(node.textContent, 'Some brand new upstream error');
  assert.equal(node.getAttribute('lang'), 'en');
  page.i18n.setServerMessage(node, '', 'error.generic');
  assert.equal(node.textContent, catalog('fr').messages['error.generic']);
});

test('placeholders are filled and numbers use the chosen locale', async () => {
  const page = await openPage(makeProfile());
  await page.i18n.setLanguage('ar', { source: 'user' });
  const text = page.i18n.t('photo.creditsLeft', { plan: 'Global Plus', remaining: 12 });
  assert.ok(text.includes('Global Plus'));
  assert.ok(!/\{(plan|remaining)\}/.test(text));
  assert.ok(text.includes(new Intl.NumberFormat('ar').format(12)));
});

// ---------- catalogs ----------

test('English and Urdu have complete matching interface keys with no blank values', () => {
  const urdu = catalog('ur').messages;
  assert.deepEqual(Object.keys(urdu).sort(), Object.keys(EN.messages).sort(), 'Urdu has every English interface key');
  for (const [key, value] of Object.entries(EN.messages)) {
    assert.equal(typeof value, 'string', 'English source is text for ' + key);
    assert.ok(value.trim(), 'English source is not blank for ' + key);
    assert.equal(typeof urdu[key], 'string', 'Urdu translation is text for ' + key);
    assert.ok(urdu[key].trim(), 'Urdu translation is not blank for ' + key);
  }
});

test('every catalog is valid, has no unknown keys, keeps placeholders and is honestly labelled', () => {
  const placeholders = (text) => (text.match(/\{[a-zA-Z]+\}/g) || []).sort().join(',');
  const files = fs.readdirSync(path.join(root, 'locales')).filter((file) => file.endsWith('.json'));
  const listed = new Set(REQUIRED);
  for (const file of files) {
    const code = file.replace(/\.json$/, '');
    assert.ok(listed.has(code), code + ' is a listed language');
    const data = catalog(code);
    assert.equal(data._meta.code, code);
    if (code !== 'en') {
      assert.equal(data._meta.reviewed, data._meta.status === 'reviewed', code + ' reviewed flag matches status');
    }
    for (const [key, value] of Object.entries(data.messages)) {
      assert.ok(key in EN.messages, code + ': unknown key ' + key);
      assert.equal(typeof value, 'string');
      assert.equal(placeholders(value), placeholders(EN.messages[key]), code + ': placeholders in ' + key);
      assert.ok(!/<\s*script|javascript:/i.test(value), code + ': no markup in ' + key);
    }
  }
});

test('every data-i18n key used by the translated pages exists in the English source catalog', () => {
  for (const page of ['photo-studio.html', 'login.html', 'register.html', 'dashboard.html', 'index.html', 'ai.html', 'education.html', 'video-studio.html', 'social-media-studio.html']) {
    const html = read(page);
    assert.match(html, /<script src="i18n\.js"><\/script>/, page + ' loads i18n.js');
    assert.match(html, /data-gla-language/, page + ' shows the language selector');
    const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map((match) => match[1]);
    const attrKeys = [...html.matchAll(/data-i18n-attr="([^"]+)"/g)].flatMap((match) => match[1].split(';').map((pair) => pair.split(':')[1]));
    for (const key of [...keys, ...attrKeys]) assert.ok(key in EN.messages, page + ': ' + key);
  }
  for (const script of ['auth.js', 'paddle-billing.js', 'photo-studio.html']) {
    const source = read(script);
    const used = [...source.matchAll(/['"]((?:photo|plus|login|register|dashboard|error|common|form)\.[\w.]+)['"]/g)].map((match) => match[1]).filter((key) => !/\.(?:html|js|css)$/.test(key) && !key.endsWith("."));
    for (const key of used) assert.ok(key in EN.messages, script + ': ' + key);
  }
});


test('Education lesson links use localization keys with complete English and Urdu titles', () => {
  const html = read('education.html');
  const lessonLinks = [...html.matchAll(/<a href="([^"]+)"><span data-i18n="(edu\.lesson\.[^"]+)">([^<]+)<\/span><\/a>/g)];
  assert.equal(lessonLinks.length, 12, 'all twelve lesson links are localized');
  const localeFiles = fs.readdirSync(path.join(root, 'locales')).filter((file) => file.endsWith('.json'));
  for (const [, href, key, fallback] of lessonLinks) {
    assert.ok(EN.messages[key], href + ' has an English source title');
    assert.equal(fallback, EN.messages[key], href + ' keeps the English fallback');
    for (const file of localeFiles) {
      const code = file.replace(/\.json$/, '');
      const translated = catalog(code).messages[key];
      assert.ok(translated && translated.trim(), code + ': ' + href + ' has a translated title');
      if (code !== 'en') assert.notEqual(translated, EN.messages[key], code + ': ' + href + ' is not left in English');
    }
  }
});

test('Photo Studio no longer hard-codes mixed Urdu/English interface text', () => {
  const html = read('photo-studio.html');
  const markupAndScript = html.replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(!/[\u0600-\u06FF]/.test(markupAndScript), 'no Arabic-script text left in photo-studio.html');
});

// ---------- shared account preference (no auth side effects) ----------

test('a signed-in student\'s chosen language is saved on the same account as metadata only', async () => {
  const account = { id: 'user-1', email: 'student@example.com', user_metadata: { full_name: 'Ayesha' } };
  const profile = makeProfile({ account });
  const page = await openPage(profile);
  await page.i18n.setLanguage('ur', { source: 'user' });
  await flush();
  assert.equal(JSON.stringify(profile.state.updates), JSON.stringify([{ preferred_language: 'ur' }]));
  assert.equal(account.user_metadata.full_name, 'Ayesha', 'other metadata untouched');
  assert.equal(profile.state.signOuts, 0);
});

test('on a new device the account language is applied without creating or changing the session', async () => {
  const account = { id: 'user-1', email: 'student@example.com', user_metadata: { preferred_language: 'ur' } };
  const profile = makeProfile({ account });
  const page = await openPage(profile);
  await flush();
  assert.equal(page.i18n.language, 'ur');
  assert.equal(page.doc.documentElement.getAttribute('dir'), 'rtl');
  assert.equal(profile.state.updates.length, 0, 'nothing written back');
  assert.equal(JSON.parse(profile.storage.get('gla.language')).source, 'account');
});

test('a language picked before sign-in wins and is copied to the account after sign-in', async () => {
  const profile = makeProfile();
  const page = await openPage(profile);
  await page.i18n.setLanguage('vi', { source: 'user' });
  profile.state.account = { id: 'user-1', email: 's@example.com', user_metadata: { preferred_language: 'ur' } };
  await page.i18n.syncWithAccount();
  assert.equal(page.i18n.language, 'vi');
  assert.equal(JSON.stringify(profile.state.updates), JSON.stringify([{ preferred_language: 'vi' }]));
});

test('signed-out visitors and pages without the account client still switch language', async () => {
  const page = await openPage(makeProfile(), { withAccount: false });
  await page.i18n.setLanguage('sw', { source: 'user' });
  assert.equal(page.i18n.language, 'sw');
  const signedOut = makeProfile();
  const second = await openPage(signedOut);
  await second.i18n.setLanguage('it', { source: 'user' });
  await flush();
  assert.equal(signedOut.state.updates.length, 0);
});

test('a failing account update never breaks switching or touches the session', async () => {
  const account = { id: 'u', email: 'e@example.com', user_metadata: {} };
  const profile = makeProfile({ account });
  const page = await openPage(profile);
  page.window.glaSupabase.auth.updateUser = async () => { throw new Error('network'); };
  await page.i18n.setLanguage('pl', { source: 'user' });
  await flush();
  assert.equal(page.i18n.language, 'pl');
  assert.equal(profile.state.signOuts, 0);
});

// ---------- auth / payment regressions ----------

test('i18n.js never creates a Supabase client, signs in, signs out or touches Pi or payments', () => {
  assert.ok(!/createClient|signIn|signUp|signOut|setSession|refreshSession/.test(I18N));
  assert.ok(!/Pi\.|pi-|paddle|payment|gla_subscriptions/i.test(I18N.replace(/\/\/.*$/gm, '')));
  assert.ok(!/api[_-]?key|secret|token=/i.test(I18N.replace(/\/\/.*$/gm, '')), 'no secrets in browser code');
  assert.match(I18N, /updateUser\(\{ data: \{ \[ACCOUNT_FIELD\]: code \} \}\)/, 'only the preferred_language metadata field is written');
});

test('auth-client keeps one shared session configuration', () => {
  assert.equal((AUTH_CLIENT.match(/createClient\(/g) || []).length, 1);
  assert.match(AUTH_CLIENT, /persistSession:\s*true/);
});

test('registration stores the chosen language on the same new account; sign-in still goes through Supabase once', () => {
  assert.match(AUTH_PAGE, /metadata\.preferred_language = preferredLanguage\(\)/);
  assert.match(AUTH_PAGE, /signUp\(\{\s*email, password, options: \{ data: metadata, emailRedirectTo: confirmationUrl\(\) \}/);
  assert.equal((AUTH_PAGE.match(/signInWithPassword\(/g) || []).length, 1);
  assert.match(AUTH_PAGE, /Promise\.race\(\[i18n\.syncWithAccount\(\)/, 'language sync can never block sign-in');
});

test('Pi payment functions and Photo Studio backend are untouched by localization', () => {
  for (const file of ['netlify/functions/approve-payment.js', 'netlify/functions/complete-payment.js', 'netlify/functions/cancel-payment.js', 'netlify/functions/_shared/paddle.js', 'netlify/functions/paddle-webhook.js', 'netlify/functions/ai-photo-edit.js']) {
    const source = read(file);
    assert.ok(!/i18n\.js|glaI18n|preferred_language/.test(source), file);
  }
});

test('Photo Studio still sends the shared session bearer token and the same payload fields', () => {
  const html = read('photo-studio.html');
  assert.match(html, /'Authorization': 'Bearer ' \+ userAccessToken/);
  assert.match(html, /window\.glaSupabase\.auth\.getSession\(\)/);
  assert.match(html, /const payload = \{ operation, prompt \}/);
  assert.match(html, /payload\.image_size = \$\('imageSize'\)\.value/);
  assert.match(html, /payload\.upscale_factor = Number/);
});

// ---------- optional translation adapter ----------

const adapter = require('../netlify/functions/translate-ui.js')._test;

test('translation adapter is disabled without owner configuration and never calls a provider', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return { ok: true, json: async () => ({}) }; };
  const envs = [
    {},
    { TRANSLATION_ADAPTER_ENABLED: 'true' },
    { TRANSLATION_ADAPTER_ENABLED: 'true', TRANSLATION_PROVIDER: 'deepl' },
    { TRANSLATION_ADAPTER_ENABLED: 'true', TRANSLATION_PROVIDER: 'deepl', TRANSLATION_API_KEY: 'k' },
    { TRANSLATION_PROVIDER: 'deepl', TRANSLATION_API_KEY: 'k', TRANSLATION_ADAPTER_LANGUAGES: 'am' }
  ];
  for (const env of envs) {
    const response = await adapter.handle({ httpMethod: 'GET', queryStringParameters: { lang: 'am' } }, env, fetchImpl);
    assert.equal(response.statusCode, 503);
    assert.ok(!response.body.includes('"k"'));
  }
  assert.equal(calls, 0);
});

test('translation adapter only serves owner-allowed languages, keeps the key server-side and drops broken placeholders', async () => {
  const env = { TRANSLATION_ADAPTER_ENABLED: 'true', TRANSLATION_PROVIDER: 'google', TRANSLATION_API_KEY: 'server-only-key', TRANSLATION_ADAPTER_LANGUAGES: 'am,yo' };
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, init });
    const body = JSON.parse(init.body);
    return { ok: true, json: async () => ({ data: { translations: body.q.map((text, i) => ({ translatedText: text.includes('{') && i % 2 === 0 ? 'T:broken' : 'T:' + text })) } }) };
  };
  const denied = await adapter.handle({ httpMethod: 'GET', queryStringParameters: { lang: 'fr' } }, env, fetchImpl);
  assert.equal(denied.statusCode, 404);
  assert.equal(requests.length, 0);
  const post = await adapter.handle({ httpMethod: 'POST', queryStringParameters: { lang: 'am' } }, env, fetchImpl);
  assert.equal(post.statusCode, 405);
  const ok = await adapter.handle({ httpMethod: 'GET', queryStringParameters: { lang: 'am' } }, env, fetchImpl);
  assert.equal(ok.statusCode, 200);
  assert.ok(!ok.body.includes('server-only-key'));
  const data = JSON.parse(ok.body);
  assert.equal(data._meta.status, 'machine');
  assert.equal(data._meta.reviewed, false);
  assert.ok(requests.every((request) => request.url.startsWith('https://translation.googleapis.com/')));
  assert.ok(requests.every((request) => request.init.headers['X-Goog-Api-Key'] === 'server-only-key' && !request.url.includes('server-only-key')));
  for (const [key, value] of Object.entries(data.messages)) {
    assert.ok(key in EN.messages);
    assert.equal(value, 'T:' + EN.messages[key], 'placeholder survived for ' + key);
  }
  const withPlaceholders = Object.keys(EN.messages).filter((key) => EN.messages[key].includes('{'));
  assert.ok(withPlaceholders.some((key) => !(key in data.messages)), 'strings that lost their placeholders are dropped (English fallback)');
});

test('placeholder protection round-trips for both providers', () => {
  for (const provider of ['deepl', 'google']) {
    const source = 'Hi {name} & <you>, {count} left';
    assert.equal(adapter.unprotect(adapter.protect(source, provider)), source);
  }
});

test('every Photo Studio tool has its label, button and placeholder strings in English', () => {
  const ops = ['generate', 'background_change', 'background_remove', 'object_remove', 'upscale', 'restoration', 'retouch', 'relight', 'color_correction'];
  for (const op of ops) {
    for (const kind of ['tool', 'label', 'button']) assert.ok(('photo.' + kind + '.' + op) in EN.messages, kind + '.' + op);
    if (!['background_remove', 'upscale'].includes(op)) assert.ok(('photo.placeholder.' + op) in EN.messages, 'placeholder.' + op);
  }
  for (const interval of ['day', 'week', 'month', 'year']) assert.ok(('plus.interval.' + interval) in EN.messages);
});

test('an empty sign-in shows a translated message instead of the raw Supabase error', () => {
  assert.match(AUTH_PAGE, /if \(!email \|\| !password\) \{\s*setStatus\(msg\("login\.missing"/);
  assert.match(AUTH_PAGE, /missing email or phone/);
  for (const file of fs.readdirSync(path.join(root, 'locales'))) {
    assert.ok(catalog(file.replace('.json', '')).messages['login.missing'], file + ' has login.missing');
  }
});

test('homepage loads the approved Jameel Noori Nastaleeq webfont from shared Urdu styles', () => {
  const html = read('index.html');
  const css = read('i18n.css');
  assert.match(html, /href="i18n\.css"/);
  assert.match(css, /@font-face\s*\{[\s\S]*?font-family:\s*['"]JameelNoori['"]/);
  assert.match(css, /urdu-web-font-CDN\/JameelNooriNastaleeq\.woff/);
  assert.match(css, /html\[lang="ur"\][\s\S]*?font-family:\s*["']JameelNoori["']/);
});

test('all 35 language options can be selected and load their own catalog without an unavailable fallback', async () => {
  const page = await openPage(makeProfile());
  const select = page.doc.querySelector('select');
  assert.ok(select);
  assert.equal(select.children.length, REQUIRED.length);
  for (const code of REQUIRED) {
    await page.i18n.setLanguage(code, { source: 'user', sync: false });
    assert.equal(page.i18n.language, code, code + ': selected language');
    assert.equal(page.doc.documentElement.getAttribute('lang'), code, code + ': document language');
    assert.equal(page.doc.documentElement.getAttribute('dir'), RTL.includes(code) ? 'rtl' : 'ltr', code + ': document direction');
    assert.notEqual(page.i18n.status(code), 'unavailable', code + ': catalog loaded');
    assert.equal(select.value, code, code + ': selector reflects current language');
  }
});
