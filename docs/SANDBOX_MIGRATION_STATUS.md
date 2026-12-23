# Sandbox migration status

Last checked: 2026-12-23
Target: Sandbox Supabase project `vhlrcepqfpoztcsftead`
Branch: `sandbox/global-learning-ai`

This is the live Sandbox reconciliation record. It is separate from the full migration sequence needed to build a brand-new database. **Do not delete or rename the original SQL migration files.** They are the reproducible database history for future environments.

## Completed and cleared from the active queue

The following three migrations are already recorded in Sandbox migration history and their resulting schema/functions were checked against the live database:

- [x] `20261220024457_create_global_subscription_and_photo_credits.sql`
- [x] `20261220024509_fix_photo_credit_table_for_global_auth.sql`
- [x] `20261220024630_require_valid_global_plus_subscription_period.sql`

Live verification confirmed `gla_subscriptions`, `gla_photo_studio_daily_usage`, and `consume_photo_studio_credit(uuid)`; the final credit function requires a currently valid Global Plus period for the higher allowance. The migration history records all three. Do not reapply them.

The Sandbox-only `student_profiles` bootstrap and the additional deny-direct-client-access policy migration are also present in the migration history; they are not part of the twelve-file list.

## Remaining review queue

These files are not recorded in the current Sandbox migration history:

1. `202612120001_pi_premium_subscriptions.sql`
2. `202612120002_pi_premium_idempotency.sql`
3. `202612150001_photo_studio_free_limits.sql`
4. `202612160001_photo_studio_utc_usage_day.sql`
5. `202612160002_ai_video_jobs.sql`
6. `202612160003_ai_video_credits.sql`
7. `202612170001_ai_video_credit_search_path_hardening.sql`
8. `202612170002_ai_video_submission_unknown_state.sql`
9. `20261220040000_paddle_billing_scaffold.sql`

Not recorded does not automatically mean safe to apply. In particular, files 3 and 4 use the legacy Pi UID shape of `photo_studio_daily_usage`, while the live Sandbox table of that name is user UUID based. Applying them as-is would conflict with the current table/function design. Keep these blocked pending code-path and migration reconciliation.

Files 5–8 are AI Video / Pi-identity ledger work. They are not enabled in the current Sandbox scope and must not be applied merely to make the migration count match.

File 12 is the Paddle scaffold. The live Sandbox does not yet have its Paddle-specific columns, checkout sessions table, billing events table, or webhook RPC. It remains pending until its schema, permissions, indexes, Netlify callers, and test coverage are fully reconciled.

## Safety and operating rules

- Never delete applied SQL migrations from `supabase/migrations/`.
- Never replay the completed migrations above or manually insert migration-history rows.
- Do not apply blocked/pending migrations solely to make counts match.
- Do not change Production as part of this Sandbox work.
- Re-check live schema and migration history before each future migration.
- This record reflects a read-only audit; no SQL was applied during this review.
