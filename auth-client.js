(function () {
  "use strict";
  // The ONE Supabase Auth client for the whole Global Learning AI site.
  // Every page that needs the student account loads this file, so all modules share
  // the same persisted Supabase session (stored by supabase-js under its default key).
  const PROJECT_ENDPOINT = ["https://", "xqlhdlmavnahmlvpyqop", ".supabase.co"].join("");
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_GHu_-oXFQe-9qTcw4QmP9Q_mMtSL0IR";
  const LOGIN_PAGE = "login.html";
  const DEFAULT_DESTINATION = "dashboard.html";

  if (!window.glaSupabase) {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("The Supabase client library could not be loaded. Please refresh and try again.");
    }
    window.glaSupabase = window.supabase.createClient(PROJECT_ENDPOINT, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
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
    safeNext,
    nextFromLocation,
    currentPage,
    loginUrl,
    requireSession,
    destinationAfterSignIn: () => nextFromLocation() || DEFAULT_DESTINATION
  });
})();
