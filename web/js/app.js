/**
 * Main browser controller for Intake Bridge.
 * Orchestrates consent, theme/motion preferences, stepper, timer, lazy enhancements, and check runs.
 * @module web/app
 */

import {
  beginCheckRun,
  createAppStoreState,
  finishCheckRun,
  resetSessionContext,
  setPhotoConfirmation,
} from "../domain/app-store.js";
import { INCIDENT_TYPES, INPUT_LIMITS, SAFETY_MESSAGES } from "../domain/config.js";
import { indexGuidance, selectGuidance } from "../domain/guidance.js";
import { formatQuickModeSummary } from "../domain/quick-mode.js";
import { buildCheckReport } from "../domain/report.js";
import { scanRedFlags } from "../domain/rules.js";
import {
  cycleThemePreference,
  formatThemeAriaLabel,
  formatThemeButtonLabel,
  resolveEffectiveTheme,
} from "../domain/theme-pref.js";
import { formatElapsedClock } from "../domain/timer.js";
import { verifyExtraction } from "../domain/verifier.js";
import { createChecklistController } from "./checklist-ui.js";
import { initQuickMode } from "./quick-mode-ui.js";
import { initReassess } from "./reassess.js";
import { renderReport } from "./render.js";
import { createPipelineStepper } from "./stepper.js";

const EXAMPLES = {
  unresponsive: {
    message: "Man collapsed near Metro Gate 2, unconscious and not breathing. Crowd gathering.",
    notes: "Carrying diabetes card in pocket.",
  },
  snakebite: {
    message: "Farm worker bitten by a snake on left ankle near Well Road, very scared.",
    notes: "No known allergies.",
  },
  chest_pain: {
    message: "62 year old woman having severe chest pain radiating to left arm for 15 minutes.",
    notes: "Takes atenolol 25mg daily and aspirin.",
  },
  minor: {
    message: "Small paper cut on finger, awake and talking normally.",
    notes: "",
  },
};

/**
 * Safely read a localStorage string key without throwing in restricted storage contexts.
 * @param {string} key
 * @returns {string | null}
 */
function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Safely write a localStorage string key without throwing in restricted storage contexts.
 * @param {string} key
 * @param {string} value
 */
function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Preference persistence is optional.
  }
}

/** @type {import("../domain/app-store.js").AppStoreState & {
 *   timerIntervalId: number,
 *   toastTimerId: number,
 *   abortCtrl: AbortController | null,
 *   photoModule: { getImages: () => { mimeType: string, dataBase64: string }[], clearImages: () => void } | null,
 *   voiceModule: { stop: () => void } | null,
 *   shareModule: { updateShareLinks: (report: any, loc: string) => void } | null,
 *   cprModule: { syncVisibility: (spec: any) => void, stop: () => void } | null,
 *   lastClientErrorMeta: { kind: string, name: string, at: number } | null
 * }} */
const state = {
  ...createAppStoreState(readStorage("intake_bridge_theme_v2")),
  timerIntervalId: 0,
  toastTimerId: 0,
  abortCtrl: null,
  photoModule: null,
  voiceModule: null,
  shareModule: null,
  cprModule: null,
  lastClientErrorMeta: null,
};

/**
 * Update polite live region with plain info or amber warning icon + text.
 * @param {string} msg
 * @param {"info" | "warning"} [tone]
 */
const announceStatus = (msg, tone = "info") => {
  const el = document.getElementById("status-region");
  if (!el) {
    return;
  }
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
  el.classList.toggle("status-warning", tone === "warning" && Boolean(msg));
  if (!msg) {
    return;
  }
  if (tone === "warning") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#icon-alert");
    svg.append(use);
    el.append(svg, document.createTextNode(msg));
    return;
  }
  el.textContent = msg;
};

const stepper = createPipelineStepper(announceStatus);
const checklistCtrl = createChecklistController(announceStatus);

/**
 * Show a brief non-blocking toast confirmation and announce it.
 * @param {string} msg
 */
