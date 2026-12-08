/**
 * Netlify Functions v2 endpoint for GET /api/v1/health.
 * Reports API readiness, AI configuration status, and circuit breaker state.
 * @module adapters/netlify/health
 */

import { createRuntime, handleWebHealthRequest } from "./http-adapter.mjs";

const runtime = createRuntime();

/**
 * Netlify Functions v2 health handler.
 * @param {Request} req
 * @returns {Response}
 */
export default function handler(req) {
  return handleWebHealthRequest(req, runtime);
}

export const config = {
  path: "/api/v1/health",
};
