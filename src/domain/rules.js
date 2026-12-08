/**
 * Input sanitizer and precompiled multilingual red-flag rule scanner.
 * Runs deterministically in linear time across English, Hindi, Marathi, and Hinglish.
 * @module domain/rules
 */

import { INPUT_LIMITS, TRIAGE_RANK } from "./config.js";
import { RED_FLAG_RULES } from "./rules-data.js";

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const WHITESPACE_RE = /\s+/g;
const CONSCIOUS_YES_RE = /\b(conscious|awake|talking normally|responding|speaking clearly)\b/iu;
const BREATHING_YES_RE = /\b(breathing normally|is breathing|breathing fine)\b/iu;
const BLEEDING_GENERAL_RE = /\b(bleeding|blood)\b/iu;

/**
 * Strip unsafe control characters, collapse whitespace, and cap string length.
 * @param {string} value
 * @param {number} maxLength
 * @returns {string}
 */
export function sanitizeText(value, maxLength) {
  if (typeof value !== "string") {
    return "";
  }
  const stripped = value.replace(CONTROL_CHARS_RE, " ").replace(WHITESPACE_RE, " ").trim();
  return stripped.length > maxLength ? stripped.slice(0, maxLength) : stripped;
}

/**
 * Raise triage only if candidate has a strictly higher urgency rank.
 * @param {import("./types.js").TriageLevel} current
 * @param {import("./types.js").TriageLevel} candidate
 * @returns {import("./types.js").TriageLevel}
 */
export function maxTriage(current, candidate) {
  return TRIAGE_RANK[candidate] > TRIAGE_RANK[current] ? candidate : current;
}

/**
 * Accumulate one matched red-flag rule into the running triage floor and vitals.
 * @param {{
 *   rule: import("./rules-data.js").RuleSpec,
 *   matchedText: string,
 *   state: { triageFloor: import("./types.js").TriageLevel, breathing: import("./types.js").TriState, conscious: import("./types.js").TriState, bleeding: import("./types.js").TriState },
 *   matchedRules: import("./types.js").RuleMatch[],
 *   typeSet: Set<import("./types.js").IncidentType>
 * }} args
 */
function applyRuleMatch({ rule, matchedText, state, matchedRules, typeSet }) {
  matchedRules.push({
    id: rule.id,
    incidentType: rule.incidentType,
    floor: rule.floor,
    reason: rule.reason,
    matchedTerms: [matchedText],
  });
  typeSet.add(rule.incidentType);
  if (rule.floor === "non_urgent") {
    if (state.triageFloor === "unknown") {
      state.triageFloor = "non_urgent";
    }
  } else {
    state.triageFloor = maxTriage(state.triageFloor, rule.floor);
  }
  if (rule.signal === "breathing_no") {
    state.breathing = "no";
  } else if (rule.signal === "conscious_no") {
    state.conscious = "no";
  } else if (rule.signal === "bleeding_yes") {
    state.bleeding = "yes";
  }
}

/**
 * Infer affirmative conscious/breathing/general bleeding clues when red flags did not override.
 * @param {string} cleanMessage
 * @param {{ conscious: import("./types.js").TriState, breathing: import("./types.js").TriState, bleeding: import("./types.js").TriState }} state
 */
function applySecondaryVitals(cleanMessage, state) {
  if (state.conscious === "unknown" && CONSCIOUS_YES_RE.test(cleanMessage)) {
    state.conscious = "yes";
  }
  if (state.breathing === "unknown" && BREATHING_YES_RE.test(cleanMessage)) {
    state.breathing = "yes";
  }
  if (state.bleeding === "unknown" && BLEEDING_GENERAL_RE.test(cleanMessage)) {
    state.bleeding = "yes";
  }
}

/**
 * Scan sanitized bystander message and optional notes for deterministic red flags.
 * @param {string} message
 * @param {string} [medicalNotes]
 * @returns {import("./types.js").RuleScanResult}
 */
export function scanRedFlags(message, medicalNotes = "") {
  const cleanMessage = sanitizeText(message, INPUT_LIMITS.MAX_MESSAGE_CHARS);
  const cleanNotes = sanitizeText(medicalNotes, INPUT_LIMITS.MAX_MEDICAL_NOTES_CHARS);
  const combined = `${cleanMessage} ${cleanNotes}`.trim();
  /** @type {import("./types.js").RuleMatch[]} */
  const matchedRules = [];
  /** @type {Set<import("./types.js").IncidentType>} */
  const typeSet = new Set();
  /** @type {{ triageFloor: import("./types.js").TriageLevel, breathing: import("./types.js").TriState, conscious: import("./types.js").TriState, bleeding: import("./types.js").TriState }} */
  const state = {
    triageFloor: "unknown",
    breathing: "unknown",
    conscious: "unknown",
    bleeding: "unknown",
  };

  for (const rule of RED_FLAG_RULES) {
    const match = rule.pattern.exec(combined);
    if (match) {
      applyRuleMatch({ rule, matchedText: match[0], state, matchedRules, typeSet });
    }
  }
  applySecondaryVitals(cleanMessage, state);
  if (typeSet.size === 0) {
    typeSet.add("other");
  }
  return {
    cleanMessage,
    cleanNotes,
    triageFloor: state.triageFloor,
    candidateTypes: [...typeSet],
    matchedRules,
    inferredBreathing: state.breathing,
    inferredConscious: state.conscious,
    inferredBleeding: state.bleeding,
  };
}
