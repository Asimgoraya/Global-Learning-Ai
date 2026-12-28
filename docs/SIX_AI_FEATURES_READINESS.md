# Six AI Features — Sandbox Implementation Readiness

**Owner approval:** Staged implementation approved on 28 December 2026.
**Branch:** `sandbox/global-learning-ai` only.
**Current state:** A six-tab Sandbox workspace has been implemented and automated checks pass. This is an initial functional MVP for text-based workflows and browser-native speech, not a completed production release; paid generation, account-level personalization, video-file transcription, and image/animation generation remain gated.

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
| Video Learning Assistant | Implemented for pasted captions/transcripts: summary, key points, terms and revision questions | Actual file upload/transcription requires provider approval, storage/retention/deletion policy and cost cap | Transcript workflow implemented; file transcription not enabled; AI Video Studio remains separately paused |
| Teacher AI Assistant | Implemented for lesson plans, worksheets, homework and class-report templates through authenticated chat | AI drafting needs approved provider use; dedicated teacher role and class-data separation are not implemented | Resource-generation UI and request path implemented; signed-in AI test and teacher-role controls pending |
| AI Image & Animated Lessons | Implemented as educational visual-prompt and storyboard preparation only | Actual image/animation generation requires approved image/video provider, explicit credit cap and content-safety verification | Prompt-preparation UI implemented; image/animation generation remains disabled; existing Photo Studio is separate |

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
- Latest CI run `52245156255` passed: 250 tests, 0 failures; 20 Netlify Function JavaScript files passed syntax checks; all 31 public pages passed mobile viewport/language-selector checks.
- Latest Sandbox branch deploy `6b320aca048f759d887a255d` is Ready. Preview: `https://6b320aca048f759d887a255d--global-learning-ai.netlify.app/`.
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
