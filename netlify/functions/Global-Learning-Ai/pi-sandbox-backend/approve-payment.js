const PI_API_BASE = "https://api.minepi.com/v2";
const EXPECTED_NETWORK = "Pi Testnet"; // Sandbox only
const EXPECTED_PRODUCT = "global-learning-ai";

const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

const send = (statusCode, data) => ({
  statusCode,
  headers,
  body: JSON.stringify(data)
});

const readJson = (text) => {
  try { return text ? JSON.parse(text) : {}; }
  catch { return null; }
};

const fetchPi = async (url, options = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const data = readJson(await response.text());
    return { response, data };
  } finally {
    clearTimeout(timer);
  }
};

const parseBody = (event) => {
  let raw = event.body || "{}";
  if (event.isBase64Encoded) raw = Buffer.from(raw, "base64").toString("utf8");
  return readJson(raw);
};

const getAuth = (event) => {
  const h = event.headers || {};
  return h.authorization || h.Authorization || "";
};

const verifyUser = async (accessToken) => fetchPi(`${PI_API_BASE}/me`, {
  headers: { Authorization: `Bearer ${accessToken}` }
});

const verifyPayment = async (paymentId, userUid, apiKey) => {
  const result = await fetchPi(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Key ${apiKey}` }
  });
  if (!result.response.ok || !result.data || result.data.identifier !== paymentId) {
    return { error: "Could not verify Pi payment.", statusCode: result.response.status || 502 };
  }
  const payment = result.data;
  if (payment.user_uid !== userUid) return { error: "Payment does not belong to this user.", statusCode: 403 };
  if (payment.direction !== "user_to_app") return { error: "Invalid payment direction.", statusCode: 400 };
  if (payment.network !== EXPECTED_NETWORK) return { error: "Only Pi Testnet Sandbox payments are accepted.", statusCode: 400 };
  if (payment.metadata?.product !== EXPECTED_PRODUCT) return { error: "Payment is not for Global Learning AI.", statusCode: 400 };
  if (payment.status?.cancelled || payment.status?.user_cancelled) {
    return { error: "Payment has been cancelled.", statusCode: 409 };
  }
  const expectedAmount = Number(process.env.PI_EXPECTED_AMOUNT);
  if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
    return { error: "Sandbox payment amount is not configured.", statusCode: 503 };
  }
  if (typeof payment.amount !== "number" || Math.abs(payment.amount - expectedAmount) > 1e-9) {
    return { error: "Payment amount does not match the configured amount.", statusCode: 400 };
  }
  return { payment };
};

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return send(405, { error: "Method not allowed." });

  try {
    const body = parseBody(event);
    if (!body) return send(400, { error: "Invalid JSON body." });
    const paymentId = body.paymentId;
    if (typeof paymentId !== "string" || !paymentId.trim()) {
      return send(400, { error: "Valid paymentId is required." });
    }

    const apiKey = process.env.PI_API_KEY;
    if (!apiKey) return send(503, { error: "Pi API key is not configured." });

    const authHeader = getAuth(event);
    if (!authHeader.startsWith("Bearer ")) return send(401, { error: "Authentication required." });
    const accessToken = authHeader.slice(7).trim();
    if (!accessToken) return send(401, { error: "Invalid access token." });

    const userResult = await verifyUser(accessToken);
    if (!userResult.response.ok || !userResult.data?.uid) {
      return send(401, { error: "Invalid Pi user session." });
    }

    const checked = await verifyPayment(paymentId.trim(), userResult.data.uid, apiKey);
    if (checked.error) return send(checked.statusCode, { error: checked.error });
    const payment = checked.payment;

    if (payment.status?.developer_completed || payment.status?.transaction_verified) {
      return send(409, { error: "Payment has already moved to transaction/completion stage." });
    }
    if (payment.status?.developer_approved) {
      return send(200, { success: true, payment, message: "Payment was already approved." });
    }

    const approvalResult = await fetchPi(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId.trim())}/approve`, {
      method: "POST",
      headers: { Authorization: `Key ${apiKey}` }
    });
    if (!approvalResult.response.ok) {
      return send(approvalResult.response.status, { error: "Payment approval failed." });
    }
    return send(200, { success: true, payment: approvalResult.data });
  } catch (error) {
    console.error("Pi approval error:", error.name || "Error");
    return send(500, { error: error.name === "AbortError" ? "Pi server request timed out." : "Payment approval failed." });
  }
};
