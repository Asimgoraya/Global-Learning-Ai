'use strict';

// Public-safe Paddle.js configuration for the Global Plus checkout.
// Returns only the client-side token, environment and the offered plan keys
// with their price ids, and only when the whole server-side setup is present
// and consistent. `priceId` is the default plan's price, kept for older pages.

const paddle = require('./_shared/paddle');

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return paddle.send(405, { success: false, error: 'Method not allowed' });
  }
  const config = paddle.loadServerConfig(process.env);
  const webhook = paddle.loadWebhookConfig(process.env);
  const supabase = paddle.loadSupabaseConfig(process.env);
  if (!config.ok || !webhook.ok || !supabase) {
    return paddle.send(200, { success: true, enabled: false, reason: 'admin_configuration_required' });
  }
  return paddle.send(200, {
    success: true,
    enabled: true,
    environment: config.environment,
    clientToken: config.clientToken,
    priceId: config.priceId,
    defaultPlan: config.defaultPlanKey,
    plans: config.planKeys.map(key => ({ key, priceId: config.plans[key] }))
  });
};
