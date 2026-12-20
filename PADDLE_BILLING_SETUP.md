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
3. If more than one billing option is configured (monthly and yearly), the panel shows
   a choice. Prices, intervals and trial lengths are read from Paddle for the configured
   price ids; nothing is hard-coded in the page.
4. **Get Global Plus** calls `/.netlify/functions/paddle-checkout` with the Supabase
   session and only a plan key (`monthly`, `yearly`, or `standard` in the single-price
   setup). The server accepts only keys on its allow-list that are configured, verifies
   the session with Supabase Auth, creates a Paddle transaction with the matching
   **configured** price, adds `custom_data` with the verified
   user id and `product_code`, and records the transaction id in
   `gla_paddle_checkout_sessions`. The browser only receives the transaction id.
5. Paddle.js opens checkout for that transaction. A browser "checkout completed"
   message only shows "waiting for confirmation"; it never grants access.
6. Paddle sends webhooks to `/.netlify/functions/paddle-webhook`. The function
   verifies `Paddle-Signature` (HMAC-SHA256 of `ts:raw_body`, timing-safe compare,
   5-minute tolerance), accepts the event as Global Plus only if an item uses one of the
   configured Global Plus price ids **and** `custom_data.product_code` matches (any
   other price is recorded as ignored with `price_not_configured_for_global_plus`), and calls `gla_apply_paddle_event`, which in one transaction:
   - stores the event id (duplicates change nothing),
   - binds the subscription to a user **only** if its transaction was created by our
     server for that same user and environment (forged or unknown users are ignored),
   - ignores events older than the state already stored (out-of-order safety),
   - mirrors status, customer id, price/product, billing period and scheduled
     cancellation into `gla_subscriptions`.
7. The existing `consume_photo_studio_credit` RPC is unchanged and grants 20/day only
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

- [ ] Create product "Global Plus" and its recurring price(s) — for example one monthly and
      one yearly price, each with the trial you want. Amount, currency, interval and trial
      are set only in Paddle. Copy each price id (`pri_…`).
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

### 4. Supabase (done on 2026-12-20)

- [x] The Paddle Billing scaffold migration has been applied to the live Supabase project
      on 2026-12-20. **Nothing further needs to be applied for Paddle.**
  - Repository file: `supabase/migrations/20261220040000_paddle_billing_scaffold.sql`.
  - Live migration-history entry: version `20261220093845`, name `paddle_billing_scaffold`.
  - The version numbers differ because the live history records the time the migration was
    applied, not the file's prefix. Do not rename or edit the applied file, and do not re-apply
    it or add history rows to make the numbers match. See "Known repository / live
    migration-history differences" in `README.md`.
- What it created on the live project:
  - new Paddle columns on `gla_subscriptions`;
  - the tables `gla_paddle_checkout_sessions` and `gla_billing_events`;
  - the function `gla_apply_paddle_event`.
- Verified live access rules, read-only, on 2026-12-20:
  - **Tables:** both Paddle tables have RLS enabled and no policies. `anon` and
    `authenticated` have no privileges on them, so only `service_role` (server-side
    functions) can read or write them. Supabase's security advisor reports this as an
    informational "RLS enabled, no policies" notice, which is expected here.
  - **Function:** only `service_role` can execute `gla_apply_paddle_event`. `PUBLIC`,
    `anon` and `authenticated` cannot.
- The two-price (monthly/yearly) setup needs no further migration (see step 5).

### 5. Netlify environment variables (owner only)

Open Manage and search for 'environment variables'. Set these, using **one** environment's
values throughout — the functions refuse a live key with `PADDLE_ENV=sandbox` and vice versa:

| Variable | Secret? | Value |
| --- | --- | --- |
| `PADDLE_ENV` | No | `sandbox` or `production` |
| `PADDLE_API_KEY` | **Yes** | API key from step 3 |
| `PADDLE_WEBHOOK_SECRET` | **Yes** | Notification destination secret from step 3 |
| `PADDLE_CLIENT_TOKEN` | No (public) | Client-side token from step 3 |
| `PADDLE_GLOBAL_PLUS_MONTHLY_PRICE_ID` | No (public) | Monthly `pri_…` from step 2 |
| `PADDLE_GLOBAL_PLUS_YEARLY_PRICE_ID` | No (public) | Yearly `pri_…` from step 2 |
| `PADDLE_GLOBAL_PLUS_PRICE_ID` | No (public) | Optional, original single-price setting (see below) |
| `PADDLE_BILLING_ENABLED` | No | Leave unset until testing; then `true` |

