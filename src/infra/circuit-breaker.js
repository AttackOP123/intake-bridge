/**
 * Circuit breaker protecting Gemini calls against cascading failures.
 * Opens after repeated consecutive failures and routes to rules-only during cooldown.
 * @module infra/circuit-breaker
 */

import { RELIABILITY_CONFIG } from "../domain/config.js";

/**
 * Create a circuit breaker state machine.
 * @param {Object} [opts]
 * @param {number} [opts.failureThreshold]
 * @param {number} [opts.cooldownMs]
 * @param {() => number} [opts.now]
 */
export function createCircuitBreaker({
  failureThreshold = RELIABILITY_CONFIG.CIRCUIT_FAILURE_THRESHOLD,
  cooldownMs = RELIABILITY_CONFIG.CIRCUIT_COOLDOWN_MS,
  now = () => Date.now(),
} = {}) {
  let failures = 0;
  let openUntil = 0;
  /** @type {"closed" | "open" | "half_open"} */
  let state = "closed";

  /**
   * Determine whether a request is allowed to attempt Gemini.
   * @returns {boolean}
   */
  function canAttempt() {
    if (state === "closed") {
      return true;
    }
    if (state === "open" && now() >= openUntil) {
      state = "half_open";
      return true;
    }
    return false;
  }

  /**
   * Reset failure counter and close the circuit after a successful call.
   */
  function recordSuccess() {
    failures = 0;
    openUntil = 0;
    state = "closed";
  }

  /**
   * Record an upstream failure and open the circuit once threshold is reached.
   */
  function recordFailure() {
    failures += 1;
    if (state === "half_open" || failures >= failureThreshold) {
      state = "open";
      openUntil = now() + cooldownMs;
    }
  }

  /**
   * Expose current circuit state for diagnostics and health checks.
   * @returns {"closed" | "open" | "half_open"}
   */
  function getState() {
    if (state === "open" && now() >= openUntil) {
      return "half_open";
    }
    return state;
  }

  return { canAttempt, recordSuccess, recordFailure, getState };
}
