(function () {
  "use strict";
  const PROJECT_ENDPOINT = ["https://", "xqlhdlmavnahmlvpyqop", ".supabase.co"].join("");
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_GHu_-oXFQe-9qTcw4QmP9Q_mMtSL0IR";
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    throw new Error("The Supabase client library could not be loaded. Please refresh and try again.");
  }
  window.glaSupabase = window.supabase.createClient(PROJECT_ENDPOINT, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
})();