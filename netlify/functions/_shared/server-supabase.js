'use strict';

// Server-side (service-role) Supabase configuration for Netlify Functions, fail-closed.
//
// Netlify does not expose the deploy context (CONTEXT) to functions at runtime, so the build
// (scripts/build-public.js) records it in deploy-context.generated.json next to this file, and
// the function bundler packs that file into every function that uses this module.
//
// Rules:
//   - The production Supabase project is used ONLY when the recorded deploy context is
//     "production". Deploy Previews, branch deploys, local dev, and any deploy whose context is
//     unknown (file missing or malformed) never reach it, even if SUPABASE_URL and
//     SUPABASE_SERVICE_ROLE_KEY point at production for every context.
//   - SUPABASE_URL must be a plain https origin (no credentials, path, query or hash).
//   - A publishable / anon key is never accepted as a service key, and a legacy JWT service key
//     must belong to the same project as SUPABASE_URL.
// The key itself is never logged or returned in an error.

const PRODUCTION_PROJECT_REF = 'xqlhdlmavnahmlvpyqop';
const KNOWN_CONTEXTS = new Set(['production', 'deploy-preview', 'branch-deploy', 'dev']);

function readRecordedDeployContext() {
  try {
    // Written at build time; absent in local checkouts and tests (then treated as unknown).
    // eslint-disable-next-line global-require
    const recorded = require('./deploy-context.generated.json');
    const context = recorded && typeof recorded.context === 'string' ? recorded.context : null;
    return KNOWN_CONTEXTS.has(context) ? context : null;
  } catch {
    return null;
  }
}

function normaliseOrigin(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
  if (url.pathname !== '/' && url.pathname !== '') return null;
  return url.origin;
}

function isProductionProject(origin) {
  const host = new URL(origin).hostname.toLowerCase();
  return host.split('.').includes(PRODUCTION_PROJECT_REF);
}

function jwtPayload(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

function checkServiceKey(key, origin) {
  if (!key) return 'missing-service-role-key';
  if (/^sb_publishable_/i.test(key)) return 'publishable-key-is-not-a-service-key';
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) {
    const payload = jwtPayload(key);
    if (!payload || payload.role !== 'service_role') return 'jwt-is-not-a-service-role-key';
    const host = new URL(origin).hostname.toLowerCase();
    if (typeof payload.ref === 'string' && host.endsWith('.supabase.co') && host.split('.')[0] !== payload.ref) {
      return 'service-key-does-not-match-project';
    }
  }
  return null;
}

// Returns { ok: true, url, serviceKey, context } or { ok: false, reason, context }.
function resolveServerSupabase(env = process.env, deployContext = readRecordedDeployContext()) {
  const context = KNOWN_CONTEXTS.has(deployContext) ? deployContext : null;
  const rawUrl = String(env.SUPABASE_URL || '').trim();
  const serviceKey = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!rawUrl) return { ok: false, reason: 'missing-supabase-url', context };
  const url = normaliseOrigin(rawUrl);
  if (!url) return { ok: false, reason: 'invalid-supabase-url', context };
  if (isProductionProject(url) && context !== 'production') {
    return { ok: false, reason: 'production-project-blocked-outside-production', context };
  }
  const keyProblem = checkServiceKey(serviceKey, url);
  if (keyProblem) return { ok: false, reason: keyProblem, context };
  return { ok: true, url, serviceKey, context };
}

// True when Supabase refused OUR server key (wrong, revoked or mistyped SUPABASE_SERVICE_ROLE_KEY),
// as opposed to refusing the user's session. Both arrive as 401, but only the first is a deployment
// fault, so callers answer 503 for it instead of telling a signed-in user that they are signed out.
// Access is refused either way.
function isServiceKeyRejected(response) {
  const rejected = response.status === 401 &&
    response.headers?.get('sb-error-code') === 'UNAUTHORIZED_INVALID_API_KEY';
  if (rejected) console.error('Supabase rejected SUPABASE_SERVICE_ROLE_KEY for this deploy context (invalid API key).');
  return rejected;
}

module.exports = {
  PRODUCTION_PROJECT_REF,
  KNOWN_CONTEXTS,
  readRecordedDeployContext,
  resolveServerSupabase,
  isServiceKeyRejected
};