function showToast(msg) {
  const toast = document.getElementById("toast-region");
  if (!toast) {
    return;
  }
  toast.textContent = "";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", "#icon-check");
  svg.append(use);
  toast.append(svg, document.createTextNode(msg));
  toast.classList.remove("hidden");
  announceStatus(msg);
  window.clearTimeout(state.toastTimerId);
  state.toastTimerId = window.setTimeout(() => toast.classList.add("hidden"), 2500);
}

/**
 * Clean up active TTS speech synthesis, dictation, CPR helper, and optional intervals.
 * @param {boolean} stopElapsed
 */
function stopActiveMediaAndTimers(stopElapsed) {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  state.voiceModule?.stop();
  state.cprModule?.stop();
  if (stopElapsed) {
    window.clearInterval(state.timerIntervalId);
    state.timerIntervalId = 0;
  }
}

/**
 * Start or reset the live elapsed timer feeding handover awareness.
 */
function startElapsedTimer() {
  state.sessionStartMs = Date.now();
  const valueEl = document.getElementById("elapsed-timer-value");
  const update = () => {
    if (valueEl) {
      valueEl.textContent = formatElapsedClock(state.sessionStartMs, Date.now());
    }
  };
  update();
  window.clearInterval(state.timerIntervalId);
  state.timerIntervalId = window.setInterval(update, 1000);
}

/**
 * Load guidance.json once in the browser for local rules-only and CPR metadata.
 * @returns {Promise<Map<any, any>>}
 */
async function ensureGuidanceIndex() {
  if (state.guidanceIndex) {
    return state.guidanceIndex;
  }
  const res = await fetch("./data/guidance.json");
  /** @type {import("../../src/domain/types.js").GuidanceEntry[]} */
  const entries = await res.json();
  state.guidanceEntries = entries;
  const indexed = indexGuidance(entries);
  state.guidanceIndex = indexed;
  return indexed;
}

/**
 * Attach client-only approximate location line into script.
 * @param {import("../../src/domain/types.js").CheckReport} report
 * @returns {import("../../src/domain/types.js").CheckReport}
 */
