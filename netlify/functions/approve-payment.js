const {
  PI_API_BASE,
  send,
  parseBody,
  getBearer,
  fetchJson,
  getMainnetConfig,
  authenticatePi,
  getPayment,
  validatePayment,
  paymentsEnabled,
  paymentsClosedResponse
} = require("./_shared/pi-mainnet");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return send(405, { error: "Method not allowed." });
  }

  // Fail closed: without the explicit owner switch, no Pi API call is made.
  if (!paymentsEnabled()) return paymentsClosedResponse();

  try {
    const body = parseBody(event);
    if (!body) return send(400, { error: "Invalid JSON body." });

    const paymentId =
      typeof body.paymentId === "string" ? body.paymentId.trim() : "";
    if (!paymentId || paymentId.length > 256) {
      return send(400, { error: "Valid paymentId is required." });
    }

    const { apiKey } = getMainnetConfig();
    const auth = await authenticatePi(getBearer(event));
    if (auth.error) return auth.error;

    const result = await getPayment(paymentId, apiKey);
    if (result.error) return result.error;

    const payment = result.payment;
    const invalid = validatePayment(payment, auth.user.uid);
    if (invalid) return invalid;

    if (payment.status?.cancelled || payment.status?.user_cancelled) {
      return send(409, { error: "Payment has been cancelled." });
    }
    if (payment.status?.developer_completed) {
      return send(200, { success: true, payment, message: "Payment was already completed." });
    }
    if (payment.status?.developer_approved) {
      return send(200, { success: true, payment, message: "Payment was already approved." });
    }
    if (payment.status?.transaction_verified || payment.transaction?.txid) {
      return send(409, { error: "Payment already has a blockchain transaction; approval is no longer available." });
    }

    const resultApproval = await fetchJson(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/approve`,
      { method: "POST", headers: { Authorization: `Key ${apiKey}` } }
    );

    if (
      resultApproval.response.ok &&
      resultApproval.data?.identifier === paymentId &&
      resultApproval.data?.status?.developer_approved === true
    ) {
      return send(200, { success: true, payment: resultApproval.data });
    }

    // Re-read Pi state to safely resolve a timeout or repeated request.
    const refreshed = await getPayment(paymentId, apiKey);
    if (
      !refreshed.error &&
      refreshed.payment.status?.developer_approved === true
    ) {
      return send(200, {
        success: true,
        payment: refreshed.payment,
        message: "Payment approval was confirmed after rechecking Pi."
      });
    }

    return send(resultApproval.response.ok ? 502 : resultApproval.response.status, {
      error: "Pi did not confirm payment approval."
    });
  } catch (error) {
    console.error("Pi approval error:", error.name || "Error");
    return send(error.name === "AbortError" ? 504 : 503, {
      error: error.name === "AbortError"
        ? "Pi server request timed out."
        : "Mainnet payment approval is temporarily unavailable."
    });
  }
};
