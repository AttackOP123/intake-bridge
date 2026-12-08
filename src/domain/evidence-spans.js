/**
 * Pure evidence-span segmentation for highlighting understood entities in user text.
 * Resolves overlaps deterministically and preserves Unicode/Devanagari code points.
 * @module domain/evidence-spans
 */

/** @typedef {"location" | "symptoms" | "people" | "medicines" | "hazards"} EvidenceCategory */

/**
 * @typedef {Object} EvidenceSegment
 * @property {string} text
 * @property {EvidenceCategory} [category]
 * @property {string} [fieldId]
 * @property {string} [label]
 */

/** @type {Record<EvidenceCategory, { fieldId: string, label: string }>} */
const CATEGORY_META = Object.freeze({
  location: { fieldId: "edit-location", label: "Location" },
  symptoms: { fieldId: "edit-incident-type", label: "Symptom" },
  people: { fieldId: "edit-people", label: "People" },
  medicines: { fieldId: "notes-input", label: "Medical note" },
  hazards: { fieldId: "edit-incident-type", label: "Hazard" },
});

const TOKEN_CHAR_RE = /[\p{L}\p{N}]/u;

/**
 * Return true when the span does not border adjacent Unicode letters or digits.
 * @param {string} source
 * @param {number} start
 * @param {number} length
 * @returns {boolean}
 */
function isTokenBoundary(source, start, length) {
  const prev = start > 0 ? source[start - 1] : "";
  const next = start + length < source.length ? source[start + length] : "";
  return !TOKEN_CHAR_RE.test(prev) && !TOKEN_CHAR_RE.test(next);
}

/**
 * Find case-insensitive non-empty spans for a candidate phrase in pre-lowercased source text.
 * @param {{ source: string, lowerSource: string }} input
 * @param {string} phrase
 * @param {EvidenceCategory} category
 * @returns {Array<{ start: number, end: number, category: EvidenceCategory }>}
 */
function findMatches({ source, lowerSource }, phrase, category) {
  const clean = phrase.trim();
  const isSingleDigit = /^\d$/.test(clean);
  if (clean.length < 2 && !isSingleDigit) {
    return [];
  }
  const lowerPhrase = clean.toLowerCase();
  /** @type {Array<{ start: number, end: number, category: EvidenceCategory }>} */
  const hits = [];
  let from = 0;
  while (from < lowerSource.length) {
    const idx = lowerSource.indexOf(lowerPhrase, from);
    if (idx === -1) {
      break;
    }
    if (!isSingleDigit || isTokenBoundary(source, idx, clean.length)) {
      hits.push({ start: idx, end: idx + clean.length, category });
    }
    from = idx + clean.length;
  }
  return hits;
}

/**
 * Append phrase spans for a list of strings under one evidence category.
 * @param {{ source: string, lowerSource: string }} input
 * @param {string[]} items
 * @param {EvidenceCategory} category
 * @param {Array<{ start: number, end: number, category: EvidenceCategory }>} out
 */
function pushListSpans(input, items, category, out) {
  for (const item of items) {
    out.push(...findMatches(input, item, category));
  }
}

/**
 * Collect candidate match spans from verified IncidentForm fields and optional rule keywords.
 * @param {string} message
 * @param {import("./types.js").IncidentForm} form
 * @param {string[]} [extraKeywords]
 * @returns {Array<{ start: number, end: number, category: EvidenceCategory }>}
 */
function collectCandidateSpans(message, form, extraKeywords = []) {
  const input = { source: message, lowerSource: message.toLowerCase() };
  /** @type {Array<{ start: number, end: number, category: EvidenceCategory }>} */
  const raw = [];
  if (form.locationText) {
    raw.push(...findMatches(input, form.locationText, "location"));
  }
  pushListSpans(input, form.symptoms, "symptoms", raw);
  pushListSpans(input, extraKeywords, "symptoms", raw);
  pushListSpans(input, form.hazards, "hazards", raw);
  pushListSpans(input, form.medicalNoteFacts, "medicines", raw);
  if (form.peopleAffected && form.peopleAffected !== "unknown") {
    raw.push(...findMatches(input, form.peopleAffected, "people"));
  }
  if (form.patientAgeGroup && form.patientAgeGroup !== "unknown") {
    raw.push(...findMatches(input, form.patientAgeGroup, "people"));
  }
  return raw;
}

/**
 * Segment source message into plain and highlighted non-overlapping spans.
 * @param {string} message
 * @param {import("./types.js").IncidentForm} form
 * @param {string[]} [extraKeywords]
 * @returns {EvidenceSegment[]}
 */
export function segmentEvidenceMessage(message, form, extraKeywords = []) {
  if (!message) {
    return [];
  }
  const sorted = collectCandidateSpans(message, form, extraKeywords).sort(
    (a, b) => a.start - b.start || b.end - b.start - (a.end - a.start)
  );
  /** @type {typeof sorted} */
  const chosen = [];
  let cursor = 0;
  for (const span of sorted) {
    if (span.start >= cursor) {
      chosen.push(span);
      cursor = span.end;
    }
  }
  /** @type {EvidenceSegment[]} */
  const segments = [];
  let pos = 0;
  for (const span of chosen) {
    if (span.start > pos) {
      segments.push({ text: message.slice(pos, span.start) });
    }
    const meta = CATEGORY_META[span.category];
    segments.push({
      text: message.slice(span.start, span.end),
      category: span.category,
      fieldId: meta.fieldId,
      label: meta.label,
    });
    pos = span.end;
  }
  if (pos < message.length) {
    segments.push({ text: message.slice(pos) });
  }
  return segments;
}
