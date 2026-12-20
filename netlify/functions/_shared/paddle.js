'use strict';

// Shared helpers for the Paddle Billing (API v1) integration for Global Plus.
// Secrets are read from server-side environment variables only and are never
// returned in responses or written to logs.

const crypto = require('node:crypto');

const PRODUCT_CODE = 'global_learning_ai';
const PLAN_CODE = 'global_plus';
const SIGNATURE_TOLERANCE_SECONDS = 300;
const REQUEST_TIMEOUT_MS = 15000;
const MAX_WEBHOOK_BYTES = 1024 * 1024;

const API_BASE = Object.freeze({
  sandbox: 'https://sandbox-api.paddle.com',
  production: 'https://api.paddle.com'
});

// Paddle key formats: API keys are pdl_sdbx_apikey_… (sandbox) or pdl_live_apikey_… (live);
// client-side tokens are test_… (sandbox) or live_… (live).
const API_KEY_PREFIX = Object.freeze({ sandbox: 'pdl_sdbx_apikey_', production: 'pdl_live_apikey_' });
const CLIENT_TOKEN_PREFIX = Object.freeze({ sandbox: 'test_', production: 'live_' });

const ID_PATTERNS = Object.freeze({
  price: /^pri_[a-z0-9]{10,64}$/,
  product: /^pro_[a-z0-9]{10,64}$/,
  subscription: /^sub_[a-z0-9]{10,64}$/,
  customer: /^ctm_[a-z0-9]{10,64}$/,
  transaction: /^txn_[a-z0-9]{10,64}$/,
  event: /^evt_[a-z0-9]{10,64}$/
});

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUS_MAP = Object.freeze({
  active: 'active',
  trialing: 'trialing',
  past_due: 'past_due',
  canceled: 'canceled',
  // gla_subscriptions has no "paused" status; a paused subscription has no
  // access, so it is mirrored as expired while provider_status keeps "paused".
  paused: 'expired'
});

const JSON_HEADERS = Object.freeze({
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff'
});

function send(statusCode, data) {
  return { statusCode, headers: { ...JSON_HEADERS }, body: JSON.stringify(data) };
}

function readEnvironment(env) {
  const value = String(env.PADDLE_ENV || '').trim().toLowerCase();
  return value === 'sandbox' || value === 'production' ? value : null;
}

// Full configuration needed to start checkouts and call the Paddle API.
function loadServerConfig(env = process.env) {
  if (String(env.PADDLE_BILLING_ENABLED || '').trim().toLowerCase() !== 'true') {
    return { ok: false, code: 'billing_disabled' };
  }
  const environment = readEnvironment(env);
  if (!environment) return { ok: false, code: 'invalid_environment' };

  const apiKey = String(env.PADDLE_API_KEY || '').trim();
  if (!apiKey) return { ok: false, code: 'missing_api_key' };
  if (!apiKey.startsWith(API_KEY_PREFIX[environment])) {
    return { ok: false, code: 'api_key_environment_mismatch' };
  }

  const clientToken = String(env.PADDLE_CLIENT_TOKEN || '').trim();
  if (!clientToken) return { ok: false, code: 'missing_client_token' };
  if (!clientToken.startsWith(CLIENT_TOKEN_PREFIX[environment]) || !/^[A-Za-z0-9_]{10,200}$/.test(clientToken)) {
    return { ok: false, code: 'client_token_environment_mismatch' };
  }

  const priceId = String(env.PADDLE_GLOBAL_PLUS_PRICE_ID || '').trim();
  if (!ID_PATTERNS.price.test(priceId)) return { ok: false, code: 'missing_price_id' };

  return { ok: true, environment, apiBase: API_BASE[environment], apiKey, clientToken, priceId };
}

