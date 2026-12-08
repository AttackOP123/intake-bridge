/**
 * Safe WhatsApp and SMS share-link builder using fixed URL schemes and length caps.
 * Excludes medical notes unless explicitly opted in; never includes photos.
 * @module domain/share
 */

import { INPUT_LIMITS, SAFETY_MESSAGES } from "./config.js";

/**
 * Build plain-text share summary and fixed-scheme wa.me / sms: links.
 * @param {Object} params
 * @param {import("./types.js").CheckReport} params.report
 * @param {boolean} params.includeMedicalNotes
 * @param {string} [params.locationNote]
 * @returns {{ text: string, whatsappUrl: string, smsUrl: string }}
 */
export function buildShareLinks({ report, includeMedicalNotes, locationNote = "" }) {
  /** @type {string[]} */
  const lines = [
    `[${report.triageLevel.toUpperCase()}] ${report.incidentForm.incidentType.replaceAll("_", " ")}`,
    `Location: ${locationNote.trim() || report.incidentForm.locationText || "Not specified"}`,
    `People: ${report.incidentForm.peopleAffected} | Breathing: ${report.incidentForm.breathing} | Awake: ${report.incidentForm.conscious} | Bleeding: ${report.incidentForm.bleeding}`,
  ];
  if (report.incidentForm.symptoms.length > 0) {
    lines.push(`Signs: ${report.incidentForm.symptoms.join(", ")}`);
  }
  if (includeMedicalNotes && report.incidentForm.medicalNoteFacts.length > 0) {
    lines.push(`Medical notes (as written): ${report.incidentForm.medicalNoteFacts.join("; ")}`);
  }
  lines.push(SAFETY_MESSAGES.DISCLAIMER);

  const rawText = lines.join("\n");
  const text =
    rawText.length > INPUT_LIMITS.MAX_SHARE_TEXT_CHARS
      ? `${rawText.slice(0, INPUT_LIMITS.MAX_SHARE_TEXT_CHARS - 3)}...`
      : rawText;
  const encoded = encodeURIComponent(text);

  return {
    text,
    whatsappUrl: `https://wa.me/?text=${encoded}`,
    smsUrl: `sms:?body=${encoded}`,
  };
}
