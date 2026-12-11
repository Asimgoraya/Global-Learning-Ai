const PI_API_BASE = "https://api.minepi.com/v2";
const EXPECTED_NETWORK = "Pi Testnet"; // Sandbox only
const EXPECTED_PRODUCT = "global-learning-ai";

const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

const send = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
const readJson = (text) => {
  try { return text ? JSON.parse(text) : {}; }
    }

    const apiKey = process.env.PI_API_KEY;
    if (!apiKey) return send(503, { error: "Pi API key is not configured." });
    const authHeader = getAuth(event);
    if (!authHeader.startsWith("Bearer ")) return send(401, { error: "Authentication required." });
    const accessToken = authHeader.slice(7).trim();
    if (!accessToken) return send(401, { error: "Invalid access token." });

    const userResult = await fetchPi(`${PI_API_BASE}/me`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!userResult.response.ok || !userResult.data?.uid) return send(401, { error: "Invalid Pi user session." });

    const checked = await verifyPayment(paymentId.trim(), userResult.data.uid, apiKey);
    if (checked.error) return send(checked.statusCode, { error: checked.error });
    const payment = checked.payment;

    if (payment.status?.developer_completed) {
      if (payment.transaction?.txid === txid.trim()) {
        return send(200, { success: true, payment, message: "Payment was already completed." });
      }
      return send(409, { error: "Payment was completed with a different transaction ID." });
    }
    if (!payment.status?.developer_approved) return send(409, { error: "Payment has not been approved by the server." });
    if (!payment.status?.transaction_verified || payment.transaction?.verified !== true) {
      return send(409, { error: "Pi has not verified this blockchain transaction yet." });
    }
    if (payment.transaction?.txid !== txid.trim()) return send(400, { error: "Transaction ID does not match the Pi payment." });

    const completionResult = await fetchPi(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId.trim())}/complete`, {
      method: "POST",
      headers: {
        Authorization: `Key ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ txid: txid.trim() })
    });
    if (!completionResult.response.ok) return send(completionResult.response.status, { error: "Payment completion failed." });
    if (!completionResult.data?.status?.developer_completed) {
      return send(502, { error: "Pi did not confirm server-side payment completion." });
    }
    return send(200, { success: true, payment: completionResult.data });
  } catch (error) {
    console.error("Pi completion error:", error.name || "Error");
    return send(500, { error: error.name === "AbortError" ? "Pi server request timed out." : "Payment completion failed." });
  }
};
