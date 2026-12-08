/**
 * Emergency check submission, local domain pipeline fallback, and re-check controller.
 * Delegates presentation and localization to report-presenter.
 * @module web/check-runner
 */

import { beginCheckRun, finishCheckRun } from "../domain/app-store.js";
import { formatQuickModeSummary } from "../domain/quick-mode.js";
import { buildCheckReport } from "../domain/report.js";
import { scanRedFlags } from "../domain/rules.js";
import { formatElapsedClock } from "../domain/timer.js";
import { verifyExtraction } from "../domain/verifier.js";
import { announceStatus, showToast } from "./dom-utils.js";
import {
  ensureGuidanceIndex,
  presentReport,
  readFormInputs,
  relocalizeReport,
} from "./report-presenter.js";

export { ensureGuidanceIndex };

const ELAPSED_TICK_MS = 1000;

/**
 * Run local pure domain pipeline without network calls.
 * @param {{ state: any, message: string, medicalNotes: string, quickMode?: any, overrides?: any, mode: "rules" | "offline" }} params
 * @returns {Promise<import("../domain/types.js").CheckReport>}
 */
async function runLocalPipeline({ state, message, medicalNotes, quickMode, overrides, mode }) {
  const guidanceIndex = await ensureGuidanceIndex(state);
  const effectiveMsg = message || (quickMode ? formatQuickModeSummary(quickMode) : "Safety check");
  const ruleScan = scanRedFlags(effectiveMsg, medicalNotes);
  const verification = verifyExtraction({
    ruleScan,
    extraction: null,
    quickMode,
    confirmedOverrides: overrides,
    confirmedPhotoObservations: [...state.confirmedPhotos],
  });
  return buildCheckReport({
    requestId: `local-${Date.now()}`,
    mode,
    ruleScan,
    verification,
    guidanceIndex,
    language: state.language,
  });
}

/**
 * Execute /api/v1/check or local offline/rules fallback cleanly.
 * @param {{ state: any, stepper: any, message: string, medicalNotes: string, quickMode: any, useAi: boolean, signal: AbortSignal }} args
 * @returns {Promise<import("../domain/types.js").CheckReport>}
 */
async function executeNetworkOrLocalCheck(args) {
  const { state, stepper, message, medicalNotes, quickMode, useAi, signal } = args;
  const images = state.photoModule?.getImages() ?? [];
  stepper.advance("read", "rules");
  if (!useAi) {
    stepper.advance("rules", "verify");
    return runLocalPipeline({ state, message, medicalNotes, quickMode, mode: "offline" });
  }
  stepper.advance("rules", "ai");
  const res = await fetch("/api/v1/check", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      medicalNotes,
      ...(quickMode ? { quickMode } : {}),
      ...(images.length > 0 ? { images } : {}),
      language: state.language,
    }),
  });
  stepper.advance("ai", "verify");
  return res.ok
    ? res.json()
    : runLocalPipeline({ state, message, medicalNotes, quickMode, mode: "rules" });
}

/**
 * Toggle aria-busy and disabled state on submit button.
 * @param {HTMLButtonElement | null} btn
 * @param {boolean} busy
 */
function setSubmitBusy(btn, busy) {
  if (!btn) {
    return;
  }
  if (busy) {
    btn.setAttribute("aria-busy", "true");
  } else {
    btn.removeAttribute("aria-busy");
  }
  btn.disabled = busy;
}

/**
 * Read current editable form overrides cleanly.
 * @returns {Record<string, string>}
 */
function readEditableOverrides() {
  const val = (/** @type {string} */ id, /** @type {string} */ fb) =>
    /** @type {HTMLInputElement | HTMLSelectElement | null} */ (document.getElementById(id))
      ?.value ?? fb;
  return {
    incidentType: val("edit-incident-type", "other"),
    locationText: val("edit-location", ""),
    peopleAffected: val("edit-people", "unknown"),
    conscious: val("edit-conscious", "unknown"),
    breathing: val("edit-breathing", "unknown"),
    bleeding: val("edit-bleeding", "unknown"),
  };
}

/**
 * Reset and start live M:SS elapsed timer pill.
 * @param {any} state
 */
function startSessionTimer(state) {
  state.sessionStartMs = Date.now();
  const valueEl = document.getElementById("elapsed-timer-value");
  const update = () => {
    if (valueEl) {
      valueEl.textContent = formatElapsedClock(state.sessionStartMs, Date.now());
    }
  };
  update();
  window.clearInterval(state.timerIntervalId);
  state.timerIntervalId = window.setInterval(update, ELAPSED_TICK_MS);
}

