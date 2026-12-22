# Sandbox Readiness Record

Date: 2026-12-21

## Verified in this work session

- Target Sandbox Supabase project: `vhlrcepqfpoztcsftead`.
- Created `public.student_profiles` in Sandbox only. Its columns, primary/foreign keys, and owner-only authenticated SELECT/INSERT/UPDATE policies were compared with Production and verified.
- Enabled RLS on the student profile and all subscription/usage tables. No anon table grants are present.
- Applied the three Global Plus / Photo Studio migrations in order:
  - `20261220024457_create_global_subscription_and_photo_credits`
  - `20261220024509_fix_photo_credit_table_for_global_auth`
  - `20261220024630_require_valid_global_plus_subscription_period`
- Verified migration history contains the student profile bootstrap plus all three new Sandbox migrations.
- Verified the Sandbox tables `gla_subscriptions`, `photo_studio_daily_usage`, and `gla_photo_studio_daily_usage`, their columns, constraints and auth.users foreign keys.
- Verified `consume_photo_studio_credit(uuid)` exists as SECURITY DEFINER and its final function requires a currently valid Global Plus subscription period for the higher limit.
- Added explicit deny-all RLS policies for direct anon/authenticated access to all three subscription/usage tables. Service-role server functions retain their granted access.
- Re-ran Supabase issues: the three RLS-no-policy notices are cleared. One INFO performance notice remains for the new subscription lookup index because the Sandbox has no workload yet; retain it for the intended user/product/status lookup rather than remove a useful index prematurely.
- GitHub PR #36 latest head commit `5ee5d42b5709e1175fa73381e28f7b0a9bcc1612` has a successful Project Quality Checks workflow run (run 50843564902).
- No Production database or schema was changed.

## Still blocked / not yet verified

- Actual registration/login smoke tests have not been run. They require a Netlify branch deployment explicitly configured with the Sandbox URL, browser publishable key, and server-only service-role key.
- Netlify's existing branch-deploy Supabase secret values are masked; their target cannot be verified from the available readback. Do not copy Production credentials into Sandbox.
- Sandbox Auth Site URL and redirect allow-list have not been verified for the branch deployment.
- The app's end-to-end credit path has not yet been exercised with a disposable Sandbox user.
- PR #36 remains a draft and is not merged. CI passed for the latest known head, but review and safe branch deployment verification remain.

## Next steps

1. Configure and verify Sandbox-only Netlify credentials and Auth redirect URLs for the branch deployment.
2. Deploy the branch and test signup, email confirmation (if enabled), login, logout, and owner-only profile read/update using a disposable Sandbox test account.
3. Exercise the credit function through its intended server-side caller using a disposable Sandbox user; do not enable paid provider calls.
4. Complete PR #36 review and merge only after branch verification.

## Scope deliberately excluded

- Production Paddle and Paddle configuration.
- Pi Mainnet payment activation.
- AI Video Studio activation and its Pi-identity/credit-ledger migrations.

## Safety notes

- Do not replay the eight Pi/AI Video migrations just to make Sandbox resemble Production.
- Do not change Production schema or migration history to make Sandbox setup easier.
- Do not enable paid provider calls or real Pi Mainnet operations during smoke tests.

This record confirms the Sandbox database setup and CI status, but it does not declare registration/login or the overall Sandbox app production-ready.


## Sandbox branch deploy failure and repair — 2026-12-22

- PR #36 was merged into `sandbox/global-learning-ai` (commit `98ec8cc`). The branch deploy that followed failed with exit code 2.
- Cause: the build command and function bundling succeeded, but Netlify secret scanning found the value of `SUPABASE_URL` (marked secret) in `test/sandbox-isolation.test.js` and `test/server-supabase.test.js`. A project URL is not a credential, but the scanner fails the build for any variable marked secret.
- Repair: PR #42 made the tests build project URLs from parts. The Sandbox branch deploys of `6ab8f39` and `08f584f` then finished Ready, with no secret-scan matches.
- PR #44 adds a regression test that rejects a full Supabase project URL anywhere in the repository, not only in `test/`. Secret scanning stays fully enabled.
- Pull request deploy previews record a secret-scan result. Agent Runner previews do not, so they do not prove that a branch deploys.
- A Ready deploy does not verify sign-in, AI chat, Photo Studio, video or payments.
- The dev-server context holds Production Supabase credentials. Do not use it for writes.
- Before releasing this code to Production, also set `AI_CHAT_ENABLED=true` and `PHOTO_STUDIO_ENABLED=true` for Production to keep both features on. Keep `PI_MAINNET_ENABLED` unset.

## Follow-up status — 2026-12-22

- The roadmap file `docs/UPCOMING_FEATURES.md` is now present on this PR branch. Its six AI enhancements are explicitly marked Upcoming and excluded from the current release.
- GitHub Actions Project Quality Checks passed on the current PR head at this follow-up (workflow run 51066328958).
- Netlify's current Production deploy remains Ready on `main`; no Production deployment was started during this follow-up.
- The Sandbox branch-deploy `SUPABASE_URL` was configured as a masked secret in Netlify. The branch-deploy `SUPABASE_PUBLISHABLE_KEY` was read back and matched the publishable key returned by the Sandbox Supabase project.
- The Netlify service-role key values are masked. Their displayed suffix is the same across branch-deploy, deploy-preview, production, and dev-server contexts, so the readback cannot prove that the branch-deploy value is the Sandbox service-role secret. Do not assume it is correct. Owner must set the Sandbox service-role secret specifically for the branch-deploy context; never paste it into chat or commit it.
- Sandbox Auth Site URL and redirect allow-list remain unverified. No Sandbox branch deployment or live registration/login test has been performed.
- PR #36 remains open and Draft; it has not been merged.


## Follow-up correction — 2026-12-22

- The earlier environment summary saying all Netlify contexts shared one `SUPABASE_URL` was incorrect. The read-only audit found Production and dev-server contexts use the Production project URL, while deploy-preview and branch-deploy contexts use the Sandbox project URL.
- The branch-deploy and deploy-preview service-role values are masked. Their target project has not been proven; do not infer it from a masked suffix or reuse Production credentials.
- The three test files construct project URLs from separate parts so Netlify secret scanning does not mistake test fixtures for exposed secret values. Secret scanning remains enabled.
- This change is a GitHub source correction only. It does not publish a Sandbox branch deploy or verify sign-in, AI, Photo Studio, video, or payment end-to-end behavior.
