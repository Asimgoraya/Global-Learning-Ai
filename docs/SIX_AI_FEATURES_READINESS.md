# Six AI Features — Sandbox Implementation Readiness

**Owner approval:** Staged implementation approved on 28 December 2026.
**Branch:** `sandbox/global-learning-ai` only.
**Current state (2 January 2027):** A six-tab Sandbox workspace and the no-cost visual lesson export are implemented. GitHub Actions Project Quality Checks run #1226 passed all 296 tests (0 failures), including syntax checks for all 20 Netlify Function JavaScript files and the HTML integrity scan (37 HTML files, 357 local references, no duplicate IDs or broken local links). The latest Sandbox deployment for commit `64f611be5b765fb96a45067f5e37dcf3f16546c3` is Ready (`6b3873017c29dee49dc7d7de`). This remains an MVP, not a completed production release; real-device validation, live media transcription and signed-in Leaderboard verification remain unverified, while paid image/animation generation remains gated.

## Shared requirements
- Reuse the existing Supabase Auth session and authenticated server-side AI Chat path where appropriate.
- Keep provider API keys server-side. Never expose secrets in browser code.
- Preserve existing rate limits and add per-feature usage limits before enabling AI calls.
- No paid provider calls, Pro upgrades, credit consumption, Production changes, Paddle activation, or Pi Mainnet activation during preparation.
- Validate all user input and uploaded files; render model output safely; provide clear errors and accessible loading states.
- Verify each feature in Sandbox with automated tests and a signed-in browser test before release.

## Feature-by-feature scope and gate

| Feature | No-cost preparation | Provider / release gate | Current verification |
|---|---|---|---|
| AI Personal Tutor | Implemented in the suite with learner level/language prompts through existing authenticated chat | Live response requires configured Gemini service and approved provider use; progress-aware context still needs integration with verified learner progress | UI and request path implemented; signed-in live AI test pending |
| AI Voice Teacher 2.0 | Browser speech synthesis and feature-detected speech recognition with typed fallback | Validate microphone permission and speech support on Safari/iOS, Android and desktop; hosted speech services remain optional | Browser integration implemented; real-device microphone test pending |
| Smart Quiz Generator | Implemented as an AI-generated self-check practice quiz with local scoring; does not submit scores to Leaderboard | AI generation needs approved provider use; generated practice answer keys are client-visible and are not used for official scores | UI, parsing and practice scoring implemented; signed-in AI generation test pending |
| Video Learning Assistant | Short audio/video upload path and pasted captions/transcripts are implemented; asks for original-language transcription, summary, key points, terms and revision questions | Live media inference needs real signed-in testing, provider latency/cost validation, and storage/retention/deletion review | File type/signature/size validation and mocked Gemini forwarding tests pass; real file transcription is not yet verified; AI Video Studio remains separately paused |
| Teacher AI Assistant | Implemented for lesson plans, worksheets, homework and class-report templates through authenticated chat | AI drafting needs approved provider use; dedicated teacher role and class-data separation are not implemented | Resource-generation UI and request path implemented; signed-in AI test and teacher-role controls pending |
| AI Image & Animated Lessons | Structured visual brief with measurable objective, still-image prompt, exactly six storyboard scenes, style guide, negative prompt and teacher review checklist | Actual image/animation generation requires approved image/video provider, explicit credit cap and content-safety verification | JSON shape validation and safe DOM text rendering are covered by regression tests; actual media generation remains disabled; existing Photo Studio is separate |

## Implementation sequence
1. AI Personal Tutor.
2. AI Voice Teacher 2.0.
3. Smart Quiz Generator.
4. Video Learning Assistant.
5. Teacher AI Assistant.
6. AI Image & Animated Lessons.

Complete and test one feature before moving to the next. If the feature cannot be safely completed without paid access, finish its no-cost preparation, leave its paid path disabled, and document the exact required secret/provider setting and test.

