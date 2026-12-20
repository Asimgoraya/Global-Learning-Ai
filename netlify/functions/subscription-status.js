'use strict';

// Returns the signed-in user's Global Plus status as mirrored from webhooks.
// Uses the same access rule as consume_photo_studio_credit.

const paddle = require('./_shared/paddle');

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return paddle.send(405, { success: false, error: 'Method not allowed' });
  }
  const supabase = paddle.loadSupabaseConfig(process.env);
  if (!supabase) return paddle.send(503, { success: false, error: 'Account service is not configured.' });

  const auth = await paddle.verifySupabaseUser(event, supabase);
  if (!auth.ok) return auth.response;

  let rows;
  try {
    rows = await paddle.supabaseSelect(
      supabase,
      'gla_subscriptions?select=status,provider,provider_subscription_id,current_period_start,current_period_end,cancel_at_period_end' +
        '&user_id=eq.' + encodeURIComponent(auth.user.id) +
        '&product_code=eq.' + paddle.PRODUCT_CODE + '&plan_code=eq.' + paddle.PLAN_CODE +
        '&order=updated_at.desc&limit=10'
    );
  } catch {
    return paddle.send(503, { success: false, error: 'Could not load your subscription right now.' });
  }

  const activeRow = rows.find(row => paddle.hasGlobalPlusAccess(row));
  const latest = activeRow || rows[0] || null;
  return paddle.send(200, {
    success: true,
    plan: activeRow ? 'global_plus' : 'free',
    hasAccess: Boolean(activeRow),
    subscription: latest ? {
      status: latest.status,
      provider: latest.provider,
      currentPeriodEnd: latest.current_period_end,
      cancelAtPeriodEnd: Boolean(latest.cancel_at_period_end),
      manageable: latest.provider === 'paddle' && Boolean(latest.provider_subscription_id)
    } : null
  });
};
