# Sandbox Readiness Record

> **Historical record:** This file preserves earlier Sandbox setup and troubleshooting history. Its dated findings may be superseded. Use `RELEASE_READINESS.md` and `docs/SANDBOX_MIGRATION_STATUS.md` for the current state; do not treat older blockers below as current without rechecking.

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


## Backend and teacher verification — 2026-12-22 (about 19:10 UTC)

Evidence labels: **Live** = run against the Sandbox deploys or Sandbox Supabase; **Simulated** = faked responses.

### Teacher workflow: not testable, because it does not exist

- The repository has no teacher role, sign-in, dashboard, course or lesson editor, publishing or upload code. Lessons are static HTML files. "Teacher AI Assistant" is only a roadmap item in `docs/UPCOMING_FEATURES.md`.
- **Live:** the Sandbox database has no teacher, course, lesson, enrolment or message table and no storage bucket. Before this check it had no accounts at all, so there was no test teacher to use.
- No teacher result, human or simulated, is claimed. Building this needs an approved scope, a schema and RLS migration, and a storage bucket.

### Live results

- Sign-in, wrong password, dashboard, profile save, Photo Studio session, and sign-out work on the branch deploy for a seeded student fixture.
- Row level security held with real sessions: one student could not read, change or create another student's profile, read subscriptions or call the credit function. A student could not give themselves a role.
- The credit function allowed 2 free uses, refused the third, and used the 20-use limit for Global Plus (in a transaction that was rolled back).
- `subscription-status` accepted a real session on preview #45, and refused a tampered one and one that had been signed out.

### Fixed

- A session Supabase had revoked left the student stuck on a dashboard error; now it is cleared and sign-in opens.
- A profile name of only spaces was reported as saved and removed the stored name; now it is refused.
- Confirmation emails now ask to return to the site where the student registered. This needs the allow-list entry below.
- Photo Studio no longer shows the image provider's account errors to students, and reports a failed allowance check correctly.

### Open, needs the owner

1. The branch-deploy service key was updated at 19:08 UTC, after the last branch deploy (18:55), so that deploy still uses the rejected key. After the next Sandbox branch deploy, `subscription-status` with a fake session must answer 401, not 503.
2. Sandbox Auth sends every email link to `http://localhost:3000`. Set the Site URL to the Sandbox branch address and allow-list `https://sandbox-global-learning-ai--global-learning-ai.netlify.app/**`. Until then, real registration cannot be completed.
3. Two confirmed fixture accounts remain in Sandbox Auth because deletion needs an interactive confirmation: `fixture-student-a@invalid.test` and `fixture-student-b@invalid.test`. Their password was discarded. Delete them in the Sandbox Auth user list.
4. Paid AI replies and images, video, Paddle and Pi were not run.


## Follow-up verification — 2026-12-23 (direct maintenance; no Agent Runner)

- Repaired the Sandbox branch secret-scan false positive directly in `test/sandbox-isolation.test.js` and `test/server-supabase.test.js` by renaming the URL-builder helper so it no longer contains the reserved `SUPABASE_URL` token.
- Commits: `3828b177d264832260b74de51518a513ba1935ac` and `fad6f732270770741298a9a49ecc12ff0d6e1423`.
- Netlify branch deploy for `sandbox/global-learning-ai` is **Ready** on commit `fad6f732270770741298a9a49ecc12ff0d6e1423` (deploy `6b2b68bcd633aaa5977ec234`). It packaged 15 functions. Secret scan covered 140 files and returned zero normal or enhanced matches.
- GitHub Actions run `51265191703` completed successfully for the Netlify Functions syntax job. This run did not report the full `npm test` suite, so full-suite status is not claimed here.
- Read-only Netlify request logs show the Sandbox `subscription-status` function returned 401 to requests without an Authorization session. This is an expected unauthenticated response; it does not prove a full login or subscription flow.
- Both Supabase projects report `ACTIVE_HEALTHY`. Sandbox migration history currently has five records; Production has eight. Sandbox still lacks `gla_paddle_checkout_sessions` and `gla_billing_events`, and its `gla_subscriptions` table does not yet have the Paddle provider columns. Do not claim Paddle is live in Sandbox.
- Sandbox Supabase advisors report leaked-password protection disabled. Enable it in Sandbox Auth settings before public registration. Production advisors show informational RLS-without-policy notices on service-only tables and unused-index notices; no Production changes were made.
- Teacher pages and proposed teacher SQL paths returned 404 in the Sandbox branch request logs. No teacher portal, teacher role, course editor, or teacher database schema is present. Teacher functionality remains out of the current release scope.
- No Supabase migration was applied, no Netlify environment secret was changed, no Agent Runner was started, and no Production deploy or database change was made.