function attachClientLocation(report) {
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
 * @param {import("../../src/domain/types.js").CheckReport} report
 * @param {string} rawMessage
 */
async function syncResultEnhancements(report, rawMessage) {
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
  await ensureGuidanceIndex();
  const entry = state.guidanceEntries?.find((g) => g.id === "unresponsive_not_breathing");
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
 * Display a report and wire interactive photo, checklist, share, highlight, and CPR views.
 * @param {import("../../src/domain/types.js").CheckReport} report
 * @param {{ preserveFocus?: boolean }} [opts]
 */
function displayReport(report, opts = {}) {
  const enriched = attachClientLocation(report);
  state.lastReport = enriched;
  renderReport(enriched, {
    preserveFocus: opts.preserveFocus,
    setChecklistItems: (items) => checklistCtrl.setItems(items),
    onTogglePhoto: (obs, confirmed) => {
      state.confirmedPhotos = setPhotoConfirmation(state, obs, confirmed).confirmedPhotos;
      if (state.lastReport) {
        displayReport(
          {
            ...state.lastReport,
            photoConfirmations: state.lastReport.photoConfirmations.map((item) =>
              item.observation === obs ? { ...item, confirmed } : item
            ),
          },
          { preserveFocus: true }
        );
      }
    },
  });
  void syncResultEnhancements(enriched, readInputs().message);

  if (state.shareModule) {
    state.shareModule.updateShareLinks(enriched, state.clientLocationLine);
  } else {
    void import("./share-ui.js").then((mod) => {
      mod.initShareControls(
        () => state.lastReport,
        () => state.clientLocationLine
      );
      state.shareModule = mod;
      mod.updateShareLinks(enriched, state.clientLocationLine);
    });
  }
}

/**
 * Run local pure domain pipeline without network or Gemini.
 * @param {Object} params
 * @param {string} params.message
 * @param {string} params.medicalNotes
 * @param {import("../../src/domain/types.js").QuickModeAnswers} [params.quickMode]
 * @param {Record<string, string>} [params.overrides]
 * @param {"rules" | "offline"} params.mode
 * @returns {Promise<import("../../src/domain/types.js").CheckReport>}
 */
async function runLocalCheck({ message, medicalNotes, quickMode, overrides, mode }) {
  const guidanceIndex = await ensureGuidanceIndex();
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
 * Read current form inputs cleanly.
 * @returns {{ message: string, medicalNotes: string }}
 */
function readInputs() {
  const msgEl = /** @type {HTMLTextAreaElement | null} */ (
    document.getElementById("message-input")
  );
  const notesEl = /** @type {HTMLTextAreaElement | null} */ (
    document.getElementById("notes-input")
  );
  return {
    message: msgEl?.value ?? "",
    medicalNotes: notesEl?.value ?? "",
  };
}

/**
 * Fetch /api/v1/check with AbortController or fall back to local pure rules check.
 * @param {string} message
 * @param {string} medicalNotes
 * @param {import("../../src/domain/types.js").QuickModeAnswers | undefined} quickMode
 * @param {boolean} useAi
 * @param {AbortSignal} signal
 * @returns {Promise<import("../../src/domain/types.js").CheckReport>}
 */
async function executeCheckRequest(message, medicalNotes, quickMode, useAi, signal) {
  const images = state.photoModule?.getImages() ?? [];
  stepper.advance("read", "rules");
  if (!useAi) {
    stepper.advance("rules", "verify");
    return runLocalCheck({ message, medicalNotes, quickMode, mode: "offline" });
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
  return res.ok ? res.json() : runLocalCheck({ message, medicalNotes, quickMode, mode: "rules" });
}

/**
 * Finalize a check run if sequence still matches latest submission.
 * @param {number} seq
 * @param {import("../../src/domain/types.js").CheckReport} report
 */
function acceptCheckResult(seq, report) {
  const { next, accepted } = finishCheckRun(state, seq, report);
  Object.assign(state, next);
  if (!accepted) {
    return;
  }
  stepper.advance("verify", "plan");
  displayReport(report);
  stepper.finish();
}

/**
 * Toggle aria-busy and disabled state on submit button cleanly.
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
 * Execute intake check with double-submit guard and AbortController race cancellation.
 * @param {import("../../src/domain/types.js").QuickModeAnswers} [quickMode]
 * @param {string} [incidentHint]
 */
async function submitCheck(quickMode, incidentHint) {
  const inputs = readInputs();
  const message = inputs.message || (incidentHint ? `${incidentHint}.` : "");
  if (!message.trim() && !quickMode) {
    announceStatus("Please describe what is happening or use Guided quick check.", "warning");
    document.getElementById("message-input")?.focus();
    return;
  }
  stopActiveMediaAndTimers(false);
  state.abortCtrl?.abort();
  const ctrl = new AbortController();
  state.abortCtrl = ctrl;
  const started = beginCheckRun(state);
  Object.assign(state, started.next);

  const submitBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("submit-btn"));
  setSubmitBusy(submitBtn, true);
  startElapsedTimer();
  const useAi = !state.offlineOnly && navigator.onLine;
  stepper.start(useAi);

  try {
    const report = await executeCheckRequest(
      message,
      inputs.medicalNotes,
      quickMode,
      useAi,
      ctrl.signal
    );
    acceptCheckResult(started.seq, report);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return;
    }
    const mode = state.offlineOnly || !navigator.onLine ? "offline" : "rules";
    const fallback = await runLocalCheck({
      message,
      medicalNotes: inputs.medicalNotes,
      quickMode,
      mode,
    });
    acceptCheckResult(started.seq, fallback);
  } finally {
    if (state.requestSeq === started.seq) {
      state.isSubmitting = false;
      setSubmitBusy(submitBtn, false);
    }
  }
}

/**
 * Recompute verified summary locally using user-edited incident form values.
 * @param {{ preserveFocus?: boolean }} [opts]
 */
async function runRecheck(opts = {}) {
  const { message, medicalNotes } = readInputs();
  const readVal = (/** @type {string} */ id, /** @type {string} */ fallback) =>
    /** @type {HTMLInputElement | HTMLSelectElement | null} */ (document.getElementById(id))
      ?.value ?? fallback;

  const overrides = {
    incidentType: readVal("edit-incident-type", "other"),
    locationText: readVal("edit-location", ""),
    peopleAffected: readVal("edit-people", "unknown"),
    conscious: readVal("edit-conscious", "unknown"),
    breathing: readVal("edit-breathing", "unknown"),
    bleeding: readVal("edit-bleeding", "unknown"),
  };
  const report = await runLocalCheck({
    message: message || "Edited safety form check",
    medicalNotes,
    overrides,
    mode: state.offlineOnly || !navigator.onLine ? "offline" : "rules",
  });
  displayReport(report, opts);
  showToast("Re-checked locally without AI.");
}

/**
 * Re-localize active report checklist, do-not items, and sources while preserving context.
 * @param {import("../../src/domain/types.js").SupportedLanguage} lang
 */
async function relocalizeActiveReport(lang) {
  if (!state.lastReport) {
    return;
  }
  const guidanceIndex = await ensureGuidanceIndex();
  const guidance = selectGuidance({
    guidanceIndex,
    primaryType: state.lastReport.incidentForm.incidentType,
    candidateTypes: [state.lastReport.incidentForm.incidentType],
    triageLevel: state.lastReport.triageLevel,
    language: lang,
  });
  displayReport(
    {
      ...state.lastReport,
      checklist: guidance.checklist,
      doNotList: guidance.doNotList,
      whyThisResult: { ...state.lastReport.whyThisResult, guidanceSources: guidance.sources },
    },
    { preserveFocus: true }
  );
}

/**
 * Lazy-load i18n dictionary and update translated labels with lang attributes.
 * @param {string} rawLang
 */
async function switchLanguage(rawLang) {
  const [{ normalizeLanguage, translateKey }, dict] = await Promise.all([
    import("../domain/i18n.js"),
    state.i18nDict
      ? Promise.resolve(state.i18nDict)
      : fetch("./data/i18n.json").then((r) => r.json()),
  ]);
  state.i18nDict = dict;
  const lang = normalizeLanguage(rawLang);
  state.language = lang;

  const mappings = [
    ["global-disclaimer", "disclaimer"],
    ["top-call-label", "callBanner"],
    ["intake-heading", "intakeHeading"],
    ["submit-btn", "submitButton"],
    ["quick-mode-toggle-btn", "quickCheckButton"],
    ["results-heading", "resultsHeading"],
    ["script-heading", "scriptHeading"],
    ["checklist-heading", "checklistHeading"],
    ["donot-heading", "doNotHeading"],
    ["handover-heading", "handoverHeading"],
    ["why-heading", "whyHeading"],
    ["share-heading", "shareHeading"],
  ];
  for (const [elId, key] of mappings) {
    const el = document.getElementById(elId);
    if (el) {
      el.textContent = translateKey(dict, lang, key);
      el.setAttribute("lang", lang);
    }
  }
  for (const blockId of ["checklist-section", "donot-section"]) {
    document.getElementById(blockId)?.setAttribute("lang", lang);
  }
  await relocalizeActiveReport(lang);
}

/**
 * Initialize first-use consent dialog and session-only choice persistence.
 */
function setupConsentDialog() {
  const dialog = /** @type {HTMLDialogElement | null} */ (
    document.getElementById("consent-dialog")
  );
  if (!dialog) {
    return;
  }
  const saved = sessionStorage.getItem("intake_bridge_consent");
  if (saved === "offline") {
    state.offlineOnly = true;
  } else if (!saved && typeof dialog.showModal === "function") {
    dialog.showModal();
  }
  document.getElementById("consent-open-btn")?.addEventListener("click", () => {
    if (typeof dialog.showModal === "function" && !dialog.open) {
      dialog.showModal();
    }
  });
  document.getElementById("consent-accept-btn")?.addEventListener("click", () => {
    state.offlineOnly = false;
    sessionStorage.setItem("intake_bridge_consent", "ai");
    dialog.close();
    document.getElementById("message-input")?.focus();
  });
  document.getElementById("consent-offline-btn")?.addEventListener("click", () => {
    state.offlineOnly = true;
    sessionStorage.setItem("intake_bridge_consent", "offline");
    dialog.close();
    announceStatus("Offline checks only enabled for this session.");
    document.getElementById("message-input")?.focus();
  });
  dialog.addEventListener("cancel", () => {
    state.offlineOnly = true;
    sessionStorage.setItem("intake_bridge_consent", "offline");
    window.setTimeout(() => document.getElementById("message-input")?.focus(), 0);
  });
}

/**
 * Wire example scenario chips (delegated) and Clear button with full session cleanup.
 * @param {HTMLTextAreaElement | null} msgEl
 * @param {HTMLTextAreaElement | null} notesEl
 * @param {() => void} updateCounters
 */
function setupExampleButtons(msgEl, notesEl, updateCounters) {
  document.querySelector(".examples-row")?.addEventListener("click", (ev) => {
    const btn = /** @type {HTMLElement | null} */ (ev.target)?.closest(".example-btn");
    if (!btn) {
      return;
    }
    const key = /** @type {keyof typeof EXAMPLES} */ (btn.getAttribute("data-example"));
    const sample = EXAMPLES[key];
    if (sample && msgEl && notesEl) {
      msgEl.value = sample.message;
      notesEl.value = sample.notes;
      updateCounters();
      announceStatus("Example loaded.");
    }
  });
  document.getElementById("clear-btn")?.addEventListener("click", () => {
    state.abortCtrl?.abort();
    stopActiveMediaAndTimers(true);
    if (msgEl) {
      msgEl.value = "";
    }
    if (notesEl) {
      notesEl.value = "";
    }
    state.photoModule?.clearImages();
    Object.assign(state, resetSessionContext(state));
    document.getElementById("results-section")?.classList.add("hidden");
    document.getElementById("pipeline-stepper-box")?.classList.add("hidden");
    document.getElementById("cpr-helper-box")?.classList.add("hidden");
    updateCounters();
    announceStatus("Inputs cleared.");
  });
}

/**
 * Lazy-load voice dictation, photo upload, and client-only location helper.
 * @param {HTMLTextAreaElement | null} msgEl
 * @param {() => void} updateCounters
 */
function setupLazyMediaModules(msgEl, updateCounters) {
  if (msgEl && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)) {
    void import("./voice.js").then((mod) => {
      state.voiceModule =
        mod.initVoiceDictation({
          targetInput: msgEl,
          announce: announceStatus,
          onTranscriptChange: updateCounters,
        }) ?? null;
    });
  }
  void import("./photos.js").then((mod) => {
    if (!state.photoModule) {
      state.photoModule = mod.initPhotoUpload({ announce: announceStatus });
    }
  });
  void import("./location.js").then((mod) =>
    mod.initLocationHelper({
      announce: announceStatus,
      onLocationAdded: (line) => {
        state.clientLocationLine = line;
        const editLoc = /** @type {HTMLInputElement | null} */ (
          document.getElementById("edit-location")
        );
        if (editLoc && !editLoc.value.trim()) {
          editLoc.value = line;
        }
        if (state.lastReport) {
          displayReport(state.lastReport);
        }
      },
    })
  );
}

/**
 * Populate incident type selector, counters, and lazy media modules.
 */
function setupInputsAndLazyFeatures() {
  const typeSelect = document.getElementById("edit-incident-type");
  if (typeSelect) {
    for (const type of INCIDENT_TYPES) {
      const opt = document.createElement("option");
      opt.value = type;
      opt.textContent = type.replaceAll("_", " ");
      typeSelect.append(opt);
    }
  }
  const msgEl = /** @type {HTMLTextAreaElement | null} */ (
    document.getElementById("message-input")
  );
  const notesEl = /** @type {HTMLTextAreaElement | null} */ (
    document.getElementById("notes-input")
  );
  const updateCounters = () => {
    const mc = document.getElementById("message-count");
    const nc = document.getElementById("notes-count");
    if (mc) {
      mc.textContent = `${msgEl?.value.length ?? 0} / ${INPUT_LIMITS.MAX_MESSAGE_CHARS}`;
    }
    if (nc) {
      nc.textContent = `${notesEl?.value.length ?? 0} / ${INPUT_LIMITS.MAX_MEDICAL_NOTES_CHARS}`;
    }
  };
  let timer = 0;
  const debouncedCounters = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(updateCounters, 60);
  };
  msgEl?.addEventListener("input", debouncedCounters);
  notesEl?.addEventListener("input", debouncedCounters);
  setupExampleButtons(msgEl, notesEl, updateCounters);
  setupLazyMediaModules(msgEl, updateCounters);
}

