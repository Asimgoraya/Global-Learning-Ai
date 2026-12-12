const p = require("./_shared/pi-mainnet");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return p.send(405, { error: "Method not allowed." });
  try {
    const body = p.parseBody(event);
    const paymentId = typeof body?.paymentId === "string" ? body.paymentId.trim() : "";
    const txid = typeof body?.txid === "string" ? body.txid.trim() : "";
    if (!paymentId || paymentId.length > 256 || !txid || txid.length > 256) {
      return p.send(400, { error: "Valid paymentId and txid are required." });
    }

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
      if (payment.transaction?.txid !== txid) {
        return p.send(409, { error: "Payment was completed with a different transaction ID." });
      }
      const granted = await p.grantPremium(payment, auth.user.uid);
      if (granted.error) return granted.error;
      return p.send(200, {
        success: true,
        alreadyCompleted: true,
        subscription: granted.subscription,
        message: "Payment confirmed; Premium subscription is active."
      });
    }

    if (!payment.status?.developer_approved) {
      return p.send(409, { error: "Payment has not been approved by the server." });
    }
    if (!payment.status?.transaction_verified || payment.transaction?.verified !== true) {
      return p.send(409, { error: "Pi has not verified this blockchain transaction yet." });
    }
    if (payment.transaction?.txid !== txid) {
      return p.send(400, { error: "Transaction ID does not match the verified Pi payment." });
    }

    const result = await p.fetchJson(`${p.PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`, {
      method: "POST",
      headers: { Authorization: `Key ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ txid })
    });

    let completed = result.data;
    if (!(result.response.ok && completed?.identifier === paymentId &&
          completed?.status?.developer_completed === true &&
          completed?.transaction?.txid === txid)) {
      const retry = await p.getPayment(paymentId, apiKey);
      if (retry.error || !retry.payment.status?.developer_completed || retry.payment.transaction?.txid !== txid) {
        return p.send(result.response.ok ? 502 : result.response.status, { error: "Pi did not confirm payment completion." });
      }
      completed = retry.payment;
    }

    const granted = await p.grantPremium(completed, auth.user.uid);
    if (granted.error) return granted.error;

    return p.send(200, {
      success: true,
      subscription: granted.subscription,
      message: "Payment completed and 30-day Premium subscription activated."
    });
  } catch (error) {
    console.error("Pi Mainnet completion error:", error.name || "Error");
    return p.send(500, { error: error.name === "AbortError" ? "Pi server request timed out." : "Mainnet payment completion failed." });
  }
};
