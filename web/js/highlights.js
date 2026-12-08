/**
 * Lazy-loaded interactive evidence-highlight viewer syncing spans and form fields.
 * Uses pure segmentEvidenceMessage and renders strictly via textContent.
 * @module web/highlights
 */

import { segmentEvidenceMessage } from "../domain/evidence-spans.js";

const SYNC_FIELD_IDS = ["edit-incident-type", "edit-location", "edit-people", "notes-input"];
let fieldSyncBound = false;

/**
 * Highlight spans in #evidence-message-box matching the focused form field id.
 * @param {string | null} fieldId
 */
function setActiveFieldSpans(fieldId) {
  const box = document.getElementById("evidence-message-box");
  if (!box) {
    return;
  }
  box.querySelectorAll(".ev-span").forEach((span) => {
    const active = Boolean(fieldId) && span.getAttribute("data-field-id") === fieldId;
    span.classList.toggle("ev-span-active", active);
  });
}

/**
 * Bind focus/blur listeners once so selecting a form field highlights its source span.
 */
function bindFieldHighlightSync() {
  if (fieldSyncBound) {
    return;
  }
  fieldSyncBound = true;
  for (const fieldId of SYNC_FIELD_IDS) {
    const el = document.getElementById(fieldId);
    el?.addEventListener("focus", () => setActiveFieldSpans(fieldId));
    el?.addEventListener("blur", () => setActiveFieldSpans(null));
  }
}

/**
 * Render segmented evidence spans into #evidence-message-box.
 * @param {string} message
 * @param {import("../../src/domain/types.js").IncidentForm} form
 * @param {string[]} [matchedKeywords]
 */
export function renderEvidenceHighlights(message, form, matchedKeywords = []) {
  bindFieldHighlightSync();
  const container = document.getElementById("evidence-box-wrapper");
  const box = document.getElementById("evidence-message-box");
  if (!container || !box) {
    return;
  }
  while (box.firstChild) {
    box.removeChild(box.firstChild);
  }
  const segments = segmentEvidenceMessage(message, form, matchedKeywords);
  const hasSpans = segments.some((seg) => Boolean(seg.category));
  if (!hasSpans) {
    container.classList.add("hidden");
    return;
  }

  for (const seg of segments) {
    if (!seg.category || !seg.fieldId) {
      box.append(document.createTextNode(seg.text));
      continue;
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `ev-span ev-${seg.category}`;
    btn.textContent = seg.text;
    btn.setAttribute("data-field-id", seg.fieldId);
    btn.setAttribute("aria-label", `${seg.label}: ${seg.text}. Activate to edit field.`);
    btn.addEventListener("click", () => {
      document.getElementById(seg.fieldId ?? "")?.focus();
    });
    box.append(btn);
  }
  container.classList.remove("hidden");
}
