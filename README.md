# Global Learning AI

AI-assisted learning and creative tools with a static HTML frontend, Netlify Functions, Gemini API, optional fal.ai image processing, Pi Network payment verification, and Supabase Premium entitlements.

## Requirements

- Node.js 22 (see `.nvmrc`)
- npm
- Netlify account for hosted functions
- Supabase project for Premium subscription records
- Pi Developer Portal Mainnet app credentials before real payments can be enabled

## Local setup

1. Copy `.env.example` to `.env`.
2. Add the values from your own provider dashboards. Never commit or share `.env`.
3. Install dependencies with `npm ci`.
4. Run checks with `npm run check` and tests with `npm test`.
5. Run the local Express server with `npm start` (the home pages and AI chat use the local Express route on `localhost`).

For local Netlify Functions—including AI Photo Studio, AI Video Studio, and Pi payment endpoints—install the Netlify CLI and run `netlify dev` after configuring the environment variables in your local environment.

## Netlify environment variables

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini AI chat, server-side only |
| `PI_MAINNET_API_KEY` | Pi Mainnet server API key, server-side only |
| `SUPABASE_URL` | Supabase project URL (server functions, and the browser sign-in via the generated `gla-public-config.js`) |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key for the browser sign-in. Set it per deploy context/branch. Outside production the production project is never used in the browser; production falls back to the existing project when unset |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used by Premium entitlement and private usage functions |
| `FAL_KEY` | fal.ai image/video provider, server-side only |
| `AI_CHAT_ENABLED` | Hard switch for chat / AI Gateway / Gemini calls. Off unless exactly `true`; stays on when unset in production |
| `PHOTO_STUDIO_ENABLED` | Hard switch for AI Photo Studio (FAL). Off unless exactly `true`; stays on when unset in production. Set `false` there to turn it off |
| `PI_MAINNET_ENABLED` | Hard switch for real Pi Mainnet approve/complete/cancel. Off unless exactly `true`, in every deploy context including production |
| `PI_VIDEO_STUDIO_ENABLED` | Keep unset or `false` until video billing, credit reconciliation, and end-to-end tests are complete |
| `PADDLE_BILLING_ENABLED` | Keep unset until Paddle setup and sandbox tests are complete (see `PADDLE_BILLING_SETUP.md`) |
| `PADDLE_ENV` | `sandbox` or `production`; keys from the other environment are rejected |
| `PADDLE_API_KEY` | Paddle API key, server-side only (secret) |
| `PADDLE_WEBHOOK_SECRET` | Paddle notification destination secret, server-side only (secret) |
| `PADDLE_CLIENT_TOKEN` | Paddle.js client-side token (public-safe, served by `paddle-config`) |
| `PADDLE_GLOBAL_PLUS_MONTHLY_PRICE_ID` | Paddle price id `pri_…` for the monthly Global Plus option (public-safe) |
| `PADDLE_GLOBAL_PLUS_YEARLY_PRICE_ID` | Paddle price id `pri_…` for the yearly Global Plus option (public-safe) |
| `PADDLE_GLOBAL_PLUS_PRICE_ID` | Original single Global Plus price (public-safe). Used alone it is the only option; next to the monthly/yearly ids it is kept only so existing subscribers on it keep syncing |

The deployed site is built by `node scripts/build-public.js` into `dist/` from a strict allowlist of public pages and assets; tests, scripts, migrations, docs, backups and `validation-key.txt` are not published. Add any new public page or asset to the allowlist in that script.

Run `npm run paddle:status` where these variables are loaded to see which Paddle settings are present and valid; it prints no values.

Server functions read `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` only through `netlify/functions/_shared/server-supabase.js`, which refuses the production Supabase project unless the build ran in the `production` deploy context. See `DEPLOYMENT_CHECKLIST.md` for the Sandbox setup and the fresh-database migration order.

