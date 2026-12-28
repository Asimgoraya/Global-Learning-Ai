'use strict';

const { readRecordedDeployContext } = require('./server-supabase');

// Hard switches for features that cost money or move real funds.
// A feature runs when its variable is exactly "true" (case-insensitive, trimmed). Any other set
// value (including empty) turns it OFF in every deploy context.
// An UNSET variable is OFF everywhere, except that the features in ON_WHEN_UNSET_IN_PRODUCTION
// stay on in the recorded production context: they were live there before these switches
// existed, so shipping the switches must not turn them off. Set "false" to turn one off.
// Pi Mainnet is deliberately not in that list: real payments need an explicit "true" everywhere.
const FLAGS = Object.freeze({
  photoStudio: 'PHOTO_STUDIO_ENABLED',     // AI Photo Studio (paid FAL image calls)
  aiChat: 'AI_CHAT_ENABLED',               // Chat / Netlify AI Gateway / Gemini calls
  piMainnet: 'PI_MAINNET_ENABLED',         // Real Pi Mainnet payment approve/complete/cancel
  videoStudio: 'PI_VIDEO_STUDIO_ENABLED',  // AI Video generation (paid FAL video calls)
  paddleBilling: 'PADDLE_BILLING_ENABLED', // Paddle billing
  translation: 'TRANSLATION_ADAPTER_ENABLED' // Machine-translation adapter
});

const ON_WHEN_UNSET_IN_PRODUCTION = new Set(['photoStudio', 'aiChat']);

function isEnabled(name, env = process.env, deployContext = readRecordedDeployContext()) {
  const variable = FLAGS[name];
  if (!variable) throw new Error('Unknown feature flag: ' + name);
  if (env[variable] === undefined && deployContext === 'production') return ON_WHEN_UNSET_IN_PRODUCTION.has(name);
  return String(env[variable] || '').trim().toLowerCase() === 'true';
}

module.exports = { FLAGS, isEnabled };