## Automated checks and current Sandbox deployment
- Added `ai-learning-suite.html` and `ai-learning-suite.js`, linked from AI Services and included in the strict public build allowlist.
- Regression tests cover all six panels, authenticated request routing, secret hygiene, browser speech feature detection, practice-only quiz behavior, transcript-only video scope, and the public build allowlist.
- Latest full automated verification: GitHub Actions Project Quality Checks run #1226 (`53243955029`) passed 296 tests with 0 failures. All 20 Netlify Function JavaScript files passed syntax checks; the HTML scan passed 37 files and 357 local references with no duplicate IDs or broken local links.
- Latest Sandbox branch deployment is Ready: `6b3873017c29dee49dc7d7de`. Preview: `https://sandbox-global-learning-ai--global-learning-ai.netlify.app/`.
- The visual lesson storyboard regression test checks the six-scene schema, table headings, safe `textContent` rendering and the paid-generation gate.
- The AI chat media tests validate advertised audio/video MIME types, file signatures and the 3.5 MB aggregate limit, and mock Gemini forwarding. These are not a substitute for a real signed-in media transcription test.
- No paid AI provider generation was invoked. No Production or billing settings were changed.

## Explicit exclusions
- Do not enable `PI_VIDEO_STUDIO_ENABLED`; the existing AI Video Studio remains paused and read-only.
- Do not enable paid image/video generation during preparation.
- Do not change Production Supabase, Production deploys, billing, or Pi Mainnet settings.
- Do not represent browser-native speech as universally supported; Safari/iOS and other browsers require runtime feature detection.
- Do not claim real end-to-end success until tested with a real signed-in account and the target device.

## Cross-browser voice transcription prototype (Sandbox)
- Added a browser-local Whisper fallback to `voice-input.js` using Transformers.js 3.8.1 and the multilingual `Xenova/whisper-tiny` ONNX model (Apache-2.0).
- Uses native browser speech recognition first; when unavailable or blocked, records locally through MediaRecorder and runs transcription on-device. Audio is not sent to Global Learning AI servers.
- Runtime and model are downloaded from jsDelivr / Hugging Face on first use and cached by the browser runtime where supported. First download can be substantial; performance and storage vary by device.
- Recording is capped at 30 seconds; user must press Stop. The model loads lazily only when local fallback is needed.
- No speech API, hosted inference provider, Netlify compute upgrade, or paid credits are used. Netlify Functions are not suitable for Whisper inference under current default 1 GB / 60-second synchronous limits without paid compute changes; keep inference on-device for this no-cost prototype.
- Not certified for all phones yet. Validate Android Chrome, iOS Safari, low-memory devices, Urdu and English, permission denial, model download failure, and noisy recordings before production release.


