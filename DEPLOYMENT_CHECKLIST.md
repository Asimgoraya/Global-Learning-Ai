# Deployment checklist — Global Learning AI

## Before deploying

- [ ] Keep the original `.env` on your own computer; it is not included in the clean ZIP.
- [ ] Configure the required environment variables in Netlify site settings; never expose server secrets in browser code.
- [ ] Confirm the Netlify site points to the intended GitHub repository and deploy branch.
- [ ] Compare every file in `supabase/migrations/` (listed in `README.md`) with the live schema, functions, grants, and `supabase_migrations.schema_migrations` history.
- [ ] Do not blindly replay migrations or manually insert history records to make the history count match. Back up first and reconcile only after verifying exact migration effects.
- [ ] Confirm Netlify Functions are deployed and return expected safe errors when secrets are absent.
- [ ] Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for the deploy context or branch; previews never use the production Supabase project in the browser.
- [ ] Set `AI_CHAT_ENABLED=true` only in contexts where chat/AI Gateway cost is approved (production needs it to keep chat working).
- [ ] Set `PI_MAINNET_ENABLED=true` only in production, and only once real Pi payments are approved.
- [ ] Test Gemini chat with a valid server-side key.
- [ ] Test all education links on the deployed site (Linux/Netlify paths are case-sensitive).
- [ ] Keep `PHOTO_STUDIO_ENABLED=false` until fal.ai configuration, billing limits, and live edit operations are verified.
- [ ] Keep `PI_VIDEO_STUDIO_ENABLED` unset or `false` until credit reservation, ambiguous outcomes, provider reconciliation, and end-to-end tests are verified.
- [ ] Keep Pi checkout disabled until Pi Mainnet app verification, Supabase setup, and a complete authorized payment lifecycle have been verified.

## After deployment

- [ ] Test the site in Pi Browser and a normal mobile browser.
- [ ] Test the contact form from the deployed site.
- [ ] Test AI chat, including empty input and a long message.
- [ ] Test Premium status for a logged-in Pi user.
- [ ] Test the AI Photo Studio only in an approved, cost-controlled environment.
- [ ] Test AI Video submit, status polling, credit commit/release, and support reconciliation using a safe test setup.
- [ ] Confirm that no secret, `.env`, service-role key, or validation material is publicly accessible.

Do not mark the Pi payment integration complete based only on a successful deployment. Payment approval, blockchain transaction verification, completion, and the Supabase Premium grant must all succeed in an end-to-end test.

## Sandbox (branch `sandbox/global-learning-ai`) setup

Sandbox Supabase project ref: `vhlrcepqfpoztcsftead`. Production project ref: `xqlhdlmavnahmlvpyqop`.

Server functions refuse the production Supabase project unless the build ran in the `production`
deploy context (the build records the context for functions; see
`netlify/functions/_shared/server-supabase.js`). Previews and branch deploys that still see the
production `SUPABASE_URL` return 503 instead of reaching production.

### Environment variables (names only; set values in Netlify, never in the repository)

Set each as a **Branch** value for `sandbox/global-learning-ai` (this covers that branch's Deploy
Previews and branch deploys; Agent Runner previews use their own `agent-…` branch names and do not
receive it). Scopes: Builds = build-time, Functions = runtime.

| Variable | Value source | Scopes |
| --- | --- | --- |
| `SUPABASE_URL` | Sandbox project URL | Builds, Functions |
| `SUPABASE_PUBLISHABLE_KEY` | Sandbox publishable key (`sb_publishable_…`) | Builds |
| `SUPABASE_SERVICE_ROLE_KEY` | Sandbox secret / service-role key (mark as secret) | Functions |

Leave unset (or not `true`) for the Sandbox branch: `AI_CHAT_ENABLED`, `PHOTO_STUDIO_ENABLED`,
`PI_MAINNET_ENABLED`, `PI_VIDEO_STUDIO_ENABLED`, `PADDLE_BILLING_ENABLED`, `TRANSLATION_ADAPTER_ENABLED`.
Recommended later (production change, needs owner approval): limit the production values of
`SUPABASE_SERVICE_ROLE_KEY`, `FAL_KEY`, `PI_MAINNET_API_KEY`, `PI_API_KEY` and `GEMINI_API_KEY` to the
Production context.

