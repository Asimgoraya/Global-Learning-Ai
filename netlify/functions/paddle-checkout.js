'use strict';

// Starts a Global Plus checkout for the signed-in Supabase user.
// The server creates the Paddle transaction with the configured price and
// custom_data containing the verified user id. Client-supplied prices,
// amounts, products or user ids are ignored. Access is granted only by webhook.

const paddle = require('./_shared/paddle');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return paddle.send(405, { success: false, error: 'Method not allowed' });
  }

  const config = paddle.loadServerConfig(process.env);
  const webhook = paddle.loadWebhookConfig(process.env);
  const supabase = paddle.loadSupabaseConfig(process.env);
  if (!config.ok || !webhook.ok || !supabase) {
    return paddle.send(503, {
      success: false,
      code: 'admin_configuration_required',
      error: 'Global Plus checkout is not available yet.'
    });
  }

  const auth = await paddle.verifySupabaseUser(event, supabase);
  if (!auth.ok) return auth.response;
  const userId = auth.user.id;

  try {
    const existing = await paddle.findUserPaddleSubscriptions(supabase, userId, config.environment);
    const current = existing.find(row =>
      paddle.hasGlobalPlusAccess(row) || (row.status === 'past_due' && row.provider_subscription_id)
    );
    if (current) {
      return paddle.send(409, {
        success: false,
        code: 'already_subscribed',
        error: 'You already have a Global Plus subscription. Use Manage billing instead.'
      });
    }
  } catch {
    return paddle.send(503, { success: false, error: 'Could not check your subscription right now.' });
  }

  let transaction;
  try {
    const created = await paddle.paddleRequest(config, 'POST', '/transactions', {
      items: [{ price_id: config.priceId, quantity: 1 }],
      collection_mode: 'automatic',
      custom_data: {
        supabase_user_id: userId,
        product_code: paddle.PRODUCT_CODE,
        plan_code: paddle.PLAN_CODE
      }
    });
    transaction = created.ok && created.data ? created.data : null;
  } catch {
    transaction = null;
  }
  const transactionId = transaction ? paddle.validId('transaction', transaction.id) : null;
  if (!transactionId) {
    console.error('Paddle transaction creation failed');
    return paddle.send(502, { success: false, error: 'Could not start checkout. Please try again later.' });
  }

  try {
    await paddle.supabaseInsert(supabase, 'gla_paddle_checkout_sessions', {
      transaction_id: transactionId,
      user_id: userId,
      product_code: paddle.PRODUCT_CODE,
      plan_code: paddle.PLAN_CODE,
      price_id: config.priceId,
      paddle_environment: config.environment
    });
  } catch {
    // Without a stored binding the webhook could not attach the subscription to
    // this user, so the checkout is not handed to the browser.
    return paddle.send(503, { success: false, error: 'Could not start checkout. Please try again later.' });
  }

  return paddle.send(200, {
    success: true,
    transactionId,
    environment: config.environment,
    clientToken: config.clientToken
  });
};
