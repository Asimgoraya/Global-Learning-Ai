import flags from './_shared/feature-flags.js';

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3.8-flash';

const MAX_MESSAGE_LENGTH = 12000;
const MAX_BODY_BYTES = 50000;
const REQUEST_TIMEOUT_MS = 25000;

function send(statusCode, data) {
  return new Response(JSON.stringify(data), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });
}

function isTimeout(error) {
  return Boolean(
    error &&
    (
      error.name === 'AbortError' ||
      error.name === 'TimeoutError' ||
      error.code === 'ETIMEDOUT'
    )
  );
}

async function askGemini(message, model, apiKey) {
  // Netlify AI Gateway injects GEMINI_API_KEY and GOOGLE_GEMINI_BASE_URL into
  // modern (v2) functions; the gateway serves the Gemini REST API at that base URL.
  const baseUrl = (process.env.GOOGLE_GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com')
    .replace(/\/+$/, '');
  const url =
    baseUrl + '/v1beta/models/' +
    encodeURIComponent(model) +
    ':generateContent';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: message }]
        }
      ],
      generationConfig: {
        maxOutputTokens: 1024,
        temperature: 0.7
      }
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.error?.message || 'Gemini API request failed.'
    );
    error.status = response.status;
    throw error;
  }

  const reply = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || '')
    .join('')
    .trim();

  if (!reply) {
    throw new Error('Gemini returned an empty response.');
  }

  return reply;
}

export default async function handler(req) {
  if (req.method !== 'POST') {
    return send(405, {
      success: false,
      error: 'Method not allowed.'
    });
  }

  // Hard switch: no Gemini / AI Gateway call (and no AI cost) when chat is switched off
  // (AI_CHAT_ENABLED; see _shared/feature-flags.js).
  if (!flags.isEnabled('aiChat')) {
    return send(503, {
      success: false,
      error: 'The AI assistant is not enabled on this deployment.'
    });
  }

  try {
    const rawBody = await req.text();

    if (!rawBody) {
      return send(400, {
        success: false,
        error: 'Request body is required.'
      });
    }

    if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
      return send(413, {
        success: false,
        error: 'Request body is too large.'
      });
    }

    let body;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return send(400, {
        success: false,
        error: 'Invalid JSON request.'
      });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return send(400, {
        success: false,
        error: 'Invalid JSON request.'
      });
    }

    const message = typeof body.message === 'string'
      ? body.message.trim()
      : '';

    if (!message) {
      return send(400, {
        success: false,
        error: 'Please enter a message.'
      });
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      return send(413, {
        success: false,
        error: `Message is too long. Maximum is ${MAX_MESSAGE_LENGTH} characters.`
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return send(503, {
        success: false,
        error: 'AI assistant is not configured on the server.'
      });
    }

    let reply;

    try {
      reply = await askGemini(message, PRIMARY_MODEL, apiKey);
    } catch (error) {
      const retryableStatuses = [429, 500, 502, 503, 504];

      if (
        !retryableStatuses.includes(error.status) &&
        !isTimeout(error)
      ) {
        throw error;
      }

      reply = await askGemini(message, FALLBACK_MODEL, apiKey);
    }

    return send(200, {
      success: true,
      reply
    });

  } catch (error) {
    console.error('Gemini chat error:', {
      name: error.name,
      status: error.status
    });

    const status = isTimeout(error)
      ? 504
      : (error.status >= 400 && error.status < 500 ? 502 : 503);

    return send(status, {
      success: false,
      error: isTimeout(error)
        ? 'The AI assistant took too long to respond. Please try again.'
        : 'The AI assistant could not respond right now. Please try again.'
    });
  }
}
