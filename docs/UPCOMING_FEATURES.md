# Upcoming Features — Global Learning AI

**Status:** Planned / Upcoming  
**Release:** Not included in the current release  
**Policy:** These features are roadmap items only. Do not implement or enable them as part of the current completion work. Revisit them one at a time after the existing web project, Paddle work, and Android app milestones are completed.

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

## Current project priority

Finish the existing Global Learning AI web/Sandbox work first. Then proceed with the planned Paddle integration and Android app work. Only after those milestones should the Upcoming features above be assessed and implemented in stages.

**Reminder:** Listing a feature here does not mean it is built, available, or enabled.
