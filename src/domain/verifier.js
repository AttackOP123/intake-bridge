/**
 * Safety-critical deterministic verifier for Intake Bridge.
 * Enforces schema validity, triage monotonicity, follow-up limits, and contradiction detection.
 * @module domain/verifier
 */

import { INCIDENT_TYPES, INPUT_LIMITS, TRIAGE_ORDER, TRIAGE_RANK, TRI_STATES } from "./config.js";
import { maxTriage } from "./rules.js";
import {
  collectPhotoConfirmations,
  filterEvidenceList,
  normalizeForEvidence,
  resolveScalarFields,
  resolveTriState,
} from "./verifier-evidence.js";

const INCIDENT_TYPE_SET = new Set(INCIDENT_TYPES);
const TRI_STATE_SET = new Set(TRI_STATES);
const TRIAGE_SET = new Set(TRIAGE_ORDER);

/**
 * Check whether an untrusted extraction carries valid enum values.
 * @param {Record<string, unknown>} obj
 * @returns {boolean}
 */
function hasValidCoreEnums(obj) {
  return (
    INCIDENT_TYPE_SET.has(/** @type {any} */ (obj.incident_type)) &&
    TRI_STATE_SET.has(/** @type {any} */ (obj.conscious)) &&
    TRI_STATE_SET.has(/** @type {any} */ (obj.breathing)) &&
    TRI_STATE_SET.has(/** @type {any} */ (obj.bleeding)) &&
    TRIAGE_SET.has(/** @type {any} */ (obj.suggested_triage))
  );
}

/**
 * Validate whether an untrusted extraction object matches the expected schema.
 * @param {unknown} raw
 * @returns {raw is import("./types.js").GeminiExtraction}
 */
export function isValidExtraction(raw) {
  if (!raw || typeof raw !== "object") {
    return false;
  }
  const obj = /** @type {Record<string, unknown>} */ (raw);
  if (!hasValidCoreEnums(obj)) {
    return false;
  }
  return (
    Array.isArray(obj.hazards) &&
    Array.isArray(obj.symptoms) &&
    Array.isArray(obj.medical_note_facts) &&
    Array.isArray(obj.photo_observations)
  );
}

/**
 * Compute deterministic triage floor from Guided Quick Mode answers.
 * "unknown" ("Not sure") never lowers urgency.
 * @param {import("./types.js").QuickModeAnswers | undefined} quickMode
 * @returns {{ floor: import("./types.js").TriageLevel, reasons: string[] }}
 */
export function evaluateQuickModeFloor(quickMode) {
  if (!quickMode) {
    return { floor: "non_urgent", reasons: [] };
  }
  /** @type {import("./types.js").TriageLevel} */
  let floor = "non_urgent";
  /** @type {string[]} */
  const reasons = [];
  if (quickMode.breathing === "no") {
    floor = maxTriage(floor, "critical");
    reasons.push("Quick check: person is not breathing.");
  }
  if (quickMode.awake === "no") {
    floor = maxTriage(floor, "critical");
    reasons.push("Quick check: person is not awake or responding.");
  }
  if (quickMode.heavyBleeding === "yes") {
    floor = maxTriage(floor, "critical");
    reasons.push("Quick check: heavy bleeding reported.");
  }
  const hasUnknown =
    quickMode.breathing === "unknown" ||
    quickMode.awake === "unknown" ||
    quickMode.heavyBleeding === "unknown";
  if (floor === "non_urgent" && hasUnknown) {
    floor = maxTriage(floor, "unknown");
    reasons.push("Quick check: uncertain status treated as urgent until checked.");
  }
  return { floor, reasons };
}

/**
 * Select up to 3 prioritized follow-up questions based on missing critical info.
 * @param {import("./types.js").IncidentForm} form
 * @param {import("./types.js").PhotoConfirmationItem[]} photoConfirmations
 * @returns {string[]}
 */
function buildFollowUpQuestions(form, photoConfirmations) {
  /** @type {string[]} */
  const questions = [];
  if (form.breathing === "unknown") {
    questions.push("Is the person breathing normally right now?");
  }
  if (form.conscious === "unknown") {
    questions.push("Is the person awake and responding to your voice or gentle tap?");
  }
  if (form.bleeding === "unknown") {
    questions.push("Is there any heavy or continuous bleeding?");
  }
  if (!form.locationText) {
    questions.push("What is the exact landmark, street, or room number where you are?");
  }
  if (!form.peopleAffected || form.peopleAffected === "unknown") {
    questions.push("How many people are injured or need help?");
  }
  if (photoConfirmations.some((item) => !item.confirmed)) {
    questions.push("Please confirm whether the hazard spotted in the photo is present.");
  }
  return questions.slice(0, INPUT_LIMITS.MAX_FOLLOW_UP_QUESTIONS);
}