Do not put `PI_MAINNET_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `FAL_KEY`, `PADDLE_API_KEY`, or `PADDLE_WEBHOOK_SECRET` in HTML, browser JavaScript, GitHub, or public files.

## Supabase migrations

The 22 located SQL migration files in `supabase/migrations/` use the version prefixes recorded by the Sandbox history through `20261228055804`. The live Sandbox history now has 25 entries: these 22 numbered source files, two Sandbox-only entries, and a further numbered entry `20261230140334` (`ai_video_account_auth_status`) whose matching SQL source file has not yet been located in the Sandbox branch. Recover that exact applied SQL before any future migration push; do not invent or replay it. No migration was replayed and no history rows were manually inserted during the 2027-01-01 audit.

The current canonical sequence is:

1. `20261221163022_create_global_subscription_and_photo_credits.sql`
2. `20261221163030_fix_photo_credit_table_for_global_auth.sql`
3. `20261221163036_require_valid_global_plus_subscription_period.sql`
4. `20261223115628_paddle_billing_scaffold.sql`
5. `20261223144201_secure_ai_chat_auth_and_rate_limit.sql`
6. `20261223150053_add_gla_billing_events_user_id_index.sql`
7. `20261223155030_pi_premium_subscriptions.sql`
8. `20261223155034_pi_premium_idempotency.sql`
9. `20261223155037_photo_studio_free_limits.sql`
10. `20261223155041_photo_studio_utc_usage_day.sql`
11. `20261223155044_ai_video_jobs.sql`
12. `20261223155049_ai_video_credits.sql`
13. `20261223155052_ai_video_credit_search_path_hardening.sql`
14. `20261223155056_ai_video_submission_unknown_state.sql`
15. `20261223155254_fix_pi_photo_studio_usage_table_collision.sql`
16. `20261224113011_photo_studio_refund_rejected_provider_requests.sql`
17. `20261224114123_align_photo_studio_refund_with_credit_usage.sql`
18. `20261227165908_restore_sandbox_auth_profile_and_rls_event_triggers.sql`
19. `20261228011059_create_gla_quiz_leaderboard.sql`
20. `20261228033342_create_student_lesson_progress.sql`
21. `20261228045140_add_modern_ai_course_lessons.sql`
22. `20261228055804_add_modern_ai_quizzes.sql`

The Sandbox history also contains two non-numbered entries: `sandbox_student_profiles_bootstrap` and `sandbox_explicitly_deny_direct_client_access_to_billing_usage_tables`. The later history entry `20261230140334` (`ai_video_account_auth_status`) is recorded in the live database but its exact source file is not currently located in this branch; this is an open source-reconciliation blocker. The student profile bootstrap SQL is kept under `supabase/sandbox-bootstrap/`, outside the numbered migration directory, so it cannot be pushed to Production by `supabase db push`.

The version/name mapping is documented in [docs/SANDBOX_MIGRATION_STATUS.md](docs/SANDBOX_MIGRATION_STATUS.md). The repository's migration tests check filename ordering, dependencies, RLS, privileged function hardening, and Netlify database object references.

**Safety:** Do not blindly replay migrations against an existing database. Before any future push, compare the live schema, function definitions, grants, and migration history. Never insert guessed history rows or edit SQL that has already been applied. Production remains separate and was not changed by this reconciliation.
 
## Pi Mainnet payment setup

The payment UI intentionally remains disabled in `index.html`. The backend validates the Pi user, payment owner, direction, Mainnet network, product identifier, exact amount, transaction verification, and duplicate payment handling. The Premium migrations must be verified against the intended Supabase project before Premium activation can work.

Do not enable the payment button until all of the following have been completed by the project owner:

1. Confirm the Pi Developer Portal app is configured for the intended Mainnet app and domain.
2. Add the server-side `PI_MAINNET_API_KEY` in Netlify environment settings.
3. Verify the applicable Supabase migrations and migration history against the live database; do not blindly replay migrations.
4. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Netlify (service-role key only on the server).
5. Complete Pi's required verification and an end-to-end payment test with an authorized test process.
6. Confirm payment completion and Premium entitlement persistence before enabling the UI.

The source archive does not contain `.env`; create it from `.env.example` for local work. Never upload secrets in a ZIP or commit them to source control.

## Features in this source tree

- Home page and education course index
- Computer Basics, Artificial Intelligence, English, and Digital Skills lessons
- Gemini-powered AI assistant
- AI photo generation and photo-edit operations through fal.ai (requires configuration)
- AI Video Studio backend with daily credit reservation (release gate remains off until full reconciliation and provider tests)
- Pi Mainnet payment backend and Supabase Premium subscription migrations (payment UI currently disabled)
- Global Plus subscriptions through Paddle Billing on the student dashboard (switched off until the owner completes `PADDLE_BILLING_SETUP.md`)
- Optional quiz leaderboard with nickname-only public ranking and server-verified scores
- Student-owned lesson completion tracking with four course progress summaries on the dashboard

## Important deployment notes

- Netlify deploys the repository root as the static publish directory and uses `netlify/functions` for serverless endpoints.
- File names and links are case-sensitive on Netlify. Education course links have been aligned with the actual lesson file names.
- `node_modules`, `.netlify`, local database files, and backup ZIPs are not required in a deployment source archive.
- `validation-key.txt` is intentionally not part of the cleaned source archive. Keep any required Pi validation material in a secure owner-controlled location and follow the Pi Developer Portal's instructions.

## Verification limits

Automated checks can validate syntax, local links, and selected backend validation behavior. They cannot confirm live provider credentials, Pi Mainnet approval, Supabase database state, fal.ai billing, or a successful live payment. Those require owner-side configuration and live tests.

## One student account across the platform

All student features use one Supabase Auth client (`auth-client.js`, exposed as `window.glaSupabase` and `window.glaAuth`) and the session supabase-js stores in the browser. Do not create another Supabase client in a page. Protected pages send signed-out students to `login.html?next=<page>.html`, and after signing in they return to that page (only same-site `.html` pages are accepted). Server functions identify the student only by checking the `Authorization: Bearer <access token>` header against Supabase Auth (`/auth/v1/user`) and never use a user ID sent by the browser. Pi Payments, Pi login and the Pi Video Studio keep their own Pi identity and are separate from this account.

## Interface languages

Photo Studio, sign-in, registration and the student dashboard (including Global Plus) can be shown in 35 languages, including right-to-left Urdu, Arabic, Persian, Hebrew and Punjabi (Shahmukhi). A language selector sits at the top of each of these pages. The browser's language is suggested but never forced. The choice is kept across pages and reloads, and for signed-in students it is saved on the same account as `preferred_language` (metadata only). All non-English catalogs are AI drafts that still need a fluent-speaker review, and the site says so on screen. Missing strings fall back to English. See `I18N.md` for adding languages, reviewing catalogs and the optional server-side translation adapter, which is off by default.
