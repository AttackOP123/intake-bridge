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
 * Initialize reassessment preset buttons and custom update submission.
 * @param {Object} opts
 * @param {() => import("../../src/domain/types.js").CheckReport | null} opts.getLastReport
 * @param {() => Promise<Map<any, any>>} opts.ensureGuidanceIndex
 * @param {() => import("../../src/domain/types.js").SupportedLanguage} opts.getLanguage
 * @param {() => number} opts.getSessionStartMs
 * @param {(report: import("../../src/domain/types.js").CheckReport) => void} opts.onReportUpdated
 * @param {(msg: string) => void} opts.announce
 */
export function initReassess({
  getLastReport,
  ensureGuidanceIndex,
  getLanguage,
  getSessionStartMs,
  onReportUpdated,
  announce,
}) {
  const customInput = /** @type {HTMLInputElement | null} */ (
    document.getElementById("reassess-note-input")
  );
  const triggerUpdate = async (
    /** @type {string} */ note,
    /** @type {Record<string, string> | undefined} */ overrides
  ) => {
    const prev = getLastReport();
    if (!prev || !note.trim()) {
      return;
    }
    const updated = applyReassessment({
      previousReport: prev,
      updateNote: note,
      overrides,
      guidanceIndex: await ensureGuidanceIndex(),
      language: getLanguage(),
      startMs: getSessionStartMs(),
      nowMs: Date.now(),
    });
    onReportUpdated(updated);
    announce("Situation updated and timeline added to handover.");
  };

  document.querySelectorAll(".reassess-preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = PRESETS[btn.getAttribute("data-preset") ?? ""];
      if (preset) {
        void triggerUpdate(preset.note, preset.overrides);
      }
    });
  });

  document.getElementById("reassess-submit-btn")?.addEventListener("click", () => {
    if (customInput && customInput.value.trim()) {
      void triggerUpdate(customInput.value, undefined);
      customInput.value = "";
    }
  });
}
