const PI_API_BASE = "https://api.minepi.com/v2";
const EXPECTED_NETWORK = "Pi Testnet";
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

async function fetchPi(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });

    let data;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    return { response, data };
  } finally {
    clearTimeout(timer);
  }
}

function parseBody(event) {
  let raw = event.body || "{}";

  if (event.isBase64Encoded) {
    raw = Buffer.from(raw, "base64").toString("utf8");
  }

  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return null;
    }
    return body;
  } catch {
    return null;
  }
}

function getAuth(event) {
  const h = event.headers || {};
  return h.authorization || h.Authorization || "";
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return send(405, { error: "Method not allowed." });
  }

  try {
    const body = parseBody(event);

    if (!body) {
      return send(400, { error: "Invalid JSON body." });
    }

    const paymentId =
      typeof body.paymentId === "string" ? body.paymentId.trim() : "";

    const txid =
      typeof body.txid === "string" ? body.txid.trim() : "";

    if (
      !paymentId ||
      paymentId.length > 256 ||
      !txid ||
      txid.length > 256
    ) {
      return send(400, {
        error: "Valid paymentId and txid are required."
      });
    }

    const apiKey = process.env.PI_API_KEY;
    const expectedAmount = Number(process.env.PI_EXPECTED_AMOUNT);

    if (!apiKey) {
      return send(503, { error: "Pi API key is not configured." });
    }

    if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
      return send(503, {
        error: "Sandbox payment amount is not configured."
      });
    }

    const authHeader = getAuth(event);

    if (!authHeader.startsWith("Bearer ")) {
      return send(401, { error: "Authentication required." });
    }

    const accessToken = authHeader.slice(7).trim();

    if (!accessToken) {
      return send(401, { error: "Invalid access token." });
    }

    // Verify the Pi user.
    const userResult = await fetchPi(`${PI_API_BASE}/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!userResult.response.ok || !userResult.data?.uid) {
      return send(401, { error: "Invalid Pi user session." });
    }

    // Retrieve payment from Pi servers.
    const paymentResult = await fetchPi(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}`,
      {
        headers: {
          Authorization: `Key ${apiKey}`
        }
      }
    );

    if (
      !paymentResult.response.ok ||
      !paymentResult.data ||
      paymentResult.data.identifier !== paymentId
    ) {
      return send(
        paymentResult.response.ok ? 502 : paymentResult.response.status,
        { error: "Could not verify Pi payment." }
      );
    }

    const payment = paymentResult.data;

    if (payment.user_uid !== userResult.data.uid) {
      return send(403, {
        error: "Payment does not belong to this user."
      });
    }

    if (payment.direction !== "user_to_app") {
      return send(400, { error: "Invalid payment direction." });
    }

    if (payment.network !== EXPECTED_NETWORK) {
      return send(400, {
        error: "Only Pi Testnet Sandbox payments are accepted."
      });
    }

    if (payment.metadata?.product !== EXPECTED_PRODUCT) {
      return send(400, {
        error: "Payment is not for Global Learning AI."
      });
    }

    if (
      typeof payment.amount !== "number" ||
      Math.abs(payment.amount - expectedAmount) > 1e-9
    ) {
      return send(400, {
        error: "Payment amount does not match the configured amount."
      });
    }

    if (
      payment.status?.cancelled ||
      payment.status?.user_cancelled
    ) {
      return send(409, { error: "Payment has been cancelled." });
    }

    // Safe retry for an already completed payment.
    if (payment.status?.developer_completed) {
      if (payment.transaction?.txid === txid) {
        return send(200, {
          success: true,
          payment,
          message: "Payment was already completed."
        });
      }

      return send(409, {
        error: "Payment was completed with a different transaction ID."
      });
    }

    if (!payment.status?.developer_approved) {
      return send(409, {
        error: "Payment has not been approved by the server."
      });
    }

    if (
      !payment.status?.transaction_verified ||
      payment.transaction?.verified !== true
    ) {
      return send(409, {
        error: "Pi has not verified this blockchain transaction yet."
      });
    }

    if (payment.transaction?.txid !== txid) {
      return send(400, {
        error: "Transaction ID does not match the Pi payment."
      });
    }

    // Complete payment on Pi servers.
    const completionResult = await fetchPi(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`,
      {
        method: "POST",
        headers: {
          Authorization: `Key ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ txid })
      }
    );

    if (
      completionResult.response.ok &&
      completionResult.data?.identifier === paymentId &&
      completionResult.data?.status?.developer_completed === true &&
      completionResult.data?.transaction?.txid === txid
    ) {
      return send(200, {
        success: true,
        payment: completionResult.data,
        message: "Payment completed successfully."
      });
    }

    // Recheck if the Pi response was unclear.
    const refreshed = await fetchPi(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}`,
      {
        headers: {
          Authorization: `Key ${apiKey}`
        }
      }
    );

    if (
      refreshed.response.ok &&
      refreshed.data?.identifier === paymentId &&
      refreshed.data?.status?.developer_completed === true &&
      refreshed.data?.transaction?.txid === txid
    ) {
      return send(200, {
        success: true,
        payment: refreshed.data,
        message: "Payment completion confirmed after rechecking Pi."
      });
    }

    return send(
      completionResult.response.ok
        ? 502
        : completionResult.response.status,
      { error: "Pi did not confirm payment completion." }
    );

  } catch (error) {
    console.error("Pi completion error:", error.name || "Error");

    return send(500, {
      error: error.name === "AbortError"
        ? "Pi server request timed out."
        : "Payment completion failed."
    });
  }
};