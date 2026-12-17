'use strict';

const ALLOWED_MODELS = {
  background_change: "fal-ai/image-editing/background-change",
  background_remove: "fal-ai/bria/background/remove",
  object_remove: "fal-ai/image-editing/object-removal",
  upscale: "fal-ai/seedvr/upscale/image",
  restoration: "fal-ai/image-apps-v2/photo-restoration",
  retouch: "fal-ai/image-editing/retouch",
  relight: "fal-ai/image-apps-v2/relighting",
  color_correction: "fal-ai/image-editing/color-correction"
};

const REQUEST_TIMEOUT_MS = 20000;
const MAX_BODY_BYTES = 5900000;
const MAX_IMAGE_LENGTH = 5500000;
const MAX_PROMPT_LENGTH = 1500;

function fetchWithTimeout(url, options = {}) {
  return fetch(url, {
    ...options,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
}

function isTimeout(error) {
  return error &&
    (error.name === "TimeoutError" || error.name === "AbortError");
}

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

  const readProviderResponse = async (response) => {
    const raw = await response.text();

    try {
      return raw ? JSON.parse(raw) : {};
    } catch {
      return { message: raw.slice(0, 1000) };
    }
  };

  const getProviderError = (result) => {
    const detail =
      result?.detail ||
      result?.message ||
      result?.error ||
      result?.reason ||
      result?.type;

    if (typeof detail === "string") {
      return detail.slice(0, 1000);
    }

    if (detail) {
      try {
        return JSON.stringify(detail).slice(0, 1000);
      } catch {
        return "Provider returned an error.";
      }
    }

    return "Provider returned an error without details.";
  };

  if (event.httpMethod !== "POST") {
    return send(405, {
      success: false,
      error: "Method not allowed"
    });
  }

  // Parse and validate request body.
  let body;
  let rawBody = event.body || "{}";

  try {
    if (event.isBase64Encoded) {
      rawBody = Buffer.from(rawBody, "base64").toString("utf8");
    }

    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      return send(413, {
        success: false,
        error: "Request is too large. Please use an image under 4 MB."
      });
    }

    body = JSON.parse(rawBody);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return send(400, {
        success: false,
        error: "Invalid request body"
      });
    }

  } catch {
    return send(400, {
      success: false,
      error: "Invalid request body"
    });
  }

  // Mainnet release gate.
  // Keep disabled until Pi Mainnet approval and end-to-end testing.
  if (process.env.PI_PHOTO_STUDIO_ENABLED !== "true") {
    return send(503, {
      success: false,
      error: "Photo Studio ابھی Pi Mainnet منظوری اور حتمی جانچ تک بند ہے۔"
    });
  }

  // Verify Pi login session.
  const authHeader =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  const accessToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!accessToken) {
    return send(401, {
      success: false,
      error: "Photo Studio میں استعمال سے پہلے Pi اکاؤنٹ سے لاگ اِن کریں۔"
    });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.FAL_KEY;

  if (!supabaseUrl || !serviceKey) {
    return send(503, {
      success: false,
      error: "Premium access database is not configured."
    });
  }

  if (!apiKey) {
    return send(503, {
      success: false,
      error: "Image service is not configured."
    });
  }

  // Verify Pi user with Pi Mainnet API.
  let piUid;

  try {
    const meResponse = await fetchWithTimeout(
      "https://api.minepi.com/v2/me",
      {
        headers: {
          Authorization: "Bearer " + accessToken
        }
      }
    );

    const me = await meResponse.json().catch(() => ({}));

    if (!meResponse.ok || !me.uid) {
      return send(401, {
        success: false,
        error: "Pi login session is invalid. Please login again."
      });
    }

    piUid = me.uid;

  } catch (error) {
    return send(isTimeout(error) ? 504 : 503, {
      success: false,
      error: isTimeout(error)
        ? "Pi login verification timed out. Please try again."
        : "Could not verify your Pi login right now."
    });
  }

  // Check active Premium subscription.
  let premiumActive = false;

  try {
    const query = new URLSearchParams({
      select: "expires_at",
      pi_uid: "eq." + piUid,
      expires_at: "gt." + new Date().toISOString(),
      limit: "1"
    });

    const subResponse = await fetchWithTimeout(
      supabaseUrl.replace(/\/+$/, "") +
      "/rest/v1/pi_premium_subscriptions?" + query,
      {
        headers: {
          apikey: serviceKey,
          Authorization: "Bearer " + serviceKey,
          "Cache-Control": "no-store"
        }
      }
    );

    const subscriptions = await subResponse.json().catch(() => null);

    if (!subResponse.ok || !Array.isArray(subscriptions)) {
      return send(502, {
        success: false,
        error: "Could not verify Premium access."
      });
    }

    premiumActive = subscriptions.length > 0;

  } catch (error) {
    return send(isTimeout(error) ? 504 : 502, {
      success: false,
      error: isTimeout(error)
        ? "Premium access check timed out. Please try again."
        : "Could not verify Premium access."
    });
  }

  // Free users can only generate images.
  // Editing operations require active Premium.
  if (!premiumActive) {
    if (body.operation !== "generate") {
      return send(403, {
        success: false,
        error: "یہ ایڈیٹنگ ٹول Premium صارفین کے لیے ہے۔ Premium حاصل کرنے کے لیے مرکزی صفحے پر Pi Payment کریں۔"
      });
    }

    if (
      typeof body.prompt !== "string" ||
      !body.prompt.trim() ||
      body.prompt.trim().length > MAX_PROMPT_LENGTH
    ) {
      return send(400, {
        success: false,
        error: "Enter a prompt (maximum 1500 characters)."
      });
    }

    // Validate provider configuration before consuming free credit.
    if (!apiKey) {
      return send(503, {
        success: false,
        error: "Image service is not configured."
      });
    }

    // Atomically consume one free daily credit.
    try {
      const usageResponse = await fetchWithTimeout(
        supabaseUrl.replace(/\/+$/, "") +
        "/rest/v1/rpc/consume_photo_studio_free_credit",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: serviceKey,
            Authorization: "Bearer " + serviceKey
          },
          body: JSON.stringify({
            p_pi_uid: piUid
          })
        }
      );

      const usage = await usageResponse.json().catch(() => null);

      if (
        !usageResponse.ok ||
        !Array.isArray(usage) ||
        !usage[0]
      ) {
        return send(502, {
          success: false,
          error: "Could not check your free daily Photo Studio limit."
        });
      }

      if (usage[0].allowed !== true) {
        return send(429, {
          success: false,
          error: "آپ کے آج کے 2 مفت تصویر بنانے کے مواقع مکمل ہو گئے ہیں۔ تمام ٹولز کے لیے Premium حاصل کریں۔"
        });
      }

    } catch (error) {
      return send(isTimeout(error) ? 504 : 502, {
        success: false,
        error: isTimeout(error)
          ? "Daily Photo Studio limit check timed out. Please try again."
          : "Could not check your free daily Photo Studio limit."
      });
    }
  }

  // =====================================
  // AI PHOTO EDITING
  // =====================================

  if (
    typeof body.operation === "string" &&
    body.operation.length > 0 &&
    body.operation !== "generate"
  ) {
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

    if (image.length > MAX_IMAGE_LENGTH) {
      return send(413, {
        success: false,
        error: "Image is too large. Please use an image under 4 MB."
      });
    }

    const prompt =
      typeof body.prompt === "string"
        ? body.prompt.trim()
        : "";

    if (prompt.length > MAX_PROMPT_LENGTH) {
      return send(400, {
        success: false,
        error: "Prompt must be 1500 characters or less."
      });
    }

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
      payload.upscale_factor =
        [2, 4].includes(Number(body.upscale_factor))
          ? Number(body.upscale_factor)
          : 2;
    }

    if (body.operation === "restoration") {
      payload.enhance_resolution = true;
      payload.fix_colors = true;
      payload.remove_scratches = true;
    }

    if (body.operation === "retouch") {
      payload.guidance_scale = 3.5;
      payload.num_inference_steps = 30;
      payload.enable_safety_checker = true;
      payload.lora_scale = 1;
    }

    if (body.operation === "relight") {
      payload.lighting_style = "natural";
    }

    if (body.operation === "color_correction") {
      payload.guidance_scale = 3.5;
      payload.num_inference_steps = 30;
      payload.output_format = "jpeg";
    }

    try {
      const response = await fetchWithTimeout(
        "https://fal.run/" + model,
        {
          method: "POST",
          headers: {
            Authorization: "Key " + apiKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        }
      );

      const result = await readProviderResponse(response);

      if (!response.ok) {
        const providerError = getProviderError(result);

        console.error("FAL EDIT ERROR:", JSON.stringify({
          status: response.status,
          model,
          detail: providerError
        }));

        return send(
          response.status === 429 ? 429 :
          response.status === 403 ? 403 : 502,
          {
            success: false,
            error: providerError,
            providerStatus: response.status
          }
        );
      }

      const imageUrl =
        result?.images?.[0]?.url ||
        result?.image?.url ||
        result?.output?.url;

      if (
        typeof imageUrl !== "string" ||
        !imageUrl.startsWith("https://")
      ) {
        console.error("FAL EDIT: Unexpected response structure.");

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
      console.error(
        "Photo editing connection error:",
        error.name || "Error"
      );

      return send(isTimeout(error) ? 504 : 502, {
        success: false,
        error: isTimeout(error)
          ? "Image editing timed out. Please try again."
          : "Could not connect to the image provider."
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

  if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
    return send(400, {
      success: false,
      error: "Enter a prompt (maximum 1500 characters)."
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
    const response = await fetchWithTimeout(
      "https://fal.run/" + model,
      {
        method: "POST",
        headers: {
          Authorization: "Key " + apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt,
          image_size: imageSize,
          num_images: 1
        })
      }
    );

    const result = await readProviderResponse(response);

    if (!response.ok) {
      const providerError = getProviderError(result);

      console.error("FAL GENERATION ERROR:", JSON.stringify({
        status: response.status,
        model,
        detail: providerError
      }));

      return send(
        response.status === 429 ? 429 :
        response.status === 403 ? 403 : 502,
        {
          success: false,
          error: providerError,
          providerStatus: response.status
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
      console.error("FAL GENERATION: No valid image in response.");

      return send(502, {
        success: false,
        error: "No image was returned by the model."
      });
    }

    return send(200, {
      success: true,
      prompt,
      model,
      images
    });

  } catch (error) {
    console.error(
      "Photo generation connection error:",
      error.name || "Error"
    );

    return send(isTimeout(error) ? 504 : 502, {
      success: false,
      error: isTimeout(error)
        ? "Image generation timed out. Please try again."
        : "Could not connect to the image provider."
    });
  }
};