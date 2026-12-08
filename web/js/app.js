/**
 * Main browser controller for Intake Bridge.
 * Manages consent gate, API/offline check, P1 quick mode/voice/photos/PWA/reassess, and P2 i18n/share/location.
 * @module web/app
 */

import { INCIDENT_TYPES, INPUT_LIMITS, SAFETY_MESSAGES } from "../domain/config.js";
import { indexGuidance } from "../domain/guidance.js";
import { formatQuickModeSummary } from "../domain/quick-mode.js";
import { buildCheckReport } from "../domain/report.js";
import { scanRedFlags } from "../domain/rules.js";
import { verifyExtraction } from "../domain/verifier.js";
import { initQuickMode } from "./quick-mode-ui.js";
import { initReassess } from "./reassess.js";
import { renderReport } from "./render.js";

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

/** @type {{
 *   offlineOnly: boolean,
 *   guidanceIndex: Map<any, any> | null,
 *   i18nDict: Record<string, Record<string, string>> | null,
 *   language: import("../../src/domain/types.js").SupportedLanguage,
 *   lastReport: import("../../src/domain/types.js").CheckReport | null,
 *   sessionStartMs: number,
 *   photoModule: { getImages: () => { mimeType: string, dataBase64: string }[], clearImages: () => void } | null,
 *   shareModule: { updateShareLinks: (report: any, loc: string) => void } | null,
 *   confirmedPhotos: Set<string>,
 *   clientLocationLine: string
 * }} */
const state = {
  offlineOnly: false,
  guidanceIndex: null,
  i18nDict: null,
  language: "en",
  lastReport: null,
  sessionStartMs: Date.now(),
  photoModule: null,
  shareModule: null,
  confirmedPhotos: new Set(),
  clientLocationLine: "",
};

/**
 * Announce a status message politely to screen readers and visible status bar.
 * @param {string} msg
 */
function announceStatus(msg) {
  const el = document.getElementById("status-region");
  if (el) {
    el.textContent = msg;
  }
}

/**
 * Load guidance.json once in the browser for local rules-only and Re-check runs.
 * @returns {Promise<Map<any, any>>}
 */
async function ensureGuidanceIndex() {
  if (state.guidanceIndex) {
    return state.guidanceIndex;
  }
  const res = await fetch("./data/guidance.json");
  const entries = await res.json();
  const indexed = indexGuidance(entries);
  state.guidanceIndex = indexed;
  return indexed;
}

/**
 * Apply client-only approximate location line into script and share links.
 * @param {import("../../src/domain/types.js").CheckReport} report
 * @returns {import("../../src/domain/types.js").CheckReport}
 */
function attachClientLocation(report) {
  if (!state.clientLocationLine) {
    return report;
  }
  const hasLine = report.dispatcherScript.some((l) => l.text === state.clientLocationLine);
  if (hasLine) {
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
 * Display a report and refresh photo confirmation and share link controls.
 * @param {import("../../src/domain/types.js").CheckReport} report
 */
function displayReport(report) {
  const enriched = attachClientLocation(report);
  state.lastReport = enriched;
  renderReport(enriched, {
    onTogglePhoto: (obs, confirmed) => {
      if (confirmed) {
        state.confirmedPhotos.add(obs);
      } else {
        state.confirmedPhotos.delete(obs);
      }
      if (!state.lastReport) {
        return;
      }
      displayReport({
        ...state.lastReport,
        photoConfirmations: state.lastReport.photoConfirmations.map((item) =>
          item.observation === obs ? { ...item, confirmed } : item
        ),
      });
    },
  });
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
 * Execute intake check via server API or offline local rules depending on mode.
 * @param {import("../../src/domain/types.js").QuickModeAnswers} [quickMode]
 */
async function submitCheck(quickMode) {
  const { message, medicalNotes } = readInputs();
  if (!message.trim() && !quickMode) {
    announceStatus("Please describe what is happening or use Guided quick check.");
    document.getElementById("message-input")?.focus();
    return;
  }
  const submitBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("submit-btn"));
  submitBtn?.setAttribute("aria-busy", "true");
  announceStatus("Checking safety details...");
  state.sessionStartMs = Date.now();

  try {
    const images = state.photoModule?.getImages() ?? [];
    let report;
    if (state.offlineOnly || !navigator.onLine) {
      report = await runLocalCheck({ message, medicalNotes, quickMode, mode: "offline" });
    } else {
      const res = await fetch("/api/v1/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          medicalNotes,
          ...(quickMode ? { quickMode } : {}),
          ...(images.length > 0 ? { images } : {}),
          language: state.language,
        }),
      });
      report = res.ok
        ? await res.json()
        : await runLocalCheck({ message, medicalNotes, quickMode, mode: "rules" });
    }
    displayReport(report);
    announceStatus("Verified summary ready.");
  } catch {
    const fallback = await runLocalCheck({ message, medicalNotes, quickMode, mode: "rules" });
    displayReport(fallback);
    announceStatus("Limited local check ready.");
  } finally {
    submitBtn?.removeAttribute("aria-busy");
  }
}

/**
 * Recompute verified summary locally using user-edited incident form values.
 */
