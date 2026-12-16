async function askGemini(message, model, apiKey) {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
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

    let data;
    try {
      data = await response.json();
    } catch {
      const error = new Error("Gemini returned an unreadable response.");
      error.status = response.status || 502;
      throw error;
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
  } catch (error) {
    if (error.name === "AbortError") {
      const timeoutError = new Error("Gemini request timed out. Please try again.");
      timeoutError.status = 504;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method not allowed." })
    };
  }

  try {
    const rawBody = event.body || "";
    if (typeof rawBody !== "string" || rawBody.length > 50000) {
      return {
        statusCode: 413,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        body: JSON.stringify({ error: "Your request is too large. Please shorten your message." })
      };
    }

    let body;
    try {
      body = JSON.parse(rawBody || "{}");
    } catch {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        body: JSON.stringify({ error: "Invalid request body." })
      };
    }

    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        body: JSON.stringify({ error: "Please enter a message." })
      };
    }
    if (message.length > 12000) {
      return {
        statusCode: 413,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        body: JSON.stringify({ error: "Please keep your message under 12,000 characters." })
      };
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "Gemini API key is missing." })
      };
    }

    let reply;

    try {
      reply = await askGemini(
        message,
        "gemini-3.5-flash-lite",
        apiKey
      );
    } catch (error) {
      if (![429, 500, 502, 503, 504].includes(error.status)) {
        throw error;
      }

      reply = await askGemini(
        message,
        "gemini-3.8-flash",
        apiKey
      );
    }

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      },
      body: JSON.stringify({ reply })
    };

  } catch (error) {
    return {
      statusCode: error.status || 500,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        error: error.message || "AI assistant could not respond."
      })
    };
  }
};
