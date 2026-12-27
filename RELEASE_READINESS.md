# Global Learning AI — Release Readiness

Last updated: 2026-12-27

## Current release candidate

- Working branch: `sandbox/global-learning-ai`
- Latest Sandbox branch commit: `2fc0c3f228003b6b1dd660d33cc6b4d7f1d7e0d6`
- Latest verified Netlify Sandbox deploy: `6b313ab311fa075db65cf094` (`ready`)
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
- GitHub Actions run `52136670865` completed successfully for the latest Sandbox branch commit; all 209 tests passed, with 0 failures, 0 skipped.
- The latest Sandbox deploy `6b313ab311fa075db65cf094` is `ready` and includes native Netlify contact-form detection.
- The public build, Function checks, HTML checks, and full automated test suite passed. These checks do not replace signed-in browser testing.
- Automated checks do not replace signed-in browser testing. No manual visual or live provider test is claimed here.

## Required before production promotion

- [x] Obtain a successful full project test/quality run against the latest Sandbox branch commit, including the Video Studio release test (209 passed, 0 failed).
- [ ] Open the Sandbox preview in a normal mobile browser and Pi Browser; check responsive layout, language selector, and all 21 public pages.
- [ ] Verify sign-up, email confirmation, sign-in, sign-out, protected-page redirects, and dashboard using a controlled Sandbox test account.
- [ ] Verify AI Chat and Photo Studio only with approved test credentials and cost limits; do not use production credentials.
- [ ] Confirm all 35 language options work; specifically proofread English and Urdu. Keep AI-draft notices visible for unreviewed catalogs.
- [ ] Perform a read-only comparison of Sandbox Supabase schema, grants, RLS policies, and migration history before any future migration action. Do not run `supabase db push` as part of this release.
- [ ] Reconfirm Production environment variables and database separation before any merge or promotion.
- [ ] Keep Pi payments disabled until the authorized Mainnet payment lifecycle is verified.
- [ ] Complete Paddle Sandbox configuration and tests only after the rest of the site is approved; do not block this release candidate on Paddle setup.
- [ ] Obtain the owner's explicit go-ahead before merging to `main` or publishing Production.

## Release decision

**Status: Sandbox release candidate prepared; Production release is not yet approved.**

The remaining items above require a current CI result and owner-side browser/account/provider verification. A successful deploy alone is not proof that authentication, live AI providers, Pi payments, or billing work end to end.
