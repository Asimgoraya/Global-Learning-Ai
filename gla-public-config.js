// Placeholder for local file previews only. The deployed site serves a generated copy of this
// file (scripts/build-public.js) and the local Express server generates it on the fly (server.js).
// Without a generated config, student accounts stay disabled (fail closed).
window.GLA_PUBLIC_CONFIG = window.GLA_PUBLIC_CONFIG || Object.freeze({
  configured: false,
  context: "source",
  reason: "not-built",
  supabaseUrl: null,
  supabasePublishableKey: null
});
