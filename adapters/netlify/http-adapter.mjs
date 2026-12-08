/**
 * Shared HTTP runtime container, security headers, strict JSON parsing, and route handlers.
 * Used by both Netlify Functions v2 and the Cloud Run Node HTTP server.
 * @module adapters/http-adapter
 */

import { randomUUID } from "node:crypto";
import { INPUT_LIMITS } from "../../src/domain/config.js";
import { AppError, ERROR_CODES, toProblemJson } from "../../src/domain/errors.js";
import { handleCheck } from "../../src/app/handle-check.js";
import { createResponseCache } from "../../src/infra/cache.js";
import { createCircuitBreaker } from "../../src/infra/circuit-breaker.js";
import { loadServerConfig } from "../../src/infra/env.js";
import { createGeminiClient } from "../../src/infra/gemini-client.js";
import { loadGuidanceIndex } from "../../src/infra/guidance-loader.js";
import { createLogger } from "../../src/infra/logger.js";
import { createRateLimiter } from "../../src/infra/rate-limiter.js";

export const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data: blob:; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "geolocation=(self), microphone=(self), camera=()",
});

/**
 * Create a singleton runtime container holding config, guidance index, breaker, cache, and limiter.
 * @param {{ envMap?: Record<string, string | undefined>, fetchFn?: typeof fetch, logger?: { log: (entry: import("../../src/infra/logger.js").LogEntry) => void } }} [opts]
 */
export function createRuntime(opts = {}) {
  const config = loadServerConfig(opts.envMap);
  const logger = opts.logger ?? createLogger();
  const rateLimiter = createRateLimiter();
  const cache = createResponseCache();
  const circuitBreaker = createCircuitBreaker();
  const guidanceIndex = loadGuidanceIndex();
  const geminiClient = config.geminiApiKey
    ? createGeminiClient({
        apiKey: config.geminiApiKey,
        model: config.geminiModel,
        fetchFn: opts.fetchFn ?? fetch,
      })
    : null;

  return {
    config,
    deps: {
      geminiClient,
      rateLimiter,
      cache,
      circuitBreaker,
      guidanceIndex,
      now: () => Date.now(),
      logger,
    },
  };
}

/**
 * Extract a sanitized request identifier or generate a new UUID.
 * @param {string | null | undefined} headerVal
 * @returns {string}
 */
export function resolveRequestId(headerVal) {
  if (typeof headerVal === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(headerVal)) {
    return headerVal;
  }
  return randomUUID();
}

/**
 * Parse raw UTF-8 request body strictly as JSON while enforcing byte limits.
 * @param {string} rawBody
 * @returns {unknown}
 */
export function parseStrictJsonBody(rawBody) {
  const bytes = Buffer.byteLength(rawBody, "utf8");
  if (bytes > INPUT_LIMITS.MAX_REQUEST_BODY_BYTES) {
    throw new AppError(
      ERROR_CODES.PAYLOAD_TOO_LARGE,
      413,
      `Request body exceeds ${INPUT_LIMITS.MAX_REQUEST_BODY_BYTES} bytes.`
    );
  }
  try {
    return JSON.parse(rawBody);
  } catch {
    throw new AppError(ERROR_CODES.INVALID_JSON, 400, "Malformed JSON request body.");
  }
}

/**
 * Build a JSON Response with strict security headers and X-Request-Id.
 * @param {number} status
 * @param {unknown} payload
 * @param {string} requestId
 * @param {string} [contentType]
 * @returns {Response}
 */
export function jsonWebResponse(status, payload, requestId, contentType = "application/json") {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": `${contentType}; charset=utf-8`,
      "Cache-Control": "no-store",
      "X-Request-Id": requestId,
    },
  });
}

/**
 * Handle Web-standard POST /api/v1/check request.
 * @param {Request} req
 * @param {ReturnType<typeof createRuntime>} runtime
 * @param {string} [clientIp]
 * @returns {Promise<Response>}
 */
export async function handleWebCheckRequest(req, runtime, clientIp = "unknown") {
  const requestId = resolveRequestId(req.headers.get("x-request-id"));
  const startedAt = runtime.deps.now();

  try {
    if (req.method !== "POST") {
      throw new AppError(ERROR_CODES.METHOD_NOT_ALLOWED, 405, "Method not allowed. Use POST.");
    }
    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      throw new AppError(
        ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
        415,
        "Content-Type must be application/json."
      );
    }
    const rawBody = await req.text();
    const parsedBody = parseStrictJsonBody(rawBody);
    const report = await handleCheck({
      body: parsedBody,
      clientIp,
      requestId,
      deps: runtime.deps,
    });
    return jsonWebResponse(200, report, requestId);
  } catch (err) {
    const problem = toProblemJson(err, requestId);
    runtime.deps.logger.log({
      level: problem.status >= 500 ? "error" : "warn",
      requestId,
      route: "/api/v1/check",
      status: problem.status,
      latencyMs: runtime.deps.now() - startedAt,
      code: problem.code,
    });
    return jsonWebResponse(problem.status, problem, requestId, "application/problem+json");
  }
}

/**
 * Handle Web-standard GET /api/v1/health request.
 * @param {Request} req
 * @param {ReturnType<typeof createRuntime>} runtime
 * @returns {Response}
 */
export function handleWebHealthRequest(req, runtime) {
  const requestId = resolveRequestId(req.headers.get("x-request-id"));
  if (req.method !== "GET") {
    const problem = toProblemJson(
      new AppError(ERROR_CODES.METHOD_NOT_ALLOWED, 405, "Method not allowed. Use GET."),
      requestId
    );
    return jsonWebResponse(405, problem, requestId, "application/problem+json");
  }
  return jsonWebResponse(
    200,
    {
      status: "ok",
      version: "v1",
      aiConfigured: Boolean(runtime.config.geminiApiKey),
      circuitState: runtime.deps.circuitBreaker.getState(),
      model: runtime.config.geminiModel,
    },
    requestId
  );
}
