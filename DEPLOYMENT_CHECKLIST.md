# Deployment checklist — Global Learning AI

## Before deploying

- [ ] Keep the original `.env` on your own computer; it is not included in the clean ZIP.
- [ ] Configure the required environment variables in Netlify site settings.
- [ ] Confirm the Netlify site points to the intended GitHub repository and deploy branch.
- [ ] Apply `supabase/migrations/202612120001_pi_premium_subscriptions.sql` and then `202612120002_pi_premium_idempotency.sql` to the correct Supabase project.
- [ ] Confirm Netlify Functions are deployed and return expected safe errors when secrets are absent.
- [ ] Test Gemini chat with a valid server-side key.
- [ ] Test all education links on the deployed site (Linux/Netlify paths are case-sensitive).
- [ ] Keep `PHOTO_STUDIO_ENABLED=false` until fal.ai configuration, billing limits, and live edit operations are verified.
- [ ] Keep Pi checkout disabled until Pi Mainnet app verification, Supabase setup, and a complete real payment lifecycle have been verified.

## After deployment

- [ ] Test the site in Pi Browser and a normal mobile browser.
- [ ] Test the contact form from the deployed site.
- [ ] Test AI chat, including empty input and a long message.
- [ ] Test Premium status for a logged-in Pi user.
- [ ] Confirm that no secret, `.env`, service-role key, or validation material is publicly accessible.

Do not mark the Pi payment integration complete based only on a successful deployment. Payment approval, blockchain transaction verification, completion, and the Supabase Premium grant must all succeed in an end-to-end test.
