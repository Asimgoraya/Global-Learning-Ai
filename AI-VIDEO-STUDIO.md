# AI Video Studio — first release

- Kling Video 3.0 Standard through fal.ai Queue API.
- Text-to-video and image-to-video (PNG/JPG/WebP data URI, max 4 MB).
- 5 or 10 seconds; 9:16, 16:9, 1:1; optional native audio.
- Pi session authentication; FAL key remains server-side.
- Supabase job ledger binds each fal request to its Pi UID.
- Idempotent client job ID prevents duplicate paid submissions on retry.
- Queue status/results are fetched server-side; users cannot query arbitrary fal jobs.

## Release gates
PI_VIDEO_STUDIO_ENABLED remains false until migration, billing limits and end-to-end tests are complete.
Existing Pi Mainnet payment and Photo Studio gates are untouched.
Current fal model page lists Kling 3.0 Standard text-to-video at $0.084/second without audio and $0.126/second with audio; verify live rates before release. A 5-second generation is approximately $0.42 without audio or $0.63 with audio. The pilot credit cap allows at most 4 credits globally per UTC day; the exact maximum dollar spend still depends on the chosen duration/audio mix. Image-to-video pricing must be checked separately.
Native Kling audio is documented for English and Chinese; do not promise Urdu speech until a separate voice provider is integrated and tested.
