'use strict';

// Hard, fail-closed switches for features that cost money or move real funds.
// A feature runs ONLY when its variable is exactly "true" (case-insensitive, trimmed).
// Unset, empty, "false" or any other value keeps it OFF, in every deploy context.
const FLAGS = Object.freeze({
  photoStudio: 'PHOTO_STUDIO_ENABLED',     // AI Photo Studio (paid FAL image calls)
  aiChat: 'AI_CHAT_ENABLED',               // Chat / Netlify AI Gateway / Gemini calls
  piMainnet: 'PI_MAINNET_ENABLED',         // Real Pi Mainnet payment approve/complete/cancel
  videoStudio: 'PI_VIDEO_STUDIO_ENABLED',  // AI Video generation (paid FAL video calls)
  paddleBilling: 'PADDLE_BILLING_ENABLED', // Paddle billing
  translation: 'TRANSLATION_ADAPTER_ENABLED' // Machine-translation adapter
});

function isEnabled(name, env = process.env) {
  const variable = FLAGS[name];
  if (!variable) throw new Error('Unknown feature flag: ' + name);
  return String(env[variable] || '').trim().toLowerCase() === 'true';
}

module.exports = { FLAGS, isEnabled };
