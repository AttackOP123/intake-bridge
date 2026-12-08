/**
 * Primary application use case orchestrating validation, rate limiting, caching,
 * deterministic red-flag scanning, Gemini extraction, verification, and reporting.
 * @module app/handle-check
 */

import { createHash } from "node:crypto";
import { RELIABILITY_CONFIG } from "../domain/config.js";
import { AppError, ERROR_CODES } from "../domain/errors.js";
import { buildCheckReport } from "../domain/report.js";
import { scanRedFlags } from "../domain/rules.js";
import { verifyExtraction } from "../domain/verifier.js";
import { computeCacheKey } from "../infra/cache.js";
import { validateCheckRequest } from "./check-request.js";

/**
 * @typedef {Object} HandleCheckDeps
 * @property {{ extract: (args: { cleanMessage: string, cleanNotes: string, images: { mimeType: string, dataBase64: string }[], deadlineMs?: number }) => Promise<unknown> } | null} geminiClient
 * @property {{ consume: (clientKey: string) => { allowed: boolean, retryAfterSeconds: number } }} rateLimiter
 * @property {{ get: (key: string) => import("../domain/types.js").CheckReport | null, set: (key: string, value: import("../domain/types.js").CheckReport) => void }} cache
 * @property {{ canAttempt: () => boolean, recordSuccess: () => void, recordFailure: () => void }} circuitBreaker
 * @property {Map<import("../domain/types.js").IncidentType, import("../domain/types.js").GuidanceEntry[]>} guidanceIndex
 * @property {() => number} now
 * @property {{ log: (entry: import("../infra/logger.js").LogEntry) => void }} logger
 */

/**
 * Build deterministic cache key material without storing raw images or PII in keys.
 * @param {ReturnType<typeof validateCheckRequest>} parsed
 * @param {string} cleanMessage
 * @param {string} cleanNotes
 * @returns {string}
 */
function buildInputCacheKey(parsed, cleanMessage, cleanNotes) {
  const imageHashes = parsed.images.map((img) =>
    createHash("sha256").update(img.dataBase64).digest("hex")
  );
  return computeCacheKey({
    cleanMessage,
    cleanNotes,
    quickMode: parsed.quickMode ?? null,
    language: parsed.language,
    confirmedOverrides: parsed.confirmedOverrides ?? null,
    confirmedPhotoObservations: parsed.confirmedPhotoObservations ?? null,
    imageHashes,
  });
}

/**
 * Attempt Gemini extraction when enabled, circuit allows, and time remains; fall back cleanly.
 * @param {HandleCheckDeps} deps
 * @param {import("../domain/types.js").RuleScanResult} ruleScan
 * @param {{ mimeType: string, dataBase64: string }[]} images
 * @param {number} deadlineMs
 * @returns {Promise<{ extraction: unknown, mode: import("../domain/types.js").ExecutionMode }>}
 */
async function tryGeminiExtraction(deps, ruleScan, images, deadlineMs) {
  if (!deps.geminiClient || !deps.circuitBreaker.canAttempt()) {
    return { extraction: null, mode: "rules" };
  }
  try {
    const extraction = await deps.geminiClient.extract({
      cleanMessage: ruleScan.cleanMessage,
      cleanNotes: ruleScan.cleanNotes,
      images,
      deadlineMs,
    });
    deps.circuitBreaker.recordSuccess();
    return { extraction, mode: "ai" };
  } catch {
    deps.circuitBreaker.recordFailure();
    return { extraction: null, mode: "rules" };
  }
}

/**
 * Log completion metadata for a successful check response.
 * @param {HandleCheckDeps} deps
 * @param {string} requestId
 * @param {number} startedAt
 * @param {import("../domain/types.js").CheckReport} report
 */
function logCheckSuccess(deps, requestId, startedAt, report) {
  deps.logger.log({
    level: "info",
    requestId,
    route: "/api/v1/check",
    status: 200,
    latencyMs: deps.now() - startedAt,
    mode: report.mode,
    triageLevel: report.triageLevel,
  });
}

/**
 * Compute and cache a verified report when cache lookup misses.
 * @param {{
 *   parsed: ReturnType<typeof validateCheckRequest>,
 *   ruleScan: import("../domain/types.js").RuleScanResult,
 *   requestId: string,
 *   remainingDeadline: number,
 *   deps: HandleCheckDeps
 * }} args
 * @returns {Promise<import("../domain/types.js").CheckReport>}
 */
async function produceFreshReport({ parsed, ruleScan, requestId, remainingDeadline, deps }) {
  const aiResult = await tryGeminiExtraction(deps, ruleScan, parsed.images, remainingDeadline);
  const verification = verifyExtraction({
    ruleScan,
    extraction: aiResult.extraction,
    quickMode: parsed.quickMode,
    confirmedOverrides: parsed.confirmedOverrides,
    confirmedPhotoObservations: parsed.confirmedPhotoObservations,
  });
  return buildCheckReport({
    requestId,
    mode: verification.usedFallback ? "rules" : aiResult.mode,
    ruleScan,
    verification,
    guidanceIndex: deps.guidanceIndex,
    language: parsed.language,
  });
}

/**
 * Execute the emergency intake check use case.
 * @param {Object} args
 * @param {unknown} args.body
 * @param {string} args.clientIp
 * @param {string} args.requestId
 * @param {HandleCheckDeps} args.deps
 * @returns {Promise<import("../domain/types.js").CheckReport>}
 */
export async function handleCheck({ body, clientIp, requestId, deps }) {
  const startedAt = deps.now();
  const limit = deps.rateLimiter.consume(clientIp);
  if (!limit.allowed) {
    throw new AppError(
      ERROR_CODES.RATE_LIMITED,
      429,
      `Too many requests. Retry after ${limit.retryAfterSeconds} seconds.`
    );
  }
  const parsed = validateCheckRequest(body);
  const effectiveMessage = parsed.message || "Quick safety check submitted without typed message.";
  const ruleScan = scanRedFlags(effectiveMessage, parsed.medicalNotes);
  const cacheKey = buildInputCacheKey(parsed, ruleScan.cleanMessage, ruleScan.cleanNotes);
  const cached = deps.cache.get(cacheKey);
  if (cached) {
    const response = { ...cached, requestId };
    logCheckSuccess(deps, requestId, startedAt, response);
    return response;
  }
  const remainingDeadline = Math.max(
    RELIABILITY_CONFIG.MIN_REMAINING_DEADLINE_MS,
    RELIABILITY_CONFIG.REQUEST_DEADLINE_MS - (deps.now() - startedAt)
  );
  const report = await produceFreshReport({ parsed, ruleScan, requestId, remainingDeadline, deps });
  deps.cache.set(cacheKey, report);
  logCheckSuccess(deps, requestId, startedAt, report);
  return report;
}
