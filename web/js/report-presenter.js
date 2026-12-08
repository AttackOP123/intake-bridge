/**
 * Report presentation, localization, client-location attachment, and enhancement
 * lazy-loading (evidence highlights, conditional CPR helper, and share links).
 * @module web/report-presenter
 */

import { setPhotoConfirmation } from "../domain/app-store.js";
import { indexGuidance, selectGuidance } from "../domain/guidance.js";
import { scanRedFlags } from "../domain/rules.js";
import { announceStatus } from "./dom-utils.js";
import { renderReport } from "./render.js";

/**
 * Read current intake textarea values.
 * @returns {{ message: string, medicalNotes: string }}
 */
export function readFormInputs() {
  const msgEl = /** @type {HTMLTextAreaElement | null} */ (
    document.getElementById("message-input")
  );
  const notesEl = /** @type {HTMLTextAreaElement | null} */ (
    document.getElementById("notes-input")
  );
  return { message: msgEl?.value ?? "", medicalNotes: notesEl?.value ?? "" };
}

/**
 * Load guidance.json once in the browser and build an indexed lookup map.
 * @param {any} state
 * @returns {Promise<Map<any, any>>}
 */
export async function ensureGuidanceIndex(state) {
  if (state.guidanceIndex) {
    return state.guidanceIndex;
  }
  const res = await fetch("./data/guidance.json");
  /** @type {import("../domain/types.js").GuidanceEntry[]} */
  const entries = await res.json();
  state.guidanceEntries = entries;
  state.guidanceIndex = indexGuidance(entries);
  return state.guidanceIndex;
}

/**
 * Attach client-only approximate location line into dispatcher script without mutating input.
 * @param {any} state
 * @param {import("../domain/types.js").CheckReport} report
 * @returns {import("../domain/types.js").CheckReport}
 */
function attachClientLocation(state, report) {
  if (!state.clientLocationLine) {
    return report;
  }
  if (report.dispatcherScript.some((l) => l.text === state.clientLocationLine)) {
    return report;
  }
  return {
    ...report,
    dispatcherScript: [
      ...report.dispatcherScript,
      { text: state.clientLocationLine, provenance: "from your message" },
    ],
  };
}

/**
 * Lazy-load evidence highlights and conditional CPR helper when needed.
 * @param {any} state
 * @param {import("../domain/types.js").CheckReport} report
 * @param {string} rawMessage
 */
async function syncResultEnhancements(state, report, rawMessage) {
  const { renderEvidenceHighlights } = await import("./highlights.js");
  const matchedKeywords = scanRedFlags(rawMessage, "").matchedRules.flatMap(
    (rule) => rule.matchedTerms
  );
  renderEvidenceHighlights(rawMessage, report.incidentForm, matchedKeywords);

  const needsCpr = report.whyThisResult.guidanceSources.some(
    (s) => s.id === "unresponsive_not_breathing"
  );
  if (!needsCpr) {
    state.cprModule?.syncVisibility(null);
    return;
  }
  await ensureGuidanceIndex(state);
  const entry = state.guidanceEntries?.find(
    (/** @type {any} */ g) => g.id === "unresponsive_not_breathing"
  );
  if (!entry?.cpr_rhythm) {
    return;
  }
  if (!state.cprModule) {
    const mod = await import("./cpr-helper.js");
    state.cprModule = mod.createCprController(announceStatus);
  }
  state.cprModule.syncVisibility(entry.cpr_rhythm);
}

/**
 * Lazy-load share controls and sync share hrefs.
 * @param {any} state
 * @param {import("../domain/types.js").CheckReport} report
 */
function syncShareUi(state, report) {
  if (state.shareModule) {
    state.shareModule.updateShareLinks(report, state.clientLocationLine);
    return;
  }
  void import("./share-ui.js").then((mod) => {
    mod.initShareControls(
      () => state.lastReport,
      () => state.clientLocationLine
    );
    state.shareModule = mod;
    mod.updateShareLinks(report, state.clientLocationLine);
  });
}

/**
 * Display report, toggle photo confirmations, highlights, CPR helper, and share links.
 * @param {{ state: any, checklistCtrl: any, report: import("../domain/types.js").CheckReport, opts?: { preserveFocus?: boolean } }} args
 */
export function presentReport({ state, checklistCtrl, report, opts = {} }) {
  const enriched = attachClientLocation(state, report);
  state.lastReport = enriched;
  renderReport(enriched, {
    preserveFocus: opts.preserveFocus,
    setChecklistItems: (items) => checklistCtrl.setItems(items),
    onTogglePhoto: (obs, confirmed) => {
      state.confirmedPhotos = setPhotoConfirmation(state, obs, confirmed).confirmedPhotos;
      if (!state.lastReport) {
        return;
      }
      const nextPhotos = state.lastReport.photoConfirmations.map(
        (/** @type {import("../domain/types.js").PhotoConfirmationItem} */ item) =>
          item.observation === obs ? { ...item, confirmed } : item
      );
      presentReport({
        state,
        checklistCtrl,
        report: { ...state.lastReport, photoConfirmations: nextPhotos },
        opts: { preserveFocus: true },
      });
    },
  });
  void syncResultEnhancements(state, enriched, readFormInputs().message);
  syncShareUi(state, enriched);
  document.getElementById("bridge-ready-card")?.classList.add("hidden");
}

/**
 * Re-localize active report checklist, do-not items, and sources while preserving context.
 * @param {{ state: any, checklistCtrl: any, lang: import("../domain/types.js").SupportedLanguage }} args
 */
export async function relocalizeReport({ state, checklistCtrl, lang }) {
  if (!state.lastReport) {
    return;
  }
  const guidanceIndex = await ensureGuidanceIndex(state);
  const guidance = selectGuidance({
    guidanceIndex,
    primaryType: state.lastReport.incidentForm.incidentType,
    candidateTypes: [state.lastReport.incidentForm.incidentType],
    triageLevel: state.lastReport.triageLevel,
    language: lang,
  });
  presentReport({
    state,
    checklistCtrl,
    report: {
      ...state.lastReport,
      checklist: guidance.checklist,
      doNotList: guidance.doNotList,
      whyThisResult: { ...state.lastReport.whyThisResult, guidanceSources: guidance.sources },
    },
    opts: { preserveFocus: true },
  });
}
