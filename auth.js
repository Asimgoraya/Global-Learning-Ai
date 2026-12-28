(function () {
  "use strict";
  const client = window.glaSupabase;
  const glaAuth = window.glaAuth;
  const destination = () => glaAuth.destinationAfterSignIn();
  const $ = (id) => document.getElementById(id);
  // Interface text comes from the shared language catalogs (i18n.js); the English text here is
  // the fallback when the catalogs are unavailable.
  const i18n = window.glaI18n || null;
  const fill = (template, params) => String(template).replace(/\{([a-zA-Z]+)\}/g, (whole, name) => (params && name in params ? String(params[name]) : whole));
  const say = (node, key, english, params) => {
    if (!node) return;
    if (i18n) i18n.setText(node, key, params, english);
    else node.textContent = fill(english, params);
  };
  const text = (key, english, params) => (i18n ? i18n.t(key, params, english) : fill(english, params));
  const setStatus = (message, type) => {
    const node = $("status");
    if (!node) return;
    if (message && typeof message === "object") {
      say(node, message.key, message.english, message.params);
    } else if (i18n) {
      i18n.setRawText(node, message || "", message ? i18n.defaultLanguage : null);
    } else {
      node.textContent = message || "";
    }
    node.className = "status" + (type ? " " + type : "");
  };
  const msg = (key, english, params) => ({ key, english, params });
  // Supabase Auth answers in English; known messages are shown in the student's language.
  const friendlyError = (error) => {
    const message = error && error.message ? error.message : "";
    if (!message) return msg("error.generic", "Something went wrong. Please try again.");
    if (/invalid login credentials/i.test(message)) return msg("error.invalidCredentials", "Email or password is incorrect.");
    if (/user already registered/i.test(message)) return msg("error.alreadyRegistered", "This email is already registered. Please sign in.");
    if (/missing email or phone/i.test(message)) return msg("login.missing", "Enter your email address and password.");
    if (message === glaAuth.unavailableMessage) return msg("error.accountsUnavailable", glaAuth.unavailableMessage);
    if (/password should be at least/i.test(message)) return msg("error.weakPassword", "Please use a stronger password (at least 8 characters).");
    return message;
  };
  const preferredLanguage = () => (i18n ? i18n.language : null);
  // Confirmation emails return to the sign-in page of the site the student registered on. Supabase
  // uses its own Site URL instead when this address is not in the project's redirect allow-list.
  const confirmationUrl = () => new URL(glaAuth.loginUrl(glaAuth.nextFromLocation()), window.location.href).href;
  // True when Supabase refused the stored session (signed out elsewhere, or account removed), as
  // opposed to a network or service problem, where the session must be kept.
  const isSessionRejected = (error) => error.status === 401 || error.status === 403 || error.name === "AuthSessionMissingError";

  // Keep the intended destination when switching between sign-in and registration.
  const pendingNext = glaAuth.nextFromLocation();
  if (pendingNext) {
    document.querySelectorAll('a[href="login.html"], a[href="register.html"]').forEach((link) => {
      link.setAttribute("href", link.getAttribute("href") + "?next=" + encodeURIComponent(pendingNext));
    });
  }

  // Fail closed: on a deployment without its own Supabase configuration, say so up front.
  if (glaAuth.configured === false && ($("loginForm") || $("registerForm"))) {
    setStatus(msg("error.accountsUnavailable", glaAuth.unavailableMessage), "error");
  }

  // A student who already has a session is never asked to sign in or register again.
  if ($("loginForm") || $("registerForm")) {
    client.auth.getSession().then(({ data }) => {
      if (data && data.session) window.location.replace(destination());
    }).catch(() => {});
  }

  const forgotForm = $("forgotPasswordForm");
  if (forgotForm) {
    forgotForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = $("email").value.trim().toLowerCase();
      if (!email) {
        setStatus(msg("recovery.emailRequired", "Enter the email address for your account."), "error");
        return;
      }
      const button = forgotForm.querySelector("button[type=submit]");
      button.disabled = true;
      say(button, "recovery.sending", "Sending recovery email…");
      setStatus(msg("recovery.wait", "If an account matches that email, a password reset link will be sent."));
      try {
        const redirectTo = new URL("reset-password.html", window.location.href).href;
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        setStatus(msg("recovery.sent", "If an account matches that email, check your inbox for a password reset link."), "success");
        forgotForm.reset();
      } catch (error) {
        setStatus(friendlyError(error), "error");
      } finally {
        button.disabled = false;
        say(button, "recovery.submit", "Send reset link");
      }
    });
  }

  const resetForm = $("resetPasswordForm");
  if (resetForm) {
    resetForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const password = $("newPassword").value;
      const confirm = $("confirmPassword").value;
      if (password.length < 8) {
        setStatus(msg("recovery.weakPassword", "Use a password with at least 8 characters."), "error");
        return;
      }
      if (password !== confirm) {
        setStatus(msg("recovery.passwordMismatch", "The passwords do not match."), "error");
        return;
      }
      const button = resetForm.querySelector("button[type=submit]");
      button.disabled = true;
      say(button, "recovery.saving", "Updating password…");
      try {
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData || !sessionData.session) {
          setStatus(msg("recovery.expired", "This password reset link is invalid or expired. Request a new link."), "error");
          return;
        }
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        setStatus(msg("recovery.updated", "Your password has been updated. You can now continue to your dashboard."), "success");
        resetForm.hidden = true;
        window.setTimeout(() => window.location.assign("dashboard.html"), 1200);
      } catch (error) {
        setStatus(friendlyError(error), "error");
      } finally {
        button.disabled = false;
        say(button, "recovery.save", "Update password");
      }
    });
  }

  const registerForm = $("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = $("fullName").value.trim();
      const email = $("email").value.trim().toLowerCase();
      const password = $("password").value;
      if (!name || !email || password.length < 8) {
        setStatus(msg("register.invalid", "Enter your name, a valid email and a password of at least 8 characters."), "error");
        return;
      }
      const button = registerForm.querySelector("button[type=submit]");
      button.disabled = true;
      say(button, "register.submitting", "Creating account…");
      setStatus(msg("register.wait", "Please wait while your account is created."));
      try {
        // The chosen interface language is saved on the same account (metadata only).
        const metadata = { full_name: name };
        if (preferredLanguage()) metadata.preferred_language = preferredLanguage();
        const { data, error } = await client.auth.signUp({
          email, password, options: { data: metadata, emailRedirectTo: confirmationUrl() }
        });
        if (error) throw error;
        if (data.session && data.user) {
          const { error: profileError } = await client.from("student_profiles").upsert({
            id: data.user.id, full_name: name
          }, { onConflict: "id" });
          if (profileError) throw profileError;
          window.location.assign(destination());
          return;
        }
        setStatus(msg("register.confirmEmail", "Your account request was received. Check your email for the confirmation link, then return here and sign in."), "success");
        registerForm.reset();
      } catch (error) {
        setStatus(friendlyError(error), "error");
      } finally {
        button.disabled = false;
        say(button, "register.submit", "Create account");
      }
    });
  }

  const loginForm = $("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = $("email").value.trim().toLowerCase();
      const password = $("password").value;
      if (!email || !password) {
        setStatus(msg("login.missing", "Enter your email address and password."), "error");
        return;
      }
      const button = loginForm.querySelector("button[type=submit]");
      button.disabled = true;
      say(button, "login.submitting", "Signing in…");
      setStatus(msg("login.checking", "Checking your account…"));
      try {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        // Carry a language chosen before sign-in over to the account (never blocks sign-in).
        if (i18n) await Promise.race([i18n.syncWithAccount(), new Promise((done) => setTimeout(done, 1500))]);
        window.location.assign(destination());
      } catch (error) {
        setStatus(friendlyError(error), "error");
      } finally {
        button.disabled = false;
        say(button, "login.submit", "Sign in");
      }
    });
  }

  const dashboard = $("dashboard");
  if (dashboard) {
    (async () => {
      try {
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) {
          window.location.replace(glaAuth.loginUrl("dashboard.html"));
          return;
        }
        const { data: userData, error: userError } = await client.auth.getUser();
        if (userError) {
          // Forget a rejected session first: the sign-in page sends stored sessions back here.
          if (isSessionRejected(userError)) {
            const { error: signOutError } = await client.auth.signOut({ scope: "local" });
            if (!signOutError) {
              window.location.replace(glaAuth.loginUrl("dashboard.html"));
              return;
            }
          }
          throw userError;
        }
        const user = userData.user;
        if (user.email) {
          if (i18n) i18n.setRawText($("accountEmail"), user.email);
          else $("accountEmail").textContent = user.email;
        } else {
          say($("accountEmail"), "dashboard.emailMissing", "Email not available");
        }
        const metaName = user.user_metadata && user.user_metadata.full_name ? user.user_metadata.full_name : "";
        const { data: profile, error: profileError } = await client.from("student_profiles")
          .select("id, full_name, created_at").eq("id", user.id).maybeSingle();
        if (profileError) throw profileError;
        if (!profile) {
          const { error: insertError } = await client.from("student_profiles").insert({
            id: user.id, full_name: metaName || text("dashboard.defaultName", "Student")
          });
          if (insertError) throw insertError;
          $("fullName").value = metaName || text("dashboard.defaultName", "Student");
        } else {
          $("fullName").value = profile.full_name || metaName || "";
          if (profile.created_at) {
            const date = i18n ? i18n.formatDate(profile.created_at) : new Date(profile.created_at).toLocaleDateString();
            say($("memberSince"), "dashboard.memberSince", "Member since {date}", { date });
          } else {
            say($("memberSince"), "dashboard.studentAccount", "Student account");
          }
        }
        $("dashboard").hidden = false;
        setStatus(msg("dashboard.signedIn", "You are signed in. Your student profile is connected."), "success");
      } catch (error) {
        setStatus(friendlyError(error), "error");
      }
    })();

    $("profileForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = $("fullName").value.trim();
      if (!name) {
        setStatus(msg("dashboard.nameRequired", "Enter your name."), "error");
        return;
      }
      const button = $("saveProfile");
      button.disabled = true;
      setStatus(msg("dashboard.saving", "Saving your profile…"));
      try {
        const { data: userData, error: userError } = await client.auth.getUser();
        if (userError) throw userError;
        const { error } = await client.from("student_profiles").upsert({
          id: userData.user.id, full_name: name
        }, { onConflict: "id" });
        if (error) throw error;
        setStatus(msg("dashboard.saved", "Your profile has been saved."), "success");
      } catch (error) {
        setStatus(friendlyError(error), "error");
      } finally {
        button.disabled = false;
      }
    });

    $("signOut").addEventListener("click", async () => {
      const button = $("signOut");
      button.disabled = true;
      try {
        const { error } = await client.auth.signOut();
        if (error) throw error;
        window.location.assign("login.html");
      } catch (error) {
        setStatus(friendlyError(error), "error");
        button.disabled = false;
      }
    });
  }
})();