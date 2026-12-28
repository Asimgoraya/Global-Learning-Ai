'use strict';

const p = require("./_shared/pi-mainnet");
const { resolveServerSupabase } = require("./_shared/server-supabase");

const SUPABASE_TIMEOUT_MS = 15000;

function isTimeout(error) {
  return error &&
    (error.name === "TimeoutError" || error.name === "AbortError");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return p.send(405, {
      error: "Method not allowed."
    });
  }

  try {
    // Premium status only needs the authenticated Pi user's UID.
    // The Pi Mainnet server API key is required for payment operations,
    // not for verifying the user's access token with /me.
    const auth = await p.authenticatePi(p.getBearer(event));

    if (auth.error) {
      return auth.error;
    }

    const db = resolveServerSupabase();
    const supabaseUrl = db.url;
    const serviceKey = db.serviceKey;

    if (!db.ok) {
      return p.send(503, {
        error: "Premium database service is not configured."
      });
    }

    const query = new URLSearchParams({
      select: "starts_at,expires_at",
      pi_uid: `eq.${auth.user.uid}`,
      expires_at: `gt.${new Date().toISOString()}`,
      limit: "1"
    });

    const response = await fetch(
      `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/pi_premium_subscriptions?${query}`,
      {
        signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Cache-Control": "no-store"
        }
      }
    );

    let rows = null;

    try {
      rows = await response.json();
    } catch {
      rows = null;
    }

    if (!response.ok || !Array.isArray(rows)) {
      return p.send(502, {
        error: "Could not retrieve Premium subscription status."
      });
    }

    const subscription = rows[0] || null;

    return p.send(200, {
      success: true,
      active: Boolean(subscription),
      subscription
    });

  } catch (error) {
    console.error(
      "Premium status error:",
      error.name || "Error"
    );

    if (isTimeout(error)) {
      return p.send(504, {
        error: "Premium status check timed out. Please try again."
      });
    }

    return p.send(500, {
      error: "Premium status check failed."
    });
  }
};
