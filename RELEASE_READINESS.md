# Latest verification addendum — 2026-12-29

This addendum supersedes older "latest" identifiers below where they differ.

- Current Sandbox documentation commit: `b331328917e88e23340982c8deffa32aabc8de3c`.
- Latest GitHub Actions run for that commit: `52429171342` — **success**. The completed job was the Netlify Functions syntax check; this is not a rerun of the full application regression suite.
- Latest verified full application regression remains run `52245156255` on commit `9d5e250b769618942d90edc27b7fbb8d97495ca9`: **250 passed, 0 failed**.
- Latest Sandbox branch deploy: `6b331374babcaa89a99bced0` — **Ready**, branch `sandbox/global-learning-ai`, commit `b331328917e88e23340982c8deffa32aabc8de3c`; 16 Functions, 5 redirects, 1 header rule; deploy secret scan scanned 194 files with no matches.
- Sandbox preview: https://sandbox-global-learning-ai--global-learning-ai.netlify.app
- Production remains on deploy `6b329ac37fb4190d3b337ae7` and was not modified.
- This is a documentation/verification refresh only. It does not resolve owner-only, human-review, real-device, or provider-credential acceptance gates listed below.

---

# Global Learning AI — Release Readiness

Last updated: 2026-12-29

## Current Sandbox release candidate

- Working branch: `sandbox/global-learning-ai`
- Latest verified regression commit: `9d5e250b769618942d90edc27b7fbb8d97495ca9`
- Latest verified CI run: `52245156255` — **success** (`npm test` completed successfully; 250 tests passed, 0 failed).
- Latest verified Sandbox deploy: `6b330c0078daf3d223f87469` — **Ready** (documentation-only commit `1ab270cbb556463914eafc4912c6d6b8f4d73d04`; 16 Functions deployed; 5 redirects and 1 header rule processed; secret scan: 194 files, no matches)
- Latest Sandbox preview: https://sandbox-global-learning-ai--global-learning-ai.netlify.app
- Latest documentation commit CI run `52424953549` — **success** on commit `1ab270cbb556463914eafc4912c6d6b8f4d73d04`; the workflow ran the Netlify Functions syntax-check job only. This is separate from the full 250-test regression run above.
- Latest configuration-only CI run `52423452713` passed the Netlify Functions syntax-check job; the full 250-test application regression suite remains the separately verified run `52245156255`.
- Deployment branch: `sandbox/global-learning-ai`; 16 Netlify Functions deployed.
- Secret scan on the prior verified lesson deployment found no normal or enhanced secret matches; the latest quiz deploy is also Ready.
- This Sandbox audit made no Production changes. Netlify readback shows the existing Production deployment `6b329ac37fb4190d3b337ae7` is Ready on `main` commit `71012c42db382378c5f2a96b72e8d4e0907c3c94`.

## Repository and public-site inventory

- Repository inventory: 193 tree entries at the reviewed Sandbox revision.
- Public build allowlist: 31 HTML pages and the explicitly allowlisted assets.
- Latest HTML quality check: 36 repository HTML files and 317 local references; no duplicate IDs or broken local links.
- All 18 standalone lessons are included in the public build and load the shared language selector, lesson localization, authentication client, and progress tracker.
- The obsolete `computer-topic1.html` route and internal font preview remain excluded from the public build and are handled by redirects.
- The allowlist prevents test files, migrations, private configuration, backups, and validation keys from being published.

## Education and student progress

