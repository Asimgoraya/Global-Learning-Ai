const PI_API_BASE = "https://api.minepi.com/v2";
const EXPECTED_NETWORK = "Pi Network";
const EXPECTED_PRODUCT = "global-learning-ai";
const EXPECTED_AMOUNT = 1;

const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

function send(statusCode, data) {
  return { statusCode, headers, body: JSON.stringify(data) };
}

function parseBody(event) {
  let raw = event.body || "{}";
  if (event.isBase64Encoded) raw = Buffer.from(raw, "base64").toString("utf8");
  try {
    const body = JSON.parse(raw);
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

function getBearer(event) {
  const h = event.headers || {};
  const value = h.authorization || h.Authorization || "";
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    let data = null;
    try { data = await response.json(); } catch {}
    return { response, data };
  } finally {
    clearTimeout(timer);
  }
}

// New Pi payments can only be approved when the owner explicitly opens them.
// Completion, cancellation and Premium status stay available so that any
// payment already in flight can still be resolved safely.
function paymentsEnabled() {
  return process.env.PI_PAYMENTS_ENABLED === "true";
}

function paymentsClosedResponse() {
  return send(503, {
    error: "Pi payments are not open yet. No payment was approved and no Pi was charged."
  });
}

function getMainnetConfig() {
  const apiKey = process.env.PI_MAINNET_API_KEY;
  if (!apiKey) throw new Error("PI_MAINNET_API_KEY is not configured.");
  return { apiKey };
}

async function authenticatePi(accessToken) {
  if (!accessToken) {
    return { error: send(401, { error: "Pi authentication is required." }) };
  }
  const result = await fetchJson(`${PI_API_BASE}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!result.response.ok || !result.data?.uid) {
    return { error: send(401, { error: "Pi session could not be verified." }) };
  }
  return { user: result.data };
}

async function getPayment(paymentId, apiKey) {
  const result = await fetchJson(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Key ${apiKey}` }
  });
  if (!result.response.ok || result.data?.identifier !== paymentId) {
    return {
      error: send(result.response.ok ? 502 : result.response.status, {
        error: "Pi payment could not be verified."
      })
    };
  }
  return { payment: result.data };
}

function validatePayment(payment, uid) {
  if (!payment || payment.user_uid !== uid) {
    return send(403, { error: "This payment belongs to another Pi user." });
  }
  if (payment.direction !== "user_to_app") {
    return send(400, { error: "Invalid payment direction." });
  }
  if (payment.network !== EXPECTED_NETWORK) {
    return send(400, { error: "Only Pi Mainnet payments are accepted." });
  }
  if (payment.metadata?.product !== EXPECTED_PRODUCT) {
    return send(400, { error: "Payment product does not match." });
  }
  if (typeof payment.amount !== "number" ||
      Math.abs(payment.amount - EXPECTED_AMOUNT) > 1e-9) {
    return send(400, { error: "Premium subscription costs exactly 1 Pi." });
  }
  return null;
}

function isCancelled(payment) {
  return payment?.status?.cancelled === true ||
    payment?.status?.user_cancelled === true;
}

function hasVerifiedTransaction(payment, txid) {
  return payment?.status?.transaction_verified === true &&
    payment?.transaction?.verified === true &&
    typeof payment?.transaction?.txid === "string" &&
    payment.transaction.txid.length > 0 &&
    (!txid || payment.transaction.txid === txid);
}

async function grantPremium(payment, uid) {
  if (isCancelled(payment) ||
      payment?.status?.developer_completed !== true ||
      !hasVerifiedTransaction(payment)) {
    return {
      error: send(409, {
        error: "Premium can only be granted for a completed, verified Pi payment."
      })
    };
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return { error: send(503, { error: "Premium database service is not configured." }) };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(
      `${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/grant_pi_premium_subscription`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`
        },
        body: JSON.stringify({
          p_payment_id: payment.identifier,
          p_pi_uid: uid,
          p_txid: payment.transaction.txid,
          p_amount: payment.amount,
          p_network: payment.network,
          p_product: payment.metadata?.product
        })
      }
    );

    let data = null;
    try { data = await response.json(); } catch {}

    if (!response.ok || !Array.isArray(data) || !data[0] ||
        typeof data[0].granted !== "boolean" ||
        !data[0].subscription_expires_at) {
      return {
        error: send(502, {
          error: "Pi payment is completed, but Premium activation needs a safe retry or administrator review."
        })
      };
    }

    return {
      subscription: data[0],
      alreadyGranted: data[0].granted === false
    };
  } catch (error) {
    return {
      error: send(error.name === "AbortError" ? 504 : 502, {
        error: error.name === "AbortError"
          ? "Premium database request timed out; verify payment status before retrying."
          : "Premium database activation could not be confirmed."
      })
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  PI_API_BASE,
  EXPECTED_NETWORK,
  EXPECTED_PRODUCT,
  EXPECTED_AMOUNT,
  send,
  parseBody,
  getBearer,
  fetchJson,
  getMainnetConfig,
  paymentsEnabled,
  paymentsClosedResponse,
  authenticatePi,
  getPayment,
  validatePayment,
  isCancelled,
  hasVerifiedTransaction,
  grantPremium
};
