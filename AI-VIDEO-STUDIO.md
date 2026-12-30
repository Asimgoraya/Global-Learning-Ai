# AI Video Studio — Sandbox implementation status

- Provider/model: Kling Video 3.0 Standard through the fal.ai Queue API.
- Text-to-video endpoint: `fal-ai/kling-video/v3/standard/text-to-video`.
- Image-to-video endpoint: `fal-ai/kling-video/v3/standard/image-to-video`.
- Account authentication: Global Learning AI Supabase bearer session; the authenticated Supabase UUID is mapped to the existing `pi_uid` ledger field as `gla:<uuid>`.
- fal API key remains server-side; browser code does not receive it.
- UI supports 5 or 10 seconds, 16:9 / 9:16 / 1:1, optional native audio, and PNG/JPG/WebP image selection (4 MB UI limit).
- Supabase stores each job and reserves/releases pilot credits using idempotent RPCs. Client job IDs prevent duplicate paid submissions on retry.
- Queue status/results are fetched server-side; users cannot query arbitrary fal jobs.

## Release gates

`PI_VIDEO_STUDIO_ENABLED` is intentionally not configured/enabled in the Sandbox deploy context. Do not enable it until image upload handling, credit limits, and signed-in end-to-end checks are complete. No provider generation should be run without explicit spend approval.

## Known limitations

- **Text-to-video:** API input fields have been checked against fal's current Kling v3 Standard schema. The model supports 3–15 seconds and 16:9, 9:16, or 1:1; the UI currently exposes only 5 and 10 seconds.
- **Image-to-video:** the browser currently sends a base64 data URI and the function passes it as `start_image_url`. fal documents this field as an image URL, so the image-upload path is not verified and must be changed to an approved fal CDN upload flow before enabling image-to-video. Do not upload personal images during testing.
- **Audio:** fal documents native Kling audio as English and Chinese output; other languages may be translated to English. Do not promise Urdu speech until a separate voice provider is integrated and tested.
- **Pricing:** the fal model page currently lists text-to-video at $0.084/second without audio and $0.126/second with audio. A 5-second silent generation is approximately $0.42; a 5-second audio generation is approximately $0.63. Verify live rates before release. Image-to-video pricing must be checked separately.
- **Pilot caps:** the database RPC currently allows at most 2 credits per account and 4 credits globally per UTC day. One credit represents 5 seconds without audio; 10 seconds or native audio reserves 2 credits. These are pilot safeguards, not a final subscription/Pro billing design.

## Verification status

- Sandbox deploy contains both video server functions.
- Database job/credit tables and status constraints are present.
- No live video generation has been run; no provider credits have been spent.
- Real-device, image-upload, and paid provider end-to-end checks remain outstanding.
