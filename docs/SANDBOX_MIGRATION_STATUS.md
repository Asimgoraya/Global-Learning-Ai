# Sandbox migration status

Last checked: 2026-12-25
Target: Sandbox Supabase project `vhlrcepqfpoztcsftead`
Branch: `sandbox/global-learning-ai`

## Live Supabase migration history — verified

The current Sandbox reports 19 entries. Seventeen correspond to numbered SQL files in Git; two are Sandbox-specific entries.

| Supabase version | Recorded name | Canonical Git file |
| --- | --- | --- |
| `20261221161420` | `sandbox_student_profiles_bootstrap` | `supabase/sandbox-bootstrap/0001_student_profiles.sql` (Sandbox-only) |
| `20261221163022` | `20261220024457_create_global_subscription_and_photo_credits` | `20261221163022_create_global_subscription_and_photo_credits.sql` |
| `20261221163030` | `20261220024509_fix_photo_credit_table_for_global_auth` | `20261221163030_fix_photo_credit_table_for_global_auth.sql` |
| `20261221163036` | `20261220024630_require_valid_global_plus_subscription_period` | `20261221163036_require_valid_global_plus_subscription_period.sql` |
| `20261221163222` | `sandbox_explicitly_deny_direct_client_access_to_billing_usage_tables` | Sandbox-only policy/bootstrap work; not a numbered migration file |
| `20261223115628` | `20261220040000_paddle_billing_scaffold` | `20261223115628_paddle_billing_scaffold.sql` |
| `20261223144201` | `secure_ai_chat_auth_and_rate_limit` | `20261223144201_secure_ai_chat_auth_and_rate_limit.sql` |
| `20261223150053` | `add_gla_billing_events_user_id_index` | `20261223150053_add_gla_billing_events_user_id_index.sql` |
| `20261223155030` | `pi_premium_subscriptions` | `20261223155030_pi_premium_subscriptions.sql` |
| `20261223155034` | `pi_premium_idempotency` | `20261223155034_pi_premium_idempotency.sql` |
| `20261223155037` | `photo_studio_free_limits` | `20261223155037_photo_studio_free_limits.sql` |
| `20261223155041` | `photo_studio_utc_usage_day` | `20261223155041_photo_studio_utc_usage_day.sql` |
| `20261223155044` | `ai_video_jobs` | `20261223155044_ai_video_jobs.sql` |
| `20261223155049` | `ai_video_credits` | `20261223155049_ai_video_credits.sql` |
| `20261223155052` | `ai_video_credit_search_path_hardening` | `20261223155052_ai_video_credit_search_path_hardening.sql` |
| `20261223155056` | `ai_video_submission_unknown_state` | `20261223155056_ai_video_submission_unknown_state.sql` |
| `20261223155254` | `fix_pi_photo_studio_usage_table_collision` | `20261223155254_fix_pi_photo_studio_usage_table_collision.sql` |
| `20261224113011` | `photo_studio_refund_rejected_provider_requests` | `20261224113011_photo_studio_refund_rejected_provider_requests.sql` |
| `20261224114123` | `align_photo_studio_refund_with_credit_usage` | `20261224114123_align_photo_studio_refund_with_credit_usage.sql` |

## Filename reconciliation completed

The 17 repository migration files have been renamed so their numeric filename prefixes exactly match the corresponding Supabase history versions. Their SQL contents were copied unchanged; no DDL was replayed, no history row was inserted or edited, and no Production project was accessed. This removes the specific filename/version mismatch that could have caused Supabase CLI to treat already-applied files as pending.

The historical names stored in Supabase remain unchanged. The Git filenames now use the matching version prefixes while retaining descriptive suffixes. The Sandbox-only bootstrap remains outside `supabase/migrations/`.

## Schema and security verification already observed

- The three Global Plus migration entries and resulting subscription/credit objects were previously checked.
- Paddle checkout-session and billing-event tables exist; RLS is enabled, direct anon/authenticated access is denied, and the service-role-only event RPC exists.
- The Pi Photo Studio legacy usage function now targets `pi_photo_studio_daily_usage`, separate from the account-based Global Learning AI usage table.
- The 19-entry migration history is confirmed by the latest read-only Supabase history query.
- Production project was not changed.

## Remaining verification

1. Run the full GitHub Actions suite against the renamed migration files and updated expected-order tests.
2. Confirm all 17 file prefixes map one-to-one to the 17 numbered live history versions.
3. Finish the read-only comparison of table columns, indexes, constraints, RLS policies, function definitions and grants.
4. Only after those checks pass, consider a safe fresh-database validation. Do not run `supabase db push` against the existing Sandbox just to test it.

A matching filename/version and migration name establishes the history mapping, but does not by itself prove byte-for-byte identity with the SQL originally submitted. SQL body integrity and the complete live schema comparison remain separate verification items.

## Full live schema audit

The detailed read-only schema and security audit is recorded in [docs/SANDBOX_DATABASE_SCHEMA_AUDIT_2026-12-23.md](SANDBOX_DATABASE_SCHEMA_AUDIT_2026-12-23.md). It verified 14 public tables, 98 columns, 27 valid indexes, 56 constraints, RLS on all 14 tables, six expected policies, and seven hardened service-role-only application functions. Rollback-only function checks passed. No schema DDL was needed or applied during this audit.

## Separate release dependencies

Paddle Sandbox end-to-end remains blocked on owner-controlled Paddle credentials and notification destination. Billing remains disabled; no checkout or webhook delivery has been verified. Do not enable billing or touch Production.

Pi Mainnet payment activation and AI Video provider end-to-end verification remain separate gated milestones. A migration appearing in history does not authorize enabling either feature.

## Safety rules

- Preserve Production.
- Do not delete historical SQL migration content; the filename changes above preserved the SQL bodies.
- Do not replay migrations already represented in live history.
- Do not manually insert or edit migration-history rows.
- Keep Paddle billing disabled until its Sandbox credentials and webhook are fully verified.
- Never put secrets in Git, chat, or documentation.
