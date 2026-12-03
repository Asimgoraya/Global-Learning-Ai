require("dotenv").config();

const express = require("express");

const app = express();

app.use(express.json({ limit: "1mb" }));

app.use(express.static(__dirname, {
  dotfiles: "deny"
}));

const API_KEY = process.env.GEMINI_API_KEY;

async function askGemini(message, model) {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": API_KEY
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: message }]
        }
      ],
      generationConfig: {
        maxOutputTokens: 1024
      }
    })
  });

  const data = await response.json();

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
    const message = req.body.message;

    if (!message || !message.trim()) {
      return res.status(400).json({
        error: "Please enter a message."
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

    return res.status(error.status || 500).json({
      error: error.message || "AI assistant could not respond."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Global Learning AI running on port ${PORT}`);
});