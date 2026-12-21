const {
  PI_API_BASE,
  send,
  parseBody,
  getBearer,
  fetchJson,
  getMainnetConfig,
  mainnetDisabledResponse,
  authenticatePi,
  getPayment,
  validatePayment,
  grantPremium
} = require("./_shared/pi-mainnet");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return send(405, { error: "Method not allowed." });
  }

  const disabled = mainnetDisabledResponse();
  if (disabled) return disabled;

  try {
    const body = parseBody(event);
    if (!body) return send(400, { error: "Invalid JSON body." });

    const paymentId =
      typeof body.paymentId === "string" ? body.paymentId.trim() : "";
    const txid = typeof body.txid === "string" ? body.txid.trim() : "";

    if (!paymentId || paymentId.length > 256 || !txid || txid.length > 256) {
      return send(400, { error: "Valid paymentId and txid are required." });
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
      if (payment.transaction?.txid !== txid) {
        return send(409, {
          error: "Payment was completed with a different transaction ID."
        });
      }

      const grant = await grantPremium(payment, auth.user.uid);
      if (grant.error) return grant.error;
      return send(200, {
        success: true,
        alreadyCompleted: true,
        subscription: grant.subscription
      });
    }

    if (!payment.status?.developer_approved) {
      return send(409, { error: "Payment has not been approved by the server." });
    }

    if (
      payment.status?.transaction_verified !== true ||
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

    const completion = await fetchJson(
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

    let completedPayment = completion.data;
    const confirmed =
      completion.response.ok &&
      completedPayment?.identifier === paymentId &&
      completedPayment?.status?.developer_completed === true &&
      completedPayment?.transaction?.txid === txid;

    if (!confirmed) {
      // Re-read Pi in case completion succeeded but its response was lost.
      const refreshed = await getPayment(paymentId, apiKey);
      if (
        refreshed.error ||
        refreshed.payment.status?.developer_completed !== true ||
        refreshed.payment.transaction?.txid !== txid
      ) {
        return send(completion.response.ok ? 502 : completion.response.status, {
          error: "Pi did not confirm server-side payment completion."
        });
      }
      completedPayment = refreshed.payment;
    }

    const grant = await grantPremium(completedPayment, auth.user.uid);
    if (grant.error) return grant.error;

    return send(200, {
      success: true,
      payment: completedPayment,
      subscription: grant.subscription
    });
  } catch (error) {
    console.error("Pi completion error:", error.name || "Error");
    return send(error.name === "AbortError" ? 504 : 503, {
      error: error.name === "AbortError"
        ? "Pi server request timed out."
        : "Mainnet payment completion is temporarily unavailable."
    });
  }
};