// Webhooks keep syncing lifecycle changes even if new checkouts are switched off.
function loadWebhookConfig(env = process.env) {
  const environment = readEnvironment(env);
  if (!environment) return { ok: false, code: 'invalid_environment' };
  const secret = String(env.PADDLE_WEBHOOK_SECRET || '').trim();
  if (secret.length < 16) return { ok: false, code: 'missing_webhook_secret' };
  const priceId = String(env.PADDLE_GLOBAL_PLUS_PRICE_ID || '').trim();
  if (!ID_PATTERNS.price.test(priceId)) return { ok: false, code: 'missing_price_id' };
  return { ok: true, environment, secret, priceId };
}

function loadSupabaseConfig(env = process.env) {
  const url = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!/^https:\/\//.test(url) || !serviceKey) return null;
  return { url, serviceKey };
}

// Parses "ts=1671552777;h1=abc…[;h1=def…]".
function parseSignatureHeader(header) {
  if (typeof header !== 'string' || header.length > 2000) return null;
  let ts = null;
  const signatures = [];
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key === 'ts') ts = value;
    else if (key === 'h1') signatures.push(value);
  }
  if (!ts || !/^\d{1,12}$/.test(ts) || signatures.length === 0) return null;
  return { ts, signatures };
}

function verifyPaddleSignature(rawBody, header, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!Buffer.isBuffer(rawBody)) return { ok: false, reason: 'invalid_body' };
  if (!secret) return { ok: false, reason: 'missing_secret' };
  const parsed = parseSignatureHeader(header);
  if (!parsed) return { ok: false, reason: 'missing_or_malformed_signature' };

  const timestamp = Number(parsed.ts);
  if (!Number.isSafeInteger(timestamp) || Math.abs(nowSeconds - timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
    return { ok: false, reason: 'timestamp_out_of_tolerance' };
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(parsed.ts + ':', 'utf8')
    .update(rawBody)
    .digest();

  // Several h1 values can be present while a secret is being rotated.
  let matched = false;
  for (const candidate of parsed.signatures) {
    if (!/^[0-9a-f]{64}$/i.test(candidate)) continue;
    const provided = Buffer.from(candidate, 'hex');
    if (provided.length === expected.length && crypto.timingSafeEqual(provided, expected)) matched = true;
  }
  return matched ? { ok: true } : { ok: false, reason: 'signature_mismatch' };
}

function getHeader(headers, name) {
  if (!headers || typeof headers !== 'object') return '';
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return typeof value === 'string' ? value : '';
  }
  return '';
}

function rawBodyBuffer(event) {
  const body = typeof event.body === 'string' ? event.body : '';
  return event.isBase64Encoded ? Buffer.from(body, 'base64') : Buffer.from(body, 'utf8');
}

function validId(kind, value) {
  return typeof value === 'string' && ID_PATTERNS[kind].test(value) ? value : null;
}

function isoOrNull(value) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function claimedUserId(customData) {
  const value = customData && typeof customData === 'object' ? customData.supabase_user_id : null;
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value.toLowerCase() : null;
}

function itemPriceIds(items) {
  if (!Array.isArray(items)) return [];
  return items.map(item => ({
    priceId: item?.price?.id || item?.price_id || null,
    productId: item?.price?.product_id || item?.product?.id || null
  }));
}

