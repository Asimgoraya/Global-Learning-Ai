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
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (only for server code that uses the client) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used by Premium entitlement and private usage functions |
| `FAL_KEY` | fal.ai image/video provider, server-side only |
| `PHOTO_STUDIO_ENABLED` | Keep `false` until image operations, provider billing, and limits are tested |
| `PI_VIDEO_STUDIO_ENABLED` | Keep unset or `false` until video billing, credit reconciliation, and end-to-end tests are complete |

Do not put `PI_MAINNET_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `FAL_KEY` in HTML, browser JavaScript, GitHub, or public files.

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

## Important deployment notes

- Netlify deploys the repository root as the static publish directory and uses `netlify/functions` for serverless endpoints.
- File names and links are case-sensitive on Netlify. Education course links have been aligned with the actual lesson file names.
- `node_modules`, `.netlify`, local database files, and backup ZIPs are not required in a deployment source archive.
- `validation-key.txt` is intentionally not part of the cleaned source archive. Keep any required Pi validation material in a secure owner-controlled location and follow the Pi Developer Portal's instructions.

## Verification limits

Automated checks can validate syntax, local links, and selected backend validation behavior. They cannot confirm live provider credentials, Pi Mainnet approval, Supabase database state, fal.ai billing, or a successful live payment. Those require owner-side configuration and live tests.
