# Agent handover: Global Learning AI

State recorded on **2026-12-22, about 18:20 UTC**. Written so that ChatGPT, or any other person or agent, can continue
without Netlify Agent Runner. Live state changes: re-check it before relying on it.

Evidence labels:

- **Verified**: read or run directly while writing this file (Agent Runner task `6b2abe1857bf4f32ea4545bc`).
- **Historical**: reported by an earlier task, usually `6b2ab9f4b5d0f38643879027`, and not repeated.
- **Simulated**: run offline or with fake service responses.
- **Unknown**: not checked. Do not assume it works.

This file contains no secret or key values. Keep it that way (see [secret scanning](#secret-scanning-trap)).

## 1. Start here

1. **Production runs `main` at `f0c1a5e`.** No one should promote the sandbox yet.
2. **Never promote sandbox commit `6ab8f39` to `main`.** It would switch off chat, Photo Studio and the Pi payment
   endpoints in production, because its switches default to off and production has none set.
3. **A fix for that exists, but it is not on GitHub and is not part of this file's change.** It is stored in Netlify
   under task `6b2ab9f4b5d0f38643879027`. Section 4 says how to recover or rebuild it.
4. **One setting is broken:** the **branch-deploy** value of `SUPABASE_SERVICE_ROLE_KEY`. Supabase still rejects it with
   `bad_checksum` (verified at 18:17 UTC). Only the owner should replace it (section 8).
5. **The six 503s and two 401s are expected.** Do not "fix" them by enabling switches or weakening sign-in (section 9).

### Safety boundary

Without the owner's explicit approval, do not:

- merge to `main`, publish, roll back or deploy to production;
- change production settings, environment variables, secrets, database, payment or Pi configuration;
- run database migrations on either Supabase project, or edit migration history;
- make real payments or perform any Pi Mainnet operation;
- set `PI_MAINNET_ENABLED=true` anywhere outside production;
- print, paste, commit or send any secret value.

Security design to preserve:

- The browser receives only the Supabase publishable key. The build fails if a secret key is configured in its place.
- Server functions refuse the production Supabase project unless the build ran in the production context.
- All money and usage tables are server-only. Paid features and payments sit behind switches.
- Only files listed in `scripts/build-public.js` are published by Netlify.

## 2. Links and identifiers

| Item | Value |
| --- | --- |
| Repository (public) | <https://github.com/Asimgoraya/Global-Learning-Ai> |
| Pull requests | <https://github.com/Asimgoraya/Global-Learning-Ai/pulls> |
| Workflow runs | <https://github.com/Asimgoraya/Global-Learning-Ai/actions> |
| Netlify project dashboard | <https://app.netlify.com/projects/global-learning-ai> |
| Netlify project ID | `fe36a635-679f-4410-b2fe-080aed6c75c5` |
| Netlify team | `asim-iqbal-z9wism4` (Pro) |
| Supabase production | Project `xqlhdlmavnahmlvpyqop`, <https://supabase.com/dashboard/project/xqlhdlmavnahmlvpyqop> |
| Supabase Sandbox | Project `vhlrcepqfpoztcsftead`, <https://supabase.com/dashboard/project/vhlrcepqfpoztcsftead> |

Both Supabase projects are in `ap-southeast-2`, run Postgres 17 and report healthy (verified). The dashboard links need
a login and were not opened.

### Deploys

| Deploy | URL | Deploy ID | Commit | State |
| --- | --- | --- | --- | --- |
| **Production** | <https://global-learning-ai.netlify.app> ([permalink](https://6b28c4fcd4f71ce8beb64c72--global-learning-ai.netlify.app)) | `6b28c4fcd4f71ce8beb64c72` | `f0c1a5e` | Ready, published 2026-12-21. Home page 200 |
| **Sandbox branch deploy** | <https://sandbox-global-learning-ai--global-learning-ai.netlify.app> | `6b2ab95927bed6fec8df9ed8` | `6ab8f39` | Ready. Current GitHub code, **without the fix** |
| **Preview of the fix** | <https://agent-6b2ab9f4b5d0f386438790--global-learning-ai.netlify.app> | `6b2abd4850b8925e17c88eef` | None recorded | Ready. Same address served two earlier versions, `6b2abc003f85cd3020ecb24f` and `6b2abb07f61a761fdf93c8b0` |
| PR #42 preview | <https://deploy-preview-42--global-learning-ai.netlify.app> | `6b2ab920144c97c15eff38fa` | `a440a12` | Stale (merged) |
| Earlier Sandbox branch deploy | None | `6b2aa7241b82979a8dd36719` | `98ec8cc` | Failed build |
| Preview of this file | Created after writing | Unknown | Unknown | See the pull request |

### Agent Runner tasks behind the current state

| Task ID | Purpose | State |
| --- | --- | --- |
| `6b2abe1857bf4f32ea4545bc` | This file | Running when written |
| `6b2ab9f4b5d0f38643879027` | Promotion audit, 503/401 investigation, first handover | Interrupted (credits). No pull request. Holds the fix |
| `6b2ab1ed3335b193b2ab0116`, `6b2aad1e0d11f05be1aa1c20` | Sandbox build repair | Done, no pull request. Results not reviewed here |
| `6b288a70fecf3ab459dde768` | Sandbox isolation | Done, became PR #36 |
| `6b288722ea578560bec45737` | Restore Pi/Video hardening | Done, became PR #35 (open) |

## 3. Branches, commits and pull requests

### Branches that matter

| Branch | Full commit SHA | Meaning |
| --- | --- | --- |
| [`main`](https://github.com/Asimgoraya/Global-Learning-Ai/tree/main) | [`f0c1a5eb9922226f27dd75356e67720c5c54647e`](https://github.com/Asimgoraya/Global-Learning-Ai/commit/f0c1a5eb9922226f27dd75356e67720c5c54647e) | Production |
| [`sandbox/global-learning-ai`](https://github.com/Asimgoraya/Global-Learning-Ai/tree/sandbox/global-learning-ai) | [`6ab8f39967cef2752ed6ab88ad4927f7af0c6bbc`](https://github.com/Asimgoraya/Global-Learning-Ai/commit/6ab8f39967cef2752ed6ab88ad4927f7af0c6bbc) | Sandbox, without the fix |
| `agent-build-allowlist-5737` | `b6b6f1027798ee2b0736067355ba6d20b94df80a` | Head of open PR #35 |
| `release/pi-video-payments-hardening-2026-12-20` | `0a231e365c0b9b72032204e67bd3b6a78c46155c` | Base of PR #35 |

The sandbox branch has **diverged** from `main`: 3 ahead, 5 behind, merge base
`58abeb1315a0a9f0e497a33c4150e6ce5961fceb` ([compare](https://github.com/Asimgoraya/Global-Learning-Ai/compare/main...sandbox/global-learning-ai)).
No branch has GitHub branch protection. All branches are in appendix B.

### Commits not shared by both branches

| SHA | On | Summary |
| --- | --- | --- |
| `2e93667f1f919f77ee3361d0d345cbeedd717ce2` | Sandbox | Run CI on sandbox branches |
| `98ec8cc66660118885c6e472fc29e6ae63b85ee0` | Sandbox | Isolate Sandbox from production (PR #36) |
| `6ab8f39967cef2752ed6ab88ad4927f7af0c6bbc` | Sandbox | Fix test URL fixtures (PR #42) |
| `aa5fa33033a46602ff41987a9bfd3a4b3a607b02` | `main` | Public-file allowlist (PR #37) |
| `a50c6d72e1e622d9bfac0d4ad1315bc05b2c117d` | `main` | Billing-event index (PR #38) |
| `e7a6007f0f194c3b355570cc8a0ee27044ec9d29` | `main` | Align index migration version (PR #39) |
| `99ede54de48f03b78b8c8f9d41455d6b30ddb143` | `main` | Align migration filenames (PR #40) |
| `f0c1a5eb9922226f27dd75356e67720c5c54647e` | `main` | Fix Paddle migration test (PR #41) |

Historical: the first handover named two commits for the fix, `1ff73fd` and `0c0edcd`. They existed only inside Agent
Runner and cannot be found on GitHub. Compare file contents, not those SHAs.

### Pull requests

- [PR #35](https://github.com/Asimgoraya/Global-Learning-Ai/pull/35) is the **only open pull request** (before this one).
  It targets `release/pi-video-payments-hardening-2026-12-20`, **not** the sandbox or `main`. It changes 30 files in one
  commit and merges cleanly into that base. It is 1 ahead of and 5 behind `main`. It has not been reviewed, and no
  GitHub checks ran on it.
- PRs #36 and #42 were merged into the sandbox. PRs #37 to #41 were merged into `main`.
- All 42 pull requests are in appendix A.

This file's own pull request, branch and SHA cannot be written inside the file. Agent Runner cannot commit, push or open
pull requests from inside a session; Netlify does it from the finished task. Before merging, confirm that the base is
**`sandbox/global-learning-ai`** and that `docs/AGENT-HANDOVER.md` is the only changed file.

### Workflows and runs

| Workflow | File | Runs on |
| --- | --- | --- |
| Project Quality Checks | `.github/workflows/project-quality.yml` | Pushes to `main`, `feature/**`, `sandbox/**`; pull requests to `main`, `sandbox/**` |
| Project quality checks | `.github/workflows/quality-check.yml` | Pushes and pull requests to `main` |
| pages-build-deployment | Created by GitHub Pages | Pushes to `main` |

The first two both run `npm ci` and `npm test` on Node 22. The trigger list is the sandbox branch's version.

| Run | Commit | Result |
| --- | --- | --- |
| [51128928757](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/51128928757) | `6ab8f39`, sandbox push | Success |
| [51128725473](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/51128725473) | `a440a12`, PR #42 | Success |
| [51128337615](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/51128337615) | `4fc1395`, PR #42 | Failure, followed by the passing `a440a12` |
| [51111685809](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/51111685809) | `98ec8cc`, sandbox push | Success |
| [51066844947](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/51066844947) | `51f2b6c`, PR #36 | Success |
| [50742005576](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/50742005576), [50742005575](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/50742005575) | `f0c1a5e`, `main` push | Success |
| [50733660084](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/50733660084), [50733660079](https://github.com/Asimgoraya/Global-Learning-Ai/actions/runs/50733660079) | `99ede54`, `main` push | Failure, fixed by `f0c1a5e` |

**GitHub CI has never run on the fix.**

**GitHub Pages is on and serves the repository** at <https://asimgoraya.github.io/Global-Learning-Ai/> (verified). It
bypasses the Netlify allowlist: `index-backup.html`, `index-pi-payment-prepared.html`, `netlify.toml` and
`validation-key.txt` all answered 200 there. The repository is public, so this reveals nothing new, but it is a second
copy of the site without working functions. The owner should decide whether to turn it off.

## 4. The fix that is not on GitHub

Task `6b2ab9f4b5d0f38643879027` changed 22 files on top of `6ab8f39`. Its stored change was downloaded, applied to a
copy of `6ab8f39` and tested while writing this file: it applies cleanly and passes 171 tests (section 10).

| File | Change |
| --- | --- |
| `netlify/functions/_shared/feature-flags.js` | Chat, Photo Studio and Pi stay on when unset, in production only |
| `netlify/functions/_shared/server-supabase.js` | New `isServiceKeyRejected`: detects a bad server key and logs it without the value |
| `netlify/functions/_shared/paddle.js`, `netlify/functions/ai-photo-edit.js` | Answer 503, not 401, when the server key is rejected |
| `netlify/functions/_shared/pi-mainnet.js`, `netlify/functions/chat.mjs` | Comments only |
| `scripts/build-public.js` | Works with `main`'s build test; exports a helper for tests |
| `scripts/build-public.test.js`, `supabase/migrations/20261221051322_add_gla_billing_events_user_id_index.sql` | Added; identical to `main` |
| `supabase/migrations/20261220024630_…` to `20261220024744_…`, and `20261220040000_…` to `20261220093845_…` | Renamed; identical to `main` |
| `test/deploy-context-responses.test.js` | New: responses in each deploy context |
| `test/migrations.test.js`, `test/paddle.test.js`, `test/sandbox-isolation.test.js` | Updated names; switch-rule test |
| `package.json`, `.env.example`, `.gitignore`, `README.md`, `DEPLOYMENT_CHECKLIST.md`, `PADDLE_BILLING_SETUP.md` | Checks and documents updated |
| `docs/AGENT-HANDOVER.md` | First version of this file, **replaced by this one** |

### How to get it

**Option A, preferred:** the owner opens task `6b2ab9f4b5d0f38643879027` in the Netlify project and creates a pull
request from it. Whether Netlify still offers this for an interrupted task is unknown. The pull request must target
`sandbox/global-learning-ai`. Both changes add `docs/AGENT-HANDOVER.md`, so expect a conflict there: **keep this version.**

**Option B, no Agent Runner needed:** rebuild it on a new branch from the sandbox.

1. Copy the four files marked "identical to `main`" from `main`, delete the two old migration names, and update the
   names used in the tests.
2. In `feature-flags.js`, load `readRecordedDeployContext` from `./server-supabase` and use this rule:

   ```js
   const ON_WHEN_UNSET_IN_PRODUCTION = new Set(['photoStudio', 'aiChat', 'piMainnet']);

   function isEnabled(name, env = process.env, deployContext = readRecordedDeployContext()) {
     const variable = FLAGS[name];
     if (!variable) throw new Error('Unknown feature flag: ' + name);
     if (env[variable] === undefined && deployContext === 'production') return ON_WHEN_UNSET_IN_PRODUCTION.has(name);
     return String(env[variable] || '').trim().toLowerCase() === 'true';
   }
   ```

3. Add and export this in `server-supabase.js`. Call it right after each `/auth/v1/user` request in `paddle.js` and
   `ai-photo-edit.js`, and return 503 "Account service is not configured." when it is true:

   ```js
   function isServiceKeyRejected(response) {
     const rejected = response.status === 401 &&
       response.headers?.get('sb-error-code') === 'UNAUTHORIZED_INVALID_API_KEY';
     if (rejected) console.error('Supabase rejected SUPABASE_SERVICE_ROLE_KEY for this deploy context (invalid API key).');
     return rejected;
   }
   ```

4. Add tests for both rules, then run section 10. The total may differ from 171 if the tests are written differently.

### Files that differ between `main` and the sandbox today

Sandbox side (PRs #36 and #42) changed 38 files:

- Added: `SANDBOX_READINESS.md`, `docs/UPCOMING_FEATURES.md`, `gla-public-config.js`, `netlify/functions/_shared/feature-flags.js`, `netlify/functions/_shared/server-supabase.js`, `scripts/build-public.js`, `scripts/public-config.js`, `supabase/sandbox-bootstrap/0001_student_profiles.sql`, `test/migrations.test.js`, `test/sandbox-isolation.test.js`, `test/server-supabase.test.js`
- Modified: `.env.example`, `.github/workflows/project-quality.yml`, `.gitignore`, `DEPLOYMENT_CHECKLIST.md`, `README.md`, `auth-client.js`, `auth.js`, `dashboard.html`, `locales/en.json`, `login.html`, `netlify.toml`, `netlify/functions/_shared/paddle.js`, `netlify/functions/_shared/pi-mainnet.js`, `netlify/functions/ai-photo-edit.js`, `netlify/functions/ai-video-status.js`, `netlify/functions/ai-video-submit.js`, `netlify/functions/approve-payment.js`, `netlify/functions/cancel-payment.js`, `netlify/functions/chat.mjs`, `netlify/functions/complete-payment.js`, `netlify/functions/premium-status.js`, `package.json`, `photo-studio.html`, `register.html`, `server.js`, `test/project.test.js`, `test/shared-session.test.js`

`main` side (PRs #37 to #41) changed `.gitignore`, `netlify.toml`, `scripts/build-public.js`,
`scripts/build-public.test.js`, `test/paddle.test.js` and three migrations: `20261220024744_…`, `20261220093845_…` and
`20261221051322_…`.

PR #35 changes 30 files:

- Added: `netlify/functions/ai-video-config.js`, `scripts/build-public.js`, `test/pi-features.test.js`, `test/release-hardening.test.js`
- Modified: `.env.example`, `.gitignore`, `AI-VIDEO-STUDIO.md`, `Computer-Lesson1.html`, `Computer-Lesson2.html`, `Computer-Lesson3.html`, `DEPLOYMENT_CHECKLIST.md`, `Digital-Lesson1.html`, `Digital-Lesson2.html`, `Digital-Lesson3.html`, `English-Lesson1.html`, `English-Lesson2.html`, `English-Lesson3.html`, `README.md`, `ai.html`, `ai.js`, `index.html`, `netlify.toml`, `netlify/functions/_shared/pi-mainnet.js`, `netlify/functions/approve-payment.js`, `netlify/functions/chat.mjs`, `package.json`, `scripts/check-html.js`, `server.js`, `test/project.test.js`, `video-studio.html`

## 5. Functions and endpoints

Address: `https://<deploy host>/.netlify/functions/<name>`. `/api/chat` also reaches `chat`. There are 15 functions, no
scheduled functions, and no Supabase Edge Functions in either project.

| Function | Method | Purpose | Gate |
| --- | --- | --- | --- |
| `chat` | POST | AI assistant (Gemini) | `AI_CHAT_ENABLED` |
| `ai-photo-edit` | POST | Photo Studio edits through fal.ai; uses daily credits | `PHOTO_STUDIO_ENABLED`, then Supabase sign-in |
| `ai-video-submit` | POST | Reserve credits and submit a video job to fal.ai | `PI_VIDEO_STUDIO_ENABLED`, then Pi sign-in |
| `ai-video-status` | GET | Poll a video job; finalize or release credits | `PI_VIDEO_STUDIO_ENABLED` |
| `approve-payment` | POST | Approve a real Pi payment | `PI_MAINNET_ENABLED` |
| `complete-payment` | POST | Verify and complete a Pi payment; grant Premium | `PI_MAINNET_ENABLED` |
| `cancel-payment` | POST | Cancel a Pi payment | `PI_MAINNET_ENABLED` |
| `premium-status` | GET | Pi Premium status | Pi sign-in |
| `subscription-status` | GET | Global Plus status | Supabase sign-in |
| `paddle-config` | GET | Browser-safe Paddle settings, or "disabled" | `PADDLE_BILLING_ENABLED` and valid setup |
| `paddle-checkout` | POST | Start Global Plus checkout | Same, plus Supabase sign-in |
| `paddle-portal` | POST | Open billing management | Same, plus Supabase sign-in |
| `paddle-cancel` | POST | Schedule cancellation | Same, plus Supabase sign-in |
| `paddle-webhook` | POST | Record signed Paddle events | Paddle setup and signature |
| `translate-ui` | GET | Optional interface translation | `TRANSLATION_ADAPTER_ENABLED` |

Shared code in `netlify/functions/_shared/`: `feature-flags.js` (switches), `server-supabase.js` (server database
access and production isolation), `paddle.js`, `pi-mainnet.js`.

## 6. Build, deploy and promotion

| Setting | Value |
| --- | --- |
| Build command | `node scripts/build-public.js` (from `netlify.toml`) |
| Publish directory | `dist` |
| Functions directory | `netlify/functions`, bundled with esbuild |
| Node | 22 (`netlify.toml`, `.nvmrc`) |
| Production branch | `main`; a push to it deploys production |
| Branch deploys allowed | `main`, `agent-allowlisted-build-e768`, `sandbox/global-learning-ai` |

- The project settings show the functions directory as `netlify/function` (no final "s"). `netlify.toml` overrides it,
  and deploys contain 15 functions, so it does no harm now.
- Only listed files are published. Add new pages or assets to the lists in `scripts/build-public.js`.
- The build records the deploy context for functions in a generated, git-ignored file. Production database access is
  refused unless that context is `production`. Do not commit that file.
- On the sandbox branch today, unset switches are off **everywhere**, production included. With the fix, chat, Photo
  Studio and Pi endpoints stay on in production when unset. `main` has no such switches for those three.

### Secret scanning trap

`SUPABASE_URL` is stored as a secret, and Netlify scans the repository for secret values. **Writing a full Supabase API
address into any file can fail the build.** Use the project reference only. PR #42 was made for this reason.

### Safe promotion workflow

1. Merge this file, then get the fix (section 4) into `sandbox/global-learning-ai` through its own pull request.
2. Fix the branch-deploy key (section 8) and complete the Sandbox checks (section 11).
3. Create a new branch from the **latest `main`** and bring in the fixed sandbox content.
4. Resolve conflicts deliberately. `scripts/build-public.js` was added separately on both branches, so expect a conflict;
   `.gitignore` and `netlify.toml` may conflict too. Keep the fixed sandbox version of all three if `main` is still
   `f0c1a5e`; otherwise review the newer `main` changes first.
5. Confirm the three migrations and `scripts/build-public.test.js` named in section 4 still match `main`.
6. Run every command in section 10. Open a pull request to `main` and wait for CI and its preview.
7. **Stop for the owner's explicit approval.** Merging to `main` publishes to production.
8. After an approved release, check production read-only. Keep deploy `6b28c4fcd4f71ce8beb64c72` as the rollback target.

A preview cannot prove production behaviour: it uses the Sandbox database and keeps paid features off.

## 7. Supabase

State read on 2026-12-22 with SELECT queries and listing tools only.

### Migration history

| Production history | File on `main` |
| --- | --- |
| `20261217114414` secure_app_table_access_and_function_privileges | **None** |
| `20261217114444` restrict_public_app_table_privileges | **None** |
| `20261217163658` reconcile_application_access_privileges | **None** |
| `20261220024457` create_global_subscription_and_photo_credits | Same version |
| `20261220024509` fix_photo_credit_table_for_global_auth | Same version |
| `20261220024744` require_valid_global_plus_subscription_period | Same version |
| `20261220093845` paddle_billing_scaffold | Same version |
| `20261221051322` add_gla_billing_events_user_id_index | Same version |

The sandbox branch still has the last three under older names or not at all: `20261220024630`, `20261220040000`, and no
index migration. The fix corrects this.

| Sandbox history | Relation to the repository |
| --- | --- |
| `20261221161420` sandbox_student_profiles_bootstrap | Compare with `supabase/sandbox-bootstrap/0001_student_profiles.sql` |
| `20261221163022` 20261220024457_create_global_subscription_and_photo_credits | Same subject, different version |
| `20261221163030` 20261220024509_fix_photo_credit_table_for_global_auth | Same subject, different version |
| `20261221163036` 20261220024630_require_valid_global_plus_subscription_period | Same version on the sandbox branch; `main` calls it `20261220024744` |
| `20261221163222` sandbox_explicitly_deny_direct_client_access_to_billing_usage_tables | **No file** |

The eight older files (`202612120001` to `202612170002`, for Pi, Photo Studio usage and AI Video) are in neither
history. Production does contain objects of those kinds, but their definitions were not compared with the files.

### Tables and row level security

RLS is enabled on every `public` table in both projects. `anon` has no table access in either.

| Tables | Production | Sandbox |
| --- | --- | --- |
| `student_profiles` | Signed-in users can read, create and update their own row | Same policies |
| `gla_subscriptions`, `gla_photo_studio_daily_usage`, `photo_studio_daily_usage` | Server only; no policies | Server only; explicit deny policies |
| `gla_billing_events`, `gla_paddle_checkout_sessions` | Server only | **Missing** |
| `ai_video_jobs`, `ai_video_credit_daily_usage`, `ai_video_credit_global_usage`, `ai_video_credit_reservations` | Server only | **Missing** |
| `pi_payments`, `pi_premium_payments`, `pi_premium_subscriptions` | Server only | **Missing** |

Neither `anon` nor signed-in users can run any `public` function. The production security advisor lists 12 INFO notices
("RLS enabled, no policy") for the server-only tables, which is a closed state. The Sandbox lists none.

### Known drift

1. **The Sandbox has no sign-up trigger.** Production has `on_auth_user_created` on `auth.users` and the function
   `handle_new_student()`. The Sandbox has neither, and neither is in the repository. In production
   the function creates a `student_profiles` row (ID and full name) for each new user. Sign-up may therefore behave
   differently in the Sandbox; the effect was not tested.
2. **Two shared tables have different columns.** `gla_subscriptions` has 21 columns in production and 12 in the Sandbox,
   which lacks the Paddle columns. `photo_studio_daily_usage` is keyed by `pi_uid` in production and `user_id` in the
   Sandbox. `student_profiles` and `gla_photo_studio_daily_usage` have matching columns.
3. The Sandbox lacks the Paddle, Pi and AI Video objects, so those paths cannot be tested end to end there.
4. In production, `pi_payments`, `student_profiles`, `handle_new_student()` and `rls_auto_enable()` have no production
   migration file here.
5. **Do not run `supabase db push` on either project** until the histories are reconciled. It could replay changes that
   already exist.

`consume_photo_studio_credit(uuid)` is laid out differently in the two projects, but its logic is the same: 2 edits a day
on the free plan and 20 on Global Plus.

## 8. Environment variables

Names only. Contexts were read from Netlify; values were not displayed.

| Variable | Set in | Scopes | Used by |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Production; deploy previews; branch deploys | Builds, functions, runtime | Build script; every function that uses Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Production; deploy previews; branch deploys (**bad value**) | Builds, functions, runtime | `ai-photo-edit`, `ai-video-*`, `complete-payment`, `premium-status`, `subscription-status`, `paddle-*` except `paddle-config` |
| `SUPABASE_PUBLISHABLE_KEY` | Deploy previews; branch deploys. Unset in production, where the build uses its built-in public key | Builds, functions, runtime | Build script |
| `GEMINI_API_KEY` | All contexts, including local development | Builds, functions, runtime | `chat` |
| `FAL_KEY` | Production; deploy previews; branch deploys | Builds, functions, runtime | `ai-photo-edit`, `ai-video-*` |
| `PI_MAINNET_API_KEY` | Production; deploy previews; branch deploys | Builds, functions, runtime | `approve-payment`, `complete-payment`, `cancel-payment` |
| `PI_API_KEY` | Production; deploy previews; branch deploys | Builds, functions, runtime | **Not read by any code** |
| `PI_EXPECTED_AMOUNT` | All contexts, including local development | Builds, functions, post-processing, runtime | **Not read**; the amount is fixed in `pi-mainnet.js` |
| `PADDLE_GLOBAL_PLUS_MONTHLY_PRICE_ID`, `PADDLE_GLOBAL_PLUS_YEARLY_PRICE_ID` | Deploy previews only | Functions, runtime | `paddle-*` |

The branch deploy and the preview use the Sandbox project (verified live). Production server functions use the production
project (historical; the browser code on `main` names that project, verified).

Read by code but **not set anywhere**: `AI_CHAT_ENABLED`, `PHOTO_STUDIO_ENABLED`, `PI_MAINNET_ENABLED`,
`PI_VIDEO_STUDIO_ENABLED`, `PADDLE_BILLING_ENABLED`, `PADDLE_ENV`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`,
`PADDLE_CLIENT_TOKEN`, `PADDLE_GLOBAL_PLUS_PRICE_ID`, `TRANSLATION_ADAPTER_ENABLED`, `TRANSLATION_PROVIDER`,
`TRANSLATION_API_KEY`, `TRANSLATION_ADAPTER_LANGUAGES`. Unset is the intended state for now.

`CONTEXT` and `GOOGLE_GEMINI_BASE_URL` come from Netlify. `PORT` is for local use. `GLA_PUBLIC_OUT_DIR` and
`GLA_FUNCTION_CONTEXT_FILE` are optional build overrides.

### The broken branch-deploy key

- **Which:** `SUPABASE_SERVICE_ROLE_KEY`, **branch-deploy** context only.
- **Evidence (verified):** at 18:17 UTC one request with a fake session went to each test deploy. The Sandbox Supabase
  log shows 401 with `bad_checksum` for the branch deploy, and a normal 403 (bad session, key accepted) for the preview.
  The same error appears four times between 18:03 and 18:09 UTC. It points to a mistyped or cut-off value.
- **Effect:** sign-in checks on the Sandbox branch deploy fail for everyone. Production and previews are not affected.

**How the owner corrects it, without sharing the value:**

1. Open the Sandbox Supabase project, `vhlrcepqfpoztcsftead`. Check the reference carefully. In its API key settings,
   copy the server secret key. Do not rotate or delete any key.
2. Open the Netlify project dashboard, open **Manage** and search for **"environment variables"**.
3. Edit `SUPABASE_SERVICE_ROLE_KEY`. Replace **only the "Branch deploys" value**. Leave Production and Deploy Previews
   untouched, and keep it marked as secret.
4. Paste it directly, without quotes or spaces. Never paste it into chat, GitHub or a terminal log.

**How to redeploy safely:** a new value needs a new deploy. Save the key first, then merge this file's pull request into
`sandbox/global-learning-ai`; that push should start a branch deploy. If it is already merged, retry the latest
`sandbox/global-learning-ai` deploy. Never choose a `main` deploy or "Publish deploy".

**How to confirm it, without a secret or an account:**

```sh
curl -s -w '\n%{http_code}\n' -H 'Authorization: Bearer not-a-real-session' \
  https://sandbox-global-learning-ai--global-learning-ai.netlify.app/.netlify/functions/subscription-status
```

- **Until the fix is deployed**, this answers 401 whether the key is good or bad. Read the Sandbox Supabase API log for
  `/auth/v1/user` at that time: `bad_checksum` means still broken; a 403 without it means the key is accepted.
- **Once the fix is deployed**, 401 means the key is accepted and 503 means it is missing or rejected.

## 9. The 503 and 401 responses

| Function | Branch deploy and preview of the fix (**live**, verified) | Fixed code built as production (**simulated**, historical) |
| --- | --- | --- |
| `chat` | 503, switched off | 400, normal validation |
| `ai-photo-edit` | 503, switched off | 401, asks for sign-in |
| `approve-payment`, `complete-payment`, `cancel-payment` | 503, switched off | 400, normal validation |
| `ai-video-submit` | 503, switched off | 503, not launched; also off on `main` |
| `premium-status`, `subscription-status` | 401 without a session | 401 without a session |

- **The six 503s are intentional on branch deploys and previews.** Previews hold the same `FAL_KEY` and
  `PI_MAINNET_API_KEY` values as production (historical). Only the switches stop paid AI calls and real Pi payments.
- **The two 401s are correct.** The requests had no user session.
- The production column was produced offline with the network blocked and switches unset. The fix has never
  run in production.

Also verified on both test deploys: `paddle-config` 200 with `enabled: false`; the other `paddle-*` functions,
`ai-video-status` and `translate-ui` 503 because they are switched off or not set up; `/package.json` and
`/validation-key.txt` 404, so they are not published.

Production was checked with GET requests only: home page and `paddle-config` 200, `premium-status` and
`subscription-status` 401 without a session, `/package.json` and `/validation-key.txt` 404. No chat, photo, video or
payment request was sent to production.

## 10. Tests and evidence

Use Node 22 and start with `npm ci`. All results below are from this session, on copies outside the repository.

| Command | Sandbox `6ab8f39` | `6ab8f39` plus the fix |
| --- | --- | --- |
| `npm test` | 164 passed, 0 failed, 0 skipped | 171 passed, 0 failed, 0 skipped |
| `npm run check` | Passed | Passed |
| `npm run test:node` | 164 passed | 171 passed |
| `npm run test:paddle` | 62 passed | 62 passed |
| `npm run test:session` | 19 passed | 19 passed |
| `npm run test:i18n` | 31 passed | 31 passed |
| `npm audit --omit=dev` | 0 vulnerabilities | 0 vulnerabilities |

**These suites are simulated evidence.** They use fake service responses and static checks. They do not contact
Supabase, Paddle, Pi, Gemini or fal.ai, so a pass does not prove that a real login, payment or AI call works.

| Subject | Status |
| --- | --- |
| 503, 401 and other responses of all 15 functions on both test deploys | **Live, verified** |
| Both test deploys use the Sandbox Supabase project in the browser | **Live, verified** |
| Rejected branch-deploy key; accepted preview key | **Live, verified** |
| GitHub, Netlify and Supabase state in this file | **Live, verified**, read-only |
| Netlify build of the fix | **Live, verified**: its preview is ready |
| Plain combination of sandbox and `main`: 162 passed, 3 failed | Historical |
| 60 of 60 production-mode responses identical to `main` | **Simulated**, historical; run before the rejected-key change |
| Six pages in Chromium with no page errors | Historical, local builds |
| Production behaviour of the fix | **Simulated** only |
| 503 for a rejected server key | **Simulated** only |
| Sign-up, confirmation email, login, dashboard, credit use | **Not checked** |
| AI replies, image or video generation | **Not checked** |
| Paddle checkout and webhooks; Pi payments | **Not checked** |
| Sandbox Auth site address and redirect list | **Unknown** |
| GitHub CI on the fix | **Never run** |

## 11. Open work, in safe order

| # | Task | Who | Depends on |
| --- | --- | --- | --- |
| 1 | Create this file's pull request; confirm base, single changed file and CI | Owner | Nothing |
| 2 | Correct the branch-deploy key (section 8) | Owner | Nothing |
| 3 | Merge this file into the sandbox branch | Owner | 1; do 2 first |
| 4 | Confirm the new branch deploy and the key (section 8) | Anyone | 2, 3 |
| 5 | Get the fix onto GitHub as its own pull request to the sandbox (section 4). **Do this soon:** Netlify holds the only copy, and how long it keeps it is unknown | Owner or ChatGPT | Nothing |
| 6 | Review and merge the fix into the sandbox after CI passes | Owner | 5 |
| 7 | Check the Sandbox Auth site address and redirect list (`DEPLOYMENT_CHECKLIST.md`) | Owner | Nothing |
| 8 | Decide how to handle the missing Sandbox sign-up trigger. Any database change needs approval | Owner | Nothing |
| 9 | Test sign-up, login, profile and logout with a throwaway Sandbox account | Anyone | 4, 6, 7, 8 |
| 10 | Export the three unfiled production privilege migrations and the trigger for review; do not run them | Anyone with read access | Nothing |
| 11 | Review or close PR #35; it predates the current `main` | Owner | Nothing |
| 12 | Decide whether GitHub Pages should stay on | Owner | Nothing |
| 13 | Prepare the promotion pull request (section 6) | Anyone | 9 |
| 14 | Approve or reject production release | **Owner only** | 13 |

### Risks

- Promoting `6ab8f39` without the fix would switch off live production features.
- Merging to `main` publishes to production immediately, and `main` has no branch protection.
- Turning on a paid or Pi switch in a preview could spend money or move real funds. Limiting production keys to the
  production context would reduce this, but it is a settings change that needs approval.
- `SANDBOX_READINESS.md` is a dated log, and some entries are out of date. Where it conflicts with this file, re-check.
- Pi checkout, Video Studio and Paddle are not launched. Do not present them as finished.

## 12. Continuing without Agent Runner

### GitHub

Everything except the fix is on GitHub. For the fix, follow section 4.

```sh
git clone https://github.com/Asimgoraya/Global-Learning-Ai.git
cd Global-Learning-Ai
git fetch --all --prune
git log --oneline --decorate -5 origin/main origin/sandbox/global-learning-ai
git switch -c sandbox/<short-topic> origin/sandbox/global-learning-ai
npm ci && npm test && npm run check
```

To see whether a branch has the fix, look for `ON_WHEN_UNSET_IN_PRODUCTION` in
`netlify/functions/_shared/feature-flags.js` and `isServiceKeyRejected` in `netlify/functions/_shared/server-supabase.js`.

Open pull requests against `sandbox/global-learning-ai`. CI runs on them. Only the promotion pull request targets `main`.

### Netlify

GitHub pushes and pull requests create deploys without Agent Runner. Use the dashboard for deploy status, build logs and
function logs. A Netlify connector or CLI can read the same state. Do not list environment variables with values, and do
not run `netlify deploy --prod`.

### Supabase

Use the dashboard or a Supabase connector, and check the project reference before every action. Listing tables,
migrations and advisors, and SELECT queries on system catalogs, are safe. Do not use tools that apply migrations, reset,
merge, pause or restore. Avoid reading personal data in `auth.users` or `student_profiles`.

### Connectors

- During this work Supabase was the connected service, with access to both projects. GitHub was read through its public
  API. Those connections belong to Agent Runner and do **not** carry over to ChatGPT.
- Which connectors the owner's ChatGPT has, and whether they can write, is unknown. Check first and prefer read-only.
- If a connector cannot write, prepare the exact change and ask the owner to apply it. Never ask for a secret in chat.

### Suggested first message for ChatGPT

> Read `docs/AGENT-HANDOVER.md` in Asimgoraya/Global-Learning-Ai. Follow its safety boundary. First, without changing
> anything, confirm the current SHAs of `main` and `sandbox/global-learning-ai`, which pull requests are
> open and what they target, and the latest CI results. Then continue with the first open task in section 11.
> Do not promote `6ab8f39`, and do not ask me for secret values.

## Appendix A. All pull requests

| PR | State | Head commit | Target | Title |
| --- | --- | --- | --- | --- |
| [#42](https://github.com/Asimgoraya/Global-Learning-Ai/pull/42) | Merged | `a440a12` | `sandbox/global-learning-ai` | Fix Sandbox test URL fixtures for Netlify secret scanning |
| [#41](https://github.com/Asimgoraya/Global-Learning-Ai/pull/41) | Merged | `7af10d6` | `main` | Fix Paddle migration test after filename reconciliation |
| [#40](https://github.com/Asimgoraya/Global-Learning-Ai/pull/40) | Merged | `49b62f2` | `main` | Align Supabase migration filenames with production history |
| [#39](https://github.com/Asimgoraya/Global-Learning-Ai/pull/39) | Merged | `cf06441` | `main` | Align billing index migration version with production history |
| [#38](https://github.com/Asimgoraya/Global-Learning-Ai/pull/38) | Merged | `1a23ad1` | `main` | Index billing event user foreign key |
| [#37](https://github.com/Asimgoraya/Global-Learning-Ai/pull/37) | Merged | `f0d5b23` | `main` | Secure Netlify production publishing with an explicit public-file allowlist |
| [#36](https://github.com/Asimgoraya/Global-Learning-Ai/pull/36) | Merged | `51f2b6c` | `sandbox/global-learning-ai` | Isolate Sandbox from production: public config, fail-closed feature flags, server Supabase guard and allowlisted build |
| [#35](https://github.com/Asimgoraya/Global-Learning-Ai/pull/35) | **Open** | `b6b6f10` | `release/pi-video-payments-hardening-2026-12-20` | Restore release hardening and Pi Payments/Video safety changes with public build allowlist |
| [#34](https://github.com/Asimgoraya/Global-Learning-Ai/pull/34) | Merged | `fac0945` | `main` | Support monthly and yearly Paddle Global Plus prices with fail-closed configuration |
| [#33](https://github.com/Asimgoraya/Global-Learning-Ai/pull/33) | Merged | `29ab0d4` | `main` | Decouple Photo Studio from Pi and add Global Learning AI account credits |
| [#32](https://github.com/Asimgoraya/Global-Learning-Ai/pull/32) | Merged | `4b5a563` | `main` | Make AI Learning Assistant bilingual |
| [#31](https://github.com/Asimgoraya/Global-Learning-Ai/pull/31) | Merged | `4ae5a92` | `main` | Add student registration, login and dashboard |
| [#30](https://github.com/Asimgoraya/Global-Learning-Ai/pull/30) | Merged | `82ee05e` | `main` | Move Contact before About in homepage navigation |
| [#29](https://github.com/Asimgoraya/Global-Learning-Ai/pull/29) | Closed, not merged | `82b3111` | `main` | Move Contact before About in homepage navigation |
| [#28](https://github.com/Asimgoraya/Global-Learning-Ai/pull/28) | Merged | `82b3111` | `main` | Move About link to the end of the main nav on the homepage |
| [#27](https://github.com/Asimgoraya/Global-Learning-Ai/pull/27) | Merged | `95779e6` | `main` | style: add distinct colors to homepage feature icons |
| [#26](https://github.com/Asimgoraya/Global-Learning-Ai/pull/26) | Merged | `702f70a` | `main` | Verify AI video credit finalization before reporting success |
| [#25](https://github.com/Asimgoraya/Global-Learning-Ai/pull/25) | Merged | `cdd7841` | `main` | Add future maintenance and update guide |
| [#24](https://github.com/Asimgoraya/Global-Learning-Ai/pull/24) | Merged | `6d9c4e8` | `main` | Document complete Supabase migration and release safety process |
| [#23](https://github.com/Asimgoraya/Global-Learning-Ai/pull/23) | Merged | `55905c8` | `main` | Preserve ambiguous AI video credit reservations |
| [#22](https://github.com/Asimgoraya/Global-Learning-Ai/pull/22) | Merged | `8ed2b76` | `main` | Remove duplicate payment artifacts from Netlify Functions |
| [#21](https://github.com/Asimgoraya/Global-Learning-Ai/pull/21) | Merged | `dccd602` | `main` | Improve Video Studio handling of uncertain jobs |
| [#20](https://github.com/Asimgoraya/Global-Learning-Ai/pull/20) | Merged | `6a86f5d` | `main` | Handle uncertain AI Video submissions without duplicate charges |
| [#19](https://github.com/Asimgoraya/Global-Learning-Ai/pull/19) | Merged | `0cb66ae` | `main` | Harden AI Video Studio credit functions and verify feature gates |
| [#18](https://github.com/Asimgoraya/Global-Learning-Ai/pull/18) | Merged | `f8b2726` | `main` | Remove unnecessary Pi API key dependency from Premium status |
| [#17](https://github.com/Asimgoraya/Global-Learning-Ai/pull/17) | Merged | `ecb374e` | `main` | Make Improve Writing edit-only and prevent email/application crossover |
| [#16](https://github.com/Asimgoraya/Global-Learning-Ai/pull/16) | Merged | `24e9ac9` | `main` | Force browsers to load corrected AI writing prompts |
| [#15](https://github.com/Asimgoraya/Global-Learning-Ai/pull/15) | Merged | `b5bb8d1` | `main` | Keep Email and Application Assistant modes separate |
| [#14](https://github.com/Asimgoraya/Global-Learning-Ai/pull/14) | Merged | `350bf1b` | `main` | Improve Writing Assistant intent handling |
| [#13](https://github.com/Asimgoraya/Global-Learning-Ai/pull/13) | Merged | `5c8ee40` | `main` | Improve AI Writing Assistant output quality |
| [#12](https://github.com/Asimgoraya/Global-Learning-Ai/pull/12) | Merged | `7dbbc66` | `main` | Update CI actions to Node 24 compatible versions |
| [#11](https://github.com/Asimgoraya/Global-Learning-Ai/pull/11) | Merged | `098f205` | `main` | Unify Studio and lesson page designs |
| [#10](https://github.com/Asimgoraya/Global-Learning-Ai/pull/10) | Merged | `8f35f09` | `main` | Modernize AI Services and Education page designs |
| [#9](https://github.com/Asimgoraya/Global-Learning-Ai/pull/9) | Merged | `cd58978` | `main` | Make homepage highlight cards clickable |
| [#8](https://github.com/Asimgoraya/Global-Learning-Ai/pull/8) | Merged | `3e91083` | `main` | Polish Global Learning AI homepage design |
| [#7](https://github.com/Asimgoraya/Global-Learning-Ai/pull/7) | Merged | `f4f6cb7` | `main` | Fix homepage styling by repairing CSS syntax |
| [#6](https://github.com/Asimgoraya/Global-Learning-Ai/pull/6) | Merged | `3af4e19` | `main` | Complete AI Photo Studio premium and free limits. Please review all file conflicts before merging. |
| [#5](https://github.com/Asimgoraya/Global-Learning-Ai/pull/5) | Merged | `8df346b` | `main` | Harden AI Video Studio failed-result credit release |
| [#4](https://github.com/Asimgoraya/Global-Learning-Ai/pull/4) | Merged | `8d5439d` | `main` | Add first release of Social Media Creator Studio |
| [#3](https://github.com/Asimgoraya/Global-Learning-Ai/pull/3) | Closed, not merged | `0a1cc3c` | `main` | Add first release of Social Media Creator Studio |
| [#2](https://github.com/Asimgoraya/Global-Learning-Ai/pull/2) | Merged | `858d39d` | `main` | Add gated AI Video Studio foundation |
| [#1](https://github.com/Asimgoraya/Global-Learning-Ai/pull/1) | Merged | `5689236` | `main` | Mainnet pi premium |

## Appendix B. All GitHub branches

| Branch | Commit |
| --- | --- |
| `agent-allowlisted-build-e768` | `51f2b6cb4f26677e3c42123d19af90c7072d5bb6` |
| `agent-build-allowlist-5737` | `b6b6f1027798ee2b0736067355ba6d20b94df80a` |
| `agent-closed-configuration-db83` | `fac094518052ede062ff5bd2fd373fd17fd68148` |
| `agent-nav-on-the-homepage-c062` | `82b31118b6206ea16221bcfc86fdb981d6f54317` |
| `backup/photo-studio-working-2026-12-15` | `e41cfa70cc2872510161c2e358b0b0000629be8c` |
| `design/ai-education-modern-refresh` | `8f35f09c126947e7626665d6a67a0734e6f2ca94` |
| `design/homepage-polish` | `3e91083c0b61d332a8989d21c3aecf3a539f95ca` |
| `design/studios-and-lessons-refresh` | `098f205761bda91522f53bcdff144a731ddcadb7` |
| `docs/future-maintenance-update-guide` | `cdd7841ff70f72cc1e41deec5951c349bc6ffcef` |
| `docs/reconcile-supabase-migration-guide` | `6d9c4e8883f9f0e719a736164d446c62f5f5b970` |
| `feat/bilingual-learning-assistant` | `4b5a56389ef63ff4f7818ad83b8b0faecdfa9d93` |
| `feat/global-affordable-subscriptions` | `29ab0d48a99e995ba822aa6515da3fde2002043e` |
| `feat/homepage-icon-colors` | `95779e6734fbbf52672938e0d6a8cbff36ccf23b` |
| `feat/student-auth-portal` | `4ae5a92854551e30a01521377f65348d202e76bf` |
| `feature/ai-video-studio` | `858d39d264250b9c23bc13de905425af0bf41e22` |
| `feature/social-media-creator-studio` | `0a1cc3cbea5ecb7eb963a4c41702465eef6b7cec` |
| `feature/social-media-creator-studio-clean` | `8d5439d264947d59c6e6901f1db6a9bb8bb6413f` |
| `feature/video-result-failure-handling` | `8df346b0037fc7a28f8882259ac0ca3f24e7ac3f` |
| `fix/ai-video-credit-reservation-ambiguity` | `55905c87d6187fef76f88e1982573801424a7a62` |
| `fix/align-billing-index-migration-version` | `cf06441e4d8b4a610079eafc85d3706149654542` |
| `fix/align-existing-supabase-migration-versions` | `49b62f296246181d6aa1bf1a09f415a8fe650ac5` |
| `fix/clickable-homepage-highlights` | `cd5897822524d1776c7ba33f08dc2dbf676b1ddc` |
| `fix/contact-before-about-nav` | `82ee05e8f41df0bbccd0865d38b40731cf51a2d9` |
| `fix/force-refresh-writing-assistant` | `24e9ac97e184bc766b61e412e061a48089a43abb` |
| `fix/homepage-css-parsing` | `f4f6cb76735ca67894fecf290ddba393613f748e` |
| `fix/index-gla-billing-events-user-id` | `1a23ad1bff78139b1e9182025cdfc3ae8ae9b3dd` |
| `fix/paddle-test-migration-path` | `7af10d655158819eb0207c2076d3bcba5112ffcf` |
| `fix/premium-status-unneeded-pi-key` | `f8b272614c099f9c2f10fda089c135123c8c7d4d` |
| `fix/production-public-build-allowlist` | `f0d5b23243a84680244f9d3583759faba6479eeb` |
| `fix/remove-duplicate-payment-function-artifacts` | `8ed2b76d9b505548d56938deb65cd93e88c7e962` |
| `fix/sandbox-supabase-test-url-scan` | `a440a12d0ee3f50deb74c0331d2c092cb385e26e` |
| `fix/separate-email-application-prompts` | `b5bb8d1f2c0350e220007a65d63a14a240b68a2b` |
| `fix/separate-writing-edit-and-create-modes` | `ecb374e95732b19c58c684811675c1f8f1dcae62` |
| `fix/studio-credit-function-hardening` | `0cb66ae6a594406c2e00b5dc60741aeac58aced2` |
| `fix/verify-video-credit-finalization` | `702f70aa2e51d535e99a9d592f9416b1afbc3c3c` |
| `fix/video-studio-uncertain-job-ui` | `dccd602847bb1867a47b3e69277be137390609e5` |
| `fix/video-submission-uncertain-state` | `6a86f5df8cb0f553ff6029e95ce2b075006ffbbe` |
| `fix/writing-assistant-intent-detection` | `350bf1befaacde63bb772acb8aced22f1997c5d7` |
| `fix/writing-assistant-quality` | `5c8ee40b97215bafa78a7c4920a07b1112797b1d` |
| `main` | `f0c1a5eb9922226f27dd75356e67720c5c54647e` |
| `mainnet-pi-premium` | `3af4e19d8fbf77c7dfa97473e0b2dce951d092a5` |
| `maintenance/actions-node24` | `7dbbc66d723ad36426f10b952f68ecb0a9f24d80` |
| `release/pi-video-payments-hardening-2026-12-20` | `0a231e365c0b9b72032204e67bd3b6a78c46155c` |
| `sandbox/global-learning-ai` | `6ab8f39967cef2752ed6ab88ad4927f7af0c6bbc` |
