# Paddle Billing setup for Global Plus

Global Plus (20 AI Photo Studio credits per day instead of 2) can be sold through
[Paddle Billing](https://developer.paddle.com/) (API v1 + Paddle.js). The code is in
place but **stays switched off** until the owner finishes every step below.

Paddle acts as the merchant of record: it collects payment, handles sales tax/VAT,
and pays out to you. Nothing in this repository can create the merchant account,
complete KYC, set up payouts, or create products/prices — those are owner actions.

## How it works

1. A signed-in student opens **Student dashboard → Global Plus**.
2. The browser asks `/.netlify/functions/paddle-config` for public-safe settings. If
   anything is missing, the panel says checkout is not open yet and no button is shown.
3. **Get Global Plus** calls `/.netlify/functions/paddle-checkout` with the Supabase
   session. The server verifies the session with Supabase Auth, creates a Paddle
   transaction with the **configured** price, adds `custom_data` with the verified
   user id and `product_code`, and records the transaction id in
   `gla_paddle_checkout_sessions`. The browser only receives the transaction id.
4. Paddle.js opens checkout for that transaction. A browser "checkout completed"
   message only shows "waiting for confirmation"; it never grants access.
5. Paddle sends webhooks to `/.netlify/functions/paddle-webhook`. The function
   verifies `Paddle-Signature` (HMAC-SHA256 of `ts:raw_body`, timing-safe compare,
   5-minute tolerance) and calls `gla_apply_paddle_event`, which in one transaction:
   - stores the event id (duplicates change nothing),
   - binds the subscription to a user **only** if its transaction was created by our
     server for that same user and environment (forged or unknown users are ignored),
   - ignores events older than the state already stored (out-of-order safety),
   - mirrors status, customer id, price/product, billing period and scheduled
     cancellation into `gla_subscriptions`.
6. The existing `consume_photo_studio_credit` RPC is unchanged and grants 20/day only
   for `active`/`trialing` rows whose period covers now.

### Status mapping and access

| Paddle status | `gla_subscriptions.status` | Global Plus access |
| --- | --- | --- |
| `active` | `active` | Yes, while the billing period is current |
| `trialing` | `trialing` | Yes, while the trial period is current |
| `past_due` | `past_due` | **No** — Paddle keeps retrying payment; access returns automatically when a retry succeeds |
| `paused` | `expired` (`provider_status` = `paused`) | No |
| `canceled` | `canceled` | No |

A scheduled cancellation keeps the subscription `active` with `cancel_at_period_end = true`
until Paddle sends `subscription.canceled` at the period end.

`past_due` intentionally removes access because the existing credit RPC only allows
`active`/`trialing`. If you later want a grace period during Paddle's payment retries,
that is a deliberate product decision and needs a reviewed change to the RPC.

## Owner checklist

### 1. Paddle account (owner only)

- [ ] Create a Paddle **sandbox** account first (sandbox-vendors.paddle.com) to test.
- [ ] Create the live Paddle account and complete business verification/KYC. Paddle
      reviews your website, so it must show pricing, terms, privacy and refund policies.
- [ ] Payouts: in the live dashboard, open **Business account → Payouts** and add the
      payout method Paddle offers for Pakistan (bank transfer to a Pakistani bank account
      in your legal name, or Payoneer if Paddle offers it for your account). Check
      currency, minimum payout and fees there. Never share bank details in chat or code.
- [ ] Approve your domain (`global-learning-ai.netlify.app` and any custom domain) in
      **Checkout → Website approval**.

### 2. Catalog (owner only, in each environment)

- [ ] Create product "Global Plus" and a recurring price (your choice of amount, currency
      and interval). Copy the price id (`pri_…`).
- [ ] Set a **default payment link** in **Checkout → Checkout settings** (Paddle needs
      it for transactions created through the API), for example
      `https://global-learning-ai.netlify.app/dashboard.html`.

### 3. Credentials (owner only)

- [ ] **Developer tools → Authentication**: create an API key with permission to
      read/write transactions, subscriptions, customers and customer portal sessions.
      Sandbox keys start `pdl_sdbx_apikey_`, live keys start `pdl_live_apikey_`.
- [ ] Create a **client-side token** (sandbox `test_…`, live `live_…`).
- [ ] **Developer tools → Notifications**: add a destination
      - URL: `https://global-learning-ai.netlify.app/.netlify/functions/paddle-webhook`
      - Type: webhook, usage: platform
      - Events (minimum):
        - `subscription.created`, `subscription.updated`, `subscription.activated`,
          `subscription.trialing`, `subscription.past_due`, `subscription.paused`,
          `subscription.resumed`, `subscription.canceled`
        - `transaction.completed`, `transaction.paid`, `transaction.payment_failed`,
          `transaction.past_due` (audited only)
      - Copy the endpoint secret key.

### 4. Supabase (owner only)

- [ ] Review and apply `supabase/migrations/20261220040000_paddle_billing_scaffold.sql`
      to the live project after comparing it with the live schema (it is additive and
      re-runnable: new columns on `gla_subscriptions`, `gla_paddle_checkout_sessions`,
      `gla_billing_events`, and `gla_apply_paddle_event`). Until it is applied,
      checkouts fail safely and webhooks return 500 so Paddle retries.

### 5. Netlify environment variables (owner only)

Open Manage and search for 'environment variables'. Set these, using **one** environment's
values throughout — the functions refuse a live key with `PADDLE_ENV=sandbox` and vice versa:

| Variable | Secret? | Value |
| --- | --- | --- |
| `PADDLE_ENV` | No | `sandbox` or `production` |
| `PADDLE_API_KEY` | **Yes** | API key from step 3 |
| `PADDLE_WEBHOOK_SECRET` | **Yes** | Notification destination secret from step 3 |
| `PADDLE_CLIENT_TOKEN` | No (public) | Client-side token from step 3 |
| `PADDLE_GLOBAL_PLUS_PRICE_ID` | No (public) | `pri_…` from step 2 |
| `PADDLE_BILLING_ENABLED` | No | Leave unset until testing; then `true` |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` must already be set (Photo Studio uses them).
You can use different values per deploy context (for example sandbox on deploy previews,
production on the production context).

### 6. Test in sandbox before going live

- [ ] Deploy preview with sandbox values and `PADDLE_BILLING_ENABLED=true`.
- [ ] Buy Global Plus with a Paddle test card; confirm the dashboard shows "waiting for
      confirmation" and then "active" only after the webhook arrives.
- [ ] Confirm Photo Studio now allows 20 credits per day.
- [ ] Use **Manage billing** (portal) and **Cancel at period end**; confirm
      `cancel_at_period_end` becomes true via webhook.
- [ ] In Paddle's notification log, replay an event and confirm it is reported as a
      duplicate; check `gla_billing_events` for ignored events and their reasons.
- [ ] Switch to live values only after all of the above pass.

## Endpoints

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/.netlify/functions/paddle-config` | GET | none | Public-safe Paddle.js config, or disabled |
| `/.netlify/functions/paddle-checkout` | POST | Supabase bearer | Creates a server-side transaction for the verified user |
| `/.netlify/functions/paddle-webhook` | POST | Paddle signature | Applies lifecycle events |
| `/.netlify/functions/paddle-portal` | POST | Supabase bearer | Customer portal URL for the user's own Paddle customer |
| `/.netlify/functions/paddle-cancel` | POST | Supabase bearer | Cancels the user's own subscription at period end |
| `/.netlify/functions/subscription-status` | GET | Supabase bearer | The user's Global Plus status from the mirror |

## Data kept

`gla_billing_events` stores only event id/type/time, environment, Paddle subscription,
customer and transaction ids, the matched user id and the processing outcome. It does
not store raw payloads, card data, names, emails or addresses. All new tables have RLS
enabled with no policies and no grants for `anon`/`authenticated`; only the server-side
service role can read or write them.
