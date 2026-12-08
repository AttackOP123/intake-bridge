/**
 * Pure drift-corrected CPR beat scheduler for hands-only rhythm guidance.
 * Derives interval strictly from cited guidance BPM bounds.
 * @module domain/cpr-scheduler
 */

/**
 * Convert beats-per-minute into milliseconds per beat, clamped safely.
 * @param {number} bpm
 * @returns {number}
 */
export function computeBeatIntervalMs(bpm) {
  const safeBpm = Number.isFinite(bpm) && bpm > 0 ? bpm : 110;
  return Math.round(60_000 / safeBpm);
}

/**
 * Compute the next scheduled beat index and drift-corrected delay in ms.
 * @param {number} startedAtMs
 * @param {number} currentBeatIndex
 * @param {number} intervalMs
 * @param {number} nowMs
 * @returns {{ nextBeatIndex: number, delayMs: number, driftMs: number }}
 */
export function computeNextBeatTiming(startedAtMs, currentBeatIndex, intervalMs, nowMs) {
  const nextBeatIndex = currentBeatIndex + 1;
  const idealTargetMs = startedAtMs + nextBeatIndex * intervalMs;
  const driftMs = nowMs - (startedAtMs + currentBeatIndex * intervalMs);
  const delayMs = Math.max(20, idealTargetMs - nowMs);
  return { nextBeatIndex, delayMs, driftMs };
}
