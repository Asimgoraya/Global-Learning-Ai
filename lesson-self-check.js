(function () {
  "use strict";
  // Save only self-check ticks on this device; never store lesson answers or private data.
  const page = (window.location.pathname || "").split("/").pop() || "lesson";
  const key = "gla:self-check:" + page;
  let saved = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(key) || "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};
  } catch (_) { saved = {}; }

  const checks = Array.from(document.querySelectorAll(".self-review input[type='checkbox']"));
  checks.forEach((input, index) => {
    input.checked = saved[String(index)] === true;
    input.addEventListener("change", () => {
      try {
        saved[String(index)] = input.checked;
        window.localStorage.setItem(key, JSON.stringify(saved));
      } catch (_) {
        // The checklist remains usable for this visit if browser storage is unavailable.
      }
    });
  });
})();
