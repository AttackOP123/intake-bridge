/**
 * Pure Guided Quick Mode definitions and state transitions.
 * Supports 5-step one-question-per-screen emergency intake without typing or AI.
 * @module domain/quick-mode
 */

/**
 * @typedef {Object} QuickQuestion
 * @property {"breathing" | "awake" | "heavyBleeding" | "peopleHurt" | "location"} id
 * @property {string} prompt
 * @property {"tristate" | "count" | "text"} kind
 */

/** @type {readonly QuickQuestion[]} */
export const QUICK_QUESTIONS = Object.freeze([
  { id: "breathing", prompt: "Is the person breathing normally?", kind: "tristate" },
  { id: "awake", prompt: "Are they awake and responding?", kind: "tristate" },
  { id: "heavyBleeding", prompt: "Is there heavy bleeding?", kind: "tristate" },
  { id: "peopleHurt", prompt: "How many people are hurt?", kind: "count" },
  { id: "location", prompt: "Where are you right now?", kind: "text" },
]);

/** @type {Record<"breathing" | "awake" | "heavyBleeding", Record<import("./types.js").TriState, string>>} */
const TRI_STATE_SUMMARIES = Object.freeze({
  breathing: {
    no: "Person is not breathing.",
    yes: "Breathing reported yes.",
    unknown: "Breathing status not sure.",
  },
  awake: {
    no: "Person is unconscious and not awake.",
    yes: "Awake and responding.",
    unknown: "Awake status not sure.",
  },
  heavyBleeding: {
    yes: "Heavy bleeding reported.",
    no: "No heavy bleeding reported.",
    unknown: "Bleeding status not sure.",
  },
});

/**
 * Build a concise human-readable summary string from Quick Mode answers.
 * @param {import("./types.js").QuickModeAnswers} answers
 * @returns {string}
 */
export function formatQuickModeSummary(answers) {
  /** @type {string[]} */
  const parts = [];
  for (const field of /** @type {const} */ (["breathing", "awake", "heavyBleeding"])) {
    const val = answers[field];
    if (val && TRI_STATE_SUMMARIES[field][val]) {
      parts.push(TRI_STATE_SUMMARIES[field][val]);
    }
  }
  if (answers.peopleHurt) {
    parts.push(`People affected: ${answers.peopleHurt}.`);
  }
  if (answers.location) {
    parts.push(`Location: ${answers.location}.`);
  }
  return parts.join(" ");
}
