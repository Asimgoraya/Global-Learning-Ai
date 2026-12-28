(function () {
  "use strict";
  // The ONE Supabase Auth client for the whole Global Learning AI site.
  // Every page that needs the student account loads this file, so all modules share
  // the same persisted Supabase session (stored by supabase-js under its default key).
  //
  // The Supabase project is NOT hardcoded here. It comes from window.GLA_PUBLIC_CONFIG, which
  // gla-public-config.js sets per deploy (generated at build time from SUPABASE_URL and
  // SUPABASE_PUBLISHABLE_KEY, so each deploy context or branch can point at its own project).
  // When no valid configuration is supplied the client fails closed: no Supabase client is
  // created, no network request is made, and every account action reports that student
  // accounts are unavailable on this deployment.
  const LOGIN_PAGE = "login.html";
  const DEFAULT_DESTINATION = "dashboard.html";
  const UNAVAILABLE_MESSAGE = "Student accounts are not available on this deployment.";

  const readConfig = () => {
    const config = window.GLA_PUBLIC_CONFIG;
    if (!config || config.configured !== true) return null;
    const url = typeof config.supabaseUrl === "string" ? config.supabaseUrl.trim() : "";
    const key = typeof config.supabasePublishableKey === "string" ? config.supabasePublishableKey.trim() : "";
    if (!/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?$/.test(url)) return null;
    // Only browser-safe keys: publishable keys or legacy anon JWTs, never secret keys.
    if (!/^(?:sb_publishable_[A-Za-z0-9_-]{10,200}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.test(key)) return null;
    return { url, key };
  };

  // Inert stand-in used when accounts are not configured: same shape, never touches the network.
  const unavailableClient = () => {
    const failure = () => new Error(UNAVAILABLE_MESSAGE);
    const reply = async () => ({ data: {}, error: failure() });
    // Query builder stand-in: every step chains, and awaiting any step yields the same error.
    const query = () => {
      const result = () => ({ data: null, error: failure() });
      const chain = {
        maybeSingle: async () => result(),
        single: async () => result(),
        then: (resolve, reject) => Promise.resolve(result()).then(resolve, reject)
      };
      for (const step of ["select", "eq", "order", "limit", "insert", "upsert", "update", "delete"]) chain[step] = () => chain;
      return chain;
    };
    return {
      unavailable: true,
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        getUser: async () => ({ data: { user: null }, error: failure() }),
        signInWithPassword: reply,
        signUp: reply,
        signOut: async () => ({ error: null }),
        updateUser: reply,
        resetPasswordForEmail: reply,
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      from: query
    };
  };

  const config = readConfig();

  if (!window.glaSupabase) {
    if (!config) {
      window.glaSupabase = unavailableClient();
    } else {
      if (!window.supabase || typeof window.supabase.createClient !== "function") {
        throw new Error("The Supabase client library could not be loaded. Please refresh and try again.");
      }
      window.glaSupabase = window.supabase.createClient(config.url, config.key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    }
  }

  // Only same-site page paths are accepted as a return destination (no open redirects).
  const safeNext = (value) => {
    if (typeof value !== "string") return null;
    const next = value.trim();
    if (!next || next.length > 300) return null;
    if (!/^\/?[A-Za-z0-9._-]+\.html(?:\?[A-Za-z0-9._~=&%-]*)?(?:#[A-Za-z0-9._~-]*)?$/.test(next)) return null;
    const page = next.replace(/^\//, "");
    if (/^(?:login|register)\.html/i.test(page)) return null;
    return page;
  };

  const nextFromLocation = () => {
    try {
      return safeNext(new URLSearchParams(window.location.search).get("next"));
    } catch {
      return null;
    }
  };

  const currentPage = () => {
    const path = (window.location.pathname || "").split("/").pop() || "index.html";
    const page = /\.html$/i.test(path) ? path : path + ".html";
    return safeNext(page + (window.location.search || "") + (window.location.hash || ""));
  };

  const loginUrl = (next) => {
    const destination = safeNext(next);
    return destination ? LOGIN_PAGE + "?next=" + encodeURIComponent(destination) : LOGIN_PAGE;
  };

  // Shared helper so protected pages send students to the same sign-in page and back.
  const requireSession = async (next) => {
    const { data, error } = await window.glaSupabase.auth.getSession();
    if (error || !data || !data.session) {
      window.location.replace(loginUrl(next || currentPage()));
      return null;
    }
    return data.session;
  };

  window.glaAuth = Object.freeze({
    client: window.glaSupabase,
    configured: !window.glaSupabase.unavailable,
    unavailableMessage: UNAVAILABLE_MESSAGE,
    safeNext,
    nextFromLocation,
    currentPage,
    loginUrl,
    requireSession,
    destinationAfterSignIn: () => nextFromLocation() || DEFAULT_DESTINATION
  });
})();
