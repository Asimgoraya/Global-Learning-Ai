/* Global Learning AI — shared AI request layer.
 * Every AI feature on ai.html uses requestAI(), so endpoint handling,
 * response validation, formatting and errors are maintained in one place.
 */
(function () {
  "use strict";

  // Use the Express endpoint during local development; Netlify Functions in production.
  const isLocalHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const CHAT_ENDPOINT = isLocalHost ? "/api/chat" : "/.netlify/functions/chat";

  function byId(id) {
    return document.getElementById(id);
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (character) {
      return ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[character];
    });
  }

  function formatAIResponse(value) {
    // Escape first so AI output can never inject executable HTML.
    const escaped = escapeHTML(value).replace(/\r\n?/g, "\n");

    function inline(text) {
      return text
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/__(.+?)__/g, "<strong>$1</strong>")
        .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
    }

    const lines = escaped.split("\n");
    const output = [];
    let paragraph = [];
    let listType = null;

    function flushParagraph() {
      if (paragraph.length) {
        output.push("<p>" + inline(paragraph.join(" ")) + "</p>");
        paragraph = [];
      }
    }

    function closeList() {
      if (listType) {
        output.push(listType === "ol" ? "</ol>" : "</ul>");
        listType = null;
      }
    }

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushParagraph();
        closeList();
        continue;
      }

      const heading = line.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        flushParagraph(); closeList();
        const level = Math.min(heading[1].length, 4) + 1;
        output.push(`<h${level}>${inline(heading[2])}</h${level}>`);
        continue;
      }

      if (/^---+$/.test(line) || /^\*\*\*+$/.test(line)) {
        flushParagraph(); closeList(); output.push("<hr>");
        continue;
      }

      const quote = line.match(/^&gt;\s?(.*)$/);
      if (quote) {
        flushParagraph(); closeList();
        output.push("<blockquote>" + inline(quote[1]) + "</blockquote>");
        continue;
      }

      const ordered = line.match(/^\d+[.)]\s+(.+)$/);
      const unordered = line.match(/^[-*+]\s+(.+)$/);
      if (ordered || unordered) {
        flushParagraph();
        const wanted = ordered ? "ol" : "ul";
        if (listType !== wanted) {
          closeList();
          output.push(wanted === "ol" ? "<ol>" : "<ul>");
          listType = wanted;
        }
        output.push("<li>" + inline((ordered || unordered)[1]) + "</li>");
        continue;
      }

      closeList();
      paragraph.push(line);
    }

    flushParagraph();
    closeList();
    return output.join("\n");
  }

  function addOutputActions(answerBox, rawText) {
    const previous = answerBox.parentNode && answerBox.parentNode.querySelector('[data-gla-output-actions="' + answerBox.id + '"]');
    if (previous) previous.remove();
    answerBox.dataset.rawResponse = rawText;

    const actions = document.createElement("div");
    actions.className = "gla-output-actions";
    actions.dataset.glaOutputActions = answerBox.id;

    const label = (key, fallback) => window.glaI18n ? window.glaI18n.t(key) : fallback;
    const copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = label("ai.copyResult", "Copy result");
    copy.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(answerBox.dataset.rawResponse || "");
        } else {
          const temporary = document.createElement("textarea");
          temporary.value = answerBox.dataset.rawResponse || "";
          temporary.setAttribute("readonly", "");
          temporary.style.position = "fixed";
          temporary.style.opacity = "0";
          document.body.appendChild(temporary);
          temporary.select();
          const copied = document.execCommand("copy");
          temporary.remove();
          if (!copied) throw new Error("Copy is unavailable in this browser.");
        }
        copy.textContent = label("ai.copiedResult", "Copied!");
      } catch {
        copy.textContent = label("ai.copyFailed", "Could not copy");
      }
    });

    const download = document.createElement("button");
    download.type = "button";
    download.textContent = label("ai.downloadResult", "Download .txt");
    download.addEventListener("click", () => {
      const blob = new Blob([answerBox.dataset.rawResponse || ""], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = (answerBox.id || "ai-result") + ".txt";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    });

    actions.append(copy, download);
    answerBox.insertAdjacentElement("afterend", actions);
    if (answerBox._glaLanguageHandler) {
      document.removeEventListener("gla:languagechange", answerBox._glaLanguageHandler);
    }
    answerBox._glaLanguageHandler = () => {
      copy.textContent = label("ai.copyResult", "Copy result");
      download.textContent = label("ai.downloadResult", "Download .txt");
    };
    document.addEventListener("gla:languagechange", answerBox._glaLanguageHandler);
  }

  async function requestAI(prompt, answerBox, loadingMessage, errorMessage) {
    if (!answerBox) return;
    answerBox.textContent = loadingMessage || "AI is working...";
    answerBox.setAttribute("aria-live", "polite");
    answerBox.setAttribute("aria-busy", "true");

    try {
      if (!window.glaAuth || !window.glaAuth.configured) {
        throw new Error("Please sign in with your Global Learning AI account to use AI Chat.");
      }
      const { data: sessionData, error: sessionError } = await window.glaAuth.client.auth.getSession();
      const accessToken = sessionData && sessionData.session && sessionData.session.access_token;
      if (sessionError || !accessToken) {
        throw new Error("Your session has expired. Please sign in again.");
      }
      const response = await fetch(CHAT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + accessToken
        },
        body: JSON.stringify({ message: prompt })
      });

      let data;
      try {
        data = await response.json();
      } catch (_) {
        throw new Error("The server returned an unreadable response.");
      }

      if (!response.ok) {
        throw new Error(data && data.error ? data.error : "AI request failed.");
      }
      if (!data || typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error("AI returned an empty response. Please try again.");
      }

      answerBox.innerHTML = formatAIResponse(data.reply);
      addOutputActions(answerBox, data.reply);
      return data.reply;
    } catch (error) {
      answerBox.textContent = (errorMessage ? errorMessage + " " : "") +
        (error && error.message ? error.message : "Please try again.");
      return null;
    } finally {
      answerBox.setAttribute("aria-busy", "false");
    }
  }

  function readValue(id) {
    const field = byId(id);
    return field ? field.value.trim() : "";
  }

  function selectedValue(id, fallback) {
    const field = byId(id);
    return field && field.value ? field.value : fallback;
  }

  window.sendQuestion = function () {
    const question = readValue("user-question");
    if (!question) {
      byId("ai-answer").textContent = "Please enter a question.";
      return;
    }
    const bilingualPrompt =
      "LANGUAGE POLICY: Answer in the same language the learner used in their question. " +
      "If the question is in Urdu, answer in clear, simple, natural Urdu; keep common technical terms in English where that is clearer. " +
      "If the question is in English, answer in English. If the learner explicitly asks for another language, follow that request. " +
      "For mixed Urdu-English questions, use the main language of the question. Explain step by step when useful and do not change the facts.\n\n" +
      "LEARNER QUESTION:\n" + question;
    return requestAI(bilingualPrompt, byId("ai-answer"), "AI is thinking...", "AI could not respond:");
  };

  window.sendWritingQuestion = function () {
    const question = readValue("writing-question");
    const language = selectedValue("writing-language", "English");
    if (!question) {
      byId("writing-answer").textContent = "Please enter text to improve.";
      return;
    }
    return requestAI(
      "MODE: EDIT EXISTING TEXT ONLY. Respond in " + language + ". This Improve Writing button must NEVER create a new email, application, letter, essay, paragraph, speech, story or other document from an instruction.\n" +
      "If the user has pasted actual prose, improve that exact text while preserving its meaning, facts, names, dates and intent. Correct grammar, spelling, punctuation, clarity, tone and flow. Do not add unsupported facts, invented details or bracketed placeholders. Return only the polished text, ready to copy.\n" +
      "If the input is an instruction or request to create something (for example it starts with 'write', 'draft', 'create' or 'prepare') rather than existing text to edit, do not carry out that instruction. Briefly tell the user: 'Please paste the text you want improved. To create a new email, use Write Email; to create an application or letter, use Write Application / Letter.'\n\nTEXT TO IMPROVE:\n" + question,
      byId("writing-answer"), "AI is improving your writing...", "Writing improvement failed:"
    );
  };

  window.writeEmail = function () {
    const details = readValue("writing-question");
    const language = selectedValue("writing-language", "English");
    if (!details) {
      byId("writing-answer").textContent = "Please enter the email details.";
      return;
    }
    return requestAI(
      "MODE: EMAIL ONLY. Draft an email, never an application, admission form, essay or letter. Respond in " + language + ".\n" +
      "Use the stated recipient and purpose. Ask no more than 2 concise questions only if the recipient or purpose is genuinely missing. Do not demand school name, grade, academic year, attachments or sender title unless the user's stated purpose specifically makes that fact essential. If a detail is unknown, phrase the email naturally without it; do not use bracketed placeholders. Never invent names, dates, institutions, facts or attachments.\n" +
      "When enough information exists, write the complete email immediately with a useful subject, greeting, concise body and polite sign-off. Keep it ready to send.\n\nEMAIL DETAILS ONLY:\n" + details,
      byId("writing-answer"), "AI is writing your email...", "Email writing failed:"
    );
  };

  window.writeApplication = function () {
    const details = readValue("writing-question");
    const language = selectedValue("writing-language", "English");
    if (!details) {
      byId("writing-answer").textContent = "Please enter application or letter details.";
      return;
    }
    return requestAI(
      "MODE: FORMAL APPLICATION OR LETTER ONLY. Do not write an email. Respond in " + language + ".\n" +
      "Identify the exact application purpose from the user's details. For a school admission application, the useful details may include school name, grade/program and requested term; ask only for missing details that materially affect the application. For other application types, ask only for the details relevant to that type. Ask at most 3 short questions.\n" +
      "Never switch to email wording or call the result an email. Never invent names, institutions, dates, qualifications, personal history, reasons or attachments. Do not use bracketed placeholders. When sufficient details are supplied, produce a tailored formal application with a relevant subject, respectful salutation, clear request, concise supporting explanation and appropriate closing. Do not require a date, address or recipient name if not supplied; omit them naturally.\n\nAPPLICATION DETAILS ONLY:\n" + details,
      byId("writing-answer"), "AI is writing your application...", "Application writing failed:"
    );
  };

  window.generateScript = function () {
    const contentType = selectedValue("script-type", "YouTube video script");
    const language = selectedValue("script-language", "Urdu");
    const topic = readValue("script-topic");
    if (!topic) {
      byId("script-answer").textContent = "Please enter a topic for your script.";
      return;
    }
    return requestAI(
      "Write a complete " + contentType + " in " + language + ". Topic and instructions:\n" + topic + "\nInclude an engaging opening hook, an organized main section, natural transitions and a strong closing. Make it ready to use or speak on camera.",
      byId("script-answer"), "AI is writing your script...", "Script generation failed:"
    );
  };

  window.sendTechnologyQuestion = function () {
    const question = readValue("technology-question");
    if (!question) {
      byId("technology-answer").textContent = "Please enter your technology question.";
      return;
    }
    return requestAI(
      "Explain this technology in simple, beginner-friendly language. Include: 1. What it is, 2. How it works, 3. Real-life examples, 4. Benefits, 5. Disadvantages, and 6. A short summary. Technology question:\n" + question,
      byId("technology-answer"), "AI is explaining the technology...", "Technology explanation failed:"
    );
  };

  window.sendCreativeIdea = function () {
    const question = readValue("creative-question");
    if (!question) {
      byId("creative-answer").textContent = "Please enter your idea.";
      return;
    }
    return requestAI(
      "Create useful, original creative ideas based on this request. Where relevant, include video concepts, scripts, stories, hooks and practical execution steps:\n" + question,
      byId("creative-answer"), "AI is creating ideas...", "Idea generation failed:"
    );
  };
})();