- Five courses are present: Computer Basics, Artificial Intelligence, Modern AI Skills, English Language, and Digital Skills (18 lessons total).
- Seventeen lessons have scored, three-question quizzes (51 questions total) with server-side answer checking. This now includes all six Modern AI Skills lessons. Computer Basics Lesson 1 remains an unscored introductory lesson.
- Quiz submission uses the authenticated session; scores and answer keys are not trusted from the browser.
- The opt-in leaderboard displays chosen nicknames only. Public ranking can be viewed without sign-in; joining and profile management require sign-in.
- Lesson progress is saved per authenticated student in Sandbox table `student_lesson_progress`, with owner-only RLS. The dashboard shows total completion and five course percentages.
- The six Modern AI Skills lessons now include bilingual learning outcomes, key terms, worked examples, guided practical exercises, learner self-review checklists, and bilingual scored quizzes. The quiz answer keys are enforced in the database, and the shared server endpoint accepts only allowlisted lesson IDs and answer choices.
- The new lesson material covers agent permissions and human approval, multimodal verification, source checking, RAG document grounding and access controls, creative-media rights and consent, and safe workflow validation, cost limits, and rollback.
- All 18 lesson pages now include a high-contrast bilingual progress fallback. If the tracker script fails, the page reports that; if account/database requests stall, they time out instead of leaving an indefinite loading state.
- English Lesson 1 now has three real, accessible text inputs for the learner's name in writing practice, conversation practice, and the written exercise. Their labels and placeholders switch between English and Urdu.
- Automated tests validate the lesson IDs, progress schema/RLS, tracker behavior, bilingual labels, and name inputs.
- Automated regression suite: latest CI run `52242732858` passed on commit `e9dd2c92c7766fdba961e711228183e0e3188d8d`; 244 tests passed with no failures. Real signed-in browser verification of quiz submission, lesson completion, and leaderboard opt-in remains outstanding; no real user score was inserted during this review.

## Language and typography

- The selector contains exactly 35 languages.
- English source catalog: 560 message keys. Urdu catalog: 560 matching keys, with no missing keys, blank values, or placeholder mismatches; the Urdu catalog is still marked AI-draft and has not received formal human approval.
- The interface has 35 locale catalogs. The Urdu lesson dictionary is implemented in `lesson-i18n.js`; a Spanish AI-draft translation batch covers the six Modern AI Skills lessons. The Leaderboard page and its dynamic status/ranking content now have English, Urdu and Spanish catalog coverage; other non-English lesson languages retain text-level English fallback.
- Modern AI Skills Lessons 1–6 have English and Urdu lesson content, including quizzes, plus a first Spanish AI-draft translation pass for titles, core explanations, learning outcomes, examples, exercises, self-review prompts, quiz questions/answers, and safety/navigation labels. This is not yet a complete or fluent-speaker-approved Spanish translation; remaining English fallback is explicitly marked.
- The Spanish translation batch is implemented in `lesson-i18n.js` and covered by regression assertions in `test/lesson-i18n.test.js`. An additional 54 Spanish quiz strings (18 question prompts and 36 answer choices) were added across the six Modern AI lessons; the matching assertion is now aligned to the actual lesson-3 Spanish wording. Keep Spanish and all other draft locales explicitly marked as AI-draft until fluent-speaker review; do not claim full 35-language lesson coverage before page-by-page verification.
- The homepage hero uses the supplied student portrait asset `assets/gla-home-boy.webp`, included in the public build allowlist; the image was visually checked and shows the student seated behind a laptop. The portrait is displayed in a circular crop.
- The approved Urdu typeface is Jameel Noori Nastaliq, with readable spacing and fallback fonts. The font is currently loaded from an external jsDelivr-hosted WOFF file; its availability depends on that CDN and has not been independently verified on every device.
- Automated tests cover the 35 language options, catalog structure, placeholders, direction and fallback behavior. Human proofreading of English/Urdu and fluent-speaker review of the other 33 languages remain required.

## Six AI Learning Features — Sandbox MVP

- Added a unified six-tab workspace at `ai-learning-suite.html`, linked from AI Services and included in the strict public build allowlist.
- AI Personal Tutor and Teacher Assistant have authenticated prompt workflows through the existing server-side AI Chat endpoint. Progress-aware personalization and dedicated teacher-role/class-data controls are not yet complete.
- AI Voice Teacher 2.0 uses browser-native speech recognition/synthesis with feature detection and typed fallback. Microphone and playback behavior still require real Safari/iOS, Android and desktop device checks.
- Smart Quiz Generator creates a self-check practice quiz and local score; it does not submit generated practice scores to the official Leaderboard. Existing course quizzes remain the authoritative scored quiz path.
- Video Learning Assistant currently accepts pasted captions/transcripts and generates summaries, key points, terms and revision questions. Direct video upload/transcription is not enabled.
- AI Image & Animated Lessons currently prepares educational visual prompts/storyboards only. Actual image/animation generation remains gated behind approved provider credentials and credits.
- These features use the existing authenticated AI Chat service for AI text generation, so live use still requires a configured provider and owner-approved cost limits. No live paid AI generation was invoked during this preparation.
- Existing AI Video Studio remains separately paused/read-only. Do not enable `PI_VIDEO_STUDIO_ENABLED` as part of this work.

