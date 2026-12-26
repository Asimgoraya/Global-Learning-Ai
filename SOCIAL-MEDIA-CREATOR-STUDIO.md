# Social Media Creator Studio — first release

## Scope
- Platform-aware content generation for TikTok, YouTube Shorts/video, Instagram Reels/posts, Facebook Reels/posts, X, LinkedIn and Pinterest.
- Output types: captions + hashtags, short video scripts, opening hooks, content ideas, repurposed copy and a seven-day content plan.
- Languages: Urdu, English, Roman Urdu, Arabic, Spanish, Hindi, Punjabi and French.
- Tone and audience controls; optional call to action.
- Uses the existing same-origin `/api/chat` endpoint and server-side Gemini configuration. No new API key or third-party account connection is required.
- Copy and plain-text download actions.

## Explicit limitations in this release
- Does not connect to social accounts or publish automatically.
- Does not scrape real-time trends or claim to predict engagement.
- Scheduling, official publishing APIs and analytics require separate platform app permissions, review and user consent.
- Generated copy must be reviewed before posting.

## Safety and quality
- No API secrets in browser code.
- User topic is sent to the existing AI chat backend; no social account credentials are requested.
- Platform-specific style is generated as guidance, not represented as official platform policy.
- No promises of virality, views, likes or income.
