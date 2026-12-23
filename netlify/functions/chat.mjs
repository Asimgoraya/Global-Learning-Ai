import flags from './_shared/feature-flags.js';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { resolveServerSupabase, isServiceKeyRejected } = require('./_shared/server-supabase');

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3.8-flash';
const MAX_MESSAGE_LENGTH = 12000;
const MAX_BODY_BYTES = 50000;
const REQUEST_TIMEOUT_MS = 25000;

function send(statusCode, data) {
  return new Response(JSON.stringify(data), {
    status: statusCode,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}

function isTimeout(error) {
  return Boolean(error && ['AbortError', 'TimeoutError'].includes(error.name));
}

async function timedFetch(url, options = {}) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

async function authenticate(req, db) {
  const authorization = req.headers.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  if (!token || !db.ok) return null;

  const response = await timedFetch(db.url.replace(/\/+$/, '') + '/auth/v1/user', {
    headers: { apikey: db.serviceKey, Authorization: 'Bearer ' + token }
  });
  if (isServiceKeyRejected(response)) throw new Error('supabase-service-key-rejected');
  if (!response.ok) return null;
  const user = await response.json().catch(() => ({}));
  return typeof user.id === 'string' ? user.id : null;
}

async function consumeRateLimit(db, userId) {
  const response = await timedFetch(db.url.replace(/\/+$/, '') + '/rest/v1/rpc/consume_ai_chat_request', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: db.serviceKey,
      Authorization: 'Bearer ' + db.serviceKey
    },
    body: JSON.stringify({ p_user_id: userId })
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(result) || !result[0] || typeof result[0].allowed !== 'boolean') {
    throw new Error('ai-chat-rate-limit-unavailable');
  }
  return result[0];
}

async function askGemini(message, model, apiKey) {
  const baseUrl = (process.env.GOOGLE_GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
  const url = baseUrl + '/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
  const response = await timedFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: message }] }],
      generationConfig: { maxOutputTokens: 1024, temperature: 0.7 }
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error?.message || 'Gemini API request failed.');
    error.status = response.status;
    throw error;
  }
  const reply = data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim();
  if (!reply) throw new Error('Gemini returned an empty response.');
  return reply;
}

export default async function handler(req) {
  if (req.method !== 'POST') return send(405, { success: false, error: 'Method not allowed.' });
  if (!flags.isEnabled('aiChat')) {
    return send(503, { success: false, error: 'The AI assistant is not enabled on this deployment.' });
  }

  const db = resolveServerSupabase();
  if (!db.ok) return send(503, { success: false, error: 'Account service is not configured.' });

  let userId;
  try {
    userId = await authenticate(req, db);
  } catch (error) {
    console.error('AI Chat account verification failed:', error.message);
    return send(isTimeout(error) ? 504 : 503, { success: false, error: 'Could not verify your account right now.' });
  }
  if (!userId) return send(401, { success: false, error: 'Please sign in with your Global Learning AI account first.' });

  try {
    const rawBody = await req.text();
    if (!rawBody) return send(400, { success: false, error: 'Request body is required.' });
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) return send(413, { success: false, error: 'Request body is too large.' });

    let body;
    try { body = JSON.parse(rawBody); } catch { return send(400, { success: false, error: 'Invalid JSON request.' }); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return send(400, { success: false, error: 'Invalid JSON request.' });

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) return send(400, { success: false, error: 'Please enter a message.' });
    if (message.length > MAX_MESSAGE_LENGTH) {
      return send(413, { success: false, error: `Message is too long. Maximum is ${MAX_MESSAGE_LENGTH} characters.` });
    }

    const limit = await consumeRateLimit(db, userId);
    if (!limit.allowed) return send(429, { success: false, error: 'You have reached the AI Chat limit of 20 messages per minute. Please wait and try again.' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return send(503, { success: false, error: 'AI assistant is not configured on the server.' });

    let reply;
    try {
      reply = await askGemini(message, PRIMARY_MODEL, apiKey);
    } catch (error) {
      if (![429, 500, 502, 503, 504].includes(error.status) && !isTimeout(error)) throw error;
      reply = await askGemini(message, FALLBACK_MODEL, apiKey);
    }
    return send(200, { success: true, reply });
  } catch (error) {
    console.error('Gemini chat error:', { name: error.name, status: error.status });
    const status = isTimeout(error) ? 504 : 503;
    return send(status, {
      success: false,
      error: isTimeout(error) ? 'The AI assistant took too long to respond. Please try again.' : 'The AI assistant could not respond right now. Please try again.'
    });
  }
}
