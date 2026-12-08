/**
 * Deterministic evidence-span filtering, scalar resolution, and tri-state reconciliation.
 * Isolates ungrounded extraction strings and requires explicit photo confirmations.
 * @module domain/verifier-evidence
 */

import {
  INPUT_LIMITS,
  PHOTO_OBSERVATIONS,
  PHOTO_OBSERVATION_FLOORS,
  TRI_STATES,
} from "./config.js";
import { maxTriage, sanitizeText } from "./rules.js";

const TRI_STATE_SET = new Set(TRI_STATES);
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
export function normalizeForEvidence(value) {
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
  const tokens = normCandidate
    .split(" ")
    .filter((tok) => tok.length >= INPUT_LIMITS.MIN_EVIDENCE_TOKEN_LEN);
  if (tokens.length === 0) {
    return false;
  }
  let matched = 0;
  for (const tok of tokens) {
    if (normalizedSource.includes(tok)) {
      matched += 1;
    }
  }
  return matched / tokens.length >= INPUT_LIMITS.EVIDENCE_OVERLAP_MIN;
}

/**
 * Filter extracted list items against source evidence, recording dropped items.
 * @param {unknown[]} items
 * @param {string} normalizedSource
 * @param {string[]} droppedOut
 * @returns {string[]}
 */
export function filterEvidenceList(items, normalizedSource, droppedOut) {
  /** @type {string[]} */
  const kept = [];
  for (const item of items) {
    const clean = sanitizeText(String(item ?? ""), INPUT_LIMITS.MAX_LOCATION_CHARS);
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
export function pickVerifiedText(rawValue, maxLen, normSource, notFoundInMessage) {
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
 * Pick user's strongest tri-state evidence between quick mode and rules.
 * @param {import("./types.js").TriState | undefined} quickVal
 * @param {import("./types.js").TriState} ruleVal
 * @returns {import("./types.js").TriState}
 */
function pickUserBestTriState(quickVal, ruleVal) {
  return quickVal && quickVal !== "unknown" ? quickVal : ruleVal;
}

/**
 * Resolve a tri-state vital sign with user overrides > quick mode > rule scan > Gemini.
 * @param {Object} args
 * @param {string} args.label
 * @param {import("./types.js").TriState | undefined} args.overrideVal
 * @param {import("./types.js").TriState | undefined} args.quickVal
 * @param {import("./types.js").TriState} args.ruleVal
 * @param {import("./types.js").TriState | undefined} args.modelVal
 * @param {string[]} args.contradictions
 * @returns {import("./types.js").TriState}
 */
export function resolveTriState({
  label,
  overrideVal,
  quickVal,
  ruleVal,
  modelVal,
  contradictions,
}) {
  if (overrideVal && TRI_STATE_SET.has(overrideVal)) {
    return overrideVal;
  }
  const userBest = pickUserBestTriState(quickVal, ruleVal);
  const modelKnown = Boolean(modelVal && modelVal !== "unknown" && TRI_STATE_SET.has(modelVal));
  if (userBest !== "unknown" && modelKnown && userBest !== modelVal) {
    contradictions.push(
      `Conflicting ${label} status: your input indicates "${userBest}", while extraction read "${modelVal}". Using your input.`
    );
    return userBest;
  }
  if (userBest !== "unknown") {
    return userBest;
  }
  return modelKnown ? /** @type {import("./types.js").TriState} */ (modelVal) : "unknown";
}

/**
 * Collect photo confirmation prompts and compute photo triage floor.
 * @param {import("./types.js").PhotoObservation[]} observations
 * @param {Set<string>} confirmedSet
 * @param {string[]} reasons
 * @returns {{ photoConfirmations: import("./types.js").PhotoConfirmationItem[], photoFloor: import("./types.js").TriageLevel }}
 */
export function collectPhotoConfirmations(observations, confirmedSet, reasons) {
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
 * Resolve one scalar field preferring user override, then verified model evidence.
 * @param {{ normCombined: string, notFoundInMessage: string[] }} src
 * @param {string | undefined} modelRaw
 * @param {string | undefined} preferred
 * @param {{ defaultVal: string, maxLen: number }} spec
 * @returns {string}
 */
function resolveOneScalar(src, modelRaw, preferred, { defaultVal, maxLen }) {
  const verified = modelRaw
    ? pickVerifiedText(modelRaw, maxLen, src.normCombined, src.notFoundInMessage)
    : "";
  return sanitizeText(preferred ?? verified, maxLen) || defaultVal;
}

/**
 * Resolve location preferring override, then verified model location, then quick-mode location.
 * @param {{ normCombined: string, notFoundInMessage: string[] }} src
 * @param {string | undefined} modelRaw
 * @param {string | undefined} overrideVal
 * @param {string | undefined} quickLoc
 * @returns {string}
 */
function resolveLocationField(src, modelRaw, overrideVal, quickLoc) {
  const maxLoc = INPUT_LIMITS.MAX_LOCATION_CHARS;
  const verifiedLoc = resolveOneScalar(src, modelRaw, undefined, {
    defaultVal: "",
    maxLen: maxLoc,
  });
  return sanitizeText(overrideVal ?? (verifiedLoc || quickLoc || ""), maxLoc);
}

/**
 * Resolve scalar text fields (location, onset, people, age) with evidence checking.
 * @param {Object} args
 * @param {import("./types.js").GeminiExtraction | null} args.model
 * @param {import("./types.js").QuickModeAnswers | undefined} args.quickMode
 * @param {Record<string, string> | undefined} args.overrides
 * @param {string} args.normCombined
 * @param {string[]} args.notFoundInMessage
 * @returns {{ locationText: string, onsetText: string, peopleAffected: string, patientAgeGroup: string }}
 */
export function resolveScalarFields({
  model,
  quickMode,
  overrides,
  normCombined,
  notFoundInMessage,
}) {
  const maxShort = INPUT_LIMITS.MAX_SHORT_FIELD_CHARS;
  const src = { normCombined, notFoundInMessage };
  const modelObj = model ?? /** @type {Partial<import("./types.js").GeminiExtraction>} */ ({});
  const ov = overrides ?? {};
  return {
    locationText: resolveLocationField(
      src,
      modelObj.location_text,
      ov.locationText,
      quickMode?.location
    ),
    onsetText: resolveOneScalar(src, modelObj.onset_text, undefined, {
      defaultVal: "",
      maxLen: INPUT_LIMITS.MAX_ONSET_CHARS,
    }),
    peopleAffected: resolveOneScalar(
      src,
      modelObj.people_affected,
      ov.peopleAffected ?? quickMode?.peopleHurt,
      { defaultVal: "unknown", maxLen: maxShort }
    ),
    patientAgeGroup: resolveOneScalar(src, modelObj.patient_age_group, ov.patientAgeGroup, {
      defaultVal: "unknown",
      maxLen: maxShort,
    }),
  };
}
