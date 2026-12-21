const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { buildPublic } = require('../scripts/build-public.js');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

let outDir;
let published;

test.before(() => {
  outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gla-public-'));
  published = new Set(buildPublic(root, outDir));
});

test.after(() => {
  fs.rmSync(outDir, { recursive: true, force: true });
});

test('Netlify publishes the filtered dist folder built by build-public.js', () => {
  const toml = read('netlify.toml');
  assert.match(toml, /\[build\][^[]*command = "node scripts\/build-public\.js"/);
  assert.match(toml, /\[build\][^[]*publish = "dist"/);
  assert.match(toml, /\[functions\][^[]*directory = "netlify\/functions"/);
});

test('server source, package files, functions, tests, migrations and docs are not published', () => {
  for (const file of published) {
    assert.doesNotMatch(file, /^(netlify|scripts|test|supabase|node_modules|dist)\//, file);
    assert.doesNotMatch(file, /(^|\/)\./, file);
    assert.doesNotMatch(file, /\.md$/i, file);
  }
  for (const file of ['server.js', 'supabase.js', 'package.json', 'package-lock.json', 'netlify.toml', '.env.example', 'README.md']) {
    assert.equal(published.has(file), false, file + ' must not be published');
    assert.equal(fs.existsSync(path.join(outDir, file)), false, file + ' must not exist in dist');
  }
});

test('every page, browser asset, locale and validation-key.txt is published unchanged', () => {
  const expected = fs.readdirSync(root).filter(name => name !== 'index-pi-payment-prepared.html').filter(name => /\.(html|css)$/i.test(name) || ['ai.js', 'auth.js', 'auth-client.js', 'i18n.js', 'paddle-billing.js', 'validation-key.txt', 'LICENSE'].includes(name));
  for (const name of fs.readdirSync(path.join(root, 'locales'))) expected.push('locales/' + name);
  assert.ok(expected.includes('validation-key.txt'));
  for (const file of expected) {
    assert.ok(published.has(file), file + ' must be published');
    assert.ok(fs.readFileSync(path.join(root, file)).equals(fs.readFileSync(path.join(outDir, file))), file + ' must be copied byte-for-byte');
  }
});

test('every local script, stylesheet and link in published pages resolves inside dist', () => {
  const pages = [...published].filter(file => file.endsWith('.html'));
  assert.ok(pages.length >= 20);
  for (const page of pages) {
    const html = fs.readFileSync(path.join(outDir, page), 'utf8');
    for (const [, ref] of html.matchAll(/\b(?:src|href)\s*=\s*"([^"]+)"/gi)) {
      if (/^(?:[a-z]+:|\/\/|#|\/\.netlify\/|\/api\/)/i.test(ref)) continue;
      const target = decodeURIComponent(ref.split(/[?#]/)[0]);
      if (!target) continue;
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(page), target)).replace(/^\//, '');
      assert.ok(published.has(resolved), `${page} references ${ref}, which is not published`);
    }
  }
});

test('AI Services form fields have accessible names', () => {
  const html = read('ai.html');
  for (const id of ['user-question', 'writing-question', 'writing-language', 'technology-question', 'creative-question']) {
    const tag = html.match(new RegExp(`<(?:input|select|textarea)\\b[^>]*\\bid="${id}"[^>]*>`))?.[0];
    assert.ok(tag, id + ' exists');
    const labelled = /\baria-label="[^"]+"/.test(tag) || new RegExp(`<label[^>]*for="${id}"`).test(html);
    assert.ok(labelled, id + ' needs a label or aria-label');
  }
});

test('AI Learning Assistant input sits inside its card', () => {
  const html = read('ai.html');
  const card = html.match(/<div class="card">\s*<h3>🤖 AI Learning Assistant<\/h3>([\s\S]*?)<div class="card">/)[1];
  assert.match(card, /id="chat-box"/);
  assert.match(card, /id="user-question"/);
  assert.match(card, /id="ai-answer"/);
});

test('page containers include padding in their width so pages do not scroll sideways on phones', () => {
  assert.match(read('ai.html'), /\.container\{max-width:1120px!important;padding:30px 24px!important;box-sizing:border-box\}/);
  for (const page of ['Computer-Lesson1.html', 'Computer-Lesson2.html', 'Computer-Lesson3.html', 'Digital-Lesson1.html', 'Digital-Lesson2.html', 'Digital-Lesson3.html', 'English-Lesson1.html', 'English-Lesson2.html', 'English-Lesson3.html']) {
    assert.match(read(page), /\.container,main\{width:min\(900px,calc\(100% - 30px\)\);box-sizing:border-box;/, page);
  }
});