#### Global Plus price settings

| Monthly id | Yearly id | Original id | Offered at checkout | Accepted by the webhook |
| --- | --- | --- | --- | --- |
| set | set | any | monthly and yearly (choice shown) | monthly, yearly, and the original id if set |
| set | unset | any | monthly only | monthly, and the original id if set |
| unset | set | any | yearly only | yearly, and the original id if set |
| unset | unset | set | the original price only (`standard`, as before) | the original id |
| unset | unset | unset | nothing — billing stays off | nothing (503, Paddle retries) |

- Keep `PADDLE_GLOBAL_PLUS_PRICE_ID` set while any subscriber is still on that price, so
  their renewals and cancellations keep syncing. Removing it makes later events for that
  price be ignored.
- A value that is set but is not a `pri_…` id, or the same id for monthly and yearly,
  switches checkout **and** the webhook off (fail closed) until it is fixed.
- Monthly and yearly are both the same Global Plus plan (`plan_code = global_plus`), so no
  database migration is needed; the chosen price is stored in
  `gla_paddle_checkout_sessions.price_id` and `gla_subscriptions.provider_price_id`.
- `npm run paddle:status` (run where the variables are loaded, for example with
  `netlify dev:exec npm run paddle:status`) prints which settings are present and valid,
  which options checkout offers and whether the webhook is ready. It never prints values.

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` must already be set (Photo Studio uses them).
You can use different values per deploy context (for example sandbox on deploy previews,
production on the production context).

### 6. Test in sandbox before going live

- [ ] Deploy preview with sandbox values and `PADDLE_BILLING_ENABLED=true`.
- [ ] Buy Global Plus monthly with a Paddle test card, then repeat with yearly for another
      test account; confirm the dashboard shows "waiting for
      confirmation" and then "active" only after the webhook arrives.
- [ ] On the dashboard, confirm each option shows its price, interval and "7-day free trial"
      text. The trial text comes from the `trialPeriod` field (`interval: "day"`, `frequency`)
      of the Paddle.js `PricePreview` line item. If Paddle.js returns trial details in another
      shape, the page leaves the trial text out and shows only price and interval. The
      automated tests do not cover this (see "Test coverage limits" below).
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
| `/.netlify/functions/paddle-checkout` | POST | Supabase bearer | Body `{ "plan": "monthly" \| "yearly" }` (may be omitted when only one option is configured). Creates a server-side transaction for the verified user |
| `/.netlify/functions/paddle-webhook` | POST | Paddle signature | Applies lifecycle events |
| `/.netlify/functions/paddle-portal` | POST | Supabase bearer | Customer portal URL for the user's own Paddle customer |
| `/.netlify/functions/paddle-cancel` | POST | Supabase bearer | Cancels the user's own subscription at period end |
| `/.netlify/functions/subscription-status` | GET | Supabase bearer | The user's Global Plus status from the mirror |

## Data kept

`gla_billing_events` stores only event id/type/time, environment, Paddle subscription,
customer and transaction ids, the matched user id and the processing outcome. It does
not store raw payloads, card data, names, emails or addresses. All new tables have RLS
enabled with no policies and no grants for `anon`/`authenticated`; only the server-side
service role can read or write them. This was confirmed on the live project on 2026-12-20
(see step 4).

## Test coverage limits

`npm test` covers the server side of billing: config validation, plan allow-list,
checkout, webhook signature, price and `product_code` checks, and the status command. It
also runs static checks on `paddle-billing.js` and `dashboard.html`. There is no test of
how the browser reads the Paddle.js `PricePreview` response (price, interval and the
`trialPeriod` trial length). That code runs inside the page's browser script and depends
on what Paddle.js actually returns, which a stub cannot confirm, so it is checked by
hand during the sandbox test in step 6.
