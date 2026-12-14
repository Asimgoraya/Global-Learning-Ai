exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json"
  };

  const send = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  // Only POST requests are allowed
  if (event.httpMethod !== "POST") {
    return send(405, {
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    // Check API key
    const apiKey = process.env.FAL_KEY;

    if (!apiKey) {
      console.error("FAL_KEY is missing");

      return send(500, {
        success: false,
        error: "Image service is not configured"
      });
    }

    // Read request body
    const body = JSON.parse(event.body || "{}");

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

    // Validate image size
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

    // Use a fixed model on the server
    const model = "fal-ai/flux/schnell";

    // Send request to fal.ai
    const response = await fetch(
      `https://fal.run/${model}`,
      {
        method: "POST",
        headers: {
          "Authorization": `Key ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt,
          image_size: imageSize,
          num_images: 1
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("fal.ai request failed:", response.status);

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
    console.error("ai-photo-edit error:", error.message);

    return send(500, {
      success: false,
      error: "An internal error occurred"
    });
  }
};