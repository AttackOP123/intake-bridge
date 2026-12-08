/**
 * Environment configuration loader and fail-fast validator.
 * Reads server-only runtime variables and validates bounds on startup.
 * @module infra/env
 */

import { RELIABILITY_CONFIG } from "../domain/config.js";
import { AppError, ERROR_CODES } from "../domain/errors.js";

/**
 * @typedef {Object} ServerConfig
 * @property {string} geminiApiKey
 * @property {string} geminiModel
 * @property {number} port
 * @property {string} host
 * @property {"info" | "warn" | "error"} logLevel
 */

const VALID_LOG_LEVELS = new Set(["info", "warn", "error"]);
const MODEL_NAME_RE = /^[a-z0-9._-]+$/i;

/**
 * Validate TCP port value from environment.
 * @param {string | undefined} rawPort
 * @returns {number}
 */
function parsePort(rawPort) {
  const port = Number(rawPort ?? RELIABILITY_CONFIG.DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new AppError(
      ERROR_CODES.CONFIG_ERROR,
      500,
      "Invalid PORT configuration: must be an integer between 1 and 65535."
    );
  }
  return port;
}

/**
 * Validate logging level string from environment.
 * @param {string | undefined} rawLevel
 * @returns {"info" | "warn" | "error"}
 */
function parseLogLevel(rawLevel) {
  const level = (rawLevel ?? "info").trim().toLowerCase();
  if (!VALID_LOG_LEVELS.has(level)) {
    throw new AppError(
      ERROR_CODES.CONFIG_ERROR,
      500,
      "Invalid LOG_LEVEL configuration: expected info, warn, or error."
    );
  }
  return /** @type {"info" | "warn" | "error"} */ (level);
}

/**
 * Parse and validate runtime configuration from process.env (or injected map).
 * @param {Record<string, string | undefined>} [envMap]
 * @returns {ServerConfig}
 */
export function loadServerConfig(envMap = process.env) {
  const geminiApiKey = (envMap.GEMINI_API_KEY ?? "").trim();
  const geminiModel = (envMap.GEMINI_MODEL ?? RELIABILITY_CONFIG.DEFAULT_GEMINI_MODEL).trim();
  if (!geminiModel || !MODEL_NAME_RE.test(geminiModel)) {
    throw new AppError(ERROR_CODES.CONFIG_ERROR, 500, "Invalid GEMINI_MODEL configuration value.");
  }
  const host = (envMap.HOST ?? RELIABILITY_CONFIG.DEFAULT_HOST).trim();
  if (!host) {
    throw new AppError(ERROR_CODES.CONFIG_ERROR, 500, "Invalid HOST configuration.");
  }
  return {
    geminiApiKey,
    geminiModel,
    port: parsePort(envMap.PORT),
    host,
    logLevel: parseLogLevel(envMap.LOG_LEVEL),
  };
}
