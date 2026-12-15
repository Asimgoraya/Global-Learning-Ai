const ALLOWED_MODELS = {
  background_change: "fal-ai/image-editing/background-change",
  background_remove: "fal-ai/bria/background/remove",
  object_remove: "fal-ai/image-editing/object-removal",
  upscale: "fal-ai/seedvr/upscale/image"
};

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  const send = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  if (event.httpMethod !== "POST") {
    return send(405, {
      success: false,
      error: "Method not allowed"
    });
  }

  let body;

  try {
    body = JSON.parse(event.body || "{}");
  } catch (_) {
    return send(400, {
      success: false,
      error: "Invalid request body"
    });
  }

  const apiKey = process.env.FAL_KEY;

  if (!apiKey) {
    console.error("FAL_KEY is missing");
    return send(503, {
      success: false,
      error: "Image service is not configured"
    });
  }

  // =====================================
  // AI PHOTO EDITING
  // =====================================

  if (typeof body.operation === "string" && body.operation.length > 0) {

    if (process.env.PHOTO_STUDIO_ENABLED !== "true") {
      return send(503, {
        success: false,
        error: "AI Photo Studio processing is not enabled yet."
      });
    }

    const model = ALLOWED_MODELS[body.operation];

    if (!model) {
      return send(400, {
        success: false,
        error: "Choose a supported photo operation."
      });
    }

    const image = body.image;

    if (
      typeof image !== "string" ||
      !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)
    ) {
      return send(400, {
        success: false,
        error: "Upload a valid PNG, JPG or WebP image."
      });
    }

    if (image.length > 5500000) {
      return send(413, {
        success: false,
        error: "Image is too large. Please use an image under 4 MB."
      });
    }

    const prompt =
      typeof body.prompt === "string"
        ? body.prompt.trim().slice(0, 700)
        : "";

    const payload = {
      image_url: image
    };

    if (
      body.operation === "background_change" ||
      body.operation === "object_remove"
    ) {
      if (!prompt) {
        return send(400, {
          success: false,
          error: "Please describe the image editing instruction."
        });
      }

      payload.prompt = prompt;
    }

    if (body.operation === "upscale") {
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
        return send(response.status >= 500 ? 502 : response.status, {
          success: false,
          error: result.detail || result.message ||
            "The image provider could not process this request."
        });
      }

      const imageUrl =
        result?.images?.[0]?.url ||
        result?.image?.url;

      if (
        typeof imageUrl !== "string" ||
        !/^https:\/\//.test(imageUrl)
      ) {
        return send(502, {
          success: false,
          error: "The provider returned an unexpected image result."
        });
      }

      return send(200, {
        success: true,
        imageUrl,
        operation: body.operation
      });

    } catch (error) {
      console.error("Photo editing error:", error.message);

      return send(502, {
        success: false,
        error: "Could not connect to the image provider. Please try again."
      });
    }
  }

  // =====================================
  // AI PHOTO GENERATION
  // =====================================

  const prompt =
    typeof body.prompt === "string"
      ? body.prompt.trim()
      : "";

  if (!prompt || prompt.length > 1500) {
    return send(400, {
      success: false,
      error: "Enter a prompt (maximum 1500 characters)"
    });
  }

  const allowedSizes = [
    "square",
    "square_hd",
    "portrait_4_3",
    "portrait_16_9",
    "landscape_4_3",
    "landscape_16_9"
  ];

  const imageSize = allowedSizes.includes(body.image_size)
    ? body.image_size
    : "square";

  const model = "fal-ai/flux/schnell";

  try {
    const response = await fetch(
      "https://fal.run/" + model,
      {
        method: "POST",
        headers: {
          "Authorization": "Key " + apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt,
          image_size: imageSize,
          num_images: 1
        })
      }
    );

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error("fal.ai generation failed:", response.status);

      return send(
        response.status === 429 ? 429 : 502,
        {
          success: false,
          error: "Image generation failed. Please try again."
        }
      );
    }

    const images = Array.isArray(result.images)
      ? result.images
          .filter(image =>
            image &&
            typeof image.url === "string" &&
            image.url.startsWith("https://")
          )
          .map(image => ({
            url: image.url,
            width: image.width || null,
            height: image.height || null
          }))
      : [];

    if (images.length === 0) {
      return send(502, {
        success: false,
        error: "No image was returned by the model"
      });
    }

    return send(200, {
      success: true,
      prompt,
      model,
      images
    });

  } catch (error) {
    console.error("Photo generation error:", error.message);

    return send(500, {
      success: false,
      error: "An internal error occurred"
    });
  }
};