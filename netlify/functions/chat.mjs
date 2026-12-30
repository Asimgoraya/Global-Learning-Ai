import flags from './_shared/feature-flags.js';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { resolveServerSupabase, isServiceKeyRejected } = require('./_shared/server-supabase');

// Prefer the model that currently has unused Free Tier quota in the owner's AI Studio project.
const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3.8-flash';
const MAX_MESSAGE_LENGTH = 12000;
const MAX_BODY_BYTES = 5_000_000;
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 3.5 * 1024 * 1024;
const MAX_TEXT_ATTACHMENT_BYTES = 256 * 1024;
const ALLOWED_ATTACHMENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'text/plain', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/aac', 'audio/flac', 'audio/mp4', 'video/mp4', 'video/mov', 'video/webm']);
const REQUEST_TIMEOUT_MS = 12000;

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

function validateAttachments(value) {
  if (value === undefined) return { ok: true, attachments: [] };
  if (!Array.isArray(value) || value.length > MAX_ATTACHMENTS) return { ok: false, error: 'Please attach no more than 5 files.' };
  const attachments = [];
  let totalBytes = 0;
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return { ok: false, error: 'One of the attachments is invalid.' };
    const name = typeof item.name === 'string' ? item.name.replaceAll('/', '_').replaceAll('\\', '_').replace(/[\x00-\x1f]/g, '_').slice(0, 120) : '';
    const mimeType = typeof item.mimeType === 'string' ? item.mimeType.toLowerCase() : '';
    const encoded = typeof item.data === 'string' ? item.data : '';
    if (!name || !ALLOWED_ATTACHMENT_TYPES.has(mimeType) || !encoded || encoded.length > 4_950_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) return { ok: false, error: 'Supported files: PDF, JPG, PNG, WebP, HEIC, HEIF, plain text, MP3, WAV, OGG, AAC, FLAC, M4A, MP4, MOV and WebM.' };
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.toString('base64') !== encoded) return { ok: false, error: 'The attachment encoding is invalid.' };
    totalBytes += bytes.length;
    if (!bytes.length || bytes.length > MAX_ATTACHMENT_BYTES || totalBytes > MAX_ATTACHMENT_BYTES) return { ok: false, error: 'Attachments must total no more than 3.5 MB. Please choose a smaller file.' };
    if (mimeType === 'application/pdf' && bytes.subarray(0, 5).toString('ascii') !== '%PDF-') return { ok: false, error: 'The selected PDF does not appear to be a valid PDF file.' };
    if (mimeType === 'image/png' && bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return { ok: false, error: 'The selected PNG image is invalid.' };
    if (mimeType === 'image/jpeg' && !(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) return { ok: false, error: 'The selected JPEG image is invalid.' };
    if (mimeType === 'image/webp' && (bytes.subarray(0, 4).toString('ascii') !== 'RIFF' || bytes.subarray(8, 12).toString('ascii') !== 'WEBP')) return { ok: false, error: 'The selected WebP image is invalid.' };
    if ((mimeType === 'image/heic' || mimeType === 'image/heif') && (bytes.subarray(4, 8).toString('ascii') !== 'ftyp' || !['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(bytes.subarray(8, 12).toString('ascii')))) return { ok: false, error: 'The selected HEIC/HEIF image is invalid.' };
    if (mimeType === 'text/plain' && (bytes.length > MAX_TEXT_ATTACHMENT_BYTES || bytes.includes(0))) return { ok: false, error: 'Text files must be under 256 KB and contain plain text.' };
    if (mimeType === 'audio/mpeg' && !(bytes.subarray(0, 3).toString('ascii') === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))) return { ok: false, error: 'The selected MP3 audio file is invalid.' };
    if (mimeType === 'audio/wav' && (bytes.subarray(0, 4).toString('ascii') !== 'RIFF' || bytes.subarray(8, 12).toString('ascii') !== 'WAVE')) return { ok: false, error: 'The selected WAV audio file is invalid.' };
    if (mimeType === 'audio/ogg' && bytes.subarray(0, 4).toString('ascii') !== 'OggS') return { ok: false, error: 'The selected OGG audio file is invalid.' };
    if (mimeType === 'audio/aac' && !(bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0)) return { ok: false, error: 'The selected AAC audio file is invalid.' };
    if (mimeType === 'audio/flac' && bytes.subarray(0, 4).toString('ascii') !== 'fLaC') return { ok: false, error: 'The selected FLAC audio file is invalid.' };
    if ((mimeType === 'audio/mp4' || mimeType === 'video/mp4' || mimeType === 'video/mov') && bytes.subarray(4, 8).toString('ascii') !== 'ftyp') return { ok: false, error: 'The selected MP4, MOV or M4A media file is invalid.' };
    if (mimeType === 'video/webm' && bytes.subarray(0, 4).toString('hex') !== '1a45dfa3') return { ok: false, error: 'The selected WebM video file is invalid.' };
    attachments.push({ name, mimeType, bytes });
  }
  return { ok: true, attachments };
}

function buildGeminiParts(message, attachments) {
  const parts = [{ text: message }];
  for (const file of attachments) {
    if (file.mimeType === 'text/plain') parts.push({ text: '\n\nATTACHED TEXT FILE (' + file.name + '):\n' + file.bytes.toString('utf8') });
    else parts.push({ inline_data: { mime_type: file.mimeType, data: file.bytes.toString('base64') } });
  }
  return parts;
}

async function askGemini(message, model, apiKey, attachments = []) {
  const baseUrl = (process.env.GOOGLE_GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
  const url = baseUrl + '/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
  const response = await timedFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: buildGeminiParts(message, attachments) }],
      generationConfig: { maxOutputTokens: attachments.length ? 4096 : 1024, temperature: 0.7 }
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
    const checkedAttachments = validateAttachments(body.attachments);
    if (!checkedAttachments.ok) return send(400, { success: false, error: checkedAttachments.error });
    const attachments = checkedAttachments.attachments;
    if (!message && !attachments.length) return send(400, { success: false, error: 'Please enter a question or attach a file.' });
    const learnerMessage = message || 'Please read the attached file and provide a clear summary. If it contains questions or exercises, help solve them step by step. Reply in simple Urdu unless the document or user asks for another language.';
    const hasMedia = attachments.some(file => file.mimeType.startsWith('audio/') || file.mimeType.startsWith('video/'));
    const mediaInstruction = hasMedia
      ? ' MEDIA TRANSCRIPTION: For every attached audio or video file, transcribe the audible speech as accurately as possible in its original language. If practical, add approximate timestamps and identify speakers only when clearly distinguishable. Then provide a concise summary and key points. Never invent speech; clearly state if the audio is unclear, silent or unsupported.'
      : '';

    const limit = await consumeRateLimit(db, userId);
    if (!limit.allowed) return send(429, { success: false, error: 'You have reached the AI Chat limit of 20 messages per minute. Please wait and try again.' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return send(503, { success: false, error: 'AI assistant is not configured on the server.' });

    let reply;
    try {
      reply = await askGemini(learnerMessage + mediaInstruction, PRIMARY_MODEL, apiKey, attachments);
    } catch (error) {
      // Never retry quota/auth/model errors. Retry only transient provider failures, with a bounded timeout.
      if (![500, 502, 503, 504].includes(error.status) && !isTimeout(error)) throw error;
      reply = await askGemini(learnerMessage + mediaInstruction, FALLBACK_MODEL, apiKey, attachments);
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

export { validateAttachments, buildGeminiParts, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS };
