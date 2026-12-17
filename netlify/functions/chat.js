const PRIMARY_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3.8-flash";
const MAX_MESSAGE_LENGTH = 12000;

async function askGemini(message, model, apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  let response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: message }] }],
          generationConfig: { maxOutputTokens: 1024 }
        })
      }
    );
  } finally {
    clearTimeout(timeout);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error?.message || "Gemini API request failed.");
    error.status = response.status;
    throw error;
  }

  const reply = data.candidates?.[0]?.content?.parts
    ?.map(part => typeof part.text === "string" ? part.text : "")
    .join("")
    .trim();
  if (!reply) throw new Error("Gemini returned an empty response.");
  return reply;
}

exports.handler = async function (event) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };
  const send = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });

  if (event.httpMethod !== "POST") return send(405, { error: "Method not allowed." });

  let body;
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : (event.body || "{}");
    body = JSON.parse(raw);
  } catch {
    return send(400, { error: "Invalid request body." });
  }

  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) return send(400, { error: "Please enter a message." });
  if (message.length > MAX_MESSAGE_LENGTH) {
    return send(413, { error: `Message is too long. Maximum ${MAX_MESSAGE_LENGTH} characters.` });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return send(503, { error: "AI assistant is not configured on the server." });

  try {
    let reply;
    try {
      reply = await askGemini(message, PRIMARY_MODEL, apiKey);
    } catch (error) {
      if (![429, 500, 502, 503, 504].includes(error.status)) throw error;
      reply = await askGemini(message, FALLBACK_MODEL, apiKey);
    }
    return send(200, { reply });
  } catch (error) {
    console.error("Gemini chat error:", error.name || "Error", error.status || "");
    const status = error.name === "AbortError" ? 504 :
      ([400, 401, 403, 404, 429].includes(error.status) ? error.status : 502);
    return send(status, {
      error: error.name === "AbortError"
        ? "The AI assistant took too long to respond. Please try again."
        : "The AI assistant could not respond right now. Please try again."
    });
  }
};