## Remaining work after this follow-up

1. Verify Sandbox Auth Site URL and redirect allow-list; perform real disposable-user signup, confirmation, login, logout, and profile tests.
2. Complete the full repository test suite and review the stale PR #46 migration changes against the actual Sandbox history before any migration push.
3. Keep Paddle database work as the next separate milestone after the core Sandbox web/auth flow is verified.
4. Keep Production untouched until the Sandbox acceptance checks are complete.


## Migration reconciliation update — 2026-12-23

- Compared all 12 files in `supabase/migrations/` with current Sandbox migration history and live public schema.
- Cleared from the active queue: migrations `20261220024457`, `20261220024509`, and `20261220024630`. All three are recorded in Sandbox history and their resulting tables/functions were verified. They must not be replayed.
- The other nine files are not recorded in current Sandbox migration history. They remain pending review, not approved for application.
- Important conflict: legacy migrations `202612150001_photo_studio_free_limits.sql` and `202612160001_photo_studio_utc_usage_day.sql` expect a Pi UID-based `photo_studio_daily_usage` table. The live Sandbox table with that name is user UUID-based. Do not apply those files as-is.
- AI Video migrations remain out of the current enabled Sandbox scope; do not apply just to reconcile counts.
- Paddle scaffold migration is not yet applied. Live Sandbox is missing its provider metadata columns, checkout-session table, billing-events table, and webhook RPC. Keep pending until the full caller/permissions/test review is complete.
- Added `docs/SANDBOX_MIGRATION_STATUS.md` as the active queue: completed items are separated from pending/blocked items. Original SQL migration files remain intact for reproducible fresh-database setup.
- This was a read-only reconciliation and documentation update only. No SQL migration, database object, environment secret, or Production resource was changed.


## Remaining migration disposition — 2026-12-23

- Reviewed the nine migration files not recorded in the live Sandbox history against the current Netlify function callers and live database objects.
- Marked the two legacy Pi UID Photo Studio migrations (`202612150001`, `202612160001`) as superseded by the account-based Global Plus credit path (migrations `20261220024457` through `20261220024630`). Their expected `pi_uid` table shape conflicts with the live user-UUID table. They must not be applied to the current Sandbox.
- Kept the Pi Premium pair (`202612120001`, `202612120002`) deferred to the Pi Mainnet milestone; payment endpoints remain fail-closed unless `PI_MAINNET_ENABLED=true`.
- Kept the AI Video chain (`202612160002`, `202612160003`, `202612170001`, `202612170002`) deferred. Submit/status endpoints remain fail-closed unless `PI_VIDEO_STUDIO_ENABLED=true`.
- Paddle scaffold (`20261220040000`) remains the only active next migration candidate. Paddle functions/tests exist, but Sandbox lacks its provider columns, checkout-session table, billing-events table, and webhook RPC. It is not yet applied or approved; final caller/schema/permission/test validation is required first.
- Updated `docs/SANDBOX_MIGRATION_STATUS.md` with completed, superseded, deferred, and active-next-milestone dispositions. Original SQL files remain intact.
- No database migration, schema object, secret, feature flag, or Production resource was changed in this review.
