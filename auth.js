(function () {
  "use strict";
  const client = window.glaSupabase;
  const $ = (id) => document.getElementById(id);
  const setStatus = (message, type) => {
    const node = $("status");
    if (!node) return;
    node.textContent = message || "";
    node.className = "status" + (type ? " " + type : "");
  };
  const friendlyError = (error) => {
    const message = error && error.message ? error.message : "Something went wrong. Please try again.";
    if (/invalid login credentials/i.test(message)) return "Email or password is incorrect.";
    if (/user already registered/i.test(message)) return "This email is already registered. Please sign in.";
    if (/password should be at least/i.test(message)) return "Please use a stronger password (at least 8 characters).";
    return message;
  };

  const registerForm = $("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = $("fullName").value.trim();
      const email = $("email").value.trim().toLowerCase();
      const password = $("password").value;
      if (!name || !email || password.length < 8) {
        setStatus("Enter your name, a valid email and a password of at least 8 characters.", "error");
        return;
      }
      const button = registerForm.querySelector("button[type=submit]");
      button.disabled = true;
      button.textContent = "Creating account…";
      setStatus("Please wait while your account is created.");
      try {
        const { data, error } = await client.auth.signUp({
          email, password, options: { data: { full_name: name } }
        });
        if (error) throw error;
        if (data.session && data.user) {
          const { error: profileError } = await client.from("student_profiles").upsert({
            id: data.user.id, full_name: name
          }, { onConflict: "id" });
          if (profileError) throw profileError;
          window.location.assign("dashboard.html");
          return;
        }
        setStatus("Your account request was received. Check your email for the confirmation link, then return here and sign in.", "success");
        registerForm.reset();
      } catch (error) {
        setStatus(friendlyError(error), "error");
      } finally {
        button.disabled = false;
        button.textContent = "Create account";
      }
    });
  }

  const loginForm = $("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = $("email").value.trim().toLowerCase();
      const password = $("password").value;
      const button = loginForm.querySelector("button[type=submit]");
      button.disabled = true;
      button.textContent = "Signing in…";
      setStatus("Checking your account…");
      try {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign("dashboard.html");
      } catch (error) {
        setStatus(friendlyError(error), "error");
      } finally {
        button.disabled = false;
        button.textContent = "Sign in";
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
          window.location.replace("login.html");
          return;
        }
        const { data: userData, error: userError } = await client.auth.getUser();
        if (userError) throw userError;
        const user = userData.user;
        $("accountEmail").textContent = user.email || "Email not available";
        const metaName = user.user_metadata && user.user_metadata.full_name ? user.user_metadata.full_name : "";
        const { data: profile, error: profileError } = await client.from("student_profiles")
          .select("id, full_name, created_at").eq("id", user.id).maybeSingle();
        if (profileError) throw profileError;
        if (!profile) {
          const { error: insertError } = await client.from("student_profiles").insert({
            id: user.id, full_name: metaName || "Student"
          });
          if (insertError) throw insertError;
          $("fullName").value = metaName || "Student";
        } else {
          $("fullName").value = profile.full_name || metaName || "";
          $("memberSince").textContent = profile.created_at
            ? "Member since " + new Date(profile.created_at).toLocaleDateString()
            : "Student account";
        }
        $("dashboard").hidden = false;
        setStatus("You are signed in. Your student profile is connected.", "success");
      } catch (error) {
        setStatus(friendlyError(error), "error");
      }
    })();

    $("profileForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = $("saveProfile");
      button.disabled = true;
      setStatus("Saving your profile…");
      try {
        const { data: userData, error: userError } = await client.auth.getUser();
        if (userError) throw userError;
        const { error } = await client.from("student_profiles").upsert({
          id: userData.user.id, full_name: $("fullName").value.trim()
        }, { onConflict: "id" });
        if (error) throw error;
        setStatus("Your profile has been saved.", "success");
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