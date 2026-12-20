'use strict';

// Paddle Billing webhook (notification destination) for Global Plus.
// URL: /.netlify/functions/paddle-webhook
// Verifies Paddle-Signature over the exact raw body, enforces a 5-minute
// timestamp tolerance, and applies the event atomically and idempotently in
// Supabase before answering 2xx. Any processing failure returns 5xx so Paddle retries.

const paddle = require('./_shared/paddle');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return paddle.send(405, { success: false, error: 'Method not allowed' });
  }

  const webhookConfig = paddle.loadWebhookConfig(process.env);
  const supabase = paddle.loadSupabaseConfig(process.env);
  if (!webhookConfig.ok || !supabase) {
    // 503 makes Paddle retry once the owner finishes configuration.
    return paddle.send(503, { success: false, error: 'Billing webhook is not configured.' });
  }

  const rawBody = paddle.rawBodyBuffer(event);
  if (rawBody.length === 0 || rawBody.length > paddle.MAX_WEBHOOK_BYTES) {
    return paddle.send(400, { success: false, error: 'Invalid webhook body.' });
  }

  const verification = paddle.verifyPaddleSignature(
    rawBody,
    paddle.getHeader(event.headers, 'paddle-signature'),
    webhookConfig.secret
  );
  if (!verification.ok) {
    console.warn('Paddle webhook rejected:', verification.reason);
    return paddle.send(401, { success: false, error: 'Invalid signature.' });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return paddle.send(400, { success: false, error: 'Invalid JSON.' });
  }

  const args = paddle.normalizeEvent(payload, webhookConfig);
  if (!args) {
    return paddle.send(400, { success: false, error: 'Unrecognised event payload.' });
  }

  try {
    const result = await paddle.supabaseRpc(supabase, 'gla_apply_paddle_event', args);
    const row = Array.isArray(result) ? result[0] : null;
    if (!row || typeof row.result_outcome !== 'string') throw new Error('Unexpected RPC result');
    if (row.result_outcome === 'ignored') {
      console.warn('Paddle event recorded but not applied:', args.p_event_type, row.result_reason);
    }
    return paddle.send(200, { success: true, outcome: row.result_outcome });
  } catch {
    console.error('Paddle webhook processing failed for event type', args.p_event_type);
    return paddle.send(500, { success: false, error: 'Processing failed; please retry.' });
  }
};
