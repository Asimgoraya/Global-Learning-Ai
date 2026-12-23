# Sandbox database schema audit

Audit date: 2026-12-23
Project: Sandbox `vhlrcepqfpoztcsftead`
Production: not accessed or changed

## Result

The live Sandbox public schema passed the structural audit and rollback-only function checks.

| Check | Verified result |
| --- | ---: |
| Public tables | 14 |
| Public columns | 98 |
| Indexes | 27 |
| Invalid indexes | 0 |
| Constraints | 56 |
| Tables with RLS enabled | 14 / 14 |
| Tables with RLS disabled | 0 |
| RLS policies | 6 |
| Public functions | 7 |
| SECURITY DEFINER functions with empty search_path | 7 / 7 |
| Functions executable by anon/authenticated | 0 |
| GitHub Actions | Passed (runs 233 and 234; run 234 Netlify Functions syntax job successful) |

## Table and column inventory

| Table | Columns |
| --- | ---: |
| `ai_video_credit_daily_usage` | 3 |
| `ai_video_credit_global_usage` | 2 |
| `ai_video_credit_reservations` | 7 |
| `ai_video_jobs` | 12 |
| `gla_ai_chat_rate_limits` | 3 |
| `gla_billing_events` | 13 |
| `gla_paddle_checkout_sessions` | 7 |
| `gla_photo_studio_daily_usage` | 4 |
| `gla_subscriptions` | 21 |
| `photo_studio_daily_usage` | 4 |
| `pi_photo_studio_daily_usage` | 4 |
| `pi_premium_payments` | 10 |
| `pi_premium_subscriptions` | 4 |
| `student_profiles` | 4 |

The first 13 tables are application tables represented by the numbered SQL migrations. `student_profiles` is the separate Sandbox bootstrap table and is deliberately outside the numbered migration directory.

## Index inventory

All 27 indexes are valid. Primary and unique indexes are present for the table keys and idempotency constraints. Supporting indexes observed:

- `ai_video_jobs_uid_created_idx`
- `gla_billing_events_subscription_idx`
- `gla_billing_events_user_id_idx`
- `gla_paddle_checkout_sessions_user_idx`
- `gla_subscriptions_provider_customer_idx`
- `gla_subscriptions_user_product_status_idx`
- `pi_premium_subscriptions_expires_at_idx`

No invalid or incomplete index was found. Supabase reports some indexes as unused because the corresponding feature tables currently have little or no traffic. They were intentionally retained; deleting them would remove planned query support and is not justified by a low-traffic snapshot.

## RLS and access control

RLS is enabled on all 14 public tables.

The six live policies are:
- `student_profiles`: authenticated students can select, insert and update only their own row (three policies).
- `gla_subscriptions`, `gla_photo_studio_daily_usage`, and `photo_studio_daily_usage`: explicit deny policies for anon/authenticated (three policies).

The other ten tables have RLS enabled and no client policies. This is intentional for service-role-only ledgers (Pi Premium, Pi Photo Studio, AI Video, AI chat rate limits and Paddle). Catalog checks confirm anon and authenticated have no direct DML access to these tables. The service role has the required access. No broad client policy was added.

## Functions

All seven public application functions were found:

- `consume_ai_chat_request(uuid)`
- `consume_photo_studio_credit(uuid)`
- `consume_photo_studio_free_credit(text)`
- `finalize_ai_video_credits(uuid, boolean)`
- `gla_apply_paddle_event(...)`
- `grant_pi_premium_subscription(...)`
- `reserve_ai_video_credits(text, uuid, integer)`

All seven are SECURITY DEFINER functions with an empty `search_path`. Execution is revoked from PUBLIC, anon and authenticated and granted to service_role. No non-hardened public function was found in this application set.

## Constraints and relationships

The 56 constraints include all primary keys, unique payment and transaction identifiers, subscription state checks, Pi payment amount/network/product checks, AI Video credit bounds and state checks, Paddle transaction/price/environment checks, and user/job foreign keys. The AI Video reservation foreign key points to `ai_video_jobs(id)` with cascade delete. No missing or invalid constraint was observed in the catalog review.

## Safe functional verification

A single SQL transaction exercised the actual Sandbox functions and then rolled back all test writes. Assertions passed for:

1. Pi Photo Studio: first and second free credits accepted; third denied.
2. AI Video: reservation accepted; repeated identical reservation was idempotent; failed job released credits; repeated release remained safe; a new reservation then succeeded and could be committed.
3. Account-based Photo Studio credit function returned a valid response for an existing Sandbox student.
4. AI chat rate-limit function accepted a valid existing Sandbox student request.

The transaction was rolled back, so test rows were not retained.

## Findings and items not changed

- Supabase reports `auth_leaked_password_protection` as a warning. On the Sandbox Free plan, the dashboard labels this control as available only on Pro and above; it therefore remains unavailable without a paid-plan upgrade. No upgrade was made.
- The Sandbox Email provider password policy was configured and saved: minimum length 8 and the recommended requirement of lowercase letters, uppercase letters, digits and symbols. This improves password strength but does not replace breached-password screening.
- The separate `Enable CAPTCHA protection` control remains off; no CAPTCHA provider configuration was available in this task, and enabling an unconfigured CAPTCHA could block legitimate sign-ins.
- The RLS-enabled/no-policy informational findings are expected for service-role-only tables.
- Unused-index findings are not treated as defects and indexes were not dropped.
- Paddle billing remains disabled. No Paddle credentials, checkout, webhook, or live payment were enabled or tested.
- Pi Mainnet and AI Video provider switches remain gated.
- Production was not accessed or changed.

## Verification boundary

This audit verifies the live catalog (columns, constraints, indexes, RLS flags, policies, function definitions/configuration and privileges) against the intended application design and the current repository migration files. Supabase migration history stores version/name records, not a cryptographic copy of every original SQL payload. Therefore, it cannot independently prove byte-for-byte identity with the exact SQL originally applied in the past. The live schema and function behavior were checked directly; no migration was replayed during this audit.
