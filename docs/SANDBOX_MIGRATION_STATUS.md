# Sandbox migration status

Last checked: 2026-12-23
Target: Sandbox Supabase project `vhlrcepqfpoztcsftead`
Branch: `sandbox/global-learning-ai`

This is the live Sandbox reconciliation record. It is separate from the full migration sequence needed to build a brand-new database. **Do not delete or rename the original SQL migration files.** They preserve reproducible setup and historical implementation.

## Completed and cleared — already applied in Sandbox

The following three migrations are recorded in Sandbox migration history and their resulting schema/functions were checked against the live database:

- [x] `20261220024457_create_global_subscription_and_photo_credits.sql`
- [x] `20261220024509_fix_photo_credit_table_for_global_auth.sql`
- [x] `20261220024630_require_valid_global_plus_subscription_period.sql`

Live verification confirmed `gla_subscriptions`, `gla_photo_studio_daily_usage`, and `consume_photo_studio_credit(uuid)`; the final credit function requires a currently valid Global Plus period for the higher allowance. Do not reapply them.

The Sandbox-only `student_profiles` bootstrap and additional deny-direct-client-access policy migration are also present in history; they are not part of the twelve-file list.

## Disposition of the other nine migration files

### Superseded — remove from active work queue (2)

- [x] `202612150001_photo_studio_free_limits.sql`
- [x] `202612160001_photo_studio_utc_usage_day.sql`

**Disposition: superseded by the account-based Global Learning AI Photo Studio credit path in migrations 9–11.** The old pair expects a Pi UID-based `photo_studio_daily_usage` table and `consume_photo_studio_free_credit(text)`. Current Sandbox has a user-UUID-based `photo_studio_daily_usage`, separate `gla_photo_studio_daily_usage`, and uses `consume_photo_studio_credit(uuid)`. Applying the old pair would conflict with the current schema and is not required by the current credit function. Keep the historical SQL files in Git, but do not apply them to this Sandbox or count them as active pending work.

### Deferred — not part of the current enabled release (4)

- `202612160002_ai_video_jobs.sql`
- `202612160003_ai_video_credits.sql`
- `202612170001_ai_video_credit_search_path_hardening.sql`
- `202612170002_ai_video_submission_unknown_state.sql`

These form one dependency chain for Pi-identity AI Video Studio. The current Netlify submit/status handlers explicitly return 503 unless `PI_VIDEO_STUDIO_ENABLED=true`. The feature remains disabled pending a separately approved end-to-end credit/provider reconciliation and test. The files are therefore **deferred**, not applied and not approved for activation. They are removed from the current release's active queue but remain on the future AI Video worklist.

### Deferred — Pi Mainnet payment activation (2)

- `202612120001_pi_premium_subscriptions.sql`
- `202612120002_pi_premium_idempotency.sql`

The Pi payment functions depend on the Pi Premium tables and grant RPC, while payment endpoints fail closed unless `PI_MAINNET_ENABLED=true`. These two migrations remain a separate Pi Mainnet milestone. Do not apply or enable real payments until the authorized payment lifecycle is approved and end-to-end verified. They are not a current Sandbox web-release blocker.

### Active next milestone — Paddle (1)

- `20261220040000_paddle_billing_scaffold.sql`

Paddle server functions and automated tests are present in the repository. The migration was applied to Sandbox and recorded in migration history as version `20261223115628` with name `20261220040000_paddle_billing_scaffold`. Live verification confirmed the provider metadata columns on `gla_subscriptions`, the `gla_paddle_checkout_sessions` and `gla_billing_events` tables, and the `gla_apply_paddle_event` RPC with the expected 20 arguments. RLS is enabled on both Paddle tables; direct anon/authenticated access is denied and service-role access is allowed. Production was not changed.

The existing CI run passed 182/182 tests, but that run predates this Paddle migration. It is not evidence of post-migration live checkout/webhook success. Paddle Sandbox End-to-End remains blocked on owner-controlled credentials and Netlify context configuration. The Netlify variable inventory showed no `PADDLE_ENV`, `PADDLE_BILLING_ENABLED`, `PADDLE_API_KEY`, `PADDLE_CLIENT_TOKEN`, or `PADDLE_WEBHOOK_SECRET`; the monthly/yearly price IDs exist only in `deploy-preview` context. Do not turn billing on until all required values are set for `branch-deploy` and verified.

Required Sandbox branch-deploy settings (never use Production credentials here):
- `PADDLE_ENV=sandbox`
- `PADDLE_BILLING_ENABLED=true` (only after the Sandbox credentials and webhook destination are ready)
- `PADDLE_API_KEY` — Paddle Sandbox API key (secret)
- `PADDLE_CLIENT_TOKEN` — Paddle Sandbox client-side token
- `PADDLE_WEBHOOK_SECRET` — secret from the Paddle Sandbox notification destination
- `PADDLE_GLOBAL_PLUS_MONTHLY_PRICE_ID` and/or `PADDLE_GLOBAL_PLUS_YEARLY_PRICE_ID` — Sandbox price IDs copied into the `branch-deploy` context

Webhook destination:
`https://<sandbox-branch-deploy-host>/.netlify/functions/paddle-webhook`

The current deployed Sandbox branch host must be checked before registering the destination. No real transaction, webhook delivery, or test subscription has been performed yet.

## Current active queue

1. **Paddle Sandbox End-to-End** — finish owner-controlled Sandbox credential/context setup, register the webhook destination, then test checkout, signed webhook delivery, database subscription update, and duplicate-event idempotency.
2. **Pi Mainnet pair** — deferred until the Pi payment milestone and explicit activation checks.
3. **AI Video chain** — deferred until its separately scoped feature is ready.

The two legacy Photo Studio migrations are superseded and no longer active. The three Global Plus migrations are completed. This means the nine previously unrecorded files now all have an explicit disposition; it does **not** mean all nine were executed.

## Safety and operating rules

- Never delete applied or historical SQL migration files from `supabase/migrations/`.
- Never replay the three completed Global Plus migrations or manually insert migration-history rows.
- Never apply superseded legacy Photo Studio migrations to the current Sandbox.
- Do not apply deferred Pi or AI Video migrations just to make migration counts match.
- Paddle is Sandbox-only until fully validated; do not touch Production.
- Never put Paddle secrets in Git, chat, documentation, or client-side configuration.
- Re-check live schema and migration history before each future migration.
- This update records a code/schema review and disposition only. No SQL was applied, no database object or environment secret was changed, and Production was not touched.
