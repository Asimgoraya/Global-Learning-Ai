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

  async function requestAI(prompt, answerBox, loadingMessage, errorMessage) {
    if (!answerBox) return;
    answerBox.textContent = loadingMessage || "AI is working...";
    answerBox.setAttribute("aria-live", "polite");
    answerBox.setAttribute("aria-busy", "true");

    try {
      const response = await fetch(CHAT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
    return requestAI(question, byId("ai-answer"), "AI is thinking...", "AI could not respond:");
  };

  window.sendWritingQuestion = function () {
    const question = readValue("writing-question");
    const language = selectedValue("writing-language", "English");
    if (!question) {
      byId("writing-answer").textContent = "Please enter text to improve.";
      return;
    }
    return requestAI(
      "TASK: Help with the user's writing request in " + language + ".\n" +
      "FIRST IDENTIFY THE INTENT. If the input is an instruction or request to CREATE writing (for example, it begins with write, draft, create, prepare, or asks for a paragraph, essay, speech, story, or description), fulfill that request directly. Do not ask the user to paste text in that case. If the input is existing prose that they want improved, edit that prose while preserving its meaning and facts.\n" +
      "CREATION RULES: Follow the requested topic, format, length and tone. Produce polished, useful content, not an explanation of how to write it. Do not invent personal facts, names, dates or real-world claims.\n" +
      "EDITING RULES: Preserve the original meaning, facts, names, dates and intent. Correct grammar, spelling, punctuation, clarity and flow. Do not add unsupported facts.\n" +
      "OUTPUT: Return the requested or improved writing first, ready to copy. Add at most 2 brief notes only if useful. Ask a question only when the request genuinely cannot be completed without essential missing information.\n\nUSER REQUEST OR TEXT:\n" + question,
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
      "TASK: Draft a specific, professional email in " + language + " using the user's details below.\n" +
      "STRICT RULES: Do not produce a generic sample email. Do not invent names, dates, organizations, reasons, promises, attachments or facts. Do not insert bracketed placeholders such as [Your Name] or [Recipient]. Use only details supplied by the user.\n" +
      "If the purpose or essential details are missing, ask up to 3 short, specific questions instead of drafting an incomplete email. Otherwise write a ready-to-send email with a relevant subject, greeting, concise body and courteous closing. Keep it natural and tailored to the stated purpose.\n\nUSER DETAILS:\n" + details,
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
      "TASK: Write a formal application or letter in " + language + " based strictly on the user's stated purpose and details.\n" +
      "STRICT RULES: Never return a generic statement of purpose or unrelated essay. Do not invent the recipient, institution, position, dates, qualifications, personal history, reasons or supporting documents. Do not use generic bracketed placeholders such as [Your Name], [Address] or [Institution].\n" +
      "If the recipient, purpose or key facts needed for a proper application are missing, ask up to 3 short, specific questions first; do not draft until enough information is available. If enough information is provided, create a tailored, complete letter with recipient (only if supplied), date (only if supplied), relevant subject, respectful salutation, clear request and appropriate closing. Keep the tone formal and concise.\n\nUSER DETAILS:\n" + details,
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
