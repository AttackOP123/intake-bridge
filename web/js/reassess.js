/**
 * Browser controller for "Things changed" reassessment flow and relative timeline.
 * Recomputes locally using applyReassessment without network calls.
 * @module web/reassess
 */

import { applyReassessment } from "../domain/reassess.js";

/** @type {Record<string, { note: string, overrides: Record<string, string> }>} */
const PRESETS = {
  unresponsive: { note: "Patient became unresponsive", overrides: { conscious: "no" } },
  not_breathing: { note: "Patient stopped breathing", overrides: { breathing: "no" } },
  heavy_bleeding: {
    note: "Heavy bleeding started",
    overrides: { bleeding: "yes", incidentType: "severe_bleeding" },
  },
};

/**
 * Recompute local reassessment report when a preset or note is submitted.
 * @param {Object} opts
 * @param {() => import("../../src/domain/types.js").CheckReport | null} opts.getLastReport
 * @param {() => Promise<Map<any, any>>} opts.ensureGuidanceIndex
 * @param {() => import("../../src/domain/types.js").SupportedLanguage} opts.getLanguage
 * @param {() => number} opts.getSessionStartMs
 * @param {(report: import("../../src/domain/types.js").CheckReport) => void} opts.onReportUpdated
 * @param {(msg: string) => void} opts.announce
 * @param {string} opts.note
 * @param {Record<string, string> | undefined} opts.overrides
 */
async function triggerReassessUpdate(opts) {
  const prev = opts.getLastReport();
  if (!prev || !opts.note.trim()) {
    return;
  }
  const updated = applyReassessment({
    previousReport: prev,
    updateNote: opts.note,
    overrides: opts.overrides,
    guidanceIndex: await opts.ensureGuidanceIndex(),
    language: opts.getLanguage(),
    startMs: opts.getSessionStartMs(),
    nowMs: Date.now(),
  });
  opts.onReportUpdated(updated);
  opts.announce("Situation updated and timeline added to handover.");
}

/**
 * Initialize reassessment preset buttons and custom update submission.
 * @param {Object} opts
 * @param {() => import("../../src/domain/types.js").CheckReport | null} opts.getLastReport
 * @param {() => Promise<Map<any, any>>} opts.ensureGuidanceIndex
 * @param {() => import("../../src/domain/types.js").SupportedLanguage} opts.getLanguage
 * @param {() => number} opts.getSessionStartMs
 * @param {(report: import("../../src/domain/types.js").CheckReport) => void} opts.onReportUpdated
 * @param {(msg: string) => void} opts.announce
 */
export function initReassess(opts) {
  const customInput = /** @type {HTMLInputElement | null} */ (
    document.getElementById("reassess-note-input")
  );
  document.querySelectorAll(".reassess-preset-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      const preset = PRESETS[btn.getAttribute("data-preset") ?? ""];
      if (preset) {
        void triggerReassessUpdate({ ...opts, note: preset.note, overrides: preset.overrides });
      }
    })
  );
  document.getElementById("reassess-submit-btn")?.addEventListener("click", () => {
    if (customInput?.value.trim()) {
      void triggerReassessUpdate({ ...opts, note: customInput.value, overrides: undefined });
      customInput.value = "";
    }
  });
}
