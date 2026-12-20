"use strict";

// Prints which Paddle Global Plus settings are present and well-formed in the
// current environment, without printing any value. Run it where the variables
// are loaded, for example:  netlify dev:exec node scripts/paddle-config-status.js
// or locally with a .env file:  node -r dotenv/config scripts/paddle-config-status.js

const paddle = require("../netlify/functions/_shared/paddle");

const status = paddle.describeConfiguration(process.env);
console.log(JSON.stringify(status, null, 2));
process.exitCode = status.checkout === "ready" && status.webhook === "ready" && status.supabase === "ready" ? 0 : 1;
