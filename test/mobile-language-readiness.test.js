'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PUBLIC_PAGES } = require('../scripts/build-public');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('all 21 public pages include mobile viewport and the shared language selector', () => {
  assert.equal(PUBLIC_PAGES.length, 21, 'public release page count is explicit');
  for (const page of PUBLIC_PAGES) {
    const html = read(page);
    assert.match(html, /<meta\s+name=["']viewport["'][^>]*content=["'][^"']*width=device-width/i, page + ': responsive viewport');
    assert.match(html, /href=["']i18n\.css["']/i, page + ': shared language styles');
    assert.match(html, /src=["']i18n\.js["']/i, page + ': shared language engine');
    assert.match(html, /data-gla-language/, page + ': language selector mount point');
  }
});

test('all 35 supported language catalogs exist exactly once and are valid JSON', () => {
  const expected = [
    'en','ur','ar','fa','he','hi','pa-Guru','pa-Arab','bn','mr','gu','ta','te','si',
    'zh-Hans','zh-Hant','ja','ko','th','vi','id','ms','fil','sw','es','fr','de','it',
    'pt','nl','pl','uk','ru','tr','ne'
  ].sort();
  const actual = fs.readdirSync(path.join(root, 'locales'))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.replace(/\.json$/, ''))
    .sort();
  assert.deepEqual(actual, expected, 'the selector and published locale files must match one-to-one');
  for (const code of expected) {
    const data = JSON.parse(read('locales/' + code + '.json'));
    assert.equal(data._meta.code, code, code + ': catalog metadata code');
    assert.ok(data.messages && typeof data.messages === 'object', code + ': message object');
  }
});

test('shared language controls have mobile and Pi Browser touch-friendly sizing', () => {
  const css = read('i18n.css');
  assert.match(css, /@media\s*\(max-width:\s*580px\)[\s\S]*?\.gla-lang\s*\{[\s\S]*?width:\s*100%/i);
  assert.match(css, /\.gla-lang select\.gla-lang-select\s*\{[\s\S]*?min-width:\s*0[;\s}]/i);
  assert.match(css, /\.gla-lang select\.gla-lang-select\s*\{[\s\S]*?min-height:\s*44px/i);
  assert.match(css, /\.gla-lang-suggest button\s*\{[^}]*min-height:\s*44px/i);
  assert.match(css, /prefers-reduced-motion:\s*reduce/i, 'reduced-motion preference is respected');
  assert.match(css, /\.gla-lang\s*\{[^}]*flex-wrap:\s*wrap/i, 'selector can wrap instead of forcing overflow');
});


test('all locale catalogs preserve the English key set and contain no blank messages', () => {
  const source = JSON.parse(read('locales/en.json')).messages;
  const sourceKeys = Object.keys(source).sort();
  for (const name of fs.readdirSync(path.join(root, 'locales')).filter((file) => file.endsWith('.json'))) {
    const code = name.replace(/\.json$/, '');
    const catalog = JSON.parse(read('locales/' + name));
    const messages = catalog.messages;
    assert.ok(messages && typeof messages === 'object' && !Array.isArray(messages), code + ': valid messages object');
    assert.deepEqual(Object.keys(messages).sort(), sourceKeys, code + ': exact English key parity');
    for (const [key, value] of Object.entries(messages)) {
      assert.notEqual(typeof value === 'string' && value.trim() === '', true, code + ': blank translation for ' + key);
    }
  }
});
