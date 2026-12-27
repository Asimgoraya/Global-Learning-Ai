(function () {
  "use strict";
  // Global Learning AI interface languages.
  //
  // - Catalogs live in /locales/<code>.json. English (en.json) is the source; any key a
  //   catalog does not contain falls back to English and the element is marked lang="en".
  // - The preference is stored in this browser (localStorage) and, for a signed-in student,
  //   mirrored to the same Supabase account as `user_metadata.preferred_language`. It never
  //   signs anyone in or out and never creates an account.
  // - To add a language: add an entry below and a /locales/<code>.json catalog. An entry with
  //   source: "adapter" is loaded from the optional server-side translation adapter instead
  //   (disabled unless the owner configures it; see I18N.md).

  const LANGUAGES = [
    { code: "en", name: "English", native: "English", dir: "ltr", match: ["en"] },
    { code: "ur", name: "Urdu", native: "اردو", dir: "rtl", match: ["ur"] },
    { code: "ar", name: "Arabic", native: "العربية", dir: "rtl", match: ["ar"] },
    { code: "fa", name: "Persian", native: "فارسی", dir: "rtl", match: ["fa", "prs"] },
    { code: "he", name: "Hebrew", native: "עברית", dir: "rtl", match: ["he", "iw"] },
    { code: "hi", name: "Hindi", native: "हिन्दी", dir: "ltr", match: ["hi"] },
    { code: "pa-Guru", name: "Punjabi (Gurmukhi)", native: "ਪੰਜਾਬੀ (ਗੁਰਮੁਖੀ)", dir: "ltr", match: ["pa-guru", "pa-in", "pa"] },
    { code: "pa-Arab", name: "Punjabi (Shahmukhi)", native: "پنجابی (شاہ مکھی)", dir: "rtl", match: ["pa-arab", "pa-pk", "pnb"] },
    { code: "bn", name: "Bengali", native: "বাংলা", dir: "ltr", match: ["bn"] },
    { code: "mr", name: "Marathi", native: "मराठी", dir: "ltr", match: ["mr"] },
    { code: "gu", name: "Gujarati", native: "ગુજરાતી", dir: "ltr", match: ["gu"] },
    { code: "ta", name: "Tamil", native: "தமிழ்", dir: "ltr", match: ["ta"] },
    { code: "te", name: "Telugu", native: "తెలుగు", dir: "ltr", match: ["te"] },
    { code: "si", name: "Sinhala", native: "සිංහල", dir: "ltr", match: ["si"] },
    { code: "zh-Hans", name: "Chinese (Simplified)", native: "简体中文", dir: "ltr", match: ["zh-hans", "zh-cn", "zh-sg", "zh-my", "zh"] },
    { code: "zh-Hant", name: "Chinese (Traditional)", native: "繁體中文", dir: "ltr", match: ["zh-hant", "zh-tw", "zh-hk", "zh-mo"] },
    { code: "ja", name: "Japanese", native: "日本語", dir: "ltr", match: ["ja"] },
    { code: "ko", name: "Korean", native: "한국어", dir: "ltr", match: ["ko"] },
    { code: "th", name: "Thai", native: "ไทย", dir: "ltr", match: ["th"] },
    { code: "vi", name: "Vietnamese", native: "Tiếng Việt", dir: "ltr", match: ["vi"] },
    { code: "id", name: "Indonesian", native: "Bahasa Indonesia", dir: "ltr", match: ["id", "in"] },
    { code: "ms", name: "Malay", native: "Bahasa Melayu", dir: "ltr", match: ["ms"] },
    { code: "fil", name: "Filipino", native: "Filipino", dir: "ltr", match: ["fil", "tl"] },
    { code: "sw", name: "Swahili", native: "Kiswahili", dir: "ltr", match: ["sw"] },
    { code: "es", name: "Spanish", native: "Español", dir: "ltr", match: ["es"] },
    { code: "fr", name: "French", native: "Français", dir: "ltr", match: ["fr"] },
    { code: "de", name: "German", native: "Deutsch", dir: "ltr", match: ["de"] },
    { code: "it", name: "Italian", native: "Italiano", dir: "ltr", match: ["it"] },
    { code: "pt", name: "Portuguese", native: "Português", dir: "ltr", match: ["pt"] },
    { code: "nl", name: "Dutch", native: "Nederlands", dir: "ltr", match: ["nl"] },
    { code: "pl", name: "Polish", native: "Polski", dir: "ltr", match: ["pl"] },
    { code: "uk", name: "Ukrainian", native: "Українська", dir: "ltr", match: ["uk"] },
    { code: "ru", name: "Russian", native: "Русский", dir: "ltr", match: ["ru"] },
    { code: "tr", name: "Turkish", native: "Türkçe", dir: "ltr", match: ["tr"] },
    { code: "ne", name: "Nepali", native: "नेपाली", dir: "ltr", match: ["ne"] },
  ];

  const DEFAULT_LANGUAGE = "en";
  const STORAGE_KEY = "gla.language";
  const DISMISS_KEY = "gla.language.suggestionDismissed";
  const ACCOUNT_FIELD = "preferred_language";
  const LOCALE_BASE = "/locales/";
  const ADAPTER_URL = "/.netlify/functions/translate-ui?lang=";

  const byCode = new Map(LANGUAGES.map((language) => [language.code, language]));
  const doc = window.document;
  const root = doc && doc.documentElement;

  const storage = {
    get(key) { try { return window.localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { window.localStorage.setItem(key, value); } catch { /* private mode */ } },
    remove(key) { try { window.localStorage.removeItem(key); } catch { /* private mode */ } }
  };

  // Maps any BCP 47 tag (en-GB, zh-TW, pa-PK, iw, tl...) to a supported language code.
  const resolve = (tag) => {
    if (typeof tag !== "string") return null;
    const clean = tag.trim().replace(/_/g, "-").toLowerCase();
    if (!clean || clean.length > 35 || !/^[a-z]{2,3}(-[a-z0-9]{1,8})*$/.test(clean)) return null;
    const exact = LANGUAGES.find((language) => language.code.toLowerCase() === clean);
    if (exact) return exact.code;
    const parts = clean.split("-");
    // Most specific prefix first: "zh-hant-hk" -> "zh-hant" -> "zh".
    for (let length = parts.length; length > 0; length -= 1) {
      const prefix = parts.slice(0, length).join("-");
      const found = LANGUAGES.find((language) => language.match.includes(prefix));
      if (found) return found.code;
    }
    // Region or script subtags not listed above (e.g. "zh-hant" variants handled already).
    if (parts[0] === "zh" && parts.some((part) => ["tw", "hk", "mo", "hant"].includes(part))) return "zh-Hant";
    if (parts[0] === "pa" && parts.some((part) => ["pk", "arab"].includes(part))) return "pa-Arab";
    return null;
  };

  const browserLanguage = () => {
    const nav = window.navigator || {};
    const list = Array.isArray(nav.languages) && nav.languages.length ? nav.languages : [nav.language];
    for (const tag of list) {
      const code = resolve(tag);
      if (code) return code;
    }
    return null;
  };

  const readStored = () => {
    const raw = storage.get(STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      const code = parsed && byCode.has(parsed.code) ? parsed.code : null;
      return code ? { code, source: parsed.source === "account" ? "account" : "user" } : null;
    } catch {
      return null;
    }
  };

  const catalogs = new Map();
  const statuses = new Map();
  let current = DEFAULT_LANGUAGE;
  let suggestion = null;

  const meta = (code) => byCode.get(code) || byCode.get(DEFAULT_LANGUAGE);
  const isRtl = (code) => meta(code).dir === "rtl";

  const setDocumentLanguage = (code) => {
    if (!root) return;
    root.setAttribute("lang", code);
    root.setAttribute("dir", meta(code).dir);
  };

  const fetchJson = async (url) => {
    const response = await window.fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Catalog request failed: " + response.status);
    return response.json();
  };

  const loadCatalog = async (code) => {
    if (catalogs.has(code)) return catalogs.get(code);
    const language = meta(code);
    let messages = {};
    try {
      const data = await fetchJson(language.source === "adapter"
        ? ADAPTER_URL + encodeURIComponent(code)
        : LOCALE_BASE + encodeURIComponent(code) + ".json");
      if (data && data.messages && typeof data.messages === "object") {
        messages = {};
        for (const [key, value] of Object.entries(data.messages)) {
          if (typeof value === "string" && value.trim()) messages[key] = value;
        }
      }
      statuses.set(code, (data && data._meta && data._meta.status) || (language.source === "adapter" ? "machine" : "unknown"));
    } catch {
      // Unavailable catalog (offline, adapter disabled...): everything falls back to English.
      statuses.set(code, "unavailable");
    }
    catalogs.set(code, messages);
    return messages;
  };

  const interpolate = (template, params, code) => template.replace(/\{([a-zA-Z]+)\}/g, (whole, name) => {
    if (!params || !(name in params)) return whole;
    const value = params[name];
    if (typeof value === "number" && Number.isFinite(value)) {
      try { return new Intl.NumberFormat(code).format(value); } catch { return String(value); }
    }
    return String(value);
  });

  // Returns { text, fallback } where fallback=true means the English source string was used.
  const lookup = (key, params, defaultText) => {
    const own = catalogs.get(current) || {};
    const english = catalogs.get(DEFAULT_LANGUAGE) || {};
    if (current !== DEFAULT_LANGUAGE && typeof own[key] === "string") {
      return { text: interpolate(own[key], params, current), fallback: false };
    }
    const source = typeof english[key] === "string" ? english[key] : (typeof defaultText === "string" ? defaultText : key);
    return { text: interpolate(source, params, DEFAULT_LANGUAGE), fallback: current !== DEFAULT_LANGUAGE };
  };

  const t = (key, params, defaultText) => lookup(key, params, defaultText).text;

  const markFallback = (element, fallback) => {
    if (fallback) {
      element.setAttribute("lang", DEFAULT_LANGUAGE);
      element.setAttribute("data-i18n-fallback", "");
    } else {
      element.removeAttribute("data-i18n-fallback");
      if (element.getAttribute("lang") === DEFAULT_LANGUAGE) element.removeAttribute("lang");
    }
  };

  const readParams = (element) => {
    const raw = element.getAttribute("data-i18n-params");
    if (!raw) return undefined;
    try { return JSON.parse(raw); } catch { return undefined; }
  };

  const translateElement = (element) => {
    const key = element.getAttribute("data-i18n");
    if (key) {
      const result = lookup(key, readParams(element));
      if (element.tagName === "TITLE") {
        doc.title = result.text;
      } else {
        element.textContent = result.text;
        markFallback(element, result.fallback);
      }
    }
    const attrs = element.getAttribute("data-i18n-attr");
    if (attrs) {
      for (const pair of attrs.split(";")) {
        const [attribute, attrKey] = pair.split(":").map((part) => part && part.trim());
        if (!attribute || !attrKey) continue;
        element.setAttribute(attribute, lookup(attrKey).text);
      }
    }
  };

  const apply = (scope) => {
    const base = scope || doc;
    if (!base || !base.querySelectorAll) return;
    if (base !== doc && base.getAttribute) translateElement(base);
    base.querySelectorAll("[data-i18n], [data-i18n-attr]").forEach(translateElement);
  };

  // Puts a catalog string into an element and keeps it translated on later language changes.
  const setText = (element, key, params, defaultText) => {
    if (!element) return "";
    element.setAttribute("data-i18n", key);
    if (params) element.setAttribute("data-i18n-params", JSON.stringify(params));
    else element.removeAttribute("data-i18n-params");
    const result = lookup(key, params, defaultText);
    element.textContent = result.text;
    markFallback(element, result.fallback);
    return result.text;
  };

  // For text that is not in any catalog (e.g. an unknown server message in English).
  const setRawText = (element, text, language) => {
    if (!element) return;
    element.removeAttribute("data-i18n");
    element.removeAttribute("data-i18n-params");
    element.removeAttribute("data-i18n-fallback");
    element.textContent = text;
    if (language) element.setAttribute("lang", language);
    else element.removeAttribute("lang");
  };

  // Server functions answer in English; known messages are shown in the student's language.
  const serverMessageKey = (message) => {
    if (typeof message !== "string") return null;
    const english = catalogs.get(DEFAULT_LANGUAGE) || {};
    for (const [key, value] of Object.entries(english)) {
      if (key.startsWith("server.") && value === message.trim()) return key;
    }
    return null;
  };

  const setServerMessage = (element, message, fallbackKey) => {
    const key = serverMessageKey(message);
    if (key) return setText(element, key);
    if (typeof message === "string" && message.trim()) return setRawText(element, message, DEFAULT_LANGUAGE);
    return setText(element, fallbackKey);
  };

  const formatDate = (value) => {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    try { return date.toLocaleDateString(current); } catch { return date.toLocaleDateString(); }
  };

  // ---------- language selector + browser suggestion ----------

  const renderSelectors = () => {
    if (!doc) return;
    doc.querySelectorAll("[data-gla-language]").forEach((slot) => {
      let select = slot.querySelector("select");
      if (!select) {
        const id = "glaLanguage" + Math.random().toString(36).slice(2, 8);
        const label = doc.createElement("label");
        label.setAttribute("for", id);
        label.setAttribute("data-i18n", "lang.label");
        label.className = "gla-lang-label";
        label.textContent = "Language";
        const icon = doc.createElement("span");
        icon.className = "gla-lang-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "🌐";
        select = doc.createElement("select");
        select.id = id;
        select.className = "gla-lang-select";
        select.setAttribute("data-i18n-attr", "aria-label:lang.selectorAria;title:lang.selectorAria");
        for (const language of LANGUAGES) {
          const option = doc.createElement("option");
          option.value = language.code;
          option.setAttribute("lang", language.code);
          option.setAttribute("dir", language.dir);
          option.textContent = language.native === language.name ? language.native : language.native + " — " + language.name;
          select.appendChild(option);
        }
        select.addEventListener("change", () => { setLanguage(select.value, { source: "user" }); });
        slot.classList.add("gla-lang");
        slot.append(icon, label, select);
      }
      select.value = current;
      let note = slot.querySelector("[data-gla-language-note]");
      if (!note) {
        note = doc.createElement("span");
        note.className = "gla-lang-note";
        note.setAttribute("data-gla-language-note", "");
        note.setAttribute("role", "status");
        slot.appendChild(note);
      }
      note.hidden = current === DEFAULT_LANGUAGE;
      note.setAttribute("lang", current);
      note.setAttribute("dir", meta(current).dir);
      note.textContent = current === DEFAULT_LANGUAGE ? "" : lookup("lang.draftNotice").text;
    });
  };

  const removeSuggestion = () => {
    const bar = doc && doc.getElementById("glaLanguageSuggestion");
    if (bar) bar.remove();
  };

  const showSuggestion = async (code) => {
    if (!doc || !doc.body || code === current || storage.get(DISMISS_KEY) === code) return;
    const messages = await loadCatalog(code);
    const english = catalogs.get(DEFAULT_LANGUAGE) || {};
    const language = meta(code);
    const say = (key) => interpolate(messages[key] || english[key] || key, { language: language.native }, code);
    removeSuggestion();
    const bar = doc.createElement("div");
    bar.id = "glaLanguageSuggestion";
    bar.className = "gla-lang-suggest";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", say("lang.label"));
    bar.setAttribute("lang", code);
    bar.setAttribute("dir", language.dir);
    const text = doc.createElement("span");
    text.textContent = say("lang.suggest");
    const use = doc.createElement("button");
    use.type = "button";
    use.className = "gla-lang-use";
    use.textContent = say("lang.suggestUse");
    use.addEventListener("click", () => { removeSuggestion(); setLanguage(code, { source: "user" }); });
    const dismiss = doc.createElement("button");
    dismiss.type = "button";
    dismiss.className = "gla-lang-dismiss";
    dismiss.textContent = say("lang.suggestDismiss");
    dismiss.addEventListener("click", () => { storage.set(DISMISS_KEY, code); removeSuggestion(); });
    bar.append(text, use, dismiss);
    doc.body.insertBefore(bar, doc.body.firstChild);
  };

  // ---------- shared account preference (same Supabase user, metadata only) ----------

  const accountClient = () => (window.glaSupabase && window.glaSupabase.auth ? window.glaSupabase : null);

  const pushToAccount = async (code) => {
    const client = accountClient();
    if (!client || typeof client.auth.updateUser !== "function") return false;
    try {
      const { data } = await client.auth.getSession();
      const session = data && data.session;
      if (!session || !session.user) return false;
      const saved = session.user.user_metadata && session.user.user_metadata[ACCOUNT_FIELD];
      if (saved === code) return true;
      const { error } = await client.auth.updateUser({ data: { [ACCOUNT_FIELD]: code } });
      return !error;
    } catch {
      return false;
    }
  };

  const syncWithAccount = async () => {
    const client = accountClient();
    if (!client) return;
    try {
      const { data } = await client.auth.getSession();
      const user = data && data.session && data.session.user;
      if (!user) return;
      const saved = resolve(user.user_metadata && user.user_metadata[ACCOUNT_FIELD]);
      const stored = readStored();
      if (stored && stored.source === "user") {
        if (saved !== stored.code) await pushToAccount(stored.code);
      } else if (saved && saved !== current) {
        await setLanguage(saved, { source: "account", sync: false });
      }
    } catch {
      // The language preference must never interfere with the session.
    }
  };

  // ---------- switching ----------

  const listeners = new Set();
  let pendingTimer = null;

  const reveal = () => {
    if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; }
    if (root && root.classList) root.classList.remove("gla-i18n-pending");
  };

  async function setLanguage(requested, options) {
    const opts = options || {};
    const code = byCode.has(requested) ? requested : (resolve(requested) || DEFAULT_LANGUAGE);
    await loadCatalog(DEFAULT_LANGUAGE);
    if (code !== DEFAULT_LANGUAGE) await loadCatalog(code);
    current = code;
    setDocumentLanguage(code);
    if (opts.source === "user" || opts.source === "account") {
      storage.set(STORAGE_KEY, JSON.stringify({ code, source: opts.source }));
      removeSuggestion();
    }
    apply();
    renderSelectors();
    reveal();
    const detail = { language: code, dir: meta(code).dir, source: opts.source || "initial" };
    listeners.forEach((listener) => { try { listener(detail); } catch { /* listener errors stay local */ } });
    if (doc && typeof window.CustomEvent === "function") doc.dispatchEvent(new window.CustomEvent("gla:languagechange", { detail }));
    if (opts.source === "user" && opts.sync !== false) pushToAccount(code);
    return code;
  }

  // ---------- start-up ----------

  const stored = readStored();
  const detected = browserLanguage();
  const initial = stored ? stored.code : DEFAULT_LANGUAGE;
  if (!stored && detected && detected !== DEFAULT_LANGUAGE) suggestion = detected;
  current = initial;
  // Direction is set before the body renders, so RTL pages never flash as LTR.
  setDocumentLanguage(initial);
  if (initial !== DEFAULT_LANGUAGE && root && root.classList) {
    root.classList.add("gla-i18n-pending");
    pendingTimer = setTimeout(reveal, 1500);
  }

  const ready = (async () => {
    if (doc && doc.readyState === "loading") {
      await new Promise((done) => doc.addEventListener("DOMContentLoaded", done, { once: true }));
    }
    await setLanguage(initial, { source: stored ? null : "initial" });
    if (suggestion) showSuggestion(suggestion);
    syncWithAccount();
    return current;
  })();

  window.glaI18n = Object.freeze({
    languages: LANGUAGES.map((language) => Object.freeze({ code: language.code, name: language.name, native: language.native, dir: language.dir })),
    defaultLanguage: DEFAULT_LANGUAGE,
    storageKey: STORAGE_KEY,
    accountField: ACCOUNT_FIELD,
    ready,
    resolve,
    browserLanguage,
    isRtl,
    t,
    lookup,
    apply,
    setText,
    setRawText,
    setServerMessage,
    serverMessageKey,
    formatDate,
    setLanguage,
    syncWithAccount,
    status: (code) => statuses.get(code || current) || null,
    get language() { return current; },
    get dir() { return meta(current).dir; },
    get suggestion() { return suggestion; },
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  });
})();
