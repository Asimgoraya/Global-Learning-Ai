'use strict';

const { isEnabled } = require("./_shared/feature-flags");
const { resolveServerSupabase, isServiceKeyRejected } = require("./_shared/server-supabase");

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

  // The provider's own text can describe our account (balance, lock, key), so it is only logged.
  const sendProviderError = (label, response, result, model) => {
    console.error(label, JSON.stringify({
      status: response.status,
      model,
      detail: getProviderError(result)
    }));

    if (response.status === 429) {
      return send(429, {
        success: false,
        error: "The image service is busy right now. Please try again in a few minutes."
      });
    }

    if (response.status === 400 || response.status === 422) {
      return send(422, {
        success: false,
        error: "The image service could not use this image or description. Please change it and try again."
      });
    }

    return send(502, {
      success: false,
      error: "The image service could not complete this request right now. Please try again later."
    });
  };

  if (event.httpMethod !== "POST") {
    return send(405, {
      success: false,
      error: "Method not allowed"
    });
  }

  // Hard switch: no account lookup, credit use or paid image call when Photo Studio is switched off
  // (PHOTO_STUDIO_ENABLED; see _shared/feature-flags.js).
  if (!isEnabled("photoStudio")) {
    return send(503, {
      success: false,
      error: "AI Photo Studio is not enabled on this deployment."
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

  // Authenticate with the user's Global Learning AI account (Supabase Auth).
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
      error: "Please sign in with your Global Learning AI account first."
    });
  }

  const db = resolveServerSupabase();
  const supabaseUrl = db.url;
  const serviceKey = db.serviceKey;
  const apiKey = process.env.FAL_KEY;

  if (!db.ok) {
    return send(503, {
      success: false,
      error: "Account service is not configured."
    });
  }

  if (!apiKey) {
    return send(503, {
      success: false,
      error: "Image service is not configured."
    });
  }

  // Validate the bearer token against Supabase Auth; never trust client-supplied user IDs.
  let userId;

  try {
    const userResponse = await fetchWithTimeout(
      supabaseUrl.replace(/\/+$/, "") + "/auth/v1/user",
      {
        headers: {
          apikey: serviceKey,
          Authorization: "Bearer " + accessToken
        }
      }
    );

    if (isServiceKeyRejected(userResponse)) {
      return send(503, {
        success: false,
        error: "Account service is not configured."
      });
    }

    const user = await userResponse.json().catch(() => ({}));

    if (!userResponse.ok || !user.id) {
      return send(401, {
        success: false,
        error: "Your session is invalid or expired. Please sign in again."
      });
    }

    userId = user.id;
  } catch (error) {
    return send(isTimeout(error) ? 504 : 503, {
      success: false,
      error: isTimeout(error)
        ? "Account verification timed out. Please try again."
        : "Could not verify your account right now."
    });
  }

  // All Photo Studio users use the same Global Learning AI account and plan system.
  // Free users receive 2 daily credits; Global Plus users receive 20.
  // Returns { credit } when a use was granted, otherwise { failure } with the response to send.
  const consumePhotoCredit = async () => {
    try {
      const response = await fetchWithTimeout(
        supabaseUrl.replace(/\/+$/, "") +
          "/rest/v1/rpc/consume_photo_studio_credit",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: serviceKey,
            Authorization: "Bearer " + serviceKey
          },
          body: JSON.stringify({ p_user_id: userId })
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !Array.isArray(result) || !result[0]) {
        console.error("Photo Studio allowance check failed:", response.status);
        return { failure: send(503, {
          success: false,
          error: "Could not check your Photo Studio allowance right now. Please try again later."
        }) };
      }

      if (result[0].allowed !== true) {
        return { failure: send(429, {
          success: false,
          error: "Your daily Photo Studio allowance has been used. Please try again tomorrow or choose Global Plus."
        }) };
      }

      return { credit: result[0] };
    } catch (error) {
      console.error("Photo Studio allowance check failed:", error.name || "Error");
      return { failure: send(isTimeout(error) ? 504 : 503, {
        success: false,
        error: "Could not check your Photo Studio allowance right now. Please try again later."
      }) };
    }
  };

  // Refund only definitive provider rejections (400/422/429). Timeouts and 5xx
  // responses are ambiguous and may have completed work, so their credits stay consumed.
  const refundPhotoCredit = async () => {
    try {
      const response = await fetchWithTimeout(
        supabaseUrl.replace(/\\/+$/, "") + "/rest/v1/rpc/refund_photo_studio_credit",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: serviceKey,
            Authorization: "Bearer " + serviceKey
          },
          body: JSON.stringify({ p_user_id: userId })
        }
      );
      const result = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(result) || !result[0] || result[0].refunded !== true) {
        console.error("Photo Studio credit refund could not be confirmed:", response.status);
      }
    } catch (error) {
      console.error("Photo Studio credit refund failed:", error.name || "Error");
    }
  };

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
      const { credit, failure } = await consumePhotoCredit();
      if (failure) return failure;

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
        if ([400, 422, 429].includes(response.status)) await refundPhotoCredit();
        return sendProviderError("FAL EDIT ERROR:", response, result, model);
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
        operation: body.operation,
        remaining: credit.remaining,
        plan: credit.plan_code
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
    const { credit, failure } = await consumePhotoCredit();
    if (failure) return failure;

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
      if ([400, 422, 429].includes(response.status)) await refundPhotoCredit();
      return sendProviderError("FAL GENERATION ERROR:", response, result, model);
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
      images,
      remaining: credit.remaining,
      plan: credit.plan_code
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