## Additional Video Studio integration blocker (30 December 2026)
- A review of the current image-to-video submission handler found that it forwards a browser-uploaded image as a `data:image/...;base64` value in `start_image_url`.
- The official fal Kling v3 Standard image-to-video API documents `start_image_url` as a URL and directs applications to upload non-public files through fal Storage first. A data URI is not the documented input path. Therefore image-to-video requests must remain disabled until a secure, temporary upload flow is implemented and tested.
- Do not upload a learner's personal image to fal or another third party without clear user consent and a documented retention/deletion approach. A synthetic test image may be used for future integration tests.
- Current official model pricing is usage-based: $0.084 per generated second with audio off and $0.126 per second with audio on. No inference request was made and no cost was incurred during this review.
- References: [fal Kling v3 Standard image-to-video API](https://fal.ai/models/fal-ai/kling-video/v3/standard/image-to-video/api).


## Read-only Sandbox database security review (30 December 2026)
- Reviewed the Sandbox Supabase project `vhlrcepqfpoztcsftead` only. No SQL writes, migrations, Auth-setting changes, or Production project changes were made.
- Leaderboard backend verifies the bearer token with Supabase Auth on POST and derives the user ID from that verified response; it does not trust a caller-supplied user ID. Quiz/profile RPC calls use the server-side service role only.
- Database checks confirmed RLS is enabled on `gla_leaderboard_profiles`, `gla_quiz_attempts`, `ai_video_jobs`, and `ai_video_credit_reservations`; direct SELECT privileges are false for `anon` and `authenticated`, and true for `service_role`. The three leaderboard RPC functions are executable only by `service_role` (not anon or authenticated). This matches the current Netlify server-proxy design.
- Supabase Security Advisor reports 12 tables with RLS enabled but no policies. This includes the above service-role-only tables; these INFO findings are consistent with the backend-only access pattern and were not “fixed” by adding broad client policies. Reassess if any browser/client direct database access is introduced.
- Supabase Auth Advisor also reports leaked-password protection disabled. This is a project Auth configuration item; it was not changed during this code-only review and should be enabled in the Sandbox Auth settings after checking any compatibility impact, then tested before release.
- The Sandbox Supabase project currently reports no development branches. No branch creation or database migration was performed.

## No-cost Sandbox improvements (1 January 2027)
- Fixed the AI Learning Suite media MIME fallback: when a browser supplies an empty or generic MIME type, supported audio/video extensions are now recognized; supported MIME aliases are normalized and unknown types remain rejected.
- Added focused regression coverage for all nine supported audio/video extensions and MIME aliases.
- Added a downloadable Markdown lesson pack to AI Image & Animated Lessons. It includes the learning objective, key concept, still-image prompt, six-scene storyboard, style guide, negative prompt, teacher review checklist and assumptions. This is a no-cost export; it does not generate or upload media.
- Focused regression checks passed for the media MIME fallback, Markdown export, storyboard schema validation, and on-device transcription/attachment filtering. The final GitHub Actions Project Quality Checks run #1222 passed all 295 tests (0 failures), including syntax checks for all 12 published browser JavaScript assets.
- Still outstanding: signed-in real-file transcription against the live Gemini service, real-device validation (especially iOS Safari and Android Chrome), and any paid image/animation generation. These remain gated; no provider generation or credits were used.
- Repaired the shared chat attachment picker, which had a stray expression/closing parenthesis that prevented `voice-input.js` from parsing. The picker now maps empty or generic browser MIME values from supported file extensions (including PDF, common images, audio and video) and normalizes iOS QuickTime/WAV/M4A aliases.
- Repaired the on-device Whisper repetition/hallucination filter so whitespace normalization and repeated-character/phrase detection use the intended regular expressions.
- Added regression tests for local transcription filtering, attachment MIME detection, and JavaScript syntax checks across all 12 published browser scripts. The repository-wide CI run #1222 subsequently passed all 295 tests (0 failures).

## Follow-up verification (1 January 2027)
- Fixed the shared attachment picker and on-device transcription repetition filter; all 12 public browser JavaScript assets parse successfully.
- Added a mocked authenticated media-transcription integration test. It verifies that an MP3 is validated, sent through the authenticated AI Chat endpoint, and accompanied by an instruction to transcribe speech in its original language without inventing unclear speech.
- Fixed the AI Chat request validator so a valid attachment can be submitted without typed text; the previous early empty-message rejection made the intended attachment-summary fallback unreachable. Added an authenticated mocked PDF regression test for attachment-only requests.
- GitHub Actions Project Quality Checks run #1222 passed all 295 tests (0 failures), including Netlify Function syntax checks. The run followed the attachment-only AI Chat regression test addition.
- Latest Sandbox deployment for the current branch tip is Ready: `6b37f482e98a314ff4d4fa8f`. The latest recorded secret scan covered 202 files and reported zero matches.
- The public Leaderboard page is linked from Dashboard and Education. Its profile form is hidden until sign-in; users must explicitly opt in with a public nickname. The Sandbox database currently has quiz attempts but no opted-in leaderboard profiles, so an empty public ranking is expected until a learner joins.
- Still requiring a real signed-in user/device: a real audio/video file transcription, iOS Safari and Android Chrome microphone/file-picker behavior, and leaderboard opt-in plus quiz-score display. These cannot be certified by mocked tests.
- AI Video Studio's separate paid fal generation path remains disabled. The six-scene Image & Animated Lessons storyboard can be generated/exported, but actual image/video rendering is not included until provider approval, safe temporary upload, retention/deletion controls and a credit cap are in place.


## Leaderboard accessibility polish (1 January 2027)
- Updated the empty leaderboard message to use a semantic list item inside the ordered ranking list, preserving valid list structure for assistive technology and screen readers.
- English and Urdu leaderboard strings were checked: all 25 leaderboard interface/status keys are present in both catalogs. Other locales continue to use the existing English fallback where translations are missing; this does not certify all 35 catalogs as fully translated.


## Supabase access-control audit (1 January 2027)
Read-only audit of the Sandbox Supabase project:
- All 17 public tables returned by the schema inventory have row-level security enabled.
- Direct anon/authenticated table access is denied on service-only tables. The 12 advisor findings labelled rls_enabled_no_policy are intentionally closed to client roles; no direct client grants were found on those tables. The three existing client-facing tables (student profiles, lesson progress and the two daily-usage/subscription deny-policy tables) retain explicit ownership or deny-all policies.
- All 13 public SECURITY DEFINER functions inspected have an empty search path and EXECUTE restricted to service_role; anon and authenticated cannot call them directly. This includes the three Leaderboard RPCs, so their user-ID parameters are only reachable through the server-side endpoint, which verifies the bearer token first.
- The Security Advisor still reports leaked-password protection disabled. This is a known Supabase plan-level limitation and remains an account/project setting item, not a detected password leak.
- Six unused-index notices remain informational; no index was dropped because current low usage is not enough evidence that removal is safe.
- No database schema, policy, secret, billing or provider setting was changed during this audit.


## Visual lesson download control fix (1 January 2027)
- A static review found that the visual lesson Markdown export button was created only when an output-actions container existed, but the page markup did not include that container. The generated lesson pack therefore had no visible download control.
- Added the missing action container to the AI Learning Suite page and made repeated generations replace the previous download button instead of accumulating duplicates.
- Added a regression test that checks the page container, client wiring and download filename.
- This is a no-cost local Markdown export only; it does not activate image or video generation providers.


## Final verification after visual export regression test (1 January 2027)
- GitHub Actions Project Quality Checks run #1222 completed successfully on commit `bb28967995f99cc6115afb305cf9c181f0030f97`: 295 passed, 0 failed, including the visible Markdown download control and attachment-only AI Chat regression checks.
- The readiness-document update is commit `b445ecdad14ce8ca317435b3b3be387b7f113637`; its Sandbox deploy `6b37f482e98a314ff4d4fa8f` is Ready.
- Production was not changed.


## Additional technical audit — quiz validation (2 January 2027)
- A code review found that the Smart Quiz Generator accepted any generated question count from 1–10, even when the learner selected a different count. It also did not validate that all four options were non-empty strings or that the explanation had a safe string type.
- Updated the parser to require the exact requested question count (1–10) and validate every question, all four non-empty options, answer index 0–3, and optional explanation type before rendering.
- Added isolated regression coverage for count mismatch, blank options, invalid answer index, and invalid requested count.
- GitHub Actions Project Quality Checks run #1226 (`53243955029`) passed 296 tests (0 failures). All 20 Netlify Function JavaScript files passed syntax checks. HTML integrity check passed 37 HTML files and 357 local references with no duplicate IDs or broken local links. npm audit reported 0 vulnerabilities.
- Sandbox deploy `6b3873017c29dee49dc7d7de` is Ready. Netlify secret scan checked 202 files and reported no matches.
- No Production, database, billing, or provider settings were changed.
