/**
 * Pre-indexed guidance lookup and deterministic checklist selection.
 * Builds Map indexes once per guidance dataset load for O(1) incident lookups.
 * @module domain/guidance
 */

/**
 * Build an O(1) lookup index from IncidentType to GuidanceEntry[].
 * @param {readonly import("./types.js").GuidanceEntry[]} entries
 * @returns {Map<import("./types.js").IncidentType, import("./types.js").GuidanceEntry[]>}
 */
export function indexGuidance(entries) {
  /** @type {Map<import("./types.js").IncidentType, import("./types.js").GuidanceEntry[]>} */
  const byType = new Map();
  for (const entry of entries) {
    for (const type of entry.incident_types) {
      const list = byType.get(type);
      if (list) {
        list.push(entry);
      } else {
        byType.set(type, [entry]);
      }
    }
  }
  return byType;
}

/**
 * Pick localized steps and do_not lines for one entry, falling back to English.
 * @param {import("./types.js").GuidanceEntry} entry
 * @param {import("./types.js").SupportedLanguage} language
 * @returns {{ steps: string[], doNot: string[] }}
 */
function pickLocalizedContent(entry, language) {
  if (language === "hi" || language === "mr") {
    const tr = entry.translations[language];
    if (tr && Array.isArray(tr.steps) && Array.isArray(tr.do_not)) {
      return { steps: tr.steps, doNot: tr.do_not };
    }
  }
  return { steps: entry.steps, doNot: entry.do_not };
}

/**
 * Resolve up to 2 unique guidance entries matching the verified incident types.
 * @param {Map<import("./types.js").IncidentType, import("./types.js").GuidanceEntry[]>} guidanceIndex
 * @param {import("./types.js").IncidentType} primaryType
 * @param {import("./types.js").IncidentType[]} candidateTypes
 * @returns {import("./types.js").GuidanceEntry[]}
 */
function resolveMatchingEntries(guidanceIndex, primaryType, candidateTypes) {
  /** @type {import("./types.js").GuidanceEntry[]} */
  const selected = [];
  /** @type {Set<string>} */
  const seenIds = new Set();

  for (const type of [primaryType, ...candidateTypes]) {
    for (const entry of guidanceIndex.get(type) ?? []) {
      if (!seenIds.has(entry.id)) {
        seenIds.add(entry.id);
        selected.push(entry);
      }
    }
  }
  if (selected.length === 0) {
    for (const entry of guidanceIndex.get("other") ?? []) {
      if (!seenIds.has(entry.id)) {
        seenIds.add(entry.id);
        selected.push(entry);
      }
    }
  }
  return selected.slice(0, 2);
}

/**
 * Select deterministic checklist steps, do-not items, and source metadata.
 * @param {Object} params
 * @param {Map<import("./types.js").IncidentType, import("./types.js").GuidanceEntry[]>} params.guidanceIndex
 * @param {import("./types.js").IncidentType} params.primaryType
 * @param {import("./types.js").IncidentType[]} params.candidateTypes
 * @param {import("./types.js").TriageLevel} params.triageLevel
 * @param {import("./types.js").SupportedLanguage} params.language
 * @returns {{
 *   checklist: import("./types.js").ChecklistStep[],
 *   doNotList: import("./types.js").ChecklistStep[],
 *   sources: { id: string, title: string, sourceName: string, sourceUrl: string, needsReview: boolean }[]
 * }}
 */
export function selectGuidance({ guidanceIndex, primaryType, candidateTypes, language }) {
  const selectedEntries = resolveMatchingEntries(guidanceIndex, primaryType, candidateTypes);
  /** @type {import("./types.js").ChecklistStep[]} */
  const checklist = [];
  /** @type {import("./types.js").ChecklistStep[]} */
  const doNotList = [];
  const sources = [];

  for (const entry of selectedEntries) {
    const localized = pickLocalizedContent(entry, language);
    for (const text of localized.steps) {
      checklist.push({
        text,
        guidanceId: entry.id,
        sourceName: entry.source.name,
        sourceUrl: entry.source.url,
      });
    }
    for (const text of localized.doNot) {
      doNotList.push({
        text,
        guidanceId: entry.id,
        sourceName: entry.source.name,
        sourceUrl: entry.source.url,
      });
    }
    sources.push({
      id: entry.id,
      title: entry.title,
      sourceName: entry.source.name,
      sourceUrl: entry.source.url,
      needsReview: entry.needs_review,
    });
  }
  return { checklist, doNotList, sources };
}