/**
 * Determine human-readable triage rationale.
 * @param {import("./types.js").TriageLevel} level
 * @param {string[]} reasons
 * @returns {string}
 */
function formatTriageReason(level, reasons) {
  if (level === "unknown") {
    return "Key safety details are unknown; treat as urgent and call emergency services to check.";
  }
  if (reasons.length > 0) {
    return reasons.join(" ");
  }
  if (level === "non_urgent") {
    return "No life-threatening red flags detected; monitor closely and seek care if symptoms worsen.";
  }
  return "Urgent warning signs detected; contact emergency services or seek immediate medical care.";
}

/**
 * Compute monotonic triage level from all verified signals.
 * @param {Object} args
 * @param {import("./types.js").RuleScanResult} args.ruleScan
 * @param {import("./types.js").QuickModeAnswers | undefined} args.quickMode
 * @param {import("./types.js").TriState} args.breathing
 * @param {import("./types.js").TriState} args.conscious
 * @param {import("./types.js").TriState} args.bleeding
 * @param {import("./types.js").TriageLevel} args.photoFloor
 * @param {import("./types.js").TriageLevel | undefined} args.suggestedTriage
 * @param {string[]} args.reasons
 * @returns {import("./types.js").TriageLevel}
 */
function computeFinalTriage(args) {
  const quickEval = evaluateQuickModeFloor(args.quickMode);
  args.reasons.push(...quickEval.reasons);
  let level = maxTriage(args.ruleScan.triageFloor, quickEval.floor);
  if (args.breathing === "no" || args.conscious === "no") {
    level = maxTriage(level, "critical");
    args.reasons.push("Confirmed or reported absent breathing/consciousness is critical.");
  }
  if (args.bleeding === "yes" && args.ruleScan.candidateTypes.includes("severe_bleeding")) {
    level = maxTriage(level, "critical");
  }
  if (args.suggestedTriage && TRIAGE_SET.has(args.suggestedTriage)) {
    if (TRIAGE_RANK[args.suggestedTriage] > TRIAGE_RANK[level]) {
      args.reasons.push(`AI extraction flagged ${args.suggestedTriage} urgency from context.`);
    }
    level = maxTriage(level, args.suggestedTriage);
  }
  return maxTriage(level, args.photoFloor);
}

/**
 * Resolve verified incident type from rule scan, model suggestion, and user override.
 * @param {import("./types.js").RuleScanResult} ruleScan
 * @param {import("./types.js").GeminiExtraction | null} model
 * @param {Record<string, string> | undefined} overrides
 * @returns {import("./types.js").IncidentType}
 */
function resolveIncidentType(ruleScan, model, overrides) {
  let incidentType = ruleScan.candidateTypes[0] ?? "other";
  if (model && INCIDENT_TYPE_SET.has(model.incident_type) && incidentType === "other") {
    incidentType = model.incident_type;
  }
  if (
    overrides?.incidentType &&
    INCIDENT_TYPE_SET.has(/** @type {any} */ (overrides.incidentType))
  ) {
    incidentType = /** @type {import("./types.js").IncidentType} */ (overrides.incidentType);
  }
  return incidentType;
}

/**
 * Resolve verified medicalNoteFacts list from model evidence or raw clean notes.
 * @param {import("./types.js").GeminiExtraction | null} model
 * @param {string} cleanNotes
 * @param {string} normNotes
 * @param {string[]} notFoundInMessage
 * @returns {string[]}
 */
function resolveMedicalNoteFacts(model, cleanNotes, normNotes, notFoundInMessage) {
  if (model) {
    return filterEvidenceList(model.medical_note_facts, normNotes, notFoundInMessage);
  }
  return cleanNotes ? [cleanNotes] : [];
}

/**
 * Resolve consciousness, breathing, and bleeding tri-states consistently.
 * @param {{
 *   ruleScan: import("./types.js").RuleScanResult,
 *   model: import("./types.js").GeminiExtraction | null,
 *   quickMode: import("./types.js").QuickModeAnswers | undefined,
 *   overrides: Record<string, string> | undefined,
 *   contradictions: string[]
 * }} args
 * @returns {{ conscious: import("./types.js").TriState, breathing: import("./types.js").TriState, bleeding: import("./types.js").TriState }}
 */
