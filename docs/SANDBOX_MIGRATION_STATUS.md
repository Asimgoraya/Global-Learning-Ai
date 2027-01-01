# Sandbox migration status

Last checked: 2027-01-01
Target: Sandbox Supabase project `vhlrcepqfpoztcsftead`
Branch: `sandbox/global-learning-ai`

## Live Supabase migration history — verified

The current Sandbox reports 25 entries: 22 correspond to numbered SQL files located in Git, one additional numbered migration (`20261230140334`, recorded as `ai_video_account_auth_status`) has no matching source file located in the current Sandbox branch, and two are Sandbox-specific entries.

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
| `20261227165908` | `restore_sandbox_auth_profile_and_rls_event_triggers` | `20261227165908_restore_sandbox_auth_profile_and_rls_event_triggers.sql` |
| `20261228011059` | `create_gla_quiz_leaderboard` | `20261228011059_create_gla_quiz_leaderboard.sql` |
| `20261228033342` | `create_student_lesson_progress` | `20261228033342_create_student_lesson_progress.sql` |
| `20261228045140` | `add_modern_ai_course_lessons` | `20261228045140_add_modern_ai_course_lessons.sql` |
| `20261228055804` | `add_modern_ai_quizzes` | `20261228055804_add_modern_ai_quizzes.sql` |
| `20261230140334` | `ai_video_account_auth_status` | **Source not located in `sandbox/global-learning-ai`; recover the exact applied SQL before any future migration operation. Do not recreate or replay by guesswork.** |

## Filename reconciliation

The 22 located repository migration files use the version prefixes recorded in the live Sandbox history. The latest numbered history entry is `20261230140334` (`ai_video_account_auth_status`), but its corresponding SQL source was not found at the expected migration path or in the current Sandbox branch. This is a source-control reconciliation blocker: recover the exact SQL from the original change/backup before the next migration push. Do not invent a filename, reconstruct SQL from assumptions, replay the migration, or alter migration history. No migration was replayed, no history row was inserted or edited, and no Production project was changed during this audit.

The two Sandbox-only entries remain outside the numbered migration directory. The student profile bootstrap SQL is kept under `supabase/sandbox-bootstrap/`, so it cannot be pushed to Production by `supabase db push`.

## Live schema and security verification

- 17 public tables are present and RLS is enabled on all 17; the live catalog also reports 13 public functions.
- A fresh read-only query confirms all 13 public functions have a pinned `search_path`; all 12 `SECURITY DEFINER` application functions are executable only by `service_role` (the internal `rls_auto_enable` function is also not executable by `anon` or `authenticated`).
- The current issue scan reports 12 RLS-enabled tables with no client policies; these are intentionally server/service-role-only tables. Do not add broad client policies just to silence informational findings. Six unused-index notices remain informational and are not grounds to remove indexes without workload evidence. One warning remains: leaked-password protection is disabled; Supabase documents this as a Pro+ feature, so enabling it would require owner approval for any plan cost.
- The current Supabase issue scan reports one warning: leaked-password protection is disabled. It also reports six unused-index informational findings; these are not grounds to remove indexes without workload evidence.
- The detailed schema audit is recorded in [docs/SANDBOX_DATABASE_SCHEMA_AUDIT_2026-12-23.md](SANDBOX_DATABASE_SCHEMA_AUDIT_2026-12-23.md). It records the earlier live schema review and confirms that no DDL was applied during that audit.

## Student lesson progress schema

The Sandbox-only `student_lesson_progress` table stores one completion row per student and allowlisted lesson. RLS permits authenticated students to read, insert and delete only rows whose `user_id` equals `auth.uid()`. The browser does not submit a user ID; Postgres assigns it from the authenticated session. The table is restricted to the 12 current lesson IDs and has a composite primary key to prevent duplicate completion rows.

## Quiz leaderboard schema

The Sandbox-only leaderboard migration creates two RLS-enabled tables with no direct client grants. Three SECURITY DEFINER RPCs, executable only by `service_role`, validate quiz answers against server-side answer keys, save attempts with a per-user hourly cap, update opt-in nickname profiles, and return a ranking containing nicknames and best-per-lesson totals only.

## Verification still required

1. Keep the migration filenames and live history aligned; do not replay any migration already represented in history.
2. Reconfirm the full schema, grants, policies and function definitions before any future migration operation.
3. Do not run `supabase db push` against the existing Sandbox merely as a test.
4. Keep Production separate; no Production migration or schema change is authorized by this audit.

A matching filename/version and migration name establishes the history mapping, but does not by itself prove byte-for-byte identity with the SQL originally applied. The SQL body is preserved by this filename-only correction.

## Separate release dependencies

- Paddle Sandbox checkout and webhook end-to-end tests remain deferred until the rest of the web/Sandbox release is ready and owner-controlled credentials are configured.
- Pi Mainnet payment activation remains gated on owner-side Mainnet verification and a complete authorized payment lifecycle test.
- AI Video Studio remains paused; do not trigger live provider generation or spend credits.

## Safety rules

- Preserve Production.
- Do not replay migrations already represented in live history.
- Do not manually insert or edit migration-history rows.
- Keep Paddle billing disabled until its Sandbox credentials and webhook are fully verified.
- Never put secrets in Git, chat, or documentation.
