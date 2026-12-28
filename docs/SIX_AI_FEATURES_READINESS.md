# Six AI Features — Sandbox Implementation Readiness

**Owner approval:** Staged implementation approved on 28 December 2026.
**Branch:** `sandbox/global-learning-ai` only.
**Current state:** Preparation in progress. This document is a scope and release-gate record, not a claim that the six features are already functional.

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
| AI Personal Tutor | Tutor-specific prompt, learner-selected subject/level/language, progress-aware context only from authorized learner records | Existing Gemini-backed AI Chat must be configured and approved; test with signed-in learner | Not yet implemented or live-tested |
| AI Voice Teacher 2.0 | Browser speech synthesis; feature-detect speech recognition and provide typed-input fallback | Cross-browser voice recognition and any hosted speech service need device/provider validation | Not yet implemented or device-tested |
| Smart Quiz Generator | Build on existing lesson catalogue, quiz schema, server-side answer checking and Leaderboard opt-in | AI question generation requires approved AI provider; never trust client answer keys | Existing scored lesson quizzes work; generator not yet implemented |
| Video Learning Assistant | Upload UX specification, strict file validation, consent, duration/size limits and job-state design | Transcription/video understanding requires an approved provider, storage policy, retention/deletion and cost cap | Not yet implemented; AI Video Studio remains separately paused |
| Teacher AI Assistant | Templates for lesson plans, worksheets, homework and class reports; role/data separation | AI drafting requires approved AI provider; teacher access controls need verification | Not yet implemented |
| AI Image & Animated Lessons | Educational prompt templates, safety checks, accessible alt-text and static lesson illustration workflow | Image/animation generation uses approved image/video provider and explicit credit cap | Existing Photo Studio is separate; no new generation invoked |

## Implementation sequence
1. AI Personal Tutor.
2. AI Voice Teacher 2.0.
3. Smart Quiz Generator.
4. Video Learning Assistant.
5. Teacher AI Assistant.
6. AI Image & Animated Lessons.

Complete and test one feature before moving to the next. If the feature cannot be safely completed without paid access, finish its no-cost preparation, leave its paid path disabled, and document the exact required secret/provider setting and test.

## Explicit exclusions
- Do not enable `PI_VIDEO_STUDIO_ENABLED`; the existing AI Video Studio remains paused and read-only.
- Do not enable paid image/video generation during preparation.
- Do not change Production Supabase, Production deploys, billing, or Pi Mainnet settings.
- Do not represent browser-native speech as universally supported; Safari/iOS and other browsers require runtime feature detection.
- Do not claim real end-to-end success until tested with a real signed-in account and the target device.
