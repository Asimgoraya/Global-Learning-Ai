# Global Learning AI — Release Readiness

Last updated: 2026-12-27

## Current release candidate

- Working branch: `sandbox/global-learning-ai`
- Latest Sandbox branch commit: `35699197d74ec8257cfba2f0520c90e3e11517c6`
- Latest verified Netlify Sandbox deploy: `6b315028048f759d8831c7c1` (`ready`), built from commit `877ff5d4c74fe2c5d259ca1c3d86bc9ae775c25f`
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
- GitHub Actions run `52144624121` (run #655) completed successfully for commit `e1ef890cd0a5fb223a18b931c184fd81778a684d`: 213 tests passed, 0 failed; HTML audit passed for 27 repository HTML files and 163 local references.
- The latest previously verified Sandbox deploy `6b314f29f3d2796f4f116bec` was `ready`, from branch `sandbox/global-learning-ai`; 15 Netlify Functions deployed, 5 redirect rules processed, and the deploy secret scan reported no matches across 164 files.
- Automated release-readiness tests verify all 21 allowlisted public pages include the responsive viewport, shared language stylesheet, language engine and selector mount point, and that every static localization key used by those pages exists in the English source catalog.
- Automated locale checks verify exactly 35 locale JSON files match the supported language list, with valid metadata, no unknown keys and no blank values. English and Urdu are explicitly required to have complete matching key sets. Other languages may legitimately use English fallback for untranslated strings and remain labelled as AI drafts.
- The browser harness now switches through all 35 languages and verifies catalog availability, document language, RTL/LTR direction and selector state.
- Shared language controls now use full-width, 44px minimum touch targets on narrow screens; responsive and reduced-motion CSS safeguards are covered by tests.
- Owner-supplied Pi Browser screenshots on 2026-12-27 were visually reviewed for the homepage mobile hero and feature cards. This is a limited screenshot review, not a complete live browser test of all 21 public pages. No manual end-to-end Pi Browser, authentication, or live provider test is claimed.

## Required before production promotion

- [x] Obtain a successful full project test/quality run against the latest verified Sandbox test commit, including the Video Studio release test (214 passed, 0 failed).
- [x] Add automated checks for the 21 public pages' mobile viewport and language selector integration.
- [x] Verify the 35 locale files exist exactly once and the automated browser harness can switch through all 35 without unavailable catalogs.
- [ ] Open the Sandbox preview in a normal mobile browser and Pi Browser; visually check responsive layout, text clipping/overflow, touch targets, language selector, and all 21 public pages. Static tests cannot replace this visual pass.
- [ ] Verify sign-up, email confirmation, sign-in, sign-out, protected-page redirects, and dashboard using a controlled Sandbox test account.
- [ ] Verify AI Chat and Photo Studio only with approved test credentials and cost limits; do not use production credentials.
- [x] Verify all 35 language options load in the browser harness; verify English and Urdu have complete matching key sets with no blank values. Keep AI-draft notices visible for unreviewed catalogs.
- [ ] Human-proofread the English and Urdu wording and review the other 33 AI-draft translations with fluent speakers before describing them as approved.
- [ ] Perform a read-only comparison of Sandbox Supabase schema, grants, RLS policies, and migration history before any future migration action. Do not run `supabase db push` as part of this release.
- [ ] Reconfirm Production environment variables and database separation before any merge or promotion.
- [ ] Keep Pi payments disabled until the authorized Mainnet payment lifecycle is verified.
- [ ] Complete Paddle Sandbox configuration and tests only after the rest of the site is approved; do not block this release candidate on Paddle setup.
- [ ] Obtain the owner's explicit go-ahead before merging to `main` or publishing Production.

## Release decision

**Status: Sandbox release candidate prepared; Production release is not yet approved.**

The remaining items above require a current CI result and owner-side browser/account/provider verification. A successful deploy alone is not proof that authentication, live AI providers, Pi payments, or billing work end to end.