// Turns a verified Paddle notification into the parameters for gla_apply_paddle_event.
// Returns null if the payload is not a well-formed Paddle event.
function normalizeEvent(payload, { environment, priceId }) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const eventId = validId('event', payload.event_id);
  const eventType = typeof payload.event_type === 'string' && /^[a-z_]+\.[a-z_]+$/.test(payload.event_type)
    ? payload.event_type
    : null;
  const occurredAt = isoOrNull(payload.occurred_at);
  const data = payload.data;
  if (!eventId || !eventType || !occurredAt || !data || typeof data !== 'object') return null;

  const base = {
    p_event_id: eventId,
    p_event_type: eventType,
    p_occurred_at: occurredAt,
    p_environment: environment,
    p_entity_kind: 'other',
    p_ignore_reason: null,
    p_subscription_id: null,
    p_customer_id: validId('customer', data.customer_id),
    p_transaction_id: null,
    p_claimed_user_id: claimedUserId(data.custom_data),
    p_price_id: null,
    p_product_id: null,
    p_status: null,
    p_provider_status: null,
    p_period_start: null,
    p_period_end: null,
    p_scheduled_action: null,
    p_scheduled_effective_at: null,
    p_canceled_at: null,
    p_entity_updated_at: isoOrNull(data.updated_at)
  };

  const ignore = reason => ({ ...base, p_entity_kind: 'other', p_ignore_reason: reason });
  const matchPrice = items => itemPriceIds(items).find(item => item.priceId === priceId) || null;
  const productMatches = Boolean(data.custom_data && data.custom_data.product_code === PRODUCT_CODE);

  if (eventType.startsWith('subscription.')) {
    base.p_subscription_id = validId('subscription', data.id);
    base.p_transaction_id = validId('transaction', data.transaction_id);
    if (!base.p_subscription_id) return ignore('invalid_subscription_id');
    const status = STATUS_MAP[data.status];
    if (!status) return ignore('unsupported_status');
    const item = matchPrice(data.items);
    if (!item) return ignore('price_not_configured_for_global_plus');
    if (!productMatches) return ignore('product_code_mismatch');

    const period = data.current_billing_period && typeof data.current_billing_period === 'object'
      ? data.current_billing_period
      : {};
    const scheduled = data.scheduled_change && typeof data.scheduled_change === 'object'
      ? data.scheduled_change
      : null;
    return {
      ...base,
      p_entity_kind: 'subscription',
      p_price_id: item.priceId,
      p_product_id: validId('product', item.productId),
      p_status: status,
      p_provider_status: String(data.status),
      p_period_start: isoOrNull(period.starts_at),
      p_period_end: isoOrNull(period.ends_at),
      p_scheduled_action: scheduled && ['cancel', 'pause', 'resume'].includes(scheduled.action) ? scheduled.action : null,
      p_scheduled_effective_at: scheduled ? isoOrNull(scheduled.effective_at) : null,
      p_canceled_at: isoOrNull(data.canceled_at)
    };
  }

  if (eventType === 'transaction.completed' || eventType === 'transaction.paid') {
    base.p_transaction_id = validId('transaction', data.id);
    base.p_subscription_id = validId('subscription', data.subscription_id);
    if (!base.p_transaction_id) return ignore('invalid_transaction_id');
    if (!base.p_subscription_id) return { ...base, p_entity_kind: 'other' };
    const item = matchPrice(data.items);
    if (!item) return ignore('price_not_configured_for_global_plus');
    if (!productMatches) return ignore('product_code_mismatch');
    return {
      ...base,
      p_entity_kind: 'transaction',
      p_price_id: item.priceId,
      p_product_id: validId('product', item.productId)
    };
  }

  // Other events (for example transaction.payment_failed or transaction.past_due)
  // are audited; the matching subscription.* event carries the access change.
  base.p_transaction_id = eventType.startsWith('transaction.') ? validId('transaction', data.id) : null;
  base.p_subscription_id = validId('subscription', data.subscription_id);
  return base;
}

function fetchWithTimeout(url, options = {}) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

async function readJson(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

// Verifies the Supabase session from the Authorization header. Never trusts a body user id.
async function verifySupabaseUser(event, supabase) {
  const authHeader = getHeader(event.headers, 'authorization');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || token.length > 4096) {
    return { ok: false, response: send(401, { success: false, error: 'Please sign in with your Global Learning AI account first.' }) };
  }
  try {
    const response = await fetchWithTimeout(supabase.url + '/auth/v1/user', {
      headers: { apikey: supabase.serviceKey, Authorization: 'Bearer ' + token }
    });
    const user = await readJson(response);
    if (!response.ok || typeof user.id !== 'string' || !UUID_PATTERN.test(user.id)) {
      return { ok: false, response: send(401, { success: false, error: 'Your session is invalid or expired. Please sign in again.' }) };
    }
    return { ok: true, user: { id: user.id.toLowerCase(), email: typeof user.email === 'string' ? user.email : null } };
  } catch {
    return { ok: false, response: send(503, { success: false, error: 'Could not verify your account right now.' }) };
  }
}

