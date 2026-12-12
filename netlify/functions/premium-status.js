const p = require("./_shared/pi-mainnet");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return p.send(405, { error: "Method not allowed." });
  try {
    const { apiKey } = p.getMainnetConfig();
    void apiKey; // Confirms this endpoint is deployed with the Mainnet configuration.
    const auth = await p.authenticatePi(p.getBearer(event));
    if (auth.error) return auth.error;

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return p.send(503, { error: "Premium database service is not configured." });
    }

    const query = new URLSearchParams({
      select: "starts_at,expires_at",
      pi_uid: `eq.${auth.user.uid}`,
      expires_at: `gt.${new Date().toISOString()}`,
      limit: "1"
    });
    const response = await fetch(
      `${supabaseUrl.replace(/\/$/, "")}/rest/v1/pi_premium_subscriptions?${query}`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Cache-Control": "no-store"
        }
      }
    );
    let rows = null;
    try { rows = await response.json(); } catch {}
    if (!response.ok || !Array.isArray(rows)) {
      return p.send(502, { error: "Could not retrieve Premium subscription status." });
    }
    const subscription = rows[0] || null;
    return p.send(200, {
      success: true,
      active: Boolean(subscription),
      subscription
    });
  } catch (error) {
    console.error("Premium status error:", error.name || "Error");
    return p.send(500, { error: "Premium status check failed." });
  }
};