/**
 * Apply theme preference (dark/light/auto), meta theme-color, accessible label, and motion.
 */
function applyUiPreferences() {
  document.documentElement.setAttribute("data-theme", state.themePref);
  const systemDark = Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  const effective = resolveEffectiveTheme(state.themePref, systemDark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const color =
      effective === "light" ? meta.getAttribute("data-light") : meta.getAttribute("data-dark");
    if (color) {
      meta.setAttribute("content", color);
    }
  }
  const themeBtn = document.getElementById("theme-toggle-btn");
  if (themeBtn) {
    themeBtn.textContent = formatThemeButtonLabel(state.themePref);
    themeBtn.setAttribute("aria-label", formatThemeAriaLabel(state.themePref, effective));
  }
  const reduced = readStorage("intake_bridge_motion") === "reduced";
  document.documentElement.setAttribute("data-reduced-motion", reduced ? "true" : "false");
  document.getElementById("reduce-motion-btn")?.setAttribute("aria-pressed", String(reduced));
}

/**
 * Initialize header controls (language, Dark/Light/Auto theme, Emergency mode, Reduce motion).
 */
function setupHeaderControls() {
  applyUiPreferences();
  window
    .matchMedia?.("(prefers-color-scheme: dark)")
    .addEventListener("change", applyUiPreferences);
  document.getElementById("ui-lang-select")?.addEventListener("change", (ev) => {
    const sel = /** @type {HTMLSelectElement} */ (ev.currentTarget);
    void switchLanguage(sel.value);
  });
  document.getElementById("theme-toggle-btn")?.addEventListener("click", () => {
    state.themePref = cycleThemePreference(state.themePref);
    writeStorage("intake_bridge_theme_v2", state.themePref);
    applyUiPreferences();
    announceStatus(`${formatThemeButtonLabel(state.themePref)}.`);
  });
  document.getElementById("emergency-mode-btn")?.addEventListener("click", (ev) => {
    const btn = /** @type {HTMLButtonElement} */ (ev.currentTarget);
    const active = document.documentElement.getAttribute("data-emergency") === "true";
    document.documentElement.setAttribute("data-emergency", active ? "false" : "true");
    btn.setAttribute("aria-pressed", active ? "false" : "true");
  });
  document.getElementById("reduce-motion-btn")?.addEventListener("click", () => {
    const active = document.documentElement.getAttribute("data-reduced-motion") === "true";
    writeStorage("intake_bridge_motion", active ? "full" : "reduced");
    applyUiPreferences();
  });
}

