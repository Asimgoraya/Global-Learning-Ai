(function () {
  "use strict";
  // Global Plus billing panel on the student dashboard.
  // Paid access is only ever shown from the server-side subscription mirror,
  // which is written exclusively by verified Paddle webhooks.
  const panel = document.getElementById("globalPlus");
  const client = window.glaSupabase;
  if (!panel || !client) return;

  const $ = (id) => document.getElementById(id);
  const statusNode = $("plusStatus");
  const noteNode = $("plusNote");
  const priceNode = $("plusPrice");
  const subscribeButton = $("plusSubscribe");
  const manageButton = $("plusManage");
  const cancelButton = $("plusCancel");
  let paddleReady = null;
  let publicConfig = null;

  // Interface text comes from the shared language catalogs (i18n.js); English is the fallback.
  const i18n = window.glaI18n || null;
  const fill = (template, params) => String(template).replace(/\{([a-zA-Z]+)\}/g, (whole, name) => (params && name in params ? String(params[name]) : whole));
  const text = (key, english, params) => (i18n ? i18n.t(key, params, english) : fill(english, params));
  const say = (node, key, english, params) => {
    if (i18n) i18n.setText(node, key, params, english);
    else node.textContent = fill(english, params);
  };
  const sayRaw = (node, message) => {
    if (i18n) i18n.setRawText(node, message || "", message ? i18n.defaultLanguage : null);
    else node.textContent = message || "";
  };
  const formatDate = (value) => (i18n ? i18n.formatDate(value) : new Date(value).toLocaleDateString());
  const localError = (key, english) => {
    const error = new Error(english);
    error.i18nKey = key;
    return error;
  };
  const showError = (node, error) => {
    if (error && error.i18nKey) say(node, error.i18nKey, error.message);
    else if (i18n && error && error.message) i18n.setServerMessage(node, error.message, "plus.requestFailed");
    else sayRaw(node, error && error.message);
  };

  const setNote = (message, type) => {
    if (message && typeof message === "object") say(noteNode, message.key, message.english, message.params);
    else sayRaw(noteNode, message);
    noteNode.className = "status" + (type ? " " + type : "");
  };
  const note = (key, english, params) => ({ key, english, params });

  const token = async () => {
    const { data } = await client.auth.getSession();
    return data && data.session ? data.session.access_token : null;
  };

  const api = async (name, method) => {
    const accessToken = await token();
    if (!accessToken) throw localError("plus.signInAgain", "Please sign in again.");
    const response = await fetch("/.netlify/functions/" + name, {
      method,
      headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: method === "POST" ? "{}" : undefined
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      const error = result.error ? new Error(result.error) : localError("plus.requestFailed", "Request failed. Please try again.");
      error.status = response.status;
      throw error;
    }
    return result;
  };

  const loadPaddle = (config) => {
    if (paddleReady) return paddleReady;
    paddleReady = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
      script.async = true;
      script.onload = () => {
        try {
          if (config.environment === "sandbox") window.Paddle.Environment.set("sandbox");
          window.Paddle.Initialize({
            token: config.clientToken,
            eventCallback: (event) => {
              if (event && event.name === "checkout.completed") onCheckoutCompleted();
            }
          });
          resolve(window.Paddle);
        } catch (error) {
          reject(error);
        }
      };
      script.onerror = () => reject(localError("plus.paddleLoadFailed", "Paddle checkout could not be loaded."));
      document.head.appendChild(script);
    });
    return paddleReady;
  };

  const showPrice = async (config) => {
    try {
      const Paddle = await loadPaddle(config);
      const preview = await Paddle.PricePreview({ items: [{ priceId: config.priceId, quantity: 1 }] });
      const line = preview && preview.data && preview.data.details && preview.data.details.lineItems
        ? preview.data.details.lineItems[0]
        : null;
      const total = line && line.formattedTotals ? line.formattedTotals.total : null;
      const interval = line && line.price && line.price.billingCycle ? line.price.billingCycle.interval : null;
      const intervalName = interval && ["day", "week", "month", "year"].includes(interval)
        ? text("plus.interval." + interval, interval)
        : interval;
      if (total && intervalName) say(priceNode, "plus.priceWithInterval", "{total} per {interval} — final price and tax shown at checkout.", { total, interval: intervalName });
      else if (total) say(priceNode, "plus.priceOnly", "{total} — final price and tax shown at checkout.", { total });
      else say(priceNode, "plus.priceFinal", "Final price and tax are shown at checkout.");
    } catch {
      say(priceNode, "plus.priceFinal", "Final price and tax are shown at checkout.");
    }
  };

  const renderStatus = (result) => {
    const sub = result.subscription;
    manageButton.hidden = !(sub && sub.manageable);
    cancelButton.hidden = !(sub && sub.manageable && result.hasAccess && !sub.cancelAtPeriodEnd);
    if (result.hasAccess) {
      const end = sub && sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : "";
      if (sub && sub.cancelAtPeriodEnd) say(statusNode, "plus.activeUntil", "Global Plus is active until {date} and will not renew.", { date: end });
      else if (end) say(statusNode, "plus.activeRenews", "Global Plus is active — renews on {date}.", { date: end });
      else say(statusNode, "plus.active", "Global Plus is active.");
      statusNode.className = "status success";
      subscribeButton.hidden = true;
      return;
    }
    if (sub && sub.status === "past_due") {
      say(statusNode, "plus.pastDue", "Your last Global Plus payment did not go through. Update your payment method in Manage billing.");
      statusNode.className = "status error";
      subscribeButton.hidden = true;
      return;
    }
    say(statusNode, "plus.free", "You are on the Free plan (2 Photo Studio credits per day).");
    statusNode.className = "status";
    subscribeButton.hidden = !(publicConfig && publicConfig.enabled);
  };

  const refreshStatus = async () => {
    const result = await api("subscription-status", "GET");
    renderStatus(result);
    return result;
  };

  // Checkout success in the browser never grants access; wait for the webhook.
  const onCheckoutCompleted = async () => {
    subscribeButton.hidden = true;
    setNote(note("plus.waiting", "Payment received by Paddle. Waiting for confirmation — this usually takes a few seconds."));
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      try {
        const result = await refreshStatus();
        if (result.hasAccess) {
          setNote(note("plus.confirmed", "Global Plus is confirmed. Enjoy 20 Photo Studio credits per day."), "success");
          return;
        }
      } catch {
        // keep waiting
      }
    }
    setNote(note("plus.stillConfirming", "Your payment is still being confirmed. Refresh this page in a minute."));
  };

  subscribeButton.addEventListener("click", async () => {
    subscribeButton.disabled = true;
    setNote(note("plus.preparing", "Preparing secure checkout…"));
    try {
      const checkout = await api("paddle-checkout", "POST");
      const Paddle = await loadPaddle(checkout);
      Paddle.Checkout.open({ transactionId: checkout.transactionId });
      setNote("");
    } catch (error) {
      showError(noteNode, error);
      noteNode.className = "status error";
    } finally {
      subscribeButton.disabled = false;
    }
  });

  manageButton.addEventListener("click", async () => {
    manageButton.disabled = true;
    try {
      const result = await api("paddle-portal", "POST");
      window.location.assign(result.url);
    } catch (error) {
      showError(noteNode, error);
      noteNode.className = "status error";
      manageButton.disabled = false;
    }
  });

  cancelButton.addEventListener("click", async () => {
    if (!window.confirm(text("plus.cancelConfirm", "Cancel Global Plus at the end of your current billing period?"))) return;
    cancelButton.disabled = true;
    try {
      const result = await api("paddle-cancel", "POST");
      const when = result.effectiveAt ? formatDate(result.effectiveAt) : text("plus.periodEnd", "the end of your billing period");
      setNote(note("plus.cancelScheduled", "Cancellation scheduled. Global Plus stays active until {date}.", { date: when }), "success");
      cancelButton.hidden = true;
    } catch (error) {
      showError(noteNode, error);
      noteNode.className = "status error";
    } finally {
      cancelButton.disabled = false;
    }
  });

  (async () => {
    const { data } = await client.auth.getSession();
    if (!data || !data.session) return;
    panel.hidden = false;
    try {
      const response = await fetch("/.netlify/functions/paddle-config");
      publicConfig = await response.json().catch(() => null);
    } catch {
      publicConfig = null;
    }
    if (!publicConfig || !publicConfig.enabled) {
      publicConfig = { enabled: false };
      say(priceNode, "plus.notOpen", "Global Plus checkout is not open yet. The site administrator is still completing billing setup.");
    } else {
      showPrice(publicConfig);
    }
    try {
      await refreshStatus();
    } catch (error) {
      showError(statusNode, error);
      statusNode.className = "status error";
    }
  })();
})();
