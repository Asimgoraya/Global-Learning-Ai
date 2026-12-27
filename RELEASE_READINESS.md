# Global Learning AI — Release Readiness

Last updated: 2026-12-27

## Current release candidate

- Working branch: `sandbox/global-learning-ai`
- Latest Sandbox branch commit: `d8808d9cd4b53e1965b68a818155738e66974fc2`
- Latest verified Netlify Sandbox deploy: `6b3150fb77b6128f9e0b5baa` (`ready`), built from commit `d8808d9cd4b53e1965b68a818155738e66974fc2`
- Sandbox preview: https://sandbox-global-learning-ai--global-learning-ai.netlify.app
- Production: unchanged; this release candidate has not been promoted to `main`.

## Page and navigation audit

- The public build allowlist contains 21 pages: the homepage, Education, AI Services, Photo Studio, Video Studio status page, Social Media Creator Studio, sign-in, registration, dashboard, and 12 standalone lessons.
- All 12 standalone lesson pages load the shared language selector and lesson localization layer.
- The obsolete duplicate `computer-topic1.html` is excluded from the public build and redirects to `Computer-Lesson1.html`.
- The internal `preview-noori-urdu.html` font preview is excluded from the public build and redirects to the homepage.
- The old `ai-photo-studio.html` entry remains redirected to the current account-based Photo Studio.
- The public build still enforces classification of every root HTML page and checks that local references on published pages point to published files.

## AI tools and release safeguards

- AI Services and Social Media Creator Studio use the shared signed-in student session; server-side rate/credit checks remain in place.
- Photo Studio remains account-based with server-side credit enforcement.
- AI Video Studio is intentionally paused. Its public page is now read-only and does not load the Pi SDK, expose sign-in/generation controls, poll jobs, or submit generation requests.
- Pi payment UI remains disabled pending owner-side Mainnet verification.
- Paddle billing remains deferred until the rest of the web/Sandbox release is ready.
- Do not enable AI Video Studio or trigger live provider generation as part of this release check.

## Language status

- The selector contains 35 languages.
- English is the source catalog; Urdu is the priority language for owner review. Do not imply every Urdu string or every page has received manual sign-off.
- The 34 non-English catalogs are still marked as AI drafts and require fluent-speaker review before being described as approved translations.
- Standalone lesson body content has Urdu localization where implemented; other languages may fall back to English. Do not claim complete translation coverage for all 35 languages.

## Verified in this release candidate

- Netlify deploy state: `ready`.
- Netlify processed 5 redirect rules successfully.
- 15 Netlify Functions deployed.
- Netlify secret scan: 161 files scanned, no secret matches.
- GitHub Actions run #668 (`52148302919`) completed successfully for commit `b3acf2105f864b9d895895d74e2f2382460a04b6`: 216 tests passed, 0 failed; HTML audit passed for 27 repository HTML files and 163 local references. Run #669 (`52148366386`) and run #670 (`52148777371`) also completed successfully for the subsequent documentation commits; run #670 verified Netlify Functions syntax.
- Latest Sandbox deploy `6b3150fb77b6128f9e0b5baa` is `ready` on branch `sandbox/global-learning-ai`; the deploy is not a Production publish.
- Automated release-readiness tests verify all 21 allowlisted public pages include the responsive viewport, shared language stylesheet, language engine and selector mount point, and that every static localization key used by those pages exists in the English source catalog.
- Automated locale checks verify exactly 35 locale JSON files match the supported language list, with valid metadata, no unknown keys and no blank values. English and Urdu are explicitly required to have complete matching key sets. Other languages may legitimately use English fallback for untranslated strings and remain labelled as AI drafts.
- The browser harness now switches through all 35 languages and verifies catalog availability, document language, RTL/LTR direction and selector state.
- Shared language controls now use full-width, 44px minimum touch targets on narrow screens; responsive and reduced-motion CSS safeguards are covered by tests.
- Owner-supplied Pi Browser screenshots on 2026-12-27 were visually reviewed for the homepage mobile hero and feature cards. This is a limited screenshot review, not a complete live browser test of all 21 public pages. No manual end-to-end Pi Browser, authentication, or live provider test is claimed.

## Required before production promotion

- [x] Obtain a successful full project test/quality run against the latest verified Sandbox test commit, including the Video Studio release test (216 passed, 0 failed).
- [x] Add automated checks for the 21 public pages' mobile viewport and language selector integration.
- [x] Verify the 35 locale files exist exactly once and the automated browser harness can switch through all 35 without unavailable catalogs.
- [ ] Open the Sandbox preview in a normal mobile browser and Pi Browser; visually check responsive layout, text clipping/overflow, touch targets, language selector, and all 21 public pages. Static tests cannot replace this visual pass.
- [ ] Verify sign-up, email confirmation, sign-in, sign-out, protected-page redirects, and dashboard using a controlled Sandbox test account. Automated browser-harness tests cover simulated flows; a real mailbox/account confirmation remains outstanding.
- [ ] Verify AI Chat and Photo Studio only with approved test credentials and cost limits; do not use production credentials.
- [x] Verify all 35 language options load in the browser harness; verify English and Urdu have complete matching key sets with no blank values. Keep AI-draft notices visible for unreviewed catalogs.
- [ ] Human-proofread the English and Urdu wording and review the other 33 AI-draft translations with fluent speakers before describing them as approved.
- [x] Perform a read-only comparison of Sandbox Supabase public tables, RLS enablement, grants, policies, SECURITY DEFINER execution privileges/search_path, and migration history. All 13 public tables have RLS enabled; 10 internal tables have no client policies; 3 profile/usage tables have narrowly scoped policies. No schema changes were made during this audit. Do not run `supabase db push` as part of this release.
- [ ] Reconfirm Production environment variables and database separation before any merge or promotion. No Production deploy, environment-variable change, or database migration was performed in this audit.
- [ ] Keep Pi payments disabled until the authorized Mainnet payment lifecycle is verified.
- [ ] Complete Paddle Sandbox configuration and tests only after the rest of the site is approved; do not block this release candidate on Paddle setup.
- [ ] Obtain the owner's explicit go-ahead before merging to `main` or publishing Production.

## Sandbox Auth security note\n\n- Supabase Auth leaked-password protection is disabled (one warning). The ten `rls_enabled_no_policy` informational findings are intentional server-only tables with RLS enabled and no client policies; do not add broad client policies just to silence the linter. The connected Supabase organization is on the Free plan; enabling leaked-password protection requires a plan that supports it. No plan upgrade or paid change was made. Keep the warning open until the owner chooses whether to upgrade.\n- Automated auth tests do not substitute for a real signup/confirmation/sign-in/sign-out run using an owner-controlled Sandbox test mailbox.\n\n## Latest CI and deploy confirmation\n\n- Run #670 (`52148777371`) completed successfully; its Netlify Functions syntax job passed. The 216-test full suite was verified on run #668 for the preceding code/test commit; the intervening and latest commits only updated release documentation.\n- Netlify deploy `6b3151cc673c72f08cdcd7bd` for commit `353b25e43676ea04b8ed5489a89ea54d50bea40d` is `ready` on `sandbox/global-learning-ai`. Secret scan: 164 files scanned, no matches; 5 redirects and 15 functions deployed.\n\n## Release decision

**Status: Sandbox release candidate prepared; Production release is not yet approved.**

The remaining items above require a current CI result and owner-side browser/account/provider verification. A successful deploy alone is not proof that authentication, live AI providers, Pi payments, or billing work end to end.
