# Deployment checklist — Global Learning AI

## Before deploying

- [ ] Keep the original `.env` on your own computer; it is not included in the clean ZIP.
- [ ] Configure the required environment variables in Netlify site settings; never expose server secrets in browser code.
- [ ] Confirm the Netlify site points to the intended GitHub repository and deploy branch.
- [ ] Compare every file in `supabase/migrations/` (listed in `README.md`) with the live schema, functions, grants, and `supabase_migrations.schema_migrations` history.
- [ ] Do not blindly replay migrations or manually insert history records to make the history count match. Back up first and reconcile only after verifying exact migration effects.
- [ ] Confirm Netlify Functions are deployed and return expected safe errors when secrets are absent.
- [ ] Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for the deploy context or branch; previews never use the production Supabase project in the browser.
- [ ] Set `AI_CHAT_ENABLED=true` only in contexts where chat/AI Gateway cost is approved (production keeps chat on when it is unset).
- [ ] Set `PI_MAINNET_ENABLED=true` only in production, and only once real Pi payments are approved. While it is unset, the Pi approve/complete/cancel endpoints answer 503, so decide on it before promoting this branch to `main`.
- [ ] Test Gemini chat with a valid server-side key.
- [ ] Test all education links on the deployed site (Linux/Netlify paths are case-sensitive).
- [ ] Sign in with a Sandbox student account, mark a lesson complete, refresh the lesson, and confirm the same progress appears on the dashboard; then test undo completion.
- [ ] Photo Studio stays on in production when `PHOTO_STUDIO_ENABLED` is unset; keep it off elsewhere until fal.ai configuration, billing limits, and live edit operations are verified.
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
Production context. Chat and Photo Studio need no new Production variable: they stay on there when
their switch is unset. The Pi payment endpoints do not (see `PI_MAINNET_ENABLED` above).

### Sandbox Supabase Auth URL configuration

Sign-up does not pass a redirect URL, so confirmation emails use the Sandbox project's **Site URL**.
- Site URL: the Sandbox deploy address you will test on, for example
  `https://sandbox-global-learning-ai--global-learning-ai.netlify.app` (branch deploy; requires the
  branch to be enabled for branch deploys) or the draft pull request's
  `https://deploy-preview-<number>--global-learning-ai.netlify.app`.
- Redirect URLs: `https://sandbox-global-learning-ai--global-learning-ai.netlify.app/**` and
  `https://deploy-preview-*--global-learning-ai.netlify.app/**`. Never add production URLs to the
  Sandbox project, and never add Sandbox URLs to the production project.

### Sandbox migration history and canonical filenames

The live Sandbox migration history has 22 entries: 20 numbered repository migrations plus the Sandbox-only student profile bootstrap and the separate client-access restriction migration. All 17 repository SQL filenames are aligned to the exact versions recorded in the Sandbox history. The two Photo Studio refund migrations were reconciled by filename only on 2026-12-25; SQL bodies were preserved, no database migration was replayed, and no history row was inserted.

Before any future `supabase db push`, verify that every file's numeric prefix matches its live history version and that the SQL content has not changed. The Sandbox-only bootstrap remains outside `supabase/migrations/` and must be applied only to a fresh Sandbox database after the numbered migrations. Never apply it to Production.

See [docs/SANDBOX_MIGRATION_STATUS.md](docs/SANDBOX_MIGRATION_STATUS.md) for the live 22-entry version/name mapping and outstanding schema checks. Do not run `supabase db push` until CI passes and the final read-only schema comparison is complete.
