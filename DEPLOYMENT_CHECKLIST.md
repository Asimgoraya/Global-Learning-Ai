# Deployment checklist — Global Learning AI

## Before deploying

- [ ] Keep the original `.env` on your own computer; it is not included in the clean ZIP.
- [ ] Configure the required environment variables in Netlify site settings; never expose server secrets in browser code.
- [ ] Confirm the Netlify site points to the intended GitHub repository and deploy branch.
- [ ] Compare every file in `supabase/migrations/` (listed in `README.md`) with the live schema, functions, grants, and `supabase_migrations.schema_migrations` history.
- [ ] Do not blindly replay migrations or manually insert history records to make the history count match. Back up first and reconcile only after verifying exact migration effects.
- [ ] Confirm Netlify Functions are deployed and return expected safe errors when secrets are absent.
- [ ] Test Gemini chat with a valid server-side key.
- [ ] Test all education links on the deployed site (Linux/Netlify paths are case-sensitive).
- [ ] Keep `PHOTO_STUDIO_ENABLED=false` until fal.ai configuration, billing limits, and live edit operations are verified.
- [ ] Keep `PI_VIDEO_STUDIO_ENABLED` unset or `false` until credit reservation, ambiguous outcomes, provider reconciliation, and end-to-end tests are verified.
- [ ] Keep `PI_PAYMENTS_ENABLED` unset or `false` (server-side) and `PI_PAYMENT_ENABLED = false` in `index.html` (browser) until Pi Mainnet app verification, Supabase setup, and a complete authorized payment lifecycle have been verified.

## After deployment

- [ ] Test the site in Pi Browser and a normal mobile browser.
- [ ] Test the contact form from the deployed site.
- [ ] Test AI chat, including empty input and a long message.
- [ ] Test Premium status for a logged-in Pi user.
- [ ] Test the AI Photo Studio only in an approved, cost-controlled environment.
- [ ] Test AI Video submit, status polling, credit commit/release, and support reconciliation using a safe test setup.
- [ ] Confirm that no secret, `.env`, service-role key, or validation material is publicly accessible.

Do not mark the Pi payment integration complete based only on a successful deployment. Payment approval, blockchain transaction verification, completion, and the Supabase Premium grant must all succeed in an end-to-end test.
