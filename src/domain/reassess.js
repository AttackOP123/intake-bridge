/**
 * Pure reassessment and in-memory relative timeline logic.
 * Enforces escalation-only triage updates and formats +N min offsets for handovers.
 * @module domain/reassess
 */

import { INPUT_LIMITS } from "./config.js";
import { buildCheckReport } from "./report.js";
import { maxTriage, sanitizeText, scanRedFlags } from "./rules.js";
import { verifyExtraction } from "./verifier.js";

/**
 * Format an elapsed millisecond difference as a relative "+N min" label.
 * @param {number} startMs
 * @param {number} currentMs
 * @returns {string}
 */
export function formatOffsetMinutes(startMs, currentMs) {
  const mins = Math.max(0, Math.round((currentMs - startMs) / 60_000));
  return `+${mins} min`;
}

/**
 * Build merged overrides preserving prior form values unless updated.
 * @param {import("./types.js").IncidentForm} form
 * @param {Record<string, string> | undefined} overrides
 * @returns {Record<string, string>}
 */
function mergeFormOverrides(form, overrides) {
  return {
    incidentType: form.incidentType,
    locationText: form.locationText,
    peopleAffected: form.peopleAffected,
    conscious: form.conscious,
    breathing: form.breathing,
    bleeding: form.bleeding,
    ...overrides,
  };
}

/**
 * Append a new timeline event with relative minute offset.
 * @param {{
 *   previousReport: import("./types.js").CheckReport,
 *   summary: string,
 *   triageLevel: import("./types.js").TriageLevel,
 *   startMs: number,
 *   nowMs: number
 * }} args
 * @returns {import("./types.js").TimelineEvent[]}
 */
function appendTimelineEvent({ previousReport, summary, triageLevel, startMs, nowMs }) {
  const prior = previousReport.timeline ?? [
    {
      offsetLabel: "+0 min",
      summary: "Initial intake check",
      triageLevel: previousReport.triageLevel,
    },
  ];
  return [...prior, { offsetLabel: formatOffsetMinutes(startMs, nowMs), summary, triageLevel }];
}

/**
 * Compute escalated verification details for a reassessment event.
 * @param {import("./types.js").CheckReport} previousReport
 * @param {import("./types.js").RuleScanResult} ruleScan
 * @param {Record<string, string> | undefined} overrides
 * @returns {import("./types.js").VerificationResult}
 */
function buildReassessVerification(previousReport, ruleScan, overrides) {
  const verification = verifyExtraction({
    ruleScan,
    extraction: null,
    quickMode: undefined,
    confirmedOverrides: mergeFormOverrides(previousReport.incidentForm, overrides),
    confirmedPhotoObservations: undefined,
  });
  const escalatedTriage = maxTriage(previousReport.triageLevel, verification.triageLevel);
  const reasons = [...verification.explainabilityReasons];
  if (escalatedTriage !== verification.triageLevel) {
    reasons.unshift(
      `Maintained prior ${previousReport.triageLevel} triage floor during reassessment.`
    );
  }
  return {
    ...verification,
    triageLevel: escalatedTriage,
    explainabilityReasons: [...new Set(reasons)],
  };
}

/**
 * Apply a situation update to an existing report, escalating triage monotonically.
 * Never persists state and preserves a chronological in-memory timeline.
 * @param {Object} params
 * @param {import("./types.js").CheckReport} params.previousReport
 * @param {string} params.updateNote
 * @param {Record<string, string>} [params.overrides]
 * @param {Map<import("./types.js").IncidentType, import("./types.js").GuidanceEntry[]>} params.guidanceIndex
 * @param {import("./types.js").SupportedLanguage} params.language
 * @param {number} params.startMs
 * @param {number} params.nowMs
 * @returns {import("./types.js").CheckReport}
 */
export function applyReassessment(params) {
  const { previousReport, updateNote, overrides, guidanceIndex, language, startMs, nowMs } = params;
  const cleanUpdate =
    sanitizeText(updateNote, INPUT_LIMITS.MAX_REASSESS_NOTE_CHARS) || "Status re-checked";
  const ruleScan = scanRedFlags(
    cleanUpdate,
    previousReport.incidentForm.medicalNoteFacts.join("; ")
  );
  const nextVerification = buildReassessVerification(previousReport, ruleScan, overrides);
  const timeline = appendTimelineEvent({
    previousReport,
    summary: cleanUpdate,
    triageLevel: nextVerification.triageLevel,
    startMs,
    nowMs,
  });
  return buildCheckReport({
    requestId: `reassess-${nowMs}`,
    mode: previousReport.mode === "offline" ? "offline" : "rules",
    ruleScan,
    verification: nextVerification,
    guidanceIndex,
    language,
    timeline,
  });
}
