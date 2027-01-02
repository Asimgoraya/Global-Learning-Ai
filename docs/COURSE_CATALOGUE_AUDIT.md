# Course Catalogue Audit — Global Learning AI Sandbox

**Audit date:** 2 January 2027  
**Branch reviewed:** `sandbox/global-learning-ai`  
**Scope:** Education catalogue, linked lesson pages, quiz wiring, lesson progress IDs, translation arrangements, and known automated integrity tests.  
**Change policy:** This is a read-only audit record. No existing course, lesson, quiz, translation, progress record, database object, or Production resource was removed or changed as part of this audit.

## 1. Catalogue inventory

The Education page currently presents five top-level course cards and links to 18 lesson pages.

| Course | Lessons | Current scope |
|---|---:|---|
| Computer Basics | 3 | Computer introduction, keyboard/mouse, internet basics |
| Artificial Intelligence | 3 | What AI is, AI assistants, AI in daily life |
| Modern AI Skills | 6 | AI agents/workflows, multimodal AI, AI research/source checking, RAG, AI creation tools, AI workflows/apps/automation |
| English Language | 3 | Basic words, simple sentences, everyday conversation |
| Digital Skills | 3 | Graphic design, video editing, digital projects |
| **Total** | **18** | **5 course cards** |

The inventory is based on the current Education page and its linked lesson files, not on an assumed course count.

## 2. Lesson, quiz and progress integrity

- All 18 lesson pages are mapped in `learning-progress.js`.
- The five course IDs and lesson totals in the progress tracker match the catalogue: computer (3), AI (3), English (3), digital (3), and modern AI (6).
- The progress test checks that all 18 lesson IDs are present in the client tracker and the applicable SQL migrations.
- All 18 lesson pages load the shared authentication and progress tracker.
- 17 lessons have scored quiz forms, each with three questions; the server-side quiz test checks the matching quiz IDs and answer-key coverage.
- `Computer-Lesson1.html` is deliberately an unscored introductory lesson. The existing integrity test explicitly expects it to remain without the shared scored quiz form. This is a design choice, not evidence that its page is missing.
- Existing progress identifiers and quiz IDs are linked to file names and database definitions. Renaming or removing a lesson without a migration and compatibility plan could break saved progress or quiz history.

**Assessment:** The current course/lesson/progress structure is internally aligned by the repository's automated tests. Keep existing IDs stable when expanding the catalogue.

## 3. Course usefulness and overlap review

No existing course is clearly obsolete or without educational value.

- **Computer Basics:** foundational digital literacy and a prerequisite for learners new to computers.
- **Artificial Intelligence:** accessible introductory AI concepts and everyday use. It is a beginner entry point.
- **Modern AI Skills:** more advanced and practical material. Its six lessons cover topics beyond the introductory AI course; the two courses serve different levels.
- **English Language:** a distinct language-learning pathway with practical everyday communication.
- **Digital Skills:** applied creative and media skills, including graphic design and video editing, plus a project exercise.

There is some natural topic adjacency between Computer Basics and Digital Skills (computer use and creative software), and between Artificial Intelligence and Modern AI Skills. This is not sufficient reason to remove either course. The existing lessons have different learning outcomes.

**Recommendation:** Retain all five current courses. Do not remove or replace any at this stage. Add new courses as separate pathways, and only merge or retire a course in a future reviewed change if learner outcomes, usage evidence, content duplication, and a complete progress/quiz migration plan justify it. Preserve a redirect or equivalent compatibility path if a public lesson URL ever changes.

## 4. Translation and language status

- The interface has 35 selectable languages.
- The English interface catalogue has 560 keys; the Urdu interface catalogue matches the full English key set according to the repository documentation and tests.
- All 34 non-English interface catalogues are currently marked as AI drafts and still need fluent-speaker review. Do not describe them as fully verified translations.
- The standalone lesson pages have an Urdu translation layer through `lesson-i18n.js`; the English lesson text remains the source.
- Modern AI lesson pages include substantial bilingual English/Urdu content directly in the pages.
- The existence of 35 interface languages does **not** mean every complete lesson has been translated into all 35 languages. Lesson-body translation coverage must be tracked separately from interface translation coverage.

