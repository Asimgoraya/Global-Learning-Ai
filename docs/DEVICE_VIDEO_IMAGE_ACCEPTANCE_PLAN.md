# Device, Video Transcription, Practical and Visual Lesson Acceptance Plan

**Working branch:** `work/device-video-transcription-ai-lessons-2026-12-30`
**Base:** `sandbox/global-learning-ai` at `76dcecf0a3ef8fd575f9cc82c00a29c5d4bc021f`
**Scope:** Sandbox only. Production, Paddle, Pi Mainnet and paid provider settings are out of scope.

## 1. Real-device verification

Automated checks cannot certify real hardware. Complete and record the following against the Sandbox preview:

| Device / browser | Required checks | Evidence |
|---|---|---|
| iPhone / iOS Safari | Sign in, navigation, Urdu RTL and Jameel Noori Nastaleeq, keyboard/viewport, mic permission, voice input, audio playback, lesson quiz/progress, upload picker | Screenshot or short screen recording; pass/fail and iOS version |
| Android / Chrome | Same core flows, microphone permission, local model download/cache, low-memory behavior, upload picker | Screenshot or short screen recording; Android/Chrome versions |
| Desktop / Chrome or Edge | Navigation, keyboard access, upload, transcript processing, quiz/lesson completion, responsive layout | Browser version and test results |
| Desktop / Firefox or Safari | Core page load, auth, language switch, keyboard and voice fallback | Browser version and test results |

A device test is only marked passed after it is actually performed on that device. Do not infer device compatibility from responsive CSS or CI.

## 2. Video upload and transcription

### Current verified implementation boundary
- Video Learning Assistant accepts pasted captions/transcripts and sends the text through the existing authenticated AI Chat function for summaries and revision questions.
- The current page explicitly states that direct video upload/transcription is not enabled.
- `voice-input.js` has a browser-local Whisper speech-to-text path for microphone recordings. That is not a video-file upload/transcription workflow and must not be described as one.
- No video file should be uploaded to a third-party provider or persisted until provider, retention/deletion behavior, file-size/type limits, user consent and cost ceiling are approved.

### Acceptance criteria for a real upload workflow
1. File picker accepts only explicitly supported video formats and enforces a documented size/duration ceiling before processing.
2. Clear progress, cancel, retry and failure states; no duplicate submissions on retry.
3. Extract/transcribe audio in a documented processing location. Prefer a no-cost on-device path if technically reliable on supported devices; otherwise keep provider calls disabled until explicit cost approval.
4. Transcript is editable and visibly labelled as machine-generated; user can delete it.
5. Urdu and English transcription are tested with sample speech and noisy/quiet audio.
6. Transcript analysis uses authenticated AI Chat and does not expose credentials or raw media URLs.
7. Temporary media is deleted according to a documented retention policy; logs do not contain transcript/media content.
8. Automated tests cover type/size rejection, malformed files, cancellation, model/provider failure, empty transcript, retry/idempotency and safe deletion.

**Release gate:** Do not enable paid hosted transcription, add a recurring service, or change provider secrets without owner approval.

## 3. Additional practical/end-to-end tests

- Auth: signed-out redirect, sign-in, session expiry and logout.
- Learning: lesson open, quiz validation/scoring, progress save, refresh persistence and undo.
- Leaderboard: opt-in, authenticated submission, duplicate submission, owner-only profile/progress access, and no exposure of private student data.
- AI suite: each tab opens; empty input validation; Urdu/English prompt output; loading/error/retry states; signed-out behavior; safe text rendering.
- Voice: native speech recognition, local Whisper fallback, permission denied, unsupported browser, model download failure, empty/noisy audio and user cancellation.
- Video: pasted transcript, empty transcript, long input boundary, AI error and retry.
- Visual lessons: prompt/storyboard quality, no false claim that an image/video was generated, and safe age-appropriate output.
- Network: offline/slow connection, refresh during processing and no duplicate writes.
- Security: no client-side provider keys, no arbitrary file URL fetch, owner scoping, safe output rendering and no media/transcript data in logs.

Record each test as PASS, FAIL or BLOCKED with the exact build SHA, browser/device, date and evidence. Existing automated tests are useful evidence but do not replace signed-in browser and device tests.

## 4. AI Image & Animated Lessons

### Current verified boundary
The current AI Learning Suite creates an educational visual prompt and a short storyboard through the authenticated chat workflow. It explicitly does not generate or render an image or animation.

### Acceptance criteria for completion
- Provide a structured prompt including learning objective, age/class level, visual style, accurate labels, composition and accessibility.
- Provide a storyboard with scenes, scene duration, narration/caption text, transitions and learning checkpoint.
- Keep output editable and safe; avoid copyrighted characters, brand marks and real-person likenesses.
- Actual image/animation generation must remain disabled until the provider, safety filters, output moderation, storage/deletion policy and per-user/global credit cap are approved.
- If generated media is later enabled, test failures, retries, cancellation, duplicate billing/credit use, content safety and mobile playback.

## 5. Known blockers and owner actions

- Real-device test evidence requires access to the actual target iPhone/Android/desktop devices; automated CI cannot perform this certification.
- Video-file upload/transcription is not implemented in the current Video Learning Assistant. Existing local Whisper microphone transcription is not video transcription. A safe implementation and device validation are required.
- Actual image and animation generation is not implemented; only prompt/storyboard preparation exists. Provider activation requires explicit budget and service approval.
- No paid calls, recurring subscriptions, Production deploys, database migrations or Pi Mainnet activation are authorized by this plan.

## 6. Completion rule

The four work areas are complete only when code changes are in Sandbox, automated tests pass, the Sandbox preview is verified, and all required device/manual tests have recorded evidence. Any external-provider or owner-only action remains explicitly BLOCKED rather than being marked complete.
