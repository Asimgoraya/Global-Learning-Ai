"use strict";

// Resolves the PUBLIC browser configuration (Supabase URL + publishable key) for one deploy.
//
// Values come from the build environment, so they can be scoped per Netlify deploy context
// or per branch (for example a branch-specific value for sandbox/global-learning-ai):
//   SUPABASE_URL              https://<project-ref>.supabase.co
//   SUPABASE_PUBLISHABLE_KEY  sb_publishable_... (or a legacy "anon" JWT). Never a secret key.
//
// Safety rules (fail closed):
//   - Outside the production context the production Supabase project is never used in the
//     browser, even if SUPABASE_URL points at it. Student accounts are then shown as unavailable.
//   - A secret / service-role key is never published: the build fails instead.
//   - Missing or malformed values produce an "unconfigured" config, so no Supabase client is created.
//
// Backward compatibility: in the production context, when SUPABASE_PUBLISHABLE_KEY is not set and
// SUPABASE_URL is unset or points at the production project, the existing production project and
// its publishable (public, browser-safe) key are used, exactly as before.

const PRODUCTION_PROJECT_REF = "xqlhdlmavnahmlvpyqop";
const PRODUCTION_SUPABASE_URL = "https://" + PRODUCTION_PROJECT_REF + ".supabase.co";
const PRODUCTION_PUBLISHABLE_KEY = "sb_publishable_GHu_-oXFQe-9qTcw4QmP9Q_mMtSL0IR";

class UnsafePublicConfigError extends Error {}

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normaliseUrl(value) {
  const raw = clean(value);
  if (!raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
  if (url.pathname !== "/" && url.pathname !== "") return null;
  return url.origin;
}

function projectRef(origin) {
  const match = /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(origin || "");
  return match ? match[1] : null;
}

function decodeJwtRole(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return payload && typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

// Returns "publishable", "secret" or "invalid". Never logs or returns the key itself.
function classifyKey(key) {
  if (!key) return "invalid";
  if (/^sb_secret_/i.test(key)) return "secret";
  if (/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(key)) return "publishable";
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) {
    const role = decodeJwtRole(key);
    if (role === "anon") return "publishable";
    if (role) return "secret";
  }
  return "invalid";
}

function unconfigured(context, reason) {
  return { configured: false, context, reason, supabaseUrl: null, supabasePublishableKey: null };
}

function resolvePublicConfig(env = process.env) {
  const context = clean(env.CONTEXT) || "dev";
  const isProduction = context === "production";
  const rawUrl = clean(env.SUPABASE_URL);
  let url = normaliseUrl(rawUrl);
  let key = clean(env.SUPABASE_PUBLISHABLE_KEY);

  if (key) {
    const kind = classifyKey(key);
    if (kind === "secret") {
      throw new UnsafePublicConfigError("SUPABASE_PUBLISHABLE_KEY holds a secret/service-role key. Refusing to publish it to the browser.");
    }
    if (kind !== "publishable") return unconfigured(context, "invalid-publishable-key");
  }

  if (isProduction && !key && (!rawUrl || url === PRODUCTION_SUPABASE_URL)) {
    url = PRODUCTION_SUPABASE_URL;
    key = PRODUCTION_PUBLISHABLE_KEY;
  }

  if (rawUrl && !url) return unconfigured(context, "invalid-supabase-url");
  if (!url || !key) return unconfigured(context, "missing-supabase-config");
  if (!isProduction && projectRef(url) === PRODUCTION_PROJECT_REF) {
    return unconfigured(context, "production-project-blocked-outside-production");
  }
  if (key === PRODUCTION_PUBLISHABLE_KEY && url !== PRODUCTION_SUPABASE_URL) {
    return unconfigured(context, "publishable-key-does-not-match-project");
  }

  return { configured: true, context, reason: null, supabaseUrl: url, supabasePublishableKey: key };
}

function renderConfigScript(config) {
  const publicFields = {
    configured: config.configured === true,
    context: config.context || null,
    reason: config.reason || null,
    supabaseUrl: config.configured ? config.supabaseUrl : null,
    supabasePublishableKey: config.configured ? config.supabasePublishableKey : null
  };
  return "// Generated at build time by scripts/build-public.js. Public, browser-safe values only.\n" +
    "window.GLA_PUBLIC_CONFIG = Object.freeze(" + JSON.stringify(publicFields, null, 2) + ");\n";
}

module.exports = {
  PRODUCTION_PROJECT_REF,
  PRODUCTION_SUPABASE_URL,
  UnsafePublicConfigError,
  classifyKey,
  resolvePublicConfig,
  renderConfigScript
};
