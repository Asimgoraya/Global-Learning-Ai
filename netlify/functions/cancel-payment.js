const p = require("./_shared/pi-mainnet");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return p.send(405, { error: "Method not allowed." });
  try {
    const body = p.parseBody(event);
    const paymentId = typeof body?.paymentId === "string" ? body.paymentId.trim() : "";
    if (!paymentId || paymentId.length > 256) return p.send(400, { error: "Valid paymentId is required." });

    const { apiKey } = p.getMainnetConfig();
    const auth = await p.authenticatePi(p.getBearer(event));
    if (auth.error) return auth.error;

    const found = await p.getPayment(paymentId, apiKey);
    if (found.error) return found.error;
    const payment = found.payment;
    const invalid = p.validatePayment(payment, auth.user.uid);
    if (invalid) return invalid;

    const cancelled = x => x.status?.cancelled === true || x.status?.user_cancelled === true;
    if (cancelled(payment)) return p.send(200, { success: true, message: "Payment was already cancelled." });
    if (payment.status?.developer_completed || payment.status?.transaction_verified || payment.transaction?.txid) {
      return p.send(409, { error: "A submitted or completed payment cannot be cancelled." });
    }

    const result = await p.fetchJson(`${p.PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/cancel`, {
      method: "POST", headers: { Authorization: `Key ${apiKey}` }
    });
    if (result.response.ok && result.data?.identifier === paymentId && cancelled(result.data)) {
      return p.send(200, { success: true, message: "Pi Mainnet payment cancelled." });
    }

    const retry = await p.getPayment(paymentId, apiKey);
    if (!retry.error && cancelled(retry.payment)) {
      return p.send(200, { success: true, message: "Payment cancellation confirmed after recheck." });
    }
    return p.send(result.response.ok ? 502 : result.response.status, { error: "Pi did not confirm payment cancellation." });
  } catch (error) {
    console.error("Pi Mainnet cancellation error:", error.name || "Error");
    return p.send(500, { error: error.name === "AbortError" ? "Pi server request timed out." : "Mainnet cancellation failed." });
  }
};
