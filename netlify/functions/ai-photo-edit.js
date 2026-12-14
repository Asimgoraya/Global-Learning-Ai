const ALLOWED_MODELS = {
  background_change: "fal-ai/image-editing/background-change",
  background_remove: "fal-ai/bria/background/remove",
  object_remove: "fal-ai/image-editing/object-removal",
  upscale: "fal-ai/seedvr/upscale/image"
};

exports.handler = async function(event) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  const reply = (statusCode, body) => ({
    statusCode,
    headers,
    body: JSON.stringify(body)
  });

  if (event.httpMethod !== "POST") {
    return reply(405, { error: "Method not allowed." });
  }

  if (process.env.PHOTO_STUDIO_ENABLED !== "true") {
    return reply(503, {
      error: "AI Photo Studio processing is not enabled yet. Provider setup and usage safeguards are pending."
    });
  }

  const apiKey = process.env.FAL_KEY;
  if (!apiKey) {
    return reply(503, { error: "Photo AI provider key is not configured on the server." });
  }

  let input;
  try {
    input = JSON.parse(event.body || "{}");
  } catch (_) {
    return reply(400, { error: "Invalid request body." });
  }

  const model = ALLOWED_MODELS[input.operation];
  if (!model) {
    return reply(400, { error: "Choose a supported photo operation." });
  }

  const image = input.image;
  if (typeof image !== "string" ||
      !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) {
    return reply(400, { error: "Upload a valid PNG, JPG or WebP image." });
  }

  if (image.length > 5_500_000) {
    return reply(413, { error: "Image is too large. Please use an image under 4 MB." });
  }

  const prompt = typeof input.prompt === "string" ? input.prompt.trim().slice(0, 700) : "";
  const payload = { image_url: image };

  if (input.operation === "background_change") {
    if (!prompt) return reply(400, { error: "Describe the new background." });
    payload.prompt = prompt;
  }
  if (input.operation === "object_remove") {
    if (!prompt) return reply(400, { error: "Describe the object to remove." });
    payload.prompt = prompt;
  }
  if (input.operation === "upscale") {
    payload.upscale_factor = 2;
  }

  try {
    const response = await fetch("https://fal.run/" + model, {
      method: "POST",
      headers: {
        "Authorization": "Key " + apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return reply(response.status >= 500 ? 502 : response.status, {
        error: result.detail || result.message || "The image provider could not process this request."
      });
    }

    const imageUrl = result && result.images && result.images[0] && result.images[0].url;
    if (typeof imageUrl !== "string" || !/^https:\/\//.test(imageUrl)) {
      return reply(502, { error: "The provider returned an unexpected image result." });
    }

    return reply(200, { imageUrl, operation: input.operation });
  } catch (_) {
    return reply(502, { error: "Could not connect to the image provider. Please try again." });
  }
};
