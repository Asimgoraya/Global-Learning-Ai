# Sandbox Readiness Record

Date: 2026-12-21

## Verified in this work session

- Target Sandbox Supabase project: `vhlrcepqfpoztcsftead`.
- The Sandbox `public` schema currently contains no base tables.
- Supabase Security Advisor returned no lints.
- Supabase Performance Advisor returned no lints.
- No database migration or schema change was applied in this session.
- GitHub PR #36 remains a draft and is not merged.
- Netlify Production remains a separate live deployment; this record does not authorize a Production change.

## Scope deliberately excluded

- Production Paddle and Paddle configuration.
- Pi Mainnet payment activation.
- AI Video Studio activation and its Pi-identity/credit-ledger migrations.

## Remaining Sandbox setup

1. Confirm the Sandbox Auth settings and deployment URLs before enabling student registration.
2. Configure the Sandbox Netlify branch environment with the Sandbox Supabase URL, browser publishable key, and server-only service key. Never copy Production keys into the Sandbox branch.
3. Review and apply the three Global Plus / Photo Studio migrations in filename order:
   - `20261220024457_create_global_subscription_and_photo_credits.sql`
   - `20261220024509_fix_photo_credit_table_for_global_auth.sql`
   - `20261220024630_require_valid_global_plus_subscription_period.sql`
4. Review `supabase/sandbox-bootstrap/0001_student_profiles.sql` against the live Production `student_profiles` definition, grants, and policies before applying it to Sandbox.
5. Verify the resulting tables, RLS, grants, and function EXECUTE privileges; then test student registration, login, dashboard profile reads/writes, and Photo Studio credit reservation using Sandbox-only accounts.
6. Confirm GitHub Actions runs the quality workflow on this PR head before considering merge.

## Safety notes

- Do not replay the eight Pi/AI Video migrations just to make the Sandbox resemble Production; those features remain out of scope until separately reviewed.
- Do not apply the Paddle scaffold as part of this work.
- Do not alter Production schema or migration history to make Sandbox setup easier.
- Do not enable paid provider calls or real Pi Mainnet operations during smoke tests.

This is a readiness and handoff record, not a declaration that Sandbox is production-ready.