/**
 * Register Service Worker, update notice, and offline/online status indicator.
 */
function setupOfflinePwa() {
  const offlineBanner = document.getElementById("offline-indicator");
  const syncOnline = () => offlineBanner?.classList.toggle("hidden", navigator.onLine);
  window.addEventListener("online", syncOnline);
  window.addEventListener("offline", syncOnline);
  syncOnline();

  if ("serviceWorker" in navigator) {
    /** @type {ServiceWorkerRegistration | null} */
    let activeReg = null;
    const showUpdate = () =>
      document.getElementById("sw-update-banner")?.classList.remove("hidden");
    void navigator.serviceWorker.register("./sw.js").then((reg) => {
      activeReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdate();
      }
      reg.addEventListener("updatefound", () => {
        const sw = reg.installing;
        sw?.addEventListener("statechange", () => {
          if (sw.state === "installed" && navigator.serviceWorker.controller) {
            showUpdate();
          }
        });
      });
    });
    document.getElementById("sw-reload-btn")?.addEventListener("click", () => {
      activeReg?.waiting?.postMessage({ type: "SKIP_WAITING" });
      window.location.reload();
    });
  }
}

/**
 * Register global error and rejection fallbacks that preserve input, keep Call 112 visible,
 * and store metadata only (never user text, notes, images, or coordinates).
 */