/**
 * Apply finished report into store and UI if request sequence matches latest run.
 * @param {{ state: any, stepper: any, checklistCtrl: any, seq: number, report: import("../domain/types.js").CheckReport }} args
 */
function finalizeCheckRun({ state, stepper, checklistCtrl, seq, report }) {
  const { next, accepted } = finishCheckRun(state, seq, report);
  Object.assign(state, next);
  if (accepted) {
    stepper.advance("verify", "plan");
    presentReport({ state, checklistCtrl, report });
    stepper.finish();
  }
}

/**
 * Execute submission workflow with abort cancellation and offline fallback.
 * @param {{ state: any, stepper: any, checklistCtrl: any, message: string, medicalNotes: string, quickMode: any, useAi: boolean }} args
 */
async function runSubmissionFlow(args) {
  const { state, stepper, checklistCtrl, message, medicalNotes, quickMode, useAi } = args;
  const ctrl = new AbortController();
  state.abortCtrl = ctrl;
  const { next, seq } = beginCheckRun(state);
  Object.assign(state, next);
  const submitBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("submit-btn"));
  setSubmitBusy(submitBtn, true);
  startSessionTimer(state);
  stepper.start(useAi);

  try {
    const report = await executeNetworkOrLocalCheck({
      state,
      stepper,
      message,
      medicalNotes,
      quickMode,
      useAi,
      signal: ctrl.signal,
    });
    finalizeCheckRun({ state, stepper, checklistCtrl, seq, report });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return;
    }
    const mode = state.offlineOnly || !navigator.onLine ? "offline" : "rules";
    const report = await runLocalPipeline({ state, message, medicalNotes, quickMode, mode });
    finalizeCheckRun({ state, stepper, checklistCtrl, seq, report });
  } finally {
    if (state.requestSeq === seq) {
      state.isSubmitting = false;
      setSubmitBusy(submitBtn, false);
    }
  }
}

/**
 * Submit one intake check with empty-input guard and active media cleanup.
 * @param {{ state: any, stepper: any, checklistCtrl: any, stopActiveMediaAndTimers: (stopElapsed: boolean) => void }} ctx
 * @param {import("../domain/types.js").QuickModeAnswers} [quickMode]
 * @param {string} [incidentHint]
 */
async function performSubmitCheck(ctx, quickMode, incidentHint) {
  const inputs = readFormInputs();
  const message = inputs.message || (incidentHint ? `${incidentHint}.` : "");
  if (!message.trim() && !quickMode) {
    announceStatus("Please describe what is happening or use Guided quick check.", "warning");
    document.getElementById("message-input")?.focus();
    return;
  }
  ctx.stopActiveMediaAndTimers(false);
  ctx.state.abortCtrl?.abort();
  const useAi = !ctx.state.offlineOnly && navigator.onLine;
  await runSubmissionFlow({
    ...ctx,
    message,
    medicalNotes: inputs.medicalNotes,
    quickMode,
    useAi,
  });
}

/**
 * Create the check-run and result-rendering controller bound to shared state.
 * @param {{
 *   state: any,
 *   stepper: { start: (ai: boolean) => void, advance: (d: any, n: any) => void, finish: () => void },
 *   checklistCtrl: { setItems: (items: any[]) => void },
 *   stopActiveMediaAndTimers: (stopElapsed: boolean) => void
 * }} ctx
 */
export function createCheckRunner(ctx) {
  const { state, checklistCtrl } = ctx;
  return {
    /** @param {import("../domain/types.js").CheckReport} report @param {{ preserveFocus?: boolean }} [opts] */
    displayReport: (report, opts = {}) => presentReport({ state, checklistCtrl, report, opts }),
    /** @param {import("../domain/types.js").QuickModeAnswers} [qm] @param {string} [hint] */
    submitCheck: (qm, hint) => performSubmitCheck(ctx, qm, hint),
    /** @param {{ preserveFocus?: boolean }} [opts] */
    runRecheck: async (opts = {}) => {
      const { message, medicalNotes } = readFormInputs();
      const mode = state.offlineOnly || !navigator.onLine ? "offline" : "rules";
      const report = await runLocalPipeline({
        state,
        message: message || "Edited safety form check",
        medicalNotes,
        overrides: readEditableOverrides(),
        mode,
      });
      presentReport({ state, checklistCtrl, report, opts });
      showToast("Re-checked locally without AI.");
    },
    /** @param {import("../domain/types.js").SupportedLanguage} lang */
    relocalizeActiveReport: (lang) => relocalizeReport({ state, checklistCtrl, lang }),
  };
}