async function runRecheck() {
  const { message, medicalNotes } = readInputs();
  const typeEl = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("edit-incident-type")
  );
  const locEl = /** @type {HTMLInputElement | null} */ (document.getElementById("edit-location"));
  const peopleEl = /** @type {HTMLInputElement | null} */ (document.getElementById("edit-people"));
  const consciousEl = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("edit-conscious")
  );
  const breathingEl = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("edit-breathing")
  );
  const bleedingEl = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("edit-bleeding")
  );
  const overrides = {
    incidentType: typeEl?.value ?? "other",
    locationText: locEl?.value ?? "",
    peopleAffected: peopleEl?.value ?? "unknown",
    conscious: consciousEl?.value ?? "unknown",
    breathing: breathingEl?.value ?? "unknown",
    bleeding: bleedingEl?.value ?? "unknown",
  };
  const report = await runLocalCheck({
    message: message || "Edited safety form check",
    medicalNotes,
    overrides,
    mode: state.offlineOnly || !navigator.onLine ? "offline" : "rules",
  });
  displayReport(report);
  announceStatus("Re-checked locally without AI.");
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
  if (state.lastReport) {
    await runRecheck();
  }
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
  });
}

/**
 * Wire example scenario chips and Clear button.
 * @param {HTMLTextAreaElement | null} msgEl
 * @param {HTMLTextAreaElement | null} notesEl
 * @param {() => void} updateCounters
 */
function setupExampleButtons(msgEl, notesEl, updateCounters) {
  document.querySelectorAll(".example-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = /** @type {keyof typeof EXAMPLES} */ (btn.getAttribute("data-example"));
      const sample = EXAMPLES[key];
      if (sample && msgEl && notesEl) {
        msgEl.value = sample.message;
        notesEl.value = sample.notes;
        updateCounters();
        announceStatus("Example loaded.");
      }
    });
  });
  document.getElementById("clear-btn")?.addEventListener("click", () => {
    if (msgEl) {
      msgEl.value = "";
    }
    if (notesEl) {
      notesEl.value = "";
    }
    state.photoModule?.clearImages();
    updateCounters();
    announceStatus("Inputs cleared.");
  });
}

/**
 * Lazy-load voice dictation, photo upload, and client-only location helper.
 * @param {HTMLTextAreaElement | null} msgEl
 * @param {() => void} updateCounters
 */
function setupLazyMediaFeatures(msgEl, updateCounters) {
  if (msgEl && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)) {
    void import("./voice.js").then((mod) =>
      mod.initVoiceDictation({
        targetInput: msgEl,
        announce: announceStatus,
        onTranscriptChange: updateCounters,
      })
    );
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
 * Populate incident type selector and counters.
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
  setupLazyMediaFeatures(msgEl, updateCounters);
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
    void navigator.serviceWorker.register("./sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const sw = reg.installing;
        sw?.addEventListener("statechange", () => {
          if (sw.state === "installed" && navigator.serviceWorker.controller) {
            document.getElementById("sw-update-banner")?.classList.remove("hidden");
          }
        });
      });
    });
    document.getElementById("sw-reload-btn")?.addEventListener("click", () => {
      window.location.reload();
    });
  }
}

/**
 * Initialize Emergency mode, theme, and language controls.
 */
function setupHeaderControls() {
  document.getElementById("ui-lang-select")?.addEventListener("change", (ev) => {
    const sel = /** @type {HTMLSelectElement} */ (ev.currentTarget);
    void switchLanguage(sel.value);
  });
  document.getElementById("emergency-mode-btn")?.addEventListener("click", (ev) => {
    const btn = /** @type {HTMLButtonElement} */ (ev.currentTarget);
    const active = document.documentElement.getAttribute("data-emergency") === "true";
    document.documentElement.setAttribute("data-emergency", active ? "false" : "true");
    btn.setAttribute("aria-pressed", active ? "false" : "true");
  });
  document.getElementById("theme-toggle-btn")?.addEventListener("click", (ev) => {
    const btn = /** @type {HTMLButtonElement} */ (ev.currentTarget);
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    document.documentElement.setAttribute("data-theme", dark ? "light" : "dark");
    btn.setAttribute("aria-pressed", dark ? "false" : "true");
  });
}

/**
 * Initialize form submission, copy, print, and read-aloud actions.
 */
function setupActions() {
  setupHeaderControls();
  document.getElementById("intake-form")?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    void submitCheck();
  });
  document.getElementById("recheck-btn")?.addEventListener("click", () => void runRecheck());
  document.getElementById("print-handover-btn")?.addEventListener("click", () => window.print());
  document.getElementById("copy-script-btn")?.addEventListener("click", async () => {
    if (state.lastReport && navigator.clipboard) {
      await navigator.clipboard.writeText(
        state.lastReport.dispatcherScript.map((l) => l.text).join("\n")
      );
      announceStatus("Dispatcher script copied.");
    }
  });
  document.getElementById("copy-handover-btn")?.addEventListener("click", async () => {
    if (state.lastReport && navigator.clipboard) {
      await navigator.clipboard.writeText(
        state.lastReport.handoverBrief.map((l) => l.text).join("\n")
      );
      announceStatus("Handover brief copied.");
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
initQuickMode({ onComplete: (answers) => void submitCheck(answers), announce: announceStatus });
initReassess({
  getLastReport: () => state.lastReport,
  ensureGuidanceIndex,
  getLanguage: () => state.language,
  getSessionStartMs: () => state.sessionStartMs,
  onReportUpdated: displayReport,
  announce: announceStatus,
});
