'use strict';

// Creates a Paddle customer portal session for the signed-in user's own
// Global Plus subscription and returns the portal URL.

const paddle = require('./_shared/paddle');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return paddle.send(405, { success: false, error: 'Method not allowed' });
  }
  const config = paddle.loadServerConfig(process.env);
  const supabase = paddle.loadSupabaseConfig(process.env);
  if (!config.ok || !supabase) {
    return paddle.send(503, { success: false, code: 'admin_configuration_required', error: 'Billing management is not available yet.' });
  }

  const auth = await paddle.verifySupabaseUser(event, supabase);
  if (!auth.ok) return auth.response;

  let rows;
  try {
    rows = await paddle.findUserPaddleSubscriptions(supabase, auth.user.id, config.environment);
  } catch {
    return paddle.send(503, { success: false, error: 'Could not load your subscription right now.' });
  }
  // Only rows owned by the verified user are ever considered.
  const row = rows.find(item => paddle.validId('customer', item.provider_customer_id));
  if (!row) {
    return paddle.send(404, { success: false, error: 'No Global Plus billing account was found for you.' });
  }

  const subscriptionIds = rows
    .filter(item => item.provider_customer_id === row.provider_customer_id)
    .map(item => paddle.validId('subscription', item.provider_subscription_id))
    .filter(Boolean);

  try {
    const result = await paddle.paddleRequest(
      config,
      'POST',
      '/customers/' + encodeURIComponent(row.provider_customer_id) + '/portal-sessions',
      { subscription_ids: subscriptionIds }
    );
    const url = result.ok && result.data && result.data.urls && result.data.urls.general
      ? result.data.urls.general.overview
      : null;
    if (typeof url !== 'string' || !/^https:\/\//.test(url)) throw new Error('No portal URL');
    return paddle.send(200, { success: true, url });
  } catch {
    return paddle.send(502, { success: false, error: 'Could not open billing management. Please try again later.' });
  }
};
