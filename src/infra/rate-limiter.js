/**
 * Best-effort in-memory sliding-window per-IP rate limiter.
 * Intended to dampen bursts within a single Node or warm serverless instance.
 * @module infra/rate-limiter
 */

import { RELIABILITY_CONFIG } from "../domain/config.js";

/**
 * Create a sliding-window IP rate limiter.
 * @param {Object} [opts]
 * @param {number} [opts.windowMs]
 * @param {number} [opts.maxRequests]
 * @param {() => number} [opts.now]
 * @param {number} [opts.maxTrackedIps]
 */
export function createRateLimiter({
  windowMs = RELIABILITY_CONFIG.RATE_LIMIT_WINDOW_MS,
  maxRequests = RELIABILITY_CONFIG.RATE_LIMIT_MAX_REQUESTS,
  now = () => Date.now(),
  maxTrackedIps = RELIABILITY_CONFIG.RATE_LIMIT_MAX_TRACKED_IPS,
} = {}) {
  /** @type {Map<string, number[]>} */
  const buckets = new Map();

  /**
   * Check whether a request from clientKey is permitted.
   * @param {string} clientKey
   * @returns {{ allowed: boolean, retryAfterSeconds: number }}
   */
  function consume(clientKey) {
    const ts = now();
    const cutoff = ts - windowMs;
    const key = clientKey || "unknown";
    if (!buckets.has(key) && buckets.size >= maxTrackedIps) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) {
        buckets.delete(oldestKey);
      }
    }
    const existing = (buckets.get(key) ?? []).filter((stamp) => stamp > cutoff);
    if (existing.length >= maxRequests) {
      const retryMs = Math.max(1000, existing[0] + windowMs - ts);
      buckets.set(key, existing);
      return { allowed: false, retryAfterSeconds: Math.ceil(retryMs / 1000) };
    }
    existing.push(ts);
    buckets.set(key, existing);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  return { consume };
}
