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

/**
 * Build a concise human-readable summary string from Quick Mode answers.
 * @param {import("./types.js").QuickModeAnswers} answers
 * @returns {string}
 */
export function formatQuickModeSummary(answers) {
  /** @type {string[]} */
  const parts = [];
  if (answers.breathing === "no") {
    parts.push("Person is not breathing.");
  } else if (answers.breathing === "yes") {
    parts.push("Breathing reported yes.");
  } else if (answers.breathing === "unknown") {
    parts.push("Breathing status not sure.");
  }

  if (answers.awake === "no") {
    parts.push("Person is unconscious and not awake.");
  } else if (answers.awake === "yes") {
    parts.push("Awake and responding.");
  } else if (answers.awake === "unknown") {
    parts.push("Awake status not sure.");
  }

  if (answers.heavyBleeding === "yes") {
    parts.push("Heavy bleeding reported.");
  } else if (answers.heavyBleeding === "no") {
    parts.push("No heavy bleeding reported.");
  } else if (answers.heavyBleeding === "unknown") {
    parts.push("Bleeding status not sure.");
  }

  if (answers.peopleHurt) {
    parts.push(`People affected: ${answers.peopleHurt}.`);
  }
  if (answers.location) {
    parts.push(`Location: ${answers.location}.`);
  }
  return parts.join(" ");
}