**Before merging to `main`:** the `main` code runs AI chat and AI Photo Studio without a switch, so this
branch turns both off in Production unless the owner sets the switches there first:
- `AI_CHAT_ENABLED=true` keeps the AI assistant (`ai.html`) and the Social Media Studio generator on.
- `PHOTO_STUDIO_ENABLED=true` keeps AI Photo Studio on. Leave it unset only if turning it off is intended.

### Agent Runner / dev server context

Agent Runner sessions use the `dev-server` value of each variable, not the `branch-deploy` one, even on
the Sandbox branch. On 2026-12-22 the `dev-server` `SUPABASE_URL` was the production project (checked with
the server guard, which reports only a reason code). Owner change, in Netlify environment variables:
1. `SUPABASE_URL`: set the `dev-server` value to the Sandbox project URL.
2. `SUPABASE_SERVICE_ROLE_KEY`: set the `dev-server` value to the Sandbox key, or remove that value.
3. Leave the Production values unchanged.

### Sandbox Supabase Auth URL configuration

Sign-up does not pass a redirect URL, so confirmation emails use the Sandbox project's **Site URL**.
- Site URL: the Sandbox deploy address you will test on, for example
  `https://sandbox-global-learning-ai--global-learning-ai.netlify.app` (branch deploy; requires the
  branch to be enabled for branch deploys) or the draft pull request's
  `https://deploy-preview-<number>--global-learning-ai.netlify.app`.
- Redirect URLs: `https://sandbox-global-learning-ai--global-learning-ai.netlify.app/**` and
  `https://deploy-preview-*--global-learning-ai.netlify.app/**`. Never add production URLs to the
  Sandbox project, and never add Sandbox URLs to the production project.

### Fresh Sandbox database: exact order (apply only after approval, Sandbox project only)

1. `supabase/migrations/202612120001_pi_premium_subscriptions.sql`
2. `supabase/migrations/202612120002_pi_premium_idempotency.sql`
3. `supabase/migrations/202612150001_photo_studio_free_limits.sql`
4. `supabase/migrations/202612160001_photo_studio_utc_usage_day.sql`
5. `supabase/migrations/202612160002_ai_video_jobs.sql`
6. `supabase/migrations/202612160003_ai_video_credits.sql`
7. `supabase/migrations/202612170001_ai_video_credit_search_path_hardening.sql`
8. `supabase/migrations/202612170002_ai_video_submission_unknown_state.sql`
9. `supabase/migrations/20261220024457_create_global_subscription_and_photo_credits.sql`
10. `supabase/migrations/20261220024509_fix_photo_credit_table_for_global_auth.sql`
11. `supabase/migrations/20261220024744_require_valid_global_plus_subscription_period.sql`
12. `supabase/migrations/20261220093845_paddle_billing_scaffold.sql`
13. `supabase/migrations/20261221051322_add_gla_billing_events_user_id_index.sql`
14. `supabase/sandbox-bootstrap/0001_student_profiles.sql` (Sandbox only; compare with production first)

**Existing Sandbox database:** files 11 and 12 were renamed on 2026-12-22 to match production's history
(they were `20261220024630_…` and `20261220040000_…`; the SQL is unchanged). `SANDBOX_READINESS.md` records
file 11 as already applied to the Sandbox under its old name. Before any `supabase db push` there, compare the
Sandbox migration history with these filenames, so an applied migration is not run again under its new version.

Notes from the static review (`test/migrations.test.js`):
- Filename order and numeric version order agree, so `supabase db push` applies 1–13 in this order.
- On a fresh database, step 3 creates the legacy Pi-based `photo_studio_daily_usage`, so step 9's
  `create table if not exists` for that name is skipped; step 10 moves Photo Studio credits to
  `gla_photo_studio_daily_usage`, which is what the final function (step 11) uses. This is expected.
- Steps 1–3 rely on Supabase's default table privileges for `service_role`; the others grant explicitly.
- Production also has three privilege migrations with no file here (`20261217114414`,
  `20261217114444`, `20261217163658`; see `README.md`). The Sandbox will not have them, so its
  privileges can differ from production until those are exported and reviewed.
- `public.student_profiles` (used by the browser sign-up and dashboard) has no migration file; step 14
  is derived from the code, not from the production definition.
