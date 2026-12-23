# Sandbox migration status

Last checked: 2026-12-23
Target: Sandbox Supabase project `vhlrcepqfpoztcsftead`
Branch: `sandbox/global-learning-ai`

This is the live Sandbox reconciliation record. It distinguishes the SQL files in Git from the versions actually recorded in Supabase. **Do not run `supabase db push` or replay migrations until the version mapping below is reconciled.** Never manually insert history rows just to make counts match.

## Live Supabase migration history — verified

The current Sandbox reports these 17 entries (version → recorded name):

| Supabase version | Recorded name |
| --- | --- |
| `20261221161420` | `sandbox_student_profiles_bootstrap` |
| `20261221163022` | `20261220024457_create_global_subscription_and_photo_credits` |
| `20261221163030` | `20261220024509_fix_photo_credit_table_for_global_auth` |
| `20261221163036` | `20261220024630_require_valid_global_plus_subscription_period` |
| `20261221163222` | `sandbox_explicitly_deny_direct_client_access_to_billing_usage_tables` |
| `20261223115628` | `20261220040000_paddle_billing_scaffold` |
| `20261223144201` | `secure_ai_chat_auth_and_rate_limit` |
| `20261223150053` | `add_gla_billing_events_user_id_index` |
| `20261223155030` | `pi_premium_subscriptions` |
| `20261223155034` | `pi_premium_idempotency` |
| `20261223155037` | `photo_studio_free_limits` |
| `20261223155041` | `photo_studio_utc_usage_day` |
| `20261223155044` | `ai_video_jobs` |
| `20261223155049` | `ai_video_credits` |
| `20261223155052` | `ai_video_credit_search_path_hardening` |
| `20261223155056` | `ai_video_submission_unknown_state` |
| `20261223155254` | `fix_pi_photo_studio_usage_table_collision` |

Important: several history versions differ from the numeric prefixes of the corresponding SQL filenames in Git. Supabase history records the applied migration under the generated version above and a name without the filename's numeric prefix. A matching name is evidence of a relationship, but **not yet proof that the exact Git file contents are the SQL that was applied**. The new Pi Photo Studio collision fix is in Git as `20261223170000_fix_pi_photo_studio_usage_table_collision.sql`, while Sandbox history records it as version `20261223155254`. This discrepancy must be resolved before any automated migration push or fresh-database sequence is declared reproducible.

## Verified schema and security checks

- The three Global Plus migrations are recorded and their resulting subscription/credit objects were checked.
- Paddle scaffold is recorded. Its checkout-session and billing-event tables exist; RLS is enabled, direct anon/authenticated table access is denied, and the service-role-only event RPC exists.
- The legacy Pi Premium, Photo Studio, and AI Video migration names now also appear in live Sandbox history. They must no longer be described as unapplied or deferred solely on the basis of the earlier status snapshot.
- The separate Pi Photo Studio usage table/function fix is recorded in Sandbox history. Its purpose is to keep legacy Pi UID credits separate from the account-based Global Learning AI credit table.
- The Sandbox-only student profile bootstrap and the explicit deny-client-access migration are recorded separately from the repository's numbered SQL list.
- Production project was not changed.

## Reconciliation still required

1. Compare the exact SQL content represented by each of the 17 live history entries with the current Git migration files and the live schema.
2. Resolve the filename-prefix versus Supabase-version mismatch without manually fabricating history rows or replaying DDL.
3. Update the fresh-database instructions only after the canonical migration sequence is proven from a clean database or an equivalent safe dry-run.
4. Re-run migration tests and the full CI suite after the reconciliation changes.

Until these checks are complete, the live Sandbox history is **observed and recorded**, but the repository-to-database migration chain is not certified as reproducible. Do not run `supabase db push`.

## Separate release dependencies

Paddle Sandbox end-to-end remains blocked on the owner-controlled Paddle API key, client-side token, webhook signing secret, and notification destination. Billing remains disabled; no checkout or webhook delivery has been verified. Do not enable billing or touch Production.

Pi Mainnet payment activation and AI Video provider end-to-end verification remain separate gated milestones. A migration appearing in history does not authorize enabling either feature.

## Safety rules

- Preserve Production.
- Do not delete historical SQL files.
- Do not replay migrations already represented in live history.
- Do not manually insert migration-history rows to force a match.
- Keep Paddle billing disabled until its Sandbox credentials and webhook are fully verified.
- Never put secrets in Git, chat, or documentation.
