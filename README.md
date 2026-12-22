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
| `AI_CHAT_ENABLED` | Hard switch for chat / AI Gateway / Gemini calls. Off unless exactly `true` |
| `PHOTO_STUDIO_ENABLED` | Hard switch for AI Photo Studio (FAL). Off unless exactly `true`. Keep off until image operations, provider billing, and limits are tested |
| `PI_MAINNET_ENABLED` | Hard switch for real Pi Mainnet approve/complete/cancel. Off unless exactly `true` |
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

The repository currently contains these migrations, in filename order:

1. `202612120001_pi_premium_subscriptions.sql` — Pi Premium payment and subscription tables plus the initial grant function.
2. `202612120002_pi_premium_idempotency.sql` — strict duplicate-payment validation for the Premium grant function.
3. `202612150001_photo_studio_free_limits.sql` — daily free Photo Studio usage.
4. `202612160001_photo_studio_utc_usage_day.sql` — normalize Photo Studio usage days to UTC.
5. `202612160002_ai_video_jobs.sql` — private AI Video job ledger.
6. `202612160003_ai_video_credits.sql` — atomic daily credit usage and reservations.
7. `202612170001_ai_video_credit_search_path_hardening.sql` — harden privileged AI Video credit functions.
8. `202612170002_ai_video_submission_unknown_state.sql` — allow jobs whose provider or reservation outcome is uncertain to be reconciled safely.
9. `20261220024457_create_global_subscription_and_photo_credits.sql`, `20261220024509_fix_photo_credit_table_for_global_auth.sql`, `20261220024744_require_valid_global_plus_subscription_period.sql` — Global Plus subscriptions and Photo Studio daily credits.
10. `20261220093845_paddle_billing_scaffold.sql` — additive Paddle Billing columns, checkout bindings, webhook event log and the idempotent `gla_apply_paddle_event` function. Applied to the live project on 2026-12-20 (same live history version).
11. `20261221051322_add_gla_billing_events_user_id_index.sql` — additive index for looking up billing events by user. Its header records it as production migration `20261221051322`.

### Known repository / live migration-history differences

The repository files and the live `supabase_migrations.schema_migrations` history do not line up one-to-one. The live history was last read on 2026-12-20; the two filenames that differed then were aligned with it on `main` (#39, #40) and here. The remaining differences are known and expected; do not "fix" them by renaming files, editing applied files, re-applying SQL or inserting history rows.

| Live history | Repository file | Note |
| --- | --- | --- |
| `20261217114414` `secure_app_table_access_and_function_privileges` | — | Live only (privileges). There is no file for it in this repository. |
| `20261217114444` `restrict_public_app_table_privileges` | — | Live only (privileges). |
| `20261217163658` `reconcile_application_access_privileges` | — | Live only (privileges). |
| `20261220024457` `create_global_subscription_and_photo_credits` | `20261220024457_create_global_subscription_and_photo_credits.sql` | Same version. |
| `20261220024509` `fix_photo_credit_table_for_global_auth` | `20261220024509_fix_photo_credit_table_for_global_auth.sql` | Same version. |
| `20261220024744` `require_valid_global_plus_subscription_period` | `20261220024744_require_valid_global_plus_subscription_period.sql` | Same version (file was `20261220024630_…` before it was aligned). |
| `20261220093845` `paddle_billing_scaffold` | `20261220093845_paddle_billing_scaffold.sql` | Same version (file was `20261220040000_…` before it was aligned). Applied 2026-12-20. |
| `20261221051322` (from the file header, not re-read from the live history) | `20261221051322_add_gla_billing_events_user_id_index.sql` | Same version. |
| — | `202612120001_…` to `202612170002_…` (the eight Pi Premium, Photo Studio usage and AI Video files, items 1–8 above) | Repository only. They are **not** in the live migration history. This README does not claim they were applied, and it does not say whether some of their objects exist live under other history entries. Pi Payments and Pi/AI Video are paused, so leave these files and any related live objects alone until that work resumes and gets its own reviewed reconciliation. |

When the live privilege migrations or the Pi/AI Video files are reconciled in future, first compare the exact objects and grants, then record the result here.

**Important:** Do not blindly replay these migrations against an existing database. First compare the live schema, function definitions, grants, and `supabase_migrations.schema_migrations` history with every file. Some schema changes may already exist even when their migration-history entry is missing. Reconcile history only after proving each migration's exact effects are already present; never insert guessed history rows or rerun non-idempotent SQL just to make the counts match. Back up the database before any approved schema or history repair.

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
