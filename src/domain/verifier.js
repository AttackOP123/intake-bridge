/**
 * Safety-critical deterministic verifier for Intake Bridge.
 * Enforces evidence spans, schema validity, triage monotonicity, and follow-up limits.
 * @module domain/verifier
 */

import {
  INCIDENT_TYPES,
  INPUT_LIMITS,
  PHOTO_OBSERVATIONS,
  PHOTO_OBSERVATION_FLOORS,
  TRIAGE_ORDER,
  TRIAGE_RANK,
  TRI_STATES,
} from "./config.js";
import { maxTriage, sanitizeText } from "./rules.js";

const INCIDENT_TYPE_SET = new Set(INCIDENT_TYPES);
const TRI_STATE_SET = new Set(TRI_STATES);
const TRIAGE_SET = new Set(TRIAGE_ORDER);
const PHOTO_OBS_SET = new Set(PHOTO_OBSERVATIONS);

/** @type {Record<import("./types.js").PhotoObservation, string>} */
const PHOTO_PROMPTS = Object.freeze({
  visible_smoke_or_fire: "AI saw this in your photo: visible smoke or fire. Is that right?",
  visible_heavy_bleeding: "AI saw this in your photo: visible heavy bleeding. Is that right?",
  vehicle_collision: "AI saw this in your photo: a vehicle collision. Is that right?",
  deep_water: "AI saw this in your photo: deep water or flooding. Is that right?",
  snake_present: "AI saw this in your photo: a snake nearby. Is that right?",
  person_on_ground: "AI saw this in your photo: a person on the ground. Is that right?",
  none_visible: "AI saw no clear emergency hazard in your photo. Is that right?",
});

/**
 * Normalize text for case-insensitive evidence-span matching.
 * @param {string} value
 * @returns {string}
 */
function normalizeForEvidence(value) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Check whether a model-extracted string is supported by the user's source text.
 * Supports exact normalized substring and >= 65% token overlap for minor variations.
 * @param {string} candidate
 * @param {string} normalizedSource
 * @returns {boolean}
 */