**Recommendation:** Maintain the 35-language selector. Keep English and Urdu as the complete lesson-content priorities, and expand lesson-body translations only with explicit coverage checks and fluent review.

## 5. Quality observations and follow-up checks

1. Add a scored quiz to Computer Basics Lesson 1 only if the owner wants every lesson scored. The current deliberate unscored status is covered by a test; changing it requires updating quiz keys, server allowlists, integrity tests, and learner-facing expectations together.
2. Add course-level prerequisites and difficulty labels so beginners can choose a suitable path.
3. Add course-level learning outcomes and final projects, not just more course cards.
4. Keep course search and lesson links working as the catalogue grows.
5. For every new lesson, add stable lesson and quiz IDs, progress migration coverage, English/Urdu content, and automated link/quiz/localization checks.
6. Check learner completion and quiz activity before considering any future course retirement. Current source review alone does not establish low learner value or low usage.

## 6. Recommended first expansion batch

The following six courses appear to add useful coverage without simply repeating the current 18 lessons:

1. **Python Programming** — beginner programming, problem solving and practical scripts.
2. **Cybersecurity and Online Safety** — passwords, phishing, privacy, account security and safe device habits; deeper than the current internet-safety introduction.
3. **Data Literacy and Analytics** — spreadsheets, data quality, charts, basic analysis and responsible interpretation.
4. **Web Development Foundations** — HTML, CSS and JavaScript with a small accessible website project.
5. **Digital Marketing and E-commerce** — audience research, content planning, analytics, online storefront basics and consumer protection.
6. **Freelancing and Career Skills** — portfolios, client communication, proposals, project delivery and realistic career planning.

Before adding public course cards, create a detailed lesson map and confirm that the proposed topics do not duplicate existing lesson outcomes. Each new course should be built and tested as a complete pathway rather than added as an empty card.

## 7. Change and release safeguards

- Work only in `sandbox/global-learning-ai`.
- Do not change Production, Paddle, Android, Pi Mainnet or billing settings as part of this catalogue work.
- Do not activate paid AI providers or create recurring costs without explicit approval.
- Do not remove existing course or lesson files, database rows, quiz IDs, or progress mappings during expansion.
- Verify automated tests and links after each complete course batch. Real learner usage and signed-in end-to-end behavior must be labelled separately from automated checks.


## 8. Subsequent free-first additions — 2 January 2027

The historical five-course / 18-lesson baseline above records the audit snapshot. The Sandbox catalogue has since been expanded additively:

| Added course | Lessons | Scope |
|---|---:|---|
| Python Programming | 3 | First program, variables/data types, conditions/loops and a mini project |
| Cybersecurity and Online Safety | 3 | Account protection, device/Wi-Fi security, privacy, scam recognition and safe response |

The current Sandbox catalogue therefore contains **seven courses and 24 lessons**. The new lesson pages include English/Urdu explanations, practice activities and three-question quizzes. The course cards and lesson titles have English/Urdu interface keys; the 35-language selector remains unchanged.

The new progress and quiz SQL migrations for both courses are present in the Sandbox repository but **have not been applied to Supabase**. Existing learner progress has not been deleted or migrated. Database-backed progress and quiz scoring for these new lessons must remain labelled pending until migration history is reconciled, migrations are safely applied to the Sandbox project, and signed-in end-to-end checks pass. The existing course catalogue and all prior lesson IDs remain preserved.


## Data Literacy and Analytics expansion — 2 January 2027

- Added three bilingual lessons covering data basics and quality, spreadsheets and formulas, and charts and responsible interpretation.
- Added course card, English/Urdu labels, lesson progress identifiers, secure quiz IDs and public build allowlist entries.
- Progress and quiz SQL migrations are staged but not applied because migration-history reconciliation remains required.
- Existing courses, lesson URLs, identifiers and learner records remain preserved.

**Updated catalogue:** 8 courses and 27 lessons. Database-backed saved progress and scored quiz persistence for this course remain pending safe migration application.
