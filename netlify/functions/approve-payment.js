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

    if (payment.status?.cancelled || payment.status?.user_cancelled) {
      return p.send(409, { error: "Payment has been cancelled." });
    }
    if (payment.status?.developer_completed) {
      return p.send(200, { success: true, message: "Payment is already completed.", payment });
    }
    if (payment.status?.developer_approved) {
      return p.send(200, { success: true, message: "Payment is already approved.", payment });
    }
    if (payment.status?.transaction_verified || payment.transaction?.txid) {
      return p.send(409, { error: "Payment already has a blockchain transaction; approval cannot be repeated." });
    }

    const result = await p.fetchJson(`${p.PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/approve`, {
      method: "POST", headers: { Authorization: `Key ${apiKey}` }
    });
    if (result.response.ok && result.data?.identifier === paymentId && result.data?.status?.developer_approved === true) {
      return p.send(200, { success: true, payment: result.data, message: "Pi Mainnet payment approved." });
    }

    const retry = await p.getPayment(paymentId, apiKey);
    if (!retry.error && retry.payment.status?.developer_approved) {
      return p.send(200, { success: true, payment: retry.payment, message: "Payment approval confirmed after recheck." });
    }
    return p.send(result.response.ok ? 502 : result.response.status, { error: "Pi did not confirm payment approval." });
  } catch (error) {
    console.error("Pi Mainnet approval error:", error.name || "Error");
    return p.send(500, { error: error.name === "AbortError" ? "Pi server request timed out." : "Mainnet approval failed." });
  }
};
