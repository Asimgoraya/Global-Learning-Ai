# Course Expansion & Modern AI Roadmap — Global Learning AI

**Status:** Free-first expansion underway in Sandbox on 2 January 2027. Python Programming, Cybersecurity and Online Safety, and Data Literacy and Analytics (three bilingual lessons each) have been added to the branch; their database migrations are staged but not applied.
**Branch policy:** Sandbox only. This document does not authorize Production deployment, paid provider activation, billing changes, or new recurring costs.
**Preservation rule:** Keep every existing course and lesson. New courses are additive; never replace or silently remove existing material.

## 1. Existing catalogue baseline

The current Education page contains five top-level course cards:

1. Computer Basics
2. Artificial Intelligence
3. Modern AI Skills
4. English Language
5. Digital Skills

This is the visible top-level catalogue baseline from `education.html`. It is not a count of every individual lesson or course asset in the repository. Before adding courses, map all linked lessons, quiz IDs, progress IDs, translations, and leaderboard integration so existing learner progress and URLs remain intact.

## 2. Proposed course expansion

Add courses in controlled batches. Prioritize free-to-access learning materials and browser-native or open-source tools. Each course should have a clear audience, prerequisites, learning outcomes, practical exercises, knowledge checks, and a final project or assessment. Never require a paid subscription to complete a core lesson. Start with English and Urdu content; keep the existing 35-language interface requirement and mark other language drafts honestly until reviewed.

### AI and emerging technology
- Generative AI Foundations
- Prompt Engineering and AI Communication
- AI Agents and Responsible Automation
- AI for Research and Productivity
- Multimodal AI: Text, Image, Audio and Video
- AI Safety, Privacy and Fact-Checking

### Programming and software
- Python Programming
- JavaScript Foundations
- HTML and CSS Web Development
- App Development Fundamentals
- Git, GitHub and Software Collaboration

### Data, cloud and security
- Data Literacy and Analytics
- Cybersecurity and Online Safety
- Cloud Computing Fundamentals
- Databases and SQL
- Internet of Things and Robotics

### Digital creativity and media
- AI Image Design and Visual Storytelling
- AI Video Production and Editing
- Animation and Motion Design
- Audio, Podcast and Voice Production

### Career and business
- Freelancing Foundations
- Digital Marketing
- E-commerce and Online Business
- Professional Communication and CV Skills
- Entrepreneurship and Financial Literacy

### Core learning and life skills
- Mathematics Foundations
- Science Explorations
- Critical Thinking and Problem Solving
- Research and Study Skills
- English Speaking and Writing Practice

### Educators and families
- Digital Teaching Skills
- AI for Teachers
- Lesson Planning and Assessment
- Digital Literacy for Parents and Children

These are proposed additions, not published courses. Avoid duplicating existing lessons: map the current catalogue first, then select the next batch based on learner value and content readiness.

## 3. Modern AI feature roadmap

The existing six-feature roadmap remains in force. Add the following capabilities as an expanded roadmap, reusing existing authenticated services and avoiding duplicate tools.

1. **AI Camera & Homework Helper** — image/PDF input, OCR or vision understanding, step-by-step explanations, and hints before final answers.
2. **AI Speaking & Conversation Partner** — spoken language practice, pronunciation feedback where browser/provider support allows, and typed fallback.
3. **Adaptive Learning & Weakness Detector** — use verified lesson and quiz progress to recommend revision and targeted practice.
4. **AI Research and Study Companion** — help learners form research questions, summarize permitted source material, compare claims, and cite sources; clearly label uncertainty.
5. **AI Project Coach** — break projects into milestones, provide feedback and debugging guidance, and assess against transparent rubrics.
6. **AI Virtual Labs and Simulations** — safe interactive science, computing and mathematics simulations; clearly distinguish simulation from real-world experiments.
7. **AI Career and Skills Guide** — skill-gap analysis, learning pathways, portfolio guidance and interview practice; no guaranteed job or income claims.
8. **AI Study Groups and Collaboration** — shared study goals, moderated discussion prompts and group projects with privacy controls.
9. **Accessibility Learning Assistant** — reading support, simplified explanations, captions, text resizing and keyboard-friendly learning paths.
10. **AI Knowledge Map** — connect concepts across courses and show prerequisites, related lessons and next learning steps.

## 4. Delivery sequence

### Stage A — Catalogue and curriculum audit
- Inventory every course card, lesson URL, lesson ID, quiz ID, language key and progress mapping.
- Detect duplicate or overlapping course topics.
- Preserve all existing URLs and stored learner progress.
- Create a course-to-lesson map before adding content.

### Stage B — First course batch
Prioritize practical, globally useful subjects that extend rather than repeat the existing beginner AI, Modern AI, Computer Basics, English and Digital Skills lessons:
- Python Programming
- Cybersecurity and Online Safety
- Data Literacy and Analytics
- Web Development Foundations (HTML, CSS and JavaScript)
- Digital Marketing and E-commerce
- Freelancing and Career Skills

Python Programming is the first implementation slice: three English/Urdu lessons, practice tasks, quizzes, progress IDs and build allowlisting are in Sandbox. Its database migrations are staged only; do not describe quiz scoring or saved progress as live until the migrations are safely applied and verified. Remaining courses must pass the same lesson, assessment, translation, link and mobile checks before their cards are published.

### Stage C — No-cost AI improvements
- Progress-aware recommendations using existing verified progress data.
- Better study prompts, hints and self-checks.
- Browser-native speech capability detection with typed fallback.
- Accessible study aids and knowledge maps.
- Clear usage and privacy notices.

### Stage D — Provider-backed capabilities
AI vision, hosted speech, video processing, image/animation generation and other paid model calls remain disabled until the owner approves the provider, credit cap, data handling, retention/deletion rules and expected operating cost.

## 5. Course quality standard

Every new course should include:
- Beginner-friendly explanation and clear learning outcomes.
- English and Urdu lesson content before broad translation claims.
- Practical examples and at least one exercise per lesson.
- A knowledge check with validated answer keys.
- Accessible mobile-first layout and keyboard navigation.
- Correct progress tracking and optional Leaderboard eligibility where appropriate.
- Source/copyright review and age-appropriate content.
- A final quality check for links, spelling, translations and assessment integrity.

## 6. Safety, privacy and operating principles

- Keep Global Learning AI as one unified application.
- Preserve the freemium model.
- Do not expose provider keys in browser code.
- Do not send learner uploads to a provider without a clear purpose, consent and retention/deletion policy.
- Apply age-appropriate safeguards and minimize personal data.
- Do not use AI output as the sole basis for high-impact educational, employment or financial decisions.
- No paid provider calls, subscriptions, credit consumption or new recurring costs without owner approval.
- Keep all development and verification in Sandbox; Production remains unchanged until separately authorized.
- Paddle, Android release and Pi Mainnet payment settings remain on their existing deferred/approval paths.

**Completion rule:** A roadmap entry is not a completed feature. Mark work complete only after implementation, automated checks and the applicable signed-in, real-device or provider-backed verification have passed.
