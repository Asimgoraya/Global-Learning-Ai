"use strict";

// Tells the AI Video Studio page whether video generation is open, so the page
// never offers a "Generate" button that the server would refuse. It returns only
// booleans: no credential, URL or other configuration value leaves the server.
function out(statusCode, data) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(data)
  };
}

exports.handler = async event => {
  if (event.httpMethod !== "GET") return out(405, { success: false, error: "Method not allowed." });
  const enabled = process.env.PI_VIDEO_STUDIO_ENABLED === "true";
  const configured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.FAL_KEY);
  return out(200, {
    success: true,
    enabled: enabled && configured,
    message: enabled && configured
      ? "AI Video Studio is open for signed-in Pi users within the daily credit limits."
      : "AI Video Studio is not open yet. Video generation starts after the owner approves provider spending and completes end-to-end checks."
  });
};