## AI services and Pi features

- AI Chat requires a signed-in student and server-side provider configuration. The Sandbox branch-deploy hard switch is now set to `AI_CHAT_ENABLED=false` until the owner approves an explicit provider budget and per-test cost cap; no live paid provider request was made.
- AI Photo Studio is account-based and enforces credits server-side. The Sandbox branch-deploy hard switch is now set to `PHOTO_STUDIO_ENABLED=false` until a cost-controlled image test is approved. The FAL credential remains configured but the hard switch prevents credit use and paid image calls.
- Social Media Creator Studio currently generates content for review; it does not connect to social accounts, auto-publish, schedule posts, scrape trends, or promise engagement.
- AI Video Studio is intentionally paused/read-only because provider credits and release safeguards are not ready. Do not trigger generation or spend credits.
- Pi Mainnet payment endpoints remain fail-closed and the UI remains disabled until the authorized Mainnet lifecycle is verified.
- Paddle billing and checkout remain deferred until the core web/Sandbox release is accepted. Do not configure or enable billing during this phase.

## HTTP security headers

- Sandbox `netlify.toml` now applies one site-wide header rule: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Strict-Transport-Security: max-age=31536000`, `Referrer-Policy: strict-origin-when-cross-origin`, and a Permissions Policy that disables camera, geolocation and payment APIs while allowing microphone use on this origin for Voice Teacher.
- Netlify confirmed the latest Sandbox deploy processed the header rule successfully. A live device/browser response-header inspection and compatibility check in Pi Browser remain outstanding; do not treat deploy processing as proof of every browser's behavior.

## Provider cost safeguards

- On 2026-12-29, the Netlify `branch-deploy` values for `AI_CHAT_ENABLED` and `PHOTO_STUDIO_ENABLED` were changed to `false`. The feature-flag code fails closed unless a flag is exactly `true`; this prevents Gemini and FAL paid requests in the Sandbox branch deployment until an explicit owner-approved test budget is set.
- `PADDLE_BILLING_ENABLED` remains `false`; `PI_MAINNET_ENABLED` and `PI_VIDEO_STUDIO_ENABLED` remain unset/off. No Production environment values were changed.
- A Gemini API credential was returned unmasked in a Netlify `dev`-context environment readback, and its visible ending matched the masked Production-context value. Treat the shared credential as exposed: rotate it in Google AI Studio, then update the Netlify `dev` and `production` context values. No Production setting was changed by this audit. The credential is not reproduced here.

## Integration and pull-request state

- PR #90 remains open and draft, with GitHub reporting it as not mergeable. The current Sandbox branch and main have diverged (Sandbox is 665 commits ahead and 26 behind at this audit); do not merge or resolve by blindly merging histories.
- PR #92 remains open and has a Ready Netlify deploy preview and successful GitHub Actions checks (run `52423809413`; the Functions syntax job passed). It restores source files for migrations already applied in Production; it has not been merged by this audit.
- The current main homepage and Sandbox homepage share the same index.html blob, including the supplied student portrait and 35-language ribbon.

## Supabase Sandbox audit

- Sandbox project: `vhlrcepqfpoztcsftead`.
- 17 public tables were inventoried; all 17 have RLS enabled.
- Supabase reports 12 informational RLS-enabled/no-policy findings on server-only tables. These tables intentionally have no client policies; do not add broad client policies just to silence the notices.
- Six informational unused-index findings remain; retain potentially useful indexes until there is real workload evidence for removal.
- One security warning remains: leaked-password protection is disabled. Supabase documents this feature as Pro+; do not upgrade the plan or incur cost without explicit approval.
- Sandbox migration history currently contains 24 entries (22 numbered repository migrations plus two Sandbox-only bootstrap/policy entries), including the student progress migration, the Modern AI course progress-allowlist migration (version `20261228045140`), and the Modern AI quiz scoring migration (version `20261228055804`). The quiz migration was applied and verified only on the Sandbox Supabase project; its scorer is `SECURITY DEFINER` with an empty search path and EXECUTE is limited to `service_role`.
- No Production schema, auth setting, secret, or environment variable was changed.

## Automated verification

- Latest CI run `52245156255` completed successfully on `9d5e250b769618942d90edc27b7fbb8d97495ca9`; all 250 tests passed, 0 failed. All 20 Netlify Function JavaScript files passed syntax checks.
- Latest HTML check includes the new AI Learning Suite page; all 31 public pages passed mobile viewport/language-selector assertions. The project-wide HTML check passed with no duplicate IDs or broken local links.
- Netlify Functions syntax checks passed.
- Netlify Sandbox branch deployment `6b3308a0acdaea5db8fb73ed` is Ready. Preview: https://sandbox-global-learning-ai--global-learning-ai.netlify.app/. This is a branch preview only; this audit did not change Production.

## Runtime observability snapshot

- Read-only Netlify edge-log review for the latest 24-hour window: 1,980 responses were HTTP 200, 330 were 304, 9 were 301, 3 were 404, and 1 was 503.
- The single 503 was a Paddle-origin POST to `/.netlify/functions/paddle-webhook`. The handler intentionally returns 503 while the webhook secret/Supabase webhook configuration is incomplete, so Paddle retries; this is consistent with Paddle being deferred, but the owner should verify that no active Paddle notification destination is still pointed at the Sandbox endpoint before billing launch.
- The three 404s were requests for `/robots.txt` on the main site and two Apple touch-icon variants on an older deploy URL. They were not missing course pages or application API routes.
- The latest Sandbox deploy `6b330b2203f2364b84c9c97c` is Ready on commit `1ab270cbb556463914eafc4912c6d6b8f4d73d04`; its deploy validation scanned 194 files and found no secret matches. The currently published Production deploy remains `6b329ac37fb4190d3b337ae7`.

## Remaining acceptance checks

1. On a real signed-in Sandbox account, mark a lesson complete, reload it, undo completion, and confirm the dashboard percentages update.
2. Test the six new bilingual quizzes with a signed-in Sandbox test account, verify the score is saved, and confirm the best score appears only after optional Leaderboard opt-in.
3. Password recovery end-to-end was verified by the owner (email received, reset link worked, new password saved). Registration confirmation email delivery and redirect allow-list behavior still need a separate real mailbox test.
4. Review all 31 public HTML pages on a normal mobile browser and Pi Browser, including Urdu font loading, spacing, clipping, touch targets, and language switching.
5. AI Chat and Photo Studio live provider tests remain intentionally unrun until approved Sandbox credentials and an explicit cost limit are available; no paid provider calls were made.
6. Complete the remaining Spanish lesson strings and obtain fluent-speaker review; then translate the other 32 non-English lesson languages in controlled batches. Obtain fluent-speaker review before describing any AI-drafted locale as approved.
7. Run signed-in AI Learning Suite tests with an approved provider budget; test voice on actual target devices; test the quiz generator output parser against real model responses; implement verified learner-progress context and teacher role separation; decide and configure secure video upload/transcription and image/animation providers only after owner approval.
8. Keep Pi Mainnet disabled, AI Video Studio paused, and Paddle deferred until their separate acceptance milestones are met.

**Release status:** Latest Sandbox build and full automated regression suite pass (250/250). The six-feature AI Learning Suite is an initial Sandbox MVP with explicit provider and real-device acceptance gates; it is not a fully enabled paid AI release. Production release is not approved. A successful build does not prove live account, provider, font-CDN, or payment flows end to end.
