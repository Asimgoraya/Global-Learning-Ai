# Global Learning AI — Release Readiness

Last updated: 2026-12-28

## Current Sandbox release candidate

- Working branch: `sandbox/global-learning-ai`
- Latest audited application-code commit: `d0c2e220337162555afa085deb736aab06720fb5` (all 12 lesson pages load saved progress tracking)
- Latest application-code Sandbox deploy: `6b31d9a8dd0903741bbee68d` (`ready`), built from commit `d0c2e220337162555afa085eb736aab06720fb5`.
- Sandbox preview: https://sandbox-global-learning-ai--global-learning-ai.netlify.app
- Netlify processed 5 redirects and deployed 16 functions. Secret scan: 177 files, no matches.
- Production was not changed or promoted.

## Page and navigation audit

- The public build allowlist contains 24 pages: homepage, Education, AI Services, Photo Studio, Video Studio status page, Social Media Creator Studio, sign-in, registration, password recovery and reset, dashboard, and 12 standalone lessons.
- All 12 standalone lesson pages load the shared language selector, lesson localization layer, and saved progress tracker.
- The obsolete duplicate `computer-topic1.html` is excluded from the public build and redirects to `Computer-Lesson1.html`.
- The internal `preview-noori-urdu.html` font preview is excluded from the public build and redirects to the homepage.
- The old `ai-photo-studio.html` entry redirects to the current account-based Photo Studio.
- The public build enforces classification of every root HTML page and checks that local references on published pages point to published files.

## AI tools and release safeguards

- AI Services and Social Media Creator Studio use the shared signed-in student session; server-side rate and credit checks remain in place.
- Photo Studio remains account-based with server-side credit enforcement.
- AI Video Studio is intentionally paused. Its public page is read-only and does not expose generation controls, poll jobs, or submit generation requests.
- Pi payment UI remains disabled pending owner-side Mainnet verification.
- Paddle billing remains deferred until the rest of the web/Sandbox release is ready.
- Do not enable AI Video Studio or trigger live provider generation as part of this release check.

## Language status

- The selector contains exactly 35 languages.
- English is the source catalog with 528 message keys.
- Urdu now has all 528 English source keys and no blank values. The catalog remains labelled `ai-draft`; it has not received fluent-speaker sign-off.
- The other 33 non-English catalogs remain AI drafts. Missing catalog keys use the English fallback; do not claim all 35 languages have fully translated page content.
- Standalone lesson body content has Urdu localization where implemented; other languages may fall back to English.

## Verified automated checks

- GitHub Actions run #737 (`52218319814`) completed successfully: **233 tests passed, 0 failed**. The run also passed all 20 Netlify Function syntax checks.
- The same run passed syntax checks for all 20 Netlify Function JavaScript files.
- HTML audit passed for 30 repository HTML files and 240 local references, with no duplicate IDs or broken local links.
- The Sandbox deploy is `ready`; the latest deploy validation scanned 177 files and reported no secret matches.
- Automated checks verify all 24 public pages include responsive viewport metadata and shared language selector integration.
- Automated checks verify exactly 35 locale files match the supported language list, with valid metadata and no unknown keys or blank translated values. English and Urdu are required to have complete matching key sets.
- The browser harness switches through all 35 language options and verifies catalog availability, document language, RTL/LTR direction and selector state.
- Shared language controls have mobile touch-target sizing and responsive safeguards covered by tests.

## Feature inventory and outstanding work

- **Account recovery:** Forgot-password and reset-password pages now use Supabase Auth email recovery and require a valid recovery session before changing the password. Email-delivery and redirect-allowlist behavior still need an owner-controlled Sandbox account test.
- **Learning progress:** The 12 lesson pages now offer an explicit completion toggle. Completion is stored per authenticated student in the Sandbox `student_lesson_progress` table, protected by owner-only RLS policies. The dashboard summarizes total completion and four course percentages. A student must sign in to save progress; real account/browser verification remains pending.
- **Leaderboard:** The opt-in leaderboard page, Netlify endpoint and Sandbox schema are in place. Eleven scored quizzes submit answers for server-side validation; the browser does not contain their answer keys or submit a score. Public ranking is viewable without an account; joining and managing a nickname requires sign-in. Only opted-in nicknames are returned, and ranking uses each learner’s best result per lesson. Automated verification passed (run #696: 222/222 tests); the broader latest run #737 passed 233/233 tests. The public ranking can be viewed without signing in; submitting quizzes or opting into the public nickname still requires a signed-in account. Real signed-in account submission and visual browser review remain pending.
- **Human visual verification:** Open the Sandbox preview in a normal mobile browser and Pi Browser. Check all 22 public pages for clipping, overflow, touch targets, and language switching. The earlier supplied screenshots were a limited homepage review, not a full live browser test.
- **Real account verification:** Complete sign-up, email confirmation, sign-in, sign-out, protected-page redirects and dashboard checks using an owner-controlled Sandbox test account and mailbox.
- **Live AI verification:** Test AI Chat and Photo Studio only with approved Sandbox credentials and explicit cost limits. No live provider end-to-end test is claimed here.
- **Translation review:** Human-proofread English and Urdu and have fluent speakers review the other 33 AI-draft catalogs before describing them as approved.
- **Supabase security:** 17 public tables have RLS enabled. Twelve server-only tables intentionally have no client policies. Supabase reports one warning for disabled leaked-password protection and five informational unused-index findings. The quiz leaderboard schema was added in Sandbox only; no Production schema changes were made.
- **Migration history:** Sandbox currently reports 22 entries (20 numbered SQL migrations plus two Sandbox-only entries). The latest auth/profile/RLS migration filename has been aligned to its recorded live version without changing SQL or replaying it.
- **Production separation:** Reconfirm environment variables and database separation before any future merge or promotion. No Production deploy, environment-variable change, or database migration was performed.
- **Pi Mainnet:** Keep payments disabled until the authorized Mainnet payment lifecycle is verified.
- **Paddle:** Complete Sandbox credentials, checkout and webhook tests only after the rest of the site is approved; do not block the current web/Sandbox work on Paddle.
- **Owner approval:** Do not merge to `main` or publish Production without explicit owner approval.

## Supabase Auth security note

Leaked-password protection is disabled (one warning). The ten RLS-enabled/no-policy findings are informational and expected for service-role-only tables; do not add broad client policies to silence them. No paid plan upgrade was made.

## Release decision

**Status: Sandbox release candidate passes automated quality checks; Production release is not yet approved.**

The remaining visual, real-account and provider checks require owner-controlled browser/account/credential access. A successful deploy and automated test suite do not prove live authentication, AI providers, Pi payments, or billing work end to end.
