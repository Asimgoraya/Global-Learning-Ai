require("dotenv").config();

const express = require("express");

const app = express();

app.use(express.json({ limit: "1mb" }));

// Browser-safe Supabase settings for local development, from SUPABASE_URL and
// SUPABASE_PUBLISHABLE_KEY in .env. Without them, student accounts stay disabled.
const { resolvePublicConfig, renderConfigScript } = require("./scripts/public-config");
const { isEnabled } = require("./netlify/functions/_shared/feature-flags");

app.get("/gla-public-config.js", (req, res) => {
  res.type("application/javascript").set("Cache-Control", "no-store");
  res.send(renderConfigScript(resolvePublicConfig({ ...process.env, CONTEXT: process.env.CONTEXT || "dev" })));
});

app.use(express.static(__dirname, {
  dotfiles: "deny"
}));

const API_KEY = process.env.GEMINI_API_KEY;

async function askGemini(message, model) {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  let response;
  let data;
  try {
    response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": API_KEY
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: message }] }],
        generationConfig: { maxOutputTokens: 1024 }
      })
    });
    data = await response.json().catch(() => ({}));
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const error = new Error(
      data.error?.message || "Gemini API request failed."
    );
    error.status = response.status;
    throw error;
  }

  const reply = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("")
    .trim();

  if (!reply) {
    throw new Error("Gemini returned an empty response.");
  }

  return reply;
}

app.post("/api/chat", async (req, res) => {
  try {
    const message = typeof req.body?.message === "string"
      ? req.body.message.trim()
      : "";

    if (!message) {
      return res.status(400).json({ error: "Please enter a message." });
    }

    if (message.length > 12000) {
      return res.status(413).json({
        error: "Message is too long. Maximum 12000 characters."
      });
    }

    // Same hard switch as the deployed chat function: no AI calls unless AI_CHAT_ENABLED=true.
    if (!isEnabled("aiChat")) {
      return res.status(503).json({
        error: "The AI assistant is not enabled on this deployment."
      });
    }

    if (!API_KEY) {
      return res.status(500).json({
        error: "Gemini API key is missing."
      });
    }

    console.log("Chat request received.");

    let reply;

    try {
      reply = await askGemini(message,"gemini-3.5-flash-lite");
    } catch (error) {
      console.log("Primary model failed:", error.message);

      if (![429, 500, 502, 503, 504].includes(error.status)) {
        throw error;
      }

      console.log("Trying backup model...");

      reply = await askGemini(message, "gemini-3.8-flash");
    }

    console.log("Gemini response received.");

    return res.json({ reply });

  } catch (error) {
    console.error("Server Error:", error.message);

    const status = error.name === "AbortError" ? 504 :
      ([400, 401, 403, 404, 429].includes(error.status) ? error.status : 502);
    return res.status(status).json({
      error: error.name === "AbortError"
        ? "The AI assistant took too long to respond. Please try again."
        : "The AI assistant could not respond right now. Please try again."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Global Learning AI running on port ${PORT}`);
});