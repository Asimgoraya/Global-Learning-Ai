# Sandbox Readiness Record

Date: 2026-12-21

## Verified in this work session

- Target Sandbox Supabase project: `vhlrcepqfpoztcsftead`.
- Created `public.student_profiles` in Sandbox only.
- Its columns match Production: `id uuid` (PK/FK to `auth.users(id)`, cascade delete), nullable `full_name text`, and non-null `created_at` / `updated_at timestamptz` with `now()` defaults.
- Enabled RLS. Added owner-only authenticated SELECT, INSERT, and UPDATE policies matching Production policy semantics.
- Granted authenticated SELECT/INSERT/UPDATE; granted service_role CRUD. No anon table grants.
- Post-apply schema, policies, and grants were read back and verified.
- Sandbox Supabase Security Advisor returned no lints; Performance Advisor returned no lints.
- No Production database or schema was changed.
- GitHub PR #36 remains a draft and is not merged.

## Still blocked / not yet verified

- Actual registration and login smoke tests have not been run. They require a Netlify branch deployment explicitly configured with this Sandbox project's Supabase URL, browser publishable key, and server-only service role key.
- Netlify currently has branch-deploy Supabase environment entries, but their values are masked in the available readback; they cannot safely be confirmed as Sandbox credentials. Do not run account tests against an unverified environment and do not copy Production keys into Sandbox.
- Sandbox Auth Site URL and redirect allow-list have not yet been verified for the branch deployment.
- The three Global Plus / Photo Studio migrations have not been applied; they are separate from the student profile table and should be applied in filename order only after reviewing the full Sandbox setup.

## Next steps

1. Obtain/confirm the Sandbox Supabase URL, publishable key, and server-only service role key, then set them only in the Sandbox branch deployment context.
2. Confirm Sandbox Auth Site URL and allowed redirect URLs.
3. Deploy the branch and test signup, email confirmation (if enabled), login, logout, and owner-only profile read/update using a disposable Sandbox test account.
4. Review and apply the three Global Plus / Photo Studio migrations in filename order, then test their server-side credit path.
5. Confirm GitHub Actions quality checks on the latest PR head before considering merge.

## Scope deliberately excluded

- Production Paddle and Paddle configuration.
- Pi Mainnet payment activation.
- AI Video Studio activation and its Pi-identity/credit-ledger migrations.

## Safety notes

- Do not replay the eight Pi/AI Video migrations just to make Sandbox resemble Production.
- Do not change Production schema or migration history to make Sandbox setup easier.
- Do not enable paid provider calls or real Pi Mainnet operations during smoke tests.

This record confirms the Sandbox student profile table and its access controls only. It does not declare registration/login or the overall Sandbox app production-ready.