function setupGlobalErrorFallback() {
  const showFallback = (/** @type {string} */ kind, /** @type {unknown} */ err) => {
    const name = err instanceof Error ? err.name.slice(0, 48) : "UnexpectedError";
    state.lastClientErrorMeta = { kind, name, at: Date.now() };
    document.getElementById("top-call-112")?.classList.remove("hidden");
    announceStatus(
      "Something went wrong on this screen — Call 112 if urgent, or use Guided quick check.",
      "warning"
    );
  };
  window.addEventListener("error", (ev) => showFallback("error", ev.error));
  window.addEventListener("unhandledrejection", (ev) => showFallback("rejection", ev.reason));
  window.addEventListener("pagehide", () => {
    state.abortCtrl?.abort();
    stopActiveMediaAndTimers(true);
    window.clearTimeout(state.toastTimerId);
    state.photoModule?.clearImages();
  });
}

/**
 * Copy dispatcher script and notify with accessible toast.
 */
async function copyDispatcherScript() {
  if (!state.lastReport || !navigator.clipboard) {
    return;
  }
  await navigator.clipboard.writeText(
    state.lastReport.dispatcherScript.map((l) => l.text).join("\n")
  );
  showToast("Dispatcher script copied.");
}

/**
 * Hide mobile sticky bottom bar when software keyboard opens or input is active.
 */