function resolveVitalTriStates({ ruleScan, model, quickMode, overrides, contradictions }) {
  return {
    conscious: resolveTriState({
      label: "consciousness",
      overrideVal: /** @type {any} */ (overrides?.conscious),
      quickVal: quickMode?.awake,
      ruleVal: ruleScan.inferredConscious,
      modelVal: model?.conscious,
      contradictions,
    }),
    breathing: resolveTriState({
      label: "breathing",
      overrideVal: /** @type {any} */ (overrides?.breathing),
      quickVal: quickMode?.breathing,
      ruleVal: ruleScan.inferredBreathing,
      modelVal: model?.breathing,
      contradictions,
    }),
    bleeding: resolveTriState({
      label: "bleeding",
      overrideVal: /** @type {any} */ (overrides?.bleeding),
      quickVal: quickMode?.heavyBleeding,
      ruleVal: ruleScan.inferredBleeding,
      modelVal: model?.bleeding,
      contradictions,
    }),
  };
}

/**
 * Build the verified IncidentForm from rules, extraction, quick mode, and overrides.
 * @param {Object} params
 * @param {import("./types.js").RuleScanResult} params.ruleScan
 * @param {import("./types.js").GeminiExtraction | null} params.model
 * @param {import("./types.js").QuickModeAnswers | undefined} params.quickMode
 * @param {Record<string, string> | undefined} params.overrides
 * @param {string[]} params.notFoundInMessage
 * @param {string[]} params.contradictions
 * @returns {import("./types.js").IncidentForm}
 */
function buildVerifiedForm({
  ruleScan,
  model,
  quickMode,
  overrides,
  notFoundInMessage,
  contradictions,
}) {
  const normMessage = normalizeForEvidence(ruleScan.cleanMessage);
  const normNotes = normalizeForEvidence(ruleScan.cleanNotes);
  const normCombined = `${normMessage} ${normNotes}`.trim();
  const scalars = resolveScalarFields({
    model,
    quickMode,
    overrides,
    normCombined,
    notFoundInMessage,
  });
  const vitals = resolveVitalTriStates({ ruleScan, model, quickMode, overrides, contradictions });
  const hazards = model ? filterEvidenceList(model.hazards, normCombined, notFoundInMessage) : [];
  const symptoms = model ? filterEvidenceList(model.symptoms, normCombined, notFoundInMessage) : [];
  const medicalNoteFacts = resolveMedicalNoteFacts(
    model,
    ruleScan.cleanNotes,
    normNotes,
    notFoundInMessage
  );
  return {
    incidentType: resolveIncidentType(ruleScan, model, overrides),
    ...scalars,
    ...vitals,
    hazards,
    symptoms,
    medicalNoteFacts,
  };
}

/**
 * Verify untrusted Gemini extraction against deterministic rules, quick mode, and user edits.
 * @param {Object} params
 * @param {import("./types.js").RuleScanResult} params.ruleScan
 * @param {unknown} params.extraction
 * @param {import("./types.js").QuickModeAnswers | undefined} params.quickMode
 * @param {Record<string, string> | undefined} params.confirmedOverrides
 * @param {string[] | undefined} params.confirmedPhotoObservations
 * @returns {import("./types.js").VerificationResult}
 */
export function verifyExtraction(params) {
  const { ruleScan, extraction, quickMode, confirmedOverrides, confirmedPhotoObservations } =
    params;
  const model = isValidExtraction(extraction) ? extraction : null;
  /** @type {string[]} */
  const notFoundInMessage = [];
  /** @type {string[]} */
  const contradictions = [];
  const explainabilityReasons = ruleScan.matchedRules.map((rule) => rule.reason);
  const incidentForm = buildVerifiedForm({
    ruleScan,
    model,
    quickMode,
    overrides: confirmedOverrides,
    notFoundInMessage,
    contradictions,
  });
  const photoData = collectPhotoConfirmations(
    model ? model.photo_observations : [],
    new Set(confirmedPhotoObservations ?? []),
    explainabilityReasons
  );
  const triageLevel = computeFinalTriage({
    ruleScan,
    quickMode,
    ...incidentForm,
    photoFloor: photoData.photoFloor,
    suggestedTriage: model?.suggested_triage,
    reasons: explainabilityReasons,
  });
  return {
    triageLevel,
    triageReason: formatTriageReason(triageLevel, explainabilityReasons),
    incidentForm,
    notFoundInMessage,
    contradictions,
    followUpQuestions: buildFollowUpQuestions(incidentForm, photoData.photoConfirmations),
    photoConfirmations: photoData.photoConfirmations,
    usedFallback: model === null,
    explainabilityReasons: [...new Set(explainabilityReasons)],
  };
}
