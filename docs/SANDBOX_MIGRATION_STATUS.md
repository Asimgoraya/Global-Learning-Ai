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

Paddle server functions and tests are present in the repository, and the webhook expects `gla_apply_paddle_event`. Current Sandbox is missing the Paddle provider metadata columns, checkout-session table, billing-events table, and webhook RPC. The migration's intended role is clear, but it is **not yet applied or cleared**. Before applying it, complete the exact schema/permission/index/function-argument comparison against the callers and tests, then apply only to Sandbox, verify the resulting objects and run the relevant tests. Keep `PADDLE_BILLING_ENABLED` off until owner configuration and Sandbox end-to-end checks are complete.

## Current active queue

1. **Paddle migration** — finish final caller/schema/permission/test comparison; then apply to Sandbox only if validation passes.
2. **Pi Mainnet pair** — deferred until the Pi payment milestone and explicit activation checks.
3. **AI Video chain** — deferred until its separately scoped feature is ready.

The two legacy Photo Studio migrations are superseded and no longer active. The three Global Plus migrations are completed. This means the nine previously unrecorded files now all have an explicit disposition; it does **not** mean all nine were executed.

## Safety and operating rules

- Never delete applied or historical SQL migration files from `supabase/migrations/`.
- Never replay the three completed Global Plus migrations or manually insert migration-history rows.
- Never apply superseded legacy Photo Studio migrations to the current Sandbox.
- Do not apply deferred Pi or AI Video migrations just to make migration counts match.
- Paddle is Sandbox-only until fully validated; do not touch Production.
- Re-check live schema and migration history before each future migration.
- This update records a code/schema review and disposition only. No SQL was applied, no database object or environment secret was changed, and Production was not touched.
