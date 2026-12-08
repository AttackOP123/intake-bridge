/**
 * Centralized error codes, typed application error class, and problem+json formatter.
 * Ensures stable API error contracts without leaking upstream or stack internals.
 * @module domain/errors
 */

export const ERROR_CODES = Object.freeze({
  METHOD_NOT_ALLOWED: "METHOD_NOT_ALLOWED",
  UNSUPPORTED_MEDIA_TYPE: "UNSUPPORTED_MEDIA_TYPE",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  INVALID_JSON: "INVALID_JSON",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNKNOWN_FIELDS: "UNKNOWN_FIELDS",
  INVALID_IMAGE: "INVALID_IMAGE",
  RATE_LIMITED: "RATE_LIMITED",
  UPSTREAM_TIMEOUT: "UPSTREAM_TIMEOUT",
  UPSTREAM_ERROR: "UPSTREAM_ERROR",
  CONFIG_ERROR: "CONFIG_ERROR",
  NOT_FOUND: "NOT_FOUND",
  INTERNAL_ERROR: "INTERNAL_ERROR",
});

/**
 * Typed application error carrying HTTP status and stable error code.
 */
export class AppError extends Error {
  /**
   * @param {string} code
   * @param {number} status
   * @param {string} message
   */
  constructor(code, status, message) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

/** @type {Record<number, string>} */
const STATUS_TITLES = Object.freeze({
  400: "Bad Request",
  404: "Not Found",
  405: "Method Not Allowed",
  413: "Payload Too Large",
  415: "Unsupported Media Type",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  504: "Gateway Timeout",
});

/**
 * Build a safe application/problem+json response payload.
 * @param {unknown} err
 * @param {string} requestId
 * @returns {import("./types.js").ProblemDetails}
 */
export function toProblemJson(err, requestId) {
  if (err instanceof AppError) {
    return {
      type: `https://intake-bridge.local/errors/${err.code.toLowerCase()}`,
      title: STATUS_TITLES[err.status] ?? "Request Error",
      status: err.status,
      detail: err.message,
      code: err.code,
      requestId,
    };
  }
  return {
    type: "https://intake-bridge.local/errors/internal_error",
    title: "Internal Server Error",
    status: 500,
    detail: "An unexpected server error occurred.",
    code: ERROR_CODES.INTERNAL_ERROR,
    requestId,
  };
}
