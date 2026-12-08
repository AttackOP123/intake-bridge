/**
 * Netlify Functions v2 endpoint for POST /api/v1/check.
 * Delegates validation, extraction, verification, and reporting to shared runtime.
 * @module adapters/netlify/check
 */

import { createRuntime, handleWebCheckRequest } from "./http-adapter.mjs";

const runtime = createRuntime();

/**
 * Netlify Functions v2 request handler.
 * @param {Request} req
 * @param {{ ip?: string }} context
 * @returns {Promise<Response>}
 */
export default async function handler(req, context) {
  const clientIp =
    context?.ip ??
    req.headers.get("x-nf-client-connection-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return handleWebCheckRequest(req, runtime, clientIp);
}

export const config = {
  path: "/api/v1/check",
};
