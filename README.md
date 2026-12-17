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

For local Netlify Functions—including AI Photo Studio and Pi payment endpoints—install the Netlify CLI and run `netlify dev` after configuring the environment variables in your local environment.

## Netlify environment variables

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini AI chat, server-side only |
| `PI_MAINNET_API_KEY` | Pi Mainnet server API key, server-side only |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (only for server code that uses the client) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used by Premium entitlement functions |
| `FAL_KEY` | fal.ai image generation/editing, server-side only |
| `PHOTO_STUDIO_ENABLED` | Set to `true` only after image operations, provider billing, and limits have been tested |

Do not put `PI_MAINNET_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `FAL_KEY` in HTML, browser JavaScript, GitHub, or public files.

## Pi Mainnet payment setup

The payment UI intentionally remains disabled in `index.html`. The backend validates the Pi user, payment owner, direction, Mainnet network, product identifier, exact amount, transaction verification, and duplicate payment handling. The SQL migrations under `supabase/migrations/` must be applied to the intended Supabase project before Premium activation can work.

Do not enable the payment button until all of the following have been completed by the project owner:

1. Confirm the Pi Developer Portal app is configured for the intended Mainnet app and domain.
2. Add the server-side `PI_MAINNET_API_KEY` in Netlify environment settings.
3. Apply both SQL migrations to the correct Supabase project.
4. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Netlify (service-role key only on the server).
5. Complete Pi's required verification and an end-to-end payment test with an authorized test process.
6. Confirm payment completion and Premium entitlement persistence before enabling the UI.

The source archive does not contain `.env`; create it from `.env.example` for local work. Never upload secrets in a ZIP or commit them to source control.

## Features in this source tree

- Home page and education course index
- Computer Basics, Artificial Intelligence, English, and Digital Skills lessons
- Gemini-powered AI assistant
- AI photo generation and photo-edit operations through fal.ai (requires configuration)
- Pi Mainnet payment backend and Supabase Premium subscription migrations (payment UI currently disabled)

## Important deployment notes

- Netlify deploys the repository root as the static publish directory and uses `netlify/functions` for serverless endpoints.
- File names and links are case-sensitive on Netlify. Education course links have been aligned with the actual lesson file names.
- `node_modules`, `.netlify`, local database files, and backup ZIPs are not required in a deployment source archive.
- `validation-key.txt` is intentionally not part of the cleaned source archive. Keep any required Pi validation material in a secure owner-controlled location and follow the Pi Developer Portal's instructions.

## Verification limits

Automated checks can validate syntax, local links, and selected backend validation behavior. They cannot confirm live provider credentials, Pi Mainnet approval, Supabase database state, fal.ai billing, or a successful live payment. Those require owner-side configuration and live tests.
