/**
 * Bounded LRU + TTL cache keyed by SHA-256 hash of normalized check inputs.
 * Avoids redundant Gemini API calls for identical repeat submissions.
 * @module infra/cache
 */

import { createHash } from "node:crypto";
import { RELIABILITY_CONFIG } from "../domain/config.js";

/**
 * Compute a deterministic SHA-256 key over normalized request content.
 * @param {unknown} payload
 * @returns {string}
 */
export function computeCacheKey(payload) {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

/**
 * Create a bounded in-memory response cache with TTL eviction.
 * @param {Object} [opts]
 * @param {number} [opts.maxEntries]
 * @param {number} [opts.ttlMs]
 * @param {() => number} [opts.now]
 */
export function createResponseCache({
  maxEntries = RELIABILITY_CONFIG.CACHE_MAX_ENTRIES,
  ttlMs = RELIABILITY_CONFIG.CACHE_TTL_MS,
  now = () => Date.now(),
} = {}) {
  /** @type {Map<string, { value: import("../domain/types.js").CheckReport, expiresAt: number }>} */
  const store = new Map();

  /**
   * Retrieve a non-expired cached report and refresh its LRU position.
   * @param {string} key
   * @returns {import("../domain/types.js").CheckReport | null}
   */
  function get(key) {
    const entry = store.get(key);
    if (!entry) {
      return null;
    }
    if (now() >= entry.expiresAt) {
      store.delete(key);
      return null;
    }
    store.delete(key);
    store.set(key, entry);
    return entry.value;
  }

  /**
   * Store a report in cache, evicting the oldest entry if full.
   * @param {string} key
   * @param {import("../domain/types.js").CheckReport} value
   */
  function set(key, value) {
    if (store.has(key)) {
      store.delete(key);
    } else if (store.size >= maxEntries) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) {
        store.delete(oldestKey);
      }
    }
    store.set(key, { value, expiresAt: now() + ttlMs });
  }

  return { get, set };
}
