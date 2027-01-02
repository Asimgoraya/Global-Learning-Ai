(function () {
  "use strict";

  const LESSONS = {
    "Computer-Lesson1.html": { id: "computer-lesson1", course: "computer" },
    "Computer-Lesson2.html": { id: "computer-lesson2", course: "computer" },
    "Computer-Lesson3.html": { id: "computer-lesson3", course: "computer" },
    "lesson1.html": { id: "ai-lesson1", course: "ai" },
    "Lesson2.html": { id: "ai-lesson2", course: "ai" },
    "Lesson3.html": { id: "ai-lesson3", course: "ai" },
    "English-Lesson1.html": { id: "english-lesson1", course: "english" },
    "English-Lesson2.html": { id: "english-lesson2", course: "english" },
    "English-Lesson3.html": { id: "english-lesson3", course: "english" },
    "Digital-Lesson1.html": { id: "digital-lesson1", course: "digital" },
    "Digital-Lesson2.html": { id: "digital-lesson2", course: "digital" },
    "Digital-Lesson3.html": { id: "digital-lesson3", course: "digital" },
    "Modern-AI-Lesson1.html": { id: "modern-ai-lesson1", course: "modern-ai" },
    "Modern-AI-Lesson2.html": { id: "modern-ai-lesson2", course: "modern-ai" },
    "Modern-AI-Lesson3.html": { id: "modern-ai-lesson3", course: "modern-ai" },
    "Modern-AI-Lesson4.html": { id: "modern-ai-lesson4", course: "modern-ai" },
    "Modern-AI-Lesson5.html": { id: "modern-ai-lesson5", course: "modern-ai" },
    "Modern-AI-Lesson6.html": { id: "modern-ai-lesson6", course: "modern-ai" },
    "Python-Lesson1.html": { id: "python-lesson1", course: "python" },
    "Python-Lesson2.html": { id: "python-lesson2", course: "python" },
    "Python-Lesson3.html": { id: "python-lesson3", course: "python" },
    "Python-Lesson4.html": { id: "python-lesson4", course: "python" },
    "Python-Lesson5.html": { id: "python-lesson5", course: "python" },
    "Python-Lesson6.html": { id: "python-lesson6", course: "python" },
    "Cybersecurity-Lesson1.html": { id: "cybersecurity-lesson1", course: "cybersecurity" },
    "Cybersecurity-Lesson2.html": { id: "cybersecurity-lesson2", course: "cybersecurity" },
    "Cybersecurity-Lesson3.html": { id: "cybersecurity-lesson3", course: "cybersecurity" },
    "Data-Literacy-Lesson1.html": { id: "data-literacy-lesson1", course: "data-literacy" },
    "Data-Literacy-Lesson2.html": { id: "data-literacy-lesson2", course: "data-literacy" },
    "Data-Literacy-Lesson3.html": { id: "data-literacy-lesson3", course: "data-literacy" },
    "Web-Development-Lesson1.html": { id: "web-development-lesson1", course: "web-development" },
    "Web-Development-Lesson2.html": { id: "web-development-lesson2", course: "web-development" },
    "Web-Development-Lesson3.html": { id: "web-development-lesson3", course: "web-development" },
    "Freelancing-Lesson1.html": { id: "freelancing-lesson1", course: "freelancing" },
    "Freelancing-Lesson2.html": { id: "freelancing-lesson2", course: "freelancing" },
    "Freelancing-Lesson3.html": { id: "freelancing-lesson3", course: "freelancing" },
    "Digital-Marketing-Lesson1.html": { id: "digital-marketing-lesson1", course: "digital-marketing" },
    "Digital-Marketing-Lesson2.html": { id: "digital-marketing-lesson2", course: "digital-marketing" },
    "Digital-Marketing-Lesson3.html": { id: "digital-marketing-lesson3", course: "digital-marketing" },
  };
  const COURSES = [
    { id: "computer", key: "progress.course.computer", total: 3 },
    { id: "ai", key: "progress.course.ai", total: 3 },
    { id: "english", key: "progress.course.english", total: 3 },
    { id: "digital", key: "progress.course.digital", total: 3 },
    { id: "modern-ai", key: "progress.course.modernAI", total: 6 },
    { id: "python", key: "progress.course.python", total: 6 },
    { id: "cybersecurity", key: "progress.course.cybersecurity", total: 3 },
    { id: "data-literacy", key: "progress.course.dataLiteracy", total: 3 },
    { id: "web-development", key: "progress.course.webDevelopment", total: 3 },
    { id: "freelancing", key: "progress.course.freelancing", total: 3 },
    { id: "digital-marketing", key: "progress.course.digitalMarketing", total: 3 }
  ];
  const client = () => window.glaAuth && window.glaAuth.configured ? window.glaAuth.client : null;
  const t = (key, params, fallback) => window.glaI18n
    ? window.glaI18n.t(key, params, fallback)
    : (fallback || key);
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const withTimeout = (promise, label) => Promise.race([
    promise,
    new Promise((_, reject) => window.setTimeout(() => reject(new Error(label + " timed out")), 12000))
  ]);
  const courseFor = (lessonId) => COURSES.find((course) => lessonId.startsWith(course.id + "-"));

  async function loadLessonProgress() {
    // Netlify serves lesson files through clean URLs (for example
    // /modern-ai-lesson5), while local/static links may retain the .html suffix.
    // Resolve both forms case-insensitively so the progress UI mounts on every route.
    const page = ((window.location.pathname || "").split("/").pop() || "").toLowerCase().replace(/\.html$/i, "");
    const lessonEntry = Object.entries(LESSONS).find(([filename]) =>
      filename.toLowerCase().replace(/\.html$/i, "") === page
    );
    const lesson = lessonEntry ? lessonEntry[1] : null;
    if (!lesson) return;
    const mount = document.querySelector("main") || document.querySelector(".container") || document.querySelector(".wrap") || document.body;
    if (!mount) return;

    const card = el("section", "gla-progress-card");
    card.setAttribute("aria-labelledby", "glaLessonProgressTitle");
    const heading = el("h2", "gla-progress-heading", t("progress.lessonTitle", null, "Lesson progress"));
    heading.id = "glaLessonProgressTitle";
    const status = el("p", "gla-progress-status", t("progress.loading", null, "Checking your saved progress…"));
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const actions = el("div", "gla-progress-actions");
    const button = el("button", "gla-progress-button", t("progress.markComplete", null, "Mark lesson complete"));
    button.type = "button";
    button.disabled = true;
    const login = el("a", "gla-progress-login", t("progress.signIn", null, "Sign in to save progress"));
    login.hidden = true;
    actions.append(button, login);
    card.append(heading, status, actions);
    const hero = mount.querySelector(".hero");
    const title = mount.querySelector("h1");
    if (hero && mount.contains(hero)) hero.insertAdjacentElement("afterend", card);
    else if (title && mount.contains(title)) title.insertAdjacentElement("afterend", card);
    else mount.insertBefore(card, mount.firstChild);
    const fallback = document.getElementById("gla-progress-fallback");
    if (fallback) fallback.remove();

    let completed = false;
    let busy = false;
    let state = "loading";
    const render = () => {
      heading.textContent = t("progress.lessonTitle", null, "Lesson progress");
      button.textContent = completed
        ? t("progress.markIncomplete", null, "Undo completion")
        : t("progress.markComplete", null, "Mark lesson complete");
      login.textContent = t("progress.signIn", null, "Sign in to save progress");
      const messages = {
        loading: ["progress.loading", "Checking your saved progress…"],
        signedOut: ["progress.signedOut", "Sign in to save and view your lesson progress."],
        unavailable: ["progress.accountsUnavailable", "Progress saving is unavailable on this preview."],
        error: ["progress.loadError", "Could not load your progress. Please try again."],
        saving: ["progress.saving", "Saving your progress…"],
        saved: ["progress.saved", "Your lesson progress has been saved."],
        saveError: ["progress.saveError", "Could not save your progress. Please try again."],
        removed: ["progress.removed", "Lesson completion was removed."]
      };
      if (messages[state]) status.textContent = t(messages[state][0], null, messages[state][1]);
      else status.textContent = completed
        ? t("progress.completed", null, "This lesson is marked complete.")
        : t("progress.notCompleted", null, "You have not marked this lesson complete yet.");
    };
    const refresh = async () => {
      const supabase = client();
      if (!supabase) {
        button.hidden = true;
        state = "unavailable";
        render();
        return;
      }
      try {
        const { data: sessionData, error: sessionError } = await withTimeout(supabase.auth.getSession(), "Account check");
        if (sessionError) throw sessionError;
        if (!sessionData || !sessionData.session) {
          button.hidden = true;
          login.hidden = false;
          login.href = window.glaAuth.loginUrl(window.glaAuth.currentPage());
          state = "signedOut";
          render();
          return;
        }
        login.hidden = true;
        button.hidden = false;
        const { data, error } = await withTimeout(supabase.from("student_lesson_progress")
          .select("lesson_id,completed_at").eq("lesson_id", lesson.id).maybeSingle(), "Progress load");
        if (error) throw error;
        completed = Boolean(data);
        state = "ready";
        button.disabled = false;
        render();
      } catch (error) {
        button.disabled = true;
        state = "error";
        render();
      }
    };

    button.addEventListener("click", async () => {
      if (busy) return;
      const supabase = client();
      if (!supabase) return;
      busy = true;
      button.disabled = true;
      state = "saving";
      render();
      try {
        const { data: sessionData, error: sessionError } = await withTimeout(supabase.auth.getSession(), "Account check");
        if (sessionError) throw sessionError;
        if (!sessionData || !sessionData.session) {
          window.location.assign(window.glaAuth.loginUrl(window.glaAuth.currentPage()));
          return;
        }
        const result = completed
          ? await withTimeout(supabase.from("student_lesson_progress").delete().eq("lesson_id", lesson.id), "Progress update")
          : await withTimeout(supabase.from("student_lesson_progress").insert({ lesson_id: lesson.id }), "Progress update");
        if (result.error) throw result.error;
        completed = !completed;
        state = completed ? "saved" : "removed";
        render();
      } catch (error) {
        state = "error";
        render();
      } finally {
        busy = false;
        button.disabled = false;
      }
    });
    if (window.glaI18n && window.glaI18n.onChange) window.glaI18n.onChange(render);
    await refresh();
  }

  async function loadDashboardProgress() {
    const target = document.getElementById("learningProgressCourses");
    const panel = document.getElementById("learningProgress");
    if (!target || !panel) return;
    const supabase = client();
    if (!supabase) {
      target.textContent = t("progress.accountsUnavailable", null, "Progress saving is unavailable on this preview.");
      return;
    }
    try {
      const { data: sessionData, error: sessionError } = await withTimeout(supabase.auth.getSession(), "Account check");
      if (sessionError) throw sessionError;
      if (!sessionData || !sessionData.session) return;
      const { data, error } = await withTimeout(supabase.from("student_lesson_progress")
        .select("lesson_id,completed_at"), "Dashboard progress load");
      if (error) throw error;
      const done = new Set((data || []).map((row) => row.lesson_id));
      const render = () => {
        target.replaceChildren();
        const totalDone = done.size;
        const summary = el("p", "gla-progress-summary", t("progress.totalSummary", { completed: totalDone, total: 39 }, "{completed} of {total} lessons completed"));
        target.append(summary);
        for (const course of COURSES) {
          const count = [...done].filter((id) => id.startsWith(course.id + "-")).length;
          const item = el("div", "gla-course-progress");
          const top = el("div", "gla-course-progress-top");
          const name = el("strong", "", t(course.key, null, course.id));
          const percent = Math.round((count / course.total) * 100);
          const amount = el("span", "", t("progress.courseSummary", { completed: count, total: course.total, percent }, "{completed} of {total} lessons ({percent}%)"));
          const bar = el("progress", "gla-course-progress-bar");
          bar.max = course.total;
          bar.value = count;
          bar.setAttribute("aria-label", t(course.key, null, course.id) + " " + count + "/" + course.total);
          top.append(name, amount);
          item.append(top, bar);
          target.append(item);
        }
      };
      render();
      if (window.glaI18n && window.glaI18n.onChange) window.glaI18n.onChange(render);
    } catch (error) {
      target.textContent = t("progress.loadError", null, "Could not load your progress. Please try again.");
    }
  }

  const start = async () => {
    // Render progress immediately; remote locale loading must not block account detection.
    await Promise.all([loadLessonProgress(), loadDashboardProgress()]);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();