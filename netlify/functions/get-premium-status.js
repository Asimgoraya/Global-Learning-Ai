const p = require("./_shared/pi-mainnet");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return p.send(405, { error: "Method not allowed." });
  try {
    const auth = await p.authenticatePi(p.getBearer(event));
    if (auth.error) return auth.error;

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return p.send(503, { error: "Premium database service is not configured." });
    }

    const url = new URL(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/pi_premium_subscriptions`);
    url.searchParams.set("select", "starts_at,expires_at,last_payment_id");
    url.searchParams.set("pi_uid", `eq.${auth.user.uid}`);
    url.searchParams.set("limit", "1");

    const response = await fetch(url, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
    });
    const rows = await response.json().catch(() => null);
    if (!response.ok || !Array.isArray(rows)) {
      return p.send(502, { error: "Premium status could not be loaded." });
    }

    const subscription = rows[0] || null;
    const active = !!subscription && Date.parse(subscription.expires_at) > Date.now();
    return p.send(200, {
      success: true,
      premium: active,
      expiresAt: subscription?.expires_at || null,
      message: active ? "Premium is active." : "No active Premium subscription."
    });
  } catch (error) {
    console.error("Premium status error:", error.name || "Error");
    return p.send(500, { error: "Premium status check failed." });
  }
};
