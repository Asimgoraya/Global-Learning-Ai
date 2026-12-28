# Upcoming Features — Global Learning AI

**Status:** Approved for staged Sandbox implementation  
**Release:** Preparation and no-cost components may be developed in Sandbox now; provider-backed generation remains gated until the owner approves credits and provider configuration.  
**Policy:** Implement these six features sequentially in Sandbox. Do not enable paid provider calls, consume credits, change Production, or publish until the owner approves the release.

## Upcoming

1. **AI Personal Tutor**
   - Personalized explanations and learning recommendations based on a learner's progress.
   - Identify topics that need more practice.
   - Support English and Urdu where practical.

2. **AI Voice Teacher 2.0**
   - Voice-based learning and spoken questions.
   - Spoken explanations and language-practice support.
   - Apply usage limits and cost controls.

3. **Smart Quiz Generator**
   - Generate quizzes, MCQs, and practice questions from learning material.
   - Provide explanations and learner feedback.

4. **Video Learning Assistant**
   - Generate summaries, key points, and questions from uploaded educational videos.
   - Respect upload limits, privacy, and copyright requirements.

5. **Teacher AI Assistant**
   - Help teachers prepare lesson plans, worksheets, homework, and class reports.
   - Keep teacher and student data access appropriately separated.

6. **AI Image & Animated Lessons**
   - Create educational illustrations and short animations.
   - Apply content-safety, copyright, and usage-cost controls.

## Implementation principles

- Keep Global Learning AI as one unified application.
- Preserve the freemium model and define fair usage limits before enabling paid-cost features.
- Keep all provider secrets on the server; never expose API keys in browser or mobile code.
- Build and verify each feature in Sandbox before any production release.
- Review accessibility, privacy, child-safety requirements, copyright, performance, and operating cost.
- Implement sequentially: complete and test one feature before starting the next.

## Current implementation priority

Prepare each feature in Sandbox in this order: (1) AI Personal Tutor, (2) AI Voice Teacher 2.0, (3) Smart Quiz Generator, (4) Video Learning Assistant, (5) Teacher AI Assistant, and (6) AI Image & Animated Lessons. Reuse existing authenticated AI services, course content, quiz infrastructure, and Photo Studio where appropriate. Add browser-native capabilities only with graceful feature detection and fallbacks. Keep provider secrets server-side, enforce authentication, rate limits, usage caps, file validation, privacy and child-safety controls.

### Release gates
- No paid provider call or credit consumption during preparation.
- Browser-native speech features may be prepared without a provider, but availability must be feature-detected per browser/device.
- AI-generated tutor, quiz, teacher and video/image outputs require a configured provider and must be tested only after owner-approved credits are available.
- Video processing must have explicit upload limits, type/duration checks, consent and deletion/retention rules before enabling.
- AI Video Studio remains separately paused; do not enable it as part of Video Learning Assistant.
- Complete Sandbox automated tests and manual signed-in/mobile/Pi Browser checks before release approval.
- Production, Paddle billing, Android release and Pi Mainnet payment settings remain unchanged until separately approved.

**Reminder:** Sandbox code preparation does not mean a provider-backed feature is live or production-ready.
