'use strict';

// Schedules cancellation of the signed-in user's own Global Plus subscription
// at the end of the current billing period. The database is updated only by
// the resulting subscription.updated / subscription.canceled webhooks.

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

  const body = paddle.parseJsonBody(event);
  if (!body) return paddle.send(400, { success: false, error: 'Invalid request body' });
  const requestedId = body.subscriptionId === undefined ? null : paddle.validId('subscription', body.subscriptionId);
  if (body.subscriptionId !== undefined && !requestedId) {
    return paddle.send(400, { success: false, error: 'Invalid subscription id' });
  }

  let rows;
  try {
    rows = await paddle.findUserPaddleSubscriptions(supabase, auth.user.id, config.environment);
  } catch {
    return paddle.send(503, { success: false, error: 'Could not load your subscription right now.' });
  }
  const cancellable = rows.filter(row =>
    ['active', 'trialing', 'past_due'].includes(row.status) && paddle.validId('subscription', row.provider_subscription_id)
  );
  const target = requestedId
    ? cancellable.find(row => row.provider_subscription_id === requestedId)
    : cancellable[0];
  if (!target) {
    // Same answer whether the id belongs to someone else or does not exist.
    return paddle.send(404, { success: false, error: 'No cancellable Global Plus subscription was found for you.' });
  }
  if (target.cancel_at_period_end) {
    return paddle.send(200, { success: true, alreadyScheduled: true, effectiveAt: target.current_period_end });
  }

  try {
    const result = await paddle.paddleRequest(
      config,
      'POST',
      '/subscriptions/' + encodeURIComponent(target.provider_subscription_id) + '/cancel',
      { effective_from: 'next_billing_period' }
    );
    if (!result.ok || !result.data) throw new Error('Cancel failed');
    const scheduled = result.data.scheduled_change;
    return paddle.send(200, {
      success: true,
      scheduled: true,
      effectiveAt: scheduled && typeof scheduled.effective_at === 'string' ? scheduled.effective_at : null
    });
  } catch {
    return paddle.send(502, { success: false, error: 'Could not schedule cancellation. Please try again later.' });
  }
};
