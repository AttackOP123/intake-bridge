/**
 * Structured JSON logger emitting operational metadata only.
 * Never logs message text, medical notes, images, or coordinates.
 * @module infra/logger
 */

/**
 * @typedef {Object} LogEntry
 * @property {"info" | "warn" | "error"} level
 * @property {string} requestId
 * @property {string} route
 * @property {number} status
 * @property {number} latencyMs
 * @property {import("../domain/types.js").ExecutionMode} [mode]
 * @property {import("../domain/types.js").TriageLevel} [triageLevel]
 * @property {string} [code]
 */

/**
 * Create a structured JSON logger writing one line per event.
 * @param {(line: string) => void} [sink]
 * @returns {{ log: (entry: LogEntry) => void }}
 */
export function createLogger(sink = (line) => process.stdout.write(`${line}\n`)) {
  return {
    /**
     * Emit one sanitized structured log record.
     * @param {LogEntry} entry
     */
    log(entry) {
      const payload = {
        timestamp: new Date().toISOString(),
        level: entry.level,
        requestId: entry.requestId,
        route: entry.route,
        status: entry.status,
        latencyMs: Math.max(0, Math.round(entry.latencyMs)),
        ...(entry.mode ? { mode: entry.mode } : {}),
        ...(entry.triageLevel ? { triageLevel: entry.triageLevel } : {}),
        ...(entry.code ? { code: entry.code } : {}),
      };
      sink(JSON.stringify(payload));
    },
  };
}
