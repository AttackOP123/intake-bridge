/**
 * Pure elapsed time formatting helpers for the emergency session timer.
 * Shared by live UI display and timeline coordination.
 * @module domain/timer
 */

/**
 * Format elapsed milliseconds as M:SS (e.g. "0:00", "3:08", "14:22").
 * @param {number} startMs
 * @param {number} nowMs
 * @returns {string}
 */
export function formatElapsedClock(startMs, nowMs) {
  const totalSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
