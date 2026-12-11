exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  const send = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  const readJSON = (text) => {
    try {
      return text ? JSON.parse(text) : {};
    } catch {
      return {};
    }
  };

  const fetchPi = async (url, options = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });

      const data = readJSON(await response.text());
      return { response, data };
    } finally {
      clearTimeout(timer);
    }
  };

  if (event.httpMethod !== "POST") {
    return send(405, { error: "Method not allowed." });
  }

  try {
    let rawBody = event.body || "{}";

    if (event.isBase64Encoded) {
      rawBody = Buffer.from(rawBody, "base64").toString("utf8");
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return send(400, { error: "Invalid JSON body." });
    }

    const paymentId = body.paymentId;

    if (typeof paymentId !== "string" || !paymentId.trim()) {
      return send(400, { error: "Valid paymentId is required." });
    }

    const apiKey = process.env.PI_API_KEY;

    if (!apiKey) {
      return send(500, { error: "Pi API key is not configured." });
    }

    const requestHeaders = event.headers || {};
    const authHeader =
      requestHeaders.authorization ||
      requestHeaders.Authorization ||
      "";

    if (!authHeader.startsWith("Bearer ")) {
      return send(401, { error: "Authentication required." });
    }

    const accessToken = authHeader.slice(7).trim();

    if (!accessToken) {
      return send(401, { error: "Invalid access token." });
    }

    const userResult = await fetchPi(
      "https://api.minepi.com/v2/me",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    if (!userResult.response.ok || !userResult.data.uid) {
      return send(401, { error: "Invalid Pi user session." });
    }

    const paymentURL =
      "https://api.minepi.com/v2/payments/" +
      encodeURIComponent(paymentId.trim());

    const paymentResult = await fetchPi(paymentURL, {
      headers: {
        Authorization: `Key ${apiKey}`
      }
    });

    if (!paymentResult.response.ok) {
      return send(paymentResult.response.status, {
        error: "Could not verify Pi payment."
      });
    }

    const payment = paymentResult.data;

    if (payment.user_uid !== userResult.data.uid) {
      return send(403, { error: "Payment does not belong to this user." });
    }

    if (payment.status?.developer_completed ||
        payment.status?.transaction_verified) {
      return send(409, {
        error: "A submitted or completed payment cannot be cancelled here."
      });
    }

    if (payment.status?.cancelled) {
      return send(200, {
        success: true,
        payment,
        message: "Payment was already cancelled."
      });
    }

    const cancelResult = await fetchPi(
      `${paymentURL}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: `Key ${apiKey}`
        }
      }
    );

    if (!cancelResult.response.ok) {
      return send(cancelResult.response.status, {
        error: "Payment cancellation failed."
      });
    }

    return send(200, {
      success: true,
      payment: cancelResult.data
    });

  } catch (error) {
    console.error("Pi cancellation error:", error.name || "Error");

    return send(500, {
      error: error.name === "AbortError"
        ? "Pi server request timed out."
        : "Payment cancellation failed."
    });
  }
};