# Global Learning AI — Maintenance and Update Guide

This guide defines the safe, repeatable way to maintain and update the live website after its initial release.

## 1. The normal update path

1. Start from the latest `main` branch; never edit the production branch directly for routine feature work.
2. Create a focused branch for one change (for example, `feature/add-course` or `fix/mobile-navigation`).
3. Make the smallest practical change. Keep unrelated features and payment flows untouched.
4. Run the repository checks:
   - `npm ci`
   - `npm run check`
   - `npm test`
5. Open a pull request to `main`. Review the diff, test results, secret scan, and Netlify Deploy Preview.
6. Test the changed feature in the preview, including mobile layout and relevant error states.
7. Merge only after checks and review pass. Production deployment should happen through the configured Netlify integration from `main`.
8. Verify the production URL, key pages, Netlify Functions, and logs after deployment. Record the commit and deploy ID in the release notes.

## 2. Content updates

- Add or edit lessons and static pages in a dedicated branch.
- Check every internal link and asset path; filenames are case-sensitive on Netlify.
- Keep reusable navigation, footer, and shared styles consistent.
- Do not overwrite an existing lesson or media asset until its current version is preserved in Git history.
- Preview the page on both a phone-sized viewport and desktop before release.

## 3. Backend, database, and environment updates

- Treat Netlify Functions, Supabase schema, database functions, RLS, grants, and environment variables as production-critical.
- Never put API keys, service-role keys, tokens, or `.env` files in browser code or Git.
- Add database changes as a new, ordered SQL migration file. Do not edit an already-applied migration.
- Before applying a migration, verify the target Supabase project, take/confirm a recoverable backup, compare live schema and migration history, and review whether the SQL is safe to run once or repeatedly.
- The repository migration files and the live migration history are known not to match one-to-one (live-only privilege migrations, repository-only Pi/AI Video files and different version numbers for applied files). Check the "Known repository / live migration-history differences" table in `README.md` before any migration work, and update it afterward.
- Apply migrations only through an approved, documented release procedure. Verify resulting tables, constraints, functions, grants, RLS, and migration history afterward.
- Keep feature flags off until provider configuration, limits, monitoring, and end-to-end tests are complete.
- Never expose secret values in logs, screenshots, commits, or chat.

## 4. Payments and paid AI providers

- Do not test real payments or incur provider charges without an explicit, cost-aware test plan and owner approval.
- Keep Pi checkout disabled until the Pi payment lifecycle and entitlement persistence are verified end to end.
- Keep Photo Studio and AI Video feature flags disabled until billing controls, credit reservation/release, failure recovery, and provider reconciliation are verified.
- For ordinary card payments, complete merchant onboarding, compliance, webhook verification, refund handling, and test transactions before enabling checkout.
- Reconcile ambiguous payment or generation outcomes before retrying. Never tell a user to repeat a request if it may already have charged or reserved credits.

## 5. Backup and rollback

- Git history is the source of truth for website code. Tag or record each production release with its commit SHA and Netlify deploy ID.
- Before database changes, confirm a database backup/restore point and the recovery procedure.
- For a bad website release, roll back to the last known-good Netlify deploy or revert the responsible Git commit through a reviewed pull request.
- A code rollback does not automatically reverse database migrations or external payments. Handle database and payment recovery separately and carefully.
- Preserve the previous working version until the new release has passed production verification.

## 6. Release record

For every production release, record:
- Date and purpose of the change
- Pull request and merged commit SHA
- CI checks and preview URL
- Netlify production deploy ID and URL
- Database migrations applied (if any) and verification result
- Environment/feature-flag changes (names and state only; never secret values)
- Smoke-test results, known limitations, and rollback reference

## 7. Completion standard

A change is not complete merely because it builds. It is complete when its preview is tested, automated checks pass, production deployment is verified, relevant backend/database behavior is checked, and the release record is updated.

Routine content and code updates should follow this guide without rebuilding the whole website. Larger platform, payment, database, or provider changes require their own review and explicit operational checks.
