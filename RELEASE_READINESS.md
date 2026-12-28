# Global Learning AI — Release Readiness

Last updated: 2026-12-28

## Current Sandbox release candidate

- Working branch: `sandbox/global-learning-ai`
- Latest verified regression commit: `32122c2c2a3eadceb5535f24cebe4b51a899cb3c`
- Latest verified CI run: `52241023157` — **success** (full `npm test`: 244 tests passed; 0 failed).
- Latest verified Sandbox deploy: `6b3203d53531a31dca800f37` — **Ready**
- Latest Sandbox preview: https://6b3203d53531a31dca800f37--global-learning-ai.netlify.app
- Deployment branch: `sandbox/global-learning-ai`; 16 Netlify Functions deployed.
- Secret scan on the prior verified lesson deployment found no normal or enhanced secret matches; the latest quiz deploy is also Ready.
- Production branch, Production database, and Production deploy were not changed.

## Repository and public-site inventory

- Repository inventory: 193 tree entries at the reviewed Sandbox revision.
- Public build allowlist: 30 HTML pages and the explicitly allowlisted assets.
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
- Automated regression suite: latest CI run `52241023157` passed on commit `32122c2c2a3eadceb5535f24cebe4b51a899cb3c`; 244 tests passed with no failures. Real signed-in browser verification of quiz submission, lesson completion, and leaderboard opt-in remains outstanding; no real user score was inserted during this review.

## Language and typography

- The selector contains exactly 35 languages.
- English source catalog: 539 message keys. Urdu catalog: 539 matching keys, with no blank values.
- The interface has 35 locale catalogs. The Urdu lesson dictionary is implemented in `lesson-i18n.js`; a Spanish AI-draft translation batch covers the six Modern AI Skills lessons. The Leaderboard page and its dynamic status/ranking content now have English, Urdu and Spanish catalog coverage; other non-English lesson languages retain text-level English fallback.
- Modern AI Skills Lessons 1–6 have English and Urdu lesson content, including quizzes, plus a first Spanish AI-draft translation pass for titles, core explanations, learning outcomes, examples, exercises, self-review prompts, quiz questions/answers, and safety/navigation labels. This is not yet a complete or fluent-speaker-approved Spanish translation; remaining English fallback is explicitly marked.
- The Spanish translation batch is implemented in `lesson-i18n.js` and covered by regression assertions in `test/lesson-i18n.test.js`. An additional 54 Spanish quiz strings (18 question prompts and 36 answer choices) were added across the six Modern AI lessons; the matching assertion is now aligned to the actual lesson-3 Spanish wording. Keep Spanish and all other draft locales explicitly marked as AI-draft until fluent-speaker review; do not claim full 35-language lesson coverage before page-by-page verification.
- The approved Urdu typeface is Jameel Noori Nastaliq, with readable spacing and fallback fonts. The font is currently loaded from an external jsDelivr-hosted WOFF file; its availability depends on that CDN and has not been independently verified on every device.
- Automated tests cover the 35 language options, catalog structure, placeholders, direction and fallback behavior. Human proofreading of English/Urdu and fluent-speaker review of the other 33 languages remain required.

## AI services and Pi features

- AI Chat requires a signed-in student and server-side provider configuration. Automated checks cover request handling; no live paid provider request was made in this review.
- AI Photo Studio is account-based and enforces credits server-side. Live image-provider testing remains pending until a cost-controlled test is approved.
- Social Media Creator Studio currently generates content for review; it does not connect to social accounts, auto-publish, schedule posts, scrape trends, or promise engagement.
- AI Video Studio is intentionally paused/read-only because provider credits and release safeguards are not ready. Do not trigger generation or spend credits.
- Pi Mainnet payment endpoints remain fail-closed and the UI remains disabled until the authorized Mainnet lifecycle is verified.
- Paddle billing and checkout remain deferred until the core web/Sandbox release is accepted. Do not configure or enable billing during this phase.

## Supabase Sandbox audit

- Sandbox project: `vhlrcepqfpoztcsftead`.
- 17 public tables were inventoried; all 17 have RLS enabled.
- Supabase reports 12 informational RLS-enabled/no-policy findings on server-only tables. These tables intentionally have no client policies; do not add broad client policies just to silence the notices.
- Six informational unused-index findings remain; retain potentially useful indexes until there is real workload evidence for removal.
- One security warning remains: leaked-password protection is disabled. Supabase documents this feature as Pro+; do not upgrade the plan or incur cost without explicit approval.
- Sandbox migration history currently contains 24 entries (22 numbered repository migrations plus two Sandbox-only bootstrap/policy entries), including the student progress migration, the Modern AI course progress-allowlist migration (version `20261228045140`), and the Modern AI quiz scoring migration (version `20261228055804`). The quiz migration was applied and verified only on the Sandbox Supabase project; its scorer is `SECURITY DEFINER` with an empty search path and EXECUTE is limited to `service_role`.
- No Production schema, auth setting, secret, or environment variable was changed.

## Automated verification

- Latest CI run `52241023157` completed successfully on `32122c2c2a3eadceb5535f24cebe4b51a899cb3c`; all 244 tests passed, including Leaderboard localization regression checks.
- Latest HTML check: **36 files, 317 local references**, no duplicate IDs or broken local links.
- Netlify Functions syntax checks passed.
- Netlify Sandbox branch deployment `6b3203d53531a31dca800f37` is Ready. This is a branch preview only; Production remains untouched.

## Remaining acceptance checks

1. On a real signed-in Sandbox account, mark a lesson complete, reload it, undo completion, and confirm the dashboard percentages update.
2. Test the six new bilingual quizzes with a signed-in Sandbox test account, verify the score is saved, and confirm the best score appears only after optional Leaderboard opt-in.
3. Password recovery end-to-end was verified by the owner (email received, reset link worked, new password saved). Registration confirmation email delivery and redirect allow-list behavior still need a separate real mailbox test.
4. Review all 24 public pages on a normal mobile browser and Pi Browser, including Urdu font loading, spacing, clipping, touch targets, and language switching.
5. AI Chat and Photo Studio live provider tests remain intentionally unrun until approved Sandbox credentials and an explicit cost limit are available; no paid provider calls were made.
6. Complete the remaining Spanish lesson strings and obtain fluent-speaker review; then translate the other 32 non-English lesson languages in controlled batches. Obtain fluent-speaker review before describing any AI-drafted locale as approved.
7. Keep Pi Mainnet disabled, AI Video Studio paused, and Paddle deferred until their separate acceptance milestones are met.

**Release status:** Latest Sandbox build and full automated regression suite pass (244/244). Production release is not approved. A successful build does not prove live account, provider, font-CDN, or payment flows end to end.