function hasEvidenceInText(candidate, normalizedSource) {
  const normCandidate = normalizeForEvidence(candidate);
  if (!normCandidate) {
    return false;
  }
  if (normalizedSource.includes(normCandidate)) {
    return true;
  }
  const tokens = normCandidate.split(" ").filter((tok) => tok.length >= 3);
  if (tokens.length === 0) {
    return false;
  }
  let matched = 0;
  for (const tok of tokens) {
    if (normalizedSource.includes(tok)) {
      matched += 1;
    }
  }
  return matched / tokens.length >= 0.65;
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
  const validEnums =
    INCIDENT_TYPE_SET.has(/** @type {any} */ (obj.incident_type)) &&
    TRI_STATE_SET.has(/** @type {any} */ (obj.conscious)) &&
    TRI_STATE_SET.has(/** @type {any} */ (obj.breathing)) &&
    TRI_STATE_SET.has(/** @type {any} */ (obj.bleeding)) &&
    TRIAGE_SET.has(/** @type {any} */ (obj.suggested_triage));
  if (!validEnums) {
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
 * Filter extracted list items against source evidence, recording dropped items.
 * @param {unknown[]} items
 * @param {string} normalizedSource
 * @param {string[]} droppedOut
 * @returns {string[]}
 */
function filterEvidenceList(items, normalizedSource, droppedOut) {
  /** @type {string[]} */
  const kept = [];
  for (const item of items) {
    const clean = sanitizeText(String(item ?? ""), 160);
    if (!clean) {
      continue;
    }
    if (hasEvidenceInText(clean, normalizedSource)) {
      kept.push(clean);
    } else {
      droppedOut.push(clean);
    }
  }
  return kept;
}

/**
 * Verify a single extracted string field against source text, recording ungrounded text.
 * @param {string} rawValue
 * @param {number} maxLen
 * @param {string} normSource
 * @param {string[]} notFoundInMessage
 * @returns {string}
 */
function pickVerifiedText(rawValue, maxLen, normSource, notFoundInMessage) {
  const clean = sanitizeText(rawValue, maxLen);
  if (!clean) {
    return "";
  }
  if (hasEvidenceInText(clean, normSource)) {
    return clean;
  }
  notFoundInMessage.push(clean);
  return "";
}

/**
 * Resolve a tri-state vital sign with user overrides > quick mode > rule scan > Gemini.
 * @param {string} label
 * @param {import("./types.js").TriState | undefined} overrideVal
 * @param {import("./types.js").TriState | undefined} quickVal
 * @param {import("./types.js").TriState} ruleVal
 * @param {import("./types.js").TriState | undefined} modelVal
 * @param {string[]} contradictions
 * @returns {import("./types.js").TriState}
 */
function resolveTriState(label, overrideVal, quickVal, ruleVal, modelVal, contradictions) {
  if (overrideVal && TRI_STATE_SET.has(overrideVal)) {
    return overrideVal;
  }
  const userBest =
    quickVal && quickVal !== "unknown" ? quickVal : ruleVal !== "unknown" ? ruleVal : "unknown";
  if (userBest !== "unknown" && modelVal && modelVal !== "unknown" && userBest !== modelVal) {
    contradictions.push(
      `Conflicting ${label} status: your input indicates "${userBest}", while extraction read "${modelVal}". Using your input.`
    );
    return userBest;
  }
  if (userBest !== "unknown") {
    return userBest;
  }
  return modelVal && TRI_STATE_SET.has(modelVal) ? modelVal : "unknown";
}

/**
 * Collect photo confirmation prompts and compute photo triage floor.
 * @param {import("./types.js").PhotoObservation[]} observations
 * @param {Set<string>} confirmedSet
 * @param {string[]} reasons
 * @returns {{ photoConfirmations: import("./types.js").PhotoConfirmationItem[], photoFloor: import("./types.js").TriageLevel }}
 */
function collectPhotoConfirmations(observations, confirmedSet, reasons) {
  /** @type {import("./types.js").PhotoConfirmationItem[]} */
  const photoConfirmations = [];
  /** @type {import("./types.js").TriageLevel} */
  let photoFloor = "non_urgent";
  for (const obs of observations) {
    if (!PHOTO_OBS_SET.has(obs) || obs === "none_visible") {
      continue;
    }
    const impliedFloor = PHOTO_OBSERVATION_FLOORS[obs];
    photoFloor = maxTriage(photoFloor, impliedFloor);
    photoConfirmations.push({
      observation: obs,
      confirmed: confirmedSet.has(obs),
      impliedFloor,
      promptText: PHOTO_PROMPTS[obs],
    });
    reasons.push(`Photo observation (${obs}) requires visual confirmation.`);
  }
  return { photoConfirmations, photoFloor };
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
 * Resolve scalar text fields (location, onset, people, age) with evidence checking.
 * @param {import("./types.js").GeminiExtraction | null} model
 * @param {import("./types.js").QuickModeAnswers | undefined} quickMode
 * @param {Record<string, string> | undefined} overrides
 * @param {string} normCombined
 * @param {string[]} notFoundInMessage
 * @returns {{ locationText: string, onsetText: string, peopleAffected: string, patientAgeGroup: string }}
 */
function resolveScalarFields(model, quickMode, overrides, normCombined, notFoundInMessage) {
  const modelLocation = model
    ? pickVerifiedText(model.location_text, 160, normCombined, notFoundInMessage)
    : "";
  const locationText = sanitizeText(
    overrides?.locationText ?? (modelLocation || quickMode?.location || ""),
    160
  );
  const onsetText = model
    ? pickVerifiedText(model.onset_text, 120, normCombined, notFoundInMessage)
    : "";
  const modelPeople = model
    ? pickVerifiedText(model.people_affected, 40, normCombined, notFoundInMessage)
    : "";
  const peopleAffected =
    sanitizeText(overrides?.peopleAffected ?? (quickMode?.peopleHurt || modelPeople), 40) ||
    "unknown";
  const modelAge = model
    ? pickVerifiedText(model.patient_age_group, 40, normCombined, notFoundInMessage)
    : "";
  const patientAgeGroup = sanitizeText(overrides?.patientAgeGroup ?? modelAge, 40) || "unknown";
  return { locationText, onsetText, peopleAffected, patientAgeGroup };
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
  const scalars = resolveScalarFields(model, quickMode, overrides, normCombined, notFoundInMessage);
  return {
    incidentType: resolveIncidentType(ruleScan, model, overrides),
    ...scalars,
    conscious: resolveTriState(
      "consciousness",
      /** @type {any} */ (overrides?.conscious),
      quickMode?.awake,
      ruleScan.inferredConscious,
      model?.conscious,
      contradictions
    ),
    breathing: resolveTriState(
      "breathing",
      /** @type {any} */ (overrides?.breathing),
      quickMode?.breathing,
      ruleScan.inferredBreathing,
      model?.breathing,
      contradictions
    ),
    bleeding: resolveTriState(
      "bleeding",
      /** @type {any} */ (overrides?.bleeding),
      quickMode?.heavyBleeding,
      ruleScan.inferredBleeding,
      model?.bleeding,
      contradictions
    ),
    hazards: model ? filterEvidenceList(model.hazards, normCombined, notFoundInMessage) : [],
    symptoms: model ? filterEvidenceList(model.symptoms, normCombined, notFoundInMessage) : [],
    medicalNoteFacts: model
      ? filterEvidenceList(model.medical_note_facts, normNotes, notFoundInMessage)
      : ruleScan.cleanNotes
        ? [ruleScan.cleanNotes]
        : [],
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
export function verifyExtraction({
  ruleScan,
  extraction,
  quickMode,
  confirmedOverrides,
  confirmedPhotoObservations,
}) {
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
    breathing: incidentForm.breathing,
    conscious: incidentForm.conscious,
    bleeding: incidentForm.bleeding,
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