function supabaseHeaders(supabase, extra = {}) {
  return {
    'Content-Type': 'application/json',
    apikey: supabase.serviceKey,
    Authorization: 'Bearer ' + supabase.serviceKey,
    ...extra
  };
}

async function supabaseSelect(supabase, pathAndQuery) {
  const response = await fetchWithTimeout(supabase.url + '/rest/v1/' + pathAndQuery, {
    headers: supabaseHeaders(supabase)
  });
  const result = await readJson(response);
  if (!response.ok || !Array.isArray(result)) throw new Error('Supabase select failed');
  return result;
}

async function supabaseInsert(supabase, table, row) {
  const response = await fetchWithTimeout(supabase.url + '/rest/v1/' + table, {
    method: 'POST',
    headers: supabaseHeaders(supabase, { Prefer: 'return=minimal' }),
    body: JSON.stringify(row)
  });
  if (!response.ok) throw new Error('Supabase insert failed');
}

async function supabaseRpc(supabase, name, args) {
  const response = await fetchWithTimeout(supabase.url + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: supabaseHeaders(supabase),
    body: JSON.stringify(args)
  });
  const result = await readJson(response);
  if (!response.ok) throw new Error('Supabase RPC failed');
  return result;
}

// Returns the user's Paddle Global Plus subscriptions, newest first.
async function findUserPaddleSubscriptions(supabase, userId, environment) {
  const query = 'gla_subscriptions?select=id,status,provider_subscription_id,provider_customer_id,provider_environment,' +
    'current_period_start,current_period_end,cancel_at_period_end' +
    '&user_id=eq.' + encodeURIComponent(userId) +
    '&provider=eq.paddle&product_code=eq.' + PRODUCT_CODE + '&plan_code=eq.' + PLAN_CODE +
    '&provider_environment=eq.' + encodeURIComponent(environment) +
    '&order=updated_at.desc&limit=5';
  return supabaseSelect(supabase, query);
}

// Mirrors the access rule in consume_photo_studio_credit.
function hasGlobalPlusAccess(row, now = Date.now()) {
  if (!row || !['active', 'trialing'].includes(row.status)) return false;
  const start = Date.parse(row.current_period_start);
  const end = Date.parse(row.current_period_end);
  return Number.isFinite(start) && Number.isFinite(end) && start <= now && end > now;
}

async function paddleRequest(config, method, path, body) {
  const response = await fetchWithTimeout(config.apiBase + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + config.apiKey,
      'Content-Type': 'application/json',
      'Paddle-Version': '1'
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const result = await readJson(response);
  return { ok: response.ok, status: response.status, data: result && result.data ? result.data : null };
}

function parseJsonBody(event) {
  const raw = rawBodyBuffer(event).toString('utf8') || '{}';
  if (raw.length > 10000) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

module.exports = {
  PRODUCT_CODE,
  PLAN_CODE,
  SIGNATURE_TOLERANCE_SECONDS,
  MAX_WEBHOOK_BYTES,
  API_BASE,
  ID_PATTERNS,
  send,
  loadServerConfig,
  loadWebhookConfig,
  loadSupabaseConfig,
  parseSignatureHeader,
  verifyPaddleSignature,
  getHeader,
  rawBodyBuffer,
  normalizeEvent,
  verifySupabaseUser,
  supabaseSelect,
  supabaseInsert,
  supabaseRpc,
  findUserPaddleSubscriptions,
  hasGlobalPlusAccess,
  paddleRequest,
  parseJsonBody,
  validId
};
