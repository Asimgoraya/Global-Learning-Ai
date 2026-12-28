# Global Learning AI — Release Readiness

Last updated: 2026-12-28

## Current Sandbox release candidate

- Working branch: `sandbox/global-learning-ai`
- Latest audited code commit: `83948b2210fc4f059bcfbe05a784fbbd3bebc786`
- Latest Sandbox deploy: `6b31ef8c9be7c5e2a4b5c525` — **Ready**
- Sandbox preview: https://sandbox-global-learning-ai--global-learning-ai.netlify.app
- Deployment branch: `sandbox/global-learning-ai`; 16 Netlify Functions deployed.
- Secret scan: 178 files scanned; no normal or enhanced secret matches.
- Production branch, Production database, and Production deploy were not changed.

## Repository and public-site inventory

- Repository inventory: 193 tree entries at the reviewed Sandbox revision.
- Public build allowlist: 30 HTML pages and the explicitly allowlisted assets.
- HTML quality check: 30 repository HTML files and 240 local references; no duplicate IDs or broken local links.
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
- Automated regression suite: 240 tests passed, 0 failed. Real signed-in browser verification of quiz submission, lesson completion, and leaderboard opt-in remains outstanding; no real user score was inserted during this review.

## Language and typography

- The selector contains exactly 35 languages.
- English source catalog: 539 message keys. Urdu catalog: 539 matching keys, with no blank values.
- Urdu and the other 33 non-English catalogs remain marked as AI drafts; they have not received fluent-speaker approval. Missing strings in the other catalogs fall back to English and are visibly disclosed.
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
- Sandbox migration history includes the student progress migration, the Modern AI course progress-allowlist migration (version `20261228045140`), and the Modern AI quiz scoring migration (version `20261228055804`). The quiz migration was applied and verified only on the Sandbox Supabase project; its scorer is `SECURITY DEFINER` with an empty search path and EXECUTE is limited to `service_role`.
- No Production schema, auth setting, secret, or environment variable was changed.

## Automated verification

- GitHub Actions run #781 (`52229619807`) completed successfully.
- `npm test`: **237 passed, 0 failed**.
- HTML check: **36 files, 294 local references**, no duplicate IDs or broken local links.
- `npm test`: **235 passed, 0 failed**.
- HTML check: **30 files, 240 local references**, no duplicate IDs or broken local links.
- Netlify Functions syntax checks passed.
- Netlify Sandbox deployment is Ready; secret scan returned zero matches.

## Remaining acceptance checks

1. On a real signed-in Sandbox account, mark a lesson complete, reload it, undo completion, and confirm the dashboard percentages update.
2. Test the six new bilingual quizzes with a signed-in Sandbox test account, verify the score is saved, and confirm the best score appears only after optional Leaderboard opt-in.
3. Test registration confirmation and password recovery using an owner-controlled Sandbox mailbox; email delivery and redirect allow-list behavior are not proven by static tests.
4. Review all 24 public pages on a normal mobile browser and Pi Browser, including Urdu font loading, spacing, clipping, touch targets, and language switching.
5. Test AI Chat and Photo Studio only with approved Sandbox credentials and an explicit cost limit.
6. Obtain fluent-speaker review before describing Urdu or any other non-English catalog as approved.
7. Keep Pi Mainnet disabled, AI Video Studio paused, and Paddle deferred until their separate acceptance milestones are met.

**Release status:** Sandbox build and automated checks pass. Production release is not approved. A successful build does not prove live account, provider, font-CDN, or payment flows end to end.
