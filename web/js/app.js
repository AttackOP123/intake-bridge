/**
 * Main browser entrypoint for Intake Bridge.
 * Wires session state, lazy media helpers, check controller, quick mode, and reassessment.
 * @module web/app
 */

import { createAppStoreState, resetSessionContext } from "../domain/app-store.js";
import { INCIDENT_TYPES, INPUT_LIMITS, SAFETY_MESSAGES } from "../domain/config.js";
import { createChecklistController } from "./checklist-ui.js";
import { createCheckRunner, ensureGuidanceIndex } from "./check-runner.js";
import { announceStatus, readStorage, showToast } from "./dom-utils.js";
import { initQuickMode } from "./quick-mode-ui.js";
import { initReassess } from "./reassess.js";
import { createPipelineStepper } from "./stepper.js";
import {
  setupConsentDialog,
  setupGlobalErrorFallback,
  setupHeaderControls,
  setupMobileKeyboardBar,
  setupOfflinePwa,
  switchUiLanguage,
} from "./ui-shell.js";

const COUNTER_DEBOUNCE_MS = 60;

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
  medical_stack: {
    message:
      "Dad dizzy after standing up in hallway, says he forgot morning tablets, holding clinic folder.",
    notes:
      "[FAKE SAMPLE] Type 2 diabetes (Metformin 500mg BD), Hypertension (Amlodipine 5mg), Stent 2021 (Clopidogrel + Aspirin), Sulfa allergy.",
  },
  minor: {
    message: "Small paper cut on finger, awake and talking normally.",
    notes: "",
  },
};

/** @type {import("../domain/app-store.js").AppStoreState & {
 *   timerIntervalId: number,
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
  abortCtrl: null,
  photoModule: null,
  voiceModule: null,
  shareModule: null,
  cprModule: null,
  lastClientErrorMeta: null,
};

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

const stepper = createPipelineStepper(announceStatus);
const checklistCtrl = createChecklistController(announceStatus);
const runner = createCheckRunner({ state, stepper, checklistCtrl, stopActiveMediaAndTimers });

/**
 * Wire example scenario chips and Clear button with full session cleanup.
 * @param {HTMLTextAreaElement | null} msgEl
 * @param {HTMLTextAreaElement | null} notesEl
 * @param {() => void} updateCounters
 */
function setupExampleButtons(msgEl, notesEl, updateCounters) {
  document.querySelector(".examples-row")?.addEventListener("click", (ev) => {
    const btn = /** @type {HTMLElement | null} */ (ev.target)?.closest(".example-btn");
    const key = /** @type {keyof typeof EXAMPLES | null} */ (btn?.getAttribute("data-example"));
    const sample = key ? EXAMPLES[key] : null;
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
    document.getElementById("bridge-ready-card")?.classList.remove("hidden");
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
    state.photoModule ??= mod.initPhotoUpload({ announce: announceStatus });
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
          runner.displayReport(state.lastReport);
        }
      },
    })
  );
}

/**
 * Populate incident type selector, debounced counters, and lazy media modules.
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
    timer = window.setTimeout(updateCounters, COUNTER_DEBOUNCE_MS);
  };
  msgEl?.addEventListener("input", debouncedCounters);
  notesEl?.addEventListener("input", debouncedCounters);
  setupExampleButtons(msgEl, notesEl, updateCounters);
  setupLazyMediaModules(msgEl, updateCounters);
}

/**
 * Copy a report line list cleanly to clipboard with accessible toast.
 * @param {import("../domain/types.js").ScriptLine[] | undefined} lines
 * @param {string} toastMsg
 */
async function copyLinesToClipboard(lines, toastMsg) {
  if (!lines || !navigator.clipboard) {
    return;
  }
  await navigator.clipboard.writeText(lines.map((l) => l.text).join("\n"));
  showToast(toastMsg);
}

/**
 * Bind read-aloud TTS speech button or hide it when speechSynthesis is unsupported.
 */
function setupReadAloudAction() {
  const readBtn = document.getElementById("read-aloud-btn");
  if (!("speechSynthesis" in window)) {
    readBtn?.classList.add("hidden");
    return;
  }
  readBtn?.addEventListener("click", () => {
    if (state.lastReport) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(
        new SpeechSynthesisUtterance(state.lastReport.dispatcherScript.map((l) => l.text).join(" "))
      );
    }
  });
}

/**
 * Initialize form submission, copy, print, sticky bar, and read-aloud actions.
 */
function setupActions() {
  setupHeaderControls(state, (rawLang) =>
    switchUiLanguage({ state, rawLang, onLanguageApplied: runner.relocalizeActiveReport })
  );
  setupMobileKeyboardBar();
  document.getElementById("footer-privacy-btn")?.addEventListener("click", () => {
    document.getElementById("consent-open-btn")?.click();
  });
  document.getElementById("intake-form")?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    void runner.submitCheck();
  });
  document.getElementById("recheck-btn")?.addEventListener("click", () => void runner.runRecheck());
  document.getElementById("print-handover-btn")?.addEventListener("click", () => window.print());
  document
    .getElementById("copy-script-btn")
    ?.addEventListener(
      "click",
      () =>
        void copyLinesToClipboard(state.lastReport?.dispatcherScript, "Dispatcher script copied.")
    );
  document
    .getElementById("sticky-copy-btn")
    ?.addEventListener(
      "click",
      () =>
        void copyLinesToClipboard(state.lastReport?.dispatcherScript, "Dispatcher script copied.")
    );
  document
    .getElementById("copy-handover-btn")
    ?.addEventListener(
      "click",
      () => void copyLinesToClipboard(state.lastReport?.handoverBrief, "Handover brief copied.")
    );
  setupReadAloudAction();
}

document.getElementById("global-disclaimer")?.replaceChildren(SAFETY_MESSAGES.DISCLAIMER);
setupInputsAndLazyFeatures();
setupConsentDialog(state);
setupActions();
setupOfflinePwa();
setupGlobalErrorFallback(state, stopActiveMediaAndTimers);
initQuickMode({
  onComplete: (answers, incidentHint) => void runner.submitCheck(answers, incidentHint),
  announce: announceStatus,
});
initReassess({
  getLastReport: () => state.lastReport,
  ensureGuidanceIndex: () => ensureGuidanceIndex(state),
  getLanguage: () => state.language,
  getSessionStartMs: () => state.sessionStartMs,
  onReportUpdated: runner.displayReport,
  announce: announceStatus,
});
