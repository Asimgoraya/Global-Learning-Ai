# Paddle Sandbox setup and verification runbook

Target: Netlify branch deploy for `sandbox/global-learning-ai`
Supabase Sandbox project: `vhlrcepqfpoztcsftead`
Production: out of scope; do not change Production variables or deploy context.

## Purpose

Prepare the owner-controlled Paddle Sandbox settings, then complete a real Sandbox checkout and signed webhook lifecycle test. This runbook does not activate Production billing.

## Required Netlify environment variables

Create or update these values for the **branch-deploy** context (not Production):

| Variable | Value source | Secret? |
|---|---|---|
| `PADDLE_ENV` | Literal `sandbox` | No |
| `PADDLE_BILLING_ENABLED` | Literal `true`, only after all credentials and webhook setup are ready | No |
| `PADDLE_API_KEY` | Paddle Sandbox API key; must begin `pdl_sdbx_apikey_` | Yes |
| `PADDLE_CLIENT_TOKEN` | Paddle Sandbox client-side token; must begin `test_` | Treat as non-secret client config, but keep it in Netlify |
| `PADDLE_WEBHOOK_SECRET` | Secret generated for the Paddle Sandbox notification destination | Yes |
| `PADDLE_GLOBAL_PLUS_MONTHLY_PRICE_ID` | Paddle Sandbox recurring monthly price ID (`pri_...`) | No |
| `PADDLE_GLOBAL_PLUS_YEARLY_PRICE_ID` | Paddle Sandbox recurring yearly price ID (`pri_...`) | No |

Do not copy Production API keys, client tokens, webhook secrets, or live price IDs into Sandbox.

Current Netlify inspection confirms both monthly and yearly price-ID variables are present in **both** `branch-deploy` and `deploy-preview` contexts, scoped to Functions/Runtime. Their format is valid, but their actual Paddle Sandbox ownership and product/interval mapping cannot be proven without the deferred Paddle API key. Do not overwrite them unless Paddle Dashboard later confirms a mismatch.

## Paddle Dashboard setup

1. Switch Paddle Dashboard to Sandbox mode.
2. Create or identify the Global Learning AI / Global Plus product and its recurring monthly and yearly prices.
3. Copy the Sandbox price IDs into the matching Netlify variables above.
4. Create a notification destination for the Sandbox webhook endpoint:
   `https://<current-sandbox-branch-deploy-host>/.netlify/functions/paddle-webhook`
5. Subscribe at minimum to the lifecycle event types supported by the implementation: subscription created, updated, paused, resumed, canceled; transaction completed and paid. Include relevant transaction failure notifications for audit if available.
6. Copy the notification destination's signing secret into `PADDLE_WEBHOOK_SECRET`.
7. Keep the dashboard in Sandbox mode. Do not create a live/production destination for this test.

Before registering the endpoint, confirm the latest successful Netlify deploy for branch `sandbox/global-learning-ai` and use its exact deploy URL. Do not use the primary production URL.

## Safe activation order

1. Set `PADDLE_ENV=sandbox`.
2. Set the Sandbox API key and client token.
3. Set the webhook signing secret.
4. Set the Sandbox monthly/yearly price IDs.
5. Verify all variables are scoped to `branch-deploy` and available to Functions/Runtime.
6. Register the webhook destination in Paddle Sandbox and verify the endpoint URL.
7. Only then set `PADDLE_BILLING_ENABLED=true`.
8. Trigger a new Sandbox branch deploy so the function runtime receives the values.
9. Inspect the public-safe `paddle-config` response. It must report `enabled: true`, `environment: sandbox`, and the expected configured plan keys. Never publish or log the API key or webhook secret.

## End-to-end test checklist

- [ ] Sandbox branch deploy is ready and exact deploy URL confirmed.
- [ ] Public-safe Paddle config reports enabled and sandbox.
- [ ] Signed-in Sandbox user can request a monthly checkout.
- [ ] Signed-in Sandbox user can request a yearly checkout.
- [ ] Checkout response returns a Paddle Sandbox transaction and client token.
- [ ] Checkout binding row is created in `gla_paddle_checkout_sessions`.
- [ ] Paddle Sandbox sends a signed subscription event to `paddle-webhook`.
- [ ] Webhook responds 2xx only after successful database processing.
- [ ] `gla_subscriptions` receives the expected Paddle subscription, user, environment, price, status, and period.
- [ ] `gla_billing_events` records the event without storing raw payload or payment data.
- [ ] Re-delivery of the same event is idempotent and does not duplicate/update subscription state.
- [ ] A stale event cannot overwrite newer subscription state.
- [ ] Invalid signature is rejected.
- [ ] Wrong-environment and unknown checkout binding events are ignored safely.
- [ ] Cancel/manage billing flows are checked in Sandbox.
- [ ] No Production database, Netlify Production variables, or live Paddle account was touched.

## Owner-provided items

The owner must create/obtain Paddle Sandbox credentials in the Paddle Dashboard. Do not send secrets in chat or commit them to Git. Enter them directly into Netlify's environment-variable UI under the Sandbox branch-deploy context. After entry, tell the project maintainer only that the values have been saved; the actual values are not needed in chat.

## Completion criteria

Paddle is not considered complete until the end-to-end checklist has passed against Paddle Sandbox and Supabase Sandbox. A green unit-test/CI run alone is not proof of a real checkout or webhook lifecycle. Keep billing disabled until setup is complete. Production remains untouched.
