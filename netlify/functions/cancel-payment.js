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
  validatePayment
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
      return send(200, {
        success: true,
        payment,
        message: "Payment was already cancelled."
      });
    }

    if (
      payment.status?.developer_completed ||
      payment.status?.transaction_verified ||
      payment.transaction?.txid
    ) {
      return send(409, {
        error: "A payment with a submitted blockchain transaction cannot be cancelled here."
      });
    }

    const cancellation = await fetchJson(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/cancel`,
      {
        method: "POST",
        headers: { Authorization: `Key ${apiKey}` }
      }
    );

    if (
      cancellation.response.ok &&
      cancellation.data?.identifier === paymentId &&
      (
        cancellation.data?.status?.cancelled === true ||
        cancellation.data?.status?.user_cancelled === true
      )
    ) {
      return send(200, { success: true, payment: cancellation.data });
    }

    const refreshed = await getPayment(paymentId, apiKey);
    if (
      !refreshed.error &&
      (
        refreshed.payment.status?.cancelled === true ||
        refreshed.payment.status?.user_cancelled === true
      )
    ) {
      return send(200, {
        success: true,
        payment: refreshed.payment,
        message: "Payment cancellation was confirmed after rechecking Pi."
      });
    }

    return send(cancellation.response.ok ? 502 : cancellation.response.status, {
      error: "Pi did not confirm payment cancellation."
    });
  } catch (error) {
    console.error("Pi cancellation error:", error.name || "Error");
    return send(error.name === "AbortError" ? 504 : 503, {
      error: error.name === "AbortError"
        ? "Pi server request timed out."
        : "Mainnet payment cancellation is temporarily unavailable."
    });
  }
};