function setupMobileKeyboardBar() {
  const bar = document.querySelector(".mobile-action-bar");
  const mainEl = document.getElementById("main-content");
  if (!bar) {
    return;
  }
  const syncBar = () => {
    const vv = window.visualViewport;
    const kbOpen = Boolean(vv && vv.height < window.innerHeight * 0.78);
    const activeTag = document.activeElement?.tagName;
    const editingText = activeTag === "TEXTAREA" || activeTag === "INPUT";
    bar.classList.toggle("keyboard-open", kbOpen || editingText);
  };
  window.visualViewport?.addEventListener("resize", syncBar);
  mainEl?.addEventListener("focusin", syncBar);
  mainEl?.addEventListener("focusout", () => window.setTimeout(syncBar, 60));
}

/**
 * Initialize form submission, copy, print, sticky bar, and read-aloud actions.
 */
function setupActions() {
  setupHeaderControls();
  setupMobileKeyboardBar();
  document.getElementById("footer-privacy-btn")?.addEventListener("click", () => {
    document.getElementById("consent-open-btn")?.click();
  });
  document.getElementById("intake-form")?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    void submitCheck();
  });
  document.getElementById("recheck-btn")?.addEventListener("click", () => void runRecheck());
  document.getElementById("print-handover-btn")?.addEventListener("click", () => window.print());
  document.getElementById("copy-script-btn")?.addEventListener("click", () => {
    void copyDispatcherScript();
  });
  document.getElementById("sticky-copy-btn")?.addEventListener("click", () => {
    void copyDispatcherScript();
  });
  document.getElementById("copy-handover-btn")?.addEventListener("click", async () => {
    if (state.lastReport && navigator.clipboard) {
      await navigator.clipboard.writeText(
        state.lastReport.handoverBrief.map((l) => l.text).join("\n")
      );
      showToast("Handover brief copied.");
    }
  });
  const readBtn = document.getElementById("read-aloud-btn");
  if (!("speechSynthesis" in window)) {
    readBtn?.classList.add("hidden");
  } else {
    readBtn?.addEventListener("click", () => {
      if (state.lastReport) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(
          new SpeechSynthesisUtterance(
            state.lastReport.dispatcherScript.map((l) => l.text).join(" ")
          )
        );
      }
    });
  }
}

document.getElementById("global-disclaimer")?.replaceChildren(SAFETY_MESSAGES.DISCLAIMER);
setupInputsAndLazyFeatures();
setupConsentDialog();
setupActions();
setupOfflinePwa();
setupGlobalErrorFallback();
initQuickMode({
  onComplete: (answers, incidentHint) => void submitCheck(answers, incidentHint),
  announce: announceStatus,
});
initReassess({
  getLastReport: () => state.lastReport,
  ensureGuidanceIndex,
  getLanguage: () => state.language,
  getSessionStartMs: () => state.sessionStartMs,
  onReportUpdated: displayReport,
  announce: announceStatus,
});
