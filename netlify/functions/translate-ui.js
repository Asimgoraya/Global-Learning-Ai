'use strict';

// Optional machine-translation adapter for additional interface languages.
//
// It is OFF unless the owner sets all of:
//   TRANSLATION_ADAPTER_ENABLED=true
//   TRANSLATION_PROVIDER=deepl | google
//   TRANSLATION_API_KEY=<secret, server-only>
//   TRANSLATION_ADAPTER_LANGUAGES=<comma-separated codes the owner allows, e.g. "am,yo,km">
//
// Safety:
// - The key is only read here on the server and is never returned, logged or sent to the browser.
// - Only the site's own English interface catalog (locales/en.json) is translated. Callers cannot
//   submit their own text, so this cannot be used as a free translation proxy.
// - Only owner-allowed languages are served, and responses are cached on Netlify's CDN, so the
//   provider is called at most once per language per cache period.
// - Strings whose {placeholders} do not survive translation are dropped (English fallback).

const english = require('../../locales/en.json');

const LANGUAGE_PATTERN = /^[a-z]{2,3}(-[A-Za-z]{4})?(-[A-Z]{2})?$/;
const BATCH_SIZE = 50;
const REQUEST_TIMEOUT_MS = 20000;

function send(statusCode, data, headers) {
  return {
    statusCode,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}),
    body: JSON.stringify(data)
  };
}

function loadConfig(env) {
  const enabled = String(env.TRANSLATION_ADAPTER_ENABLED || '').trim().toLowerCase() === 'true';
  const provider = String(env.TRANSLATION_PROVIDER || '').trim().toLowerCase();
  const apiKey = String(env.TRANSLATION_API_KEY || '').trim();
  const languages = String(env.TRANSLATION_ADAPTER_LANGUAGES || '')
    .split(',').map((code) => code.trim()).filter((code) => LANGUAGE_PATTERN.test(code));
  if (!enabled) return { ok: false, reason: 'disabled' };
  if (!['deepl', 'google'].includes(provider)) return { ok: false, reason: 'provider_not_configured' };
  if (!apiKey) return { ok: false, reason: 'credentials_not_configured' };
  if (!languages.length) return { ok: false, reason: 'no_languages_allowed' };
  return { ok: true, provider, apiKey, languages };
}

const escapeXml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescapeXml = (text) => text
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&');
const placeholders = (text) => (text.match(/\{[a-zA-Z]+\}/g) || []).sort().join(',');

// Placeholders are wrapped in a tag the provider is told not to translate.
function protect(text, provider) {
  return escapeXml(text).replace(/\{([a-zA-Z]+)\}/g, (whole) => (provider === 'deepl'
    ? '<x>' + whole + '</x>'
    : '<span translate="no">' + whole + '</span>'));
}

function unprotect(text) {
  return unescapeXml(text.replace(/<x>(\{[a-zA-Z]+\})<\/x>/g, '$1').replace(/<span translate="no">(\{[a-zA-Z]+\})<\/span>/g, '$1'));
}

async function translateBatch(config, texts, target, fetchImpl) {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  if (config.provider === 'deepl') {
    const base = config.apiKey.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
    const response = await fetchImpl(base + '/v2/translate', {
      method: 'POST',
      signal,
      headers: { Authorization: 'DeepL-Auth-Key ' + config.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: texts, source_lang: 'EN', target_lang: target.toUpperCase(), tag_handling: 'xml', ignore_tags: ['x'] })
    });
    if (!response.ok) throw new Error('provider_status_' + response.status);
    const data = await response.json();
    return (data.translations || []).map((item) => item && item.text);
  }
  const response = await fetchImpl('https://translation.googleapis.com/language/translate/v2', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': config.apiKey },
    body: JSON.stringify({ q: texts, source: 'en', target, format: 'html' })
  });
  if (!response.ok) throw new Error('provider_status_' + response.status);
  const data = await response.json();
  return ((data.data && data.data.translations) || []).map((item) => item && item.translatedText);
}

async function translateCatalog(config, target, fetchImpl) {
  const entries = Object.entries(english.messages);
  const messages = {};
  for (let start = 0; start < entries.length; start += BATCH_SIZE) {
    const batch = entries.slice(start, start + BATCH_SIZE);
    const results = await translateBatch(config, batch.map(([, text]) => protect(text, config.provider)), target, fetchImpl);
    batch.forEach(([key, source], index) => {
      if (typeof results[index] !== 'string') return;
      const text = unprotect(results[index]).trim();
      if (text && placeholders(text) === placeholders(source)) messages[key] = text;
    });
  }
  return messages;
}

async function handle(event, env, fetchImpl) {
  if (event.httpMethod !== 'GET') return send(405, { success: false, error: 'Method not allowed' });
  const config = loadConfig(env);
  if (!config.ok) return send(503, { success: false, enabled: false, reason: config.reason });
  const lang = String((event.queryStringParameters && event.queryStringParameters.lang) || '').trim();
  if (!LANGUAGE_PATTERN.test(lang) || !config.languages.includes(lang)) {
    return send(404, { success: false, error: 'Language is not offered by the translation adapter.' });
  }
  try {
    const messages = await translateCatalog(config, lang, fetchImpl);
    return send(200, {
      success: true,
      _meta: { code: lang, status: 'machine', reviewed: false, provider: config.provider },
      messages
    }, {
      'Cache-Control': 'public, max-age=3600',
      'Netlify-CDN-Cache-Control': 'public, durable, max-age=604800, stale-while-revalidate=86400'
    });
  } catch (error) {
    // Never include provider responses or credentials in logs or responses.
    console.error('Translation adapter failed:', error && error.name === 'TimeoutError' ? 'timeout' : String(error && error.message).slice(0, 40));
    return send(502, { success: false, error: 'Translation is not available right now.' });
  }
}

exports.handler = (event) => handle(event, process.env, globalThis.fetch);
exports._test = { handle, loadConfig, protect, unprotect, placeholders };
