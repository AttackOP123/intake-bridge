/**
 * Browser UI shell helpers: Dark-first theme/motion preferences, consent modal,
 * language switcher, offline PWA registration, global error fallback, and sticky bar.
 * @module web/ui-shell
 */

import {
  cycleThemePreference,
  formatThemeAriaLabel,
  formatThemeButtonLabel,
  resolveEffectiveTheme,
} from "../domain/theme-pref.js";
import { announceStatus, clearToastTimer, readStorage, writeStorage } from "./dom-utils.js";

const KEYBOARD_VIEWPORT_RATIO = 0.78;
const FOCUSOUT_DELAY_MS = 60;
const ERROR_NAME_MAX_CHARS = 48;

/** @type {readonly [string, string][]} */
const I18N_ELEMENT_MAPPINGS = [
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

/**
 * Apply theme preference (dark/light/auto), meta theme-color, accessible label, and motion.
 * @param {import("../domain/app-store.js").AppStoreState} state
 */
export function applyUiPreferences(state) {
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
 * Lazy-load i18n dictionary, update DOM labels + lang attrs, and invoke callback.
 * @param {{
 *   state: import("../domain/app-store.js").AppStoreState,
 *   rawLang: string,
 *   onLanguageApplied: (lang: import("../domain/types.js").SupportedLanguage) => Promise<void>
 * }} args
 */
export async function switchUiLanguage({ state, rawLang, onLanguageApplied }) {
  const [{ normalizeLanguage, translateKey }, dict] = await Promise.all([
    import("../domain/i18n.js"),
    state.i18nDict
      ? Promise.resolve(state.i18nDict)
      : fetch("./data/i18n.json").then((r) => r.json()),
  ]);
  state.i18nDict = dict;
  const lang = normalizeLanguage(rawLang);
  state.language = lang;

  for (const [elId, key] of I18N_ELEMENT_MAPPINGS) {
    const el = document.getElementById(elId);
    if (el) {
      el.textContent = translateKey(dict, lang, key);
      el.setAttribute("lang", lang);
    }
  }
  for (const blockId of ["checklist-section", "donot-section"]) {
    document.getElementById(blockId)?.setAttribute("lang", lang);
  }
  await onLanguageApplied(lang);
}

/**
 * Initialize header controls (language, Dark/Light/Auto theme, Emergency mode, Reduce motion).
 * @param {import("../domain/app-store.js").AppStoreState} state
 * @param {(lang: string) => Promise<void>} onLanguageChange
 */
export function setupHeaderControls(state, onLanguageChange) {
  applyUiPreferences(state);
  window
    .matchMedia?.("(prefers-color-scheme: dark)")
    .addEventListener("change", () => applyUiPreferences(state));
  document.getElementById("ui-lang-select")?.addEventListener("change", (ev) => {
    const sel = /** @type {HTMLSelectElement} */ (ev.currentTarget);
    void onLanguageChange(sel.value);
  });
  document.getElementById("theme-toggle-btn")?.addEventListener("click", () => {
    state.themePref = cycleThemePreference(state.themePref);
    writeStorage("intake_bridge_theme_v2", state.themePref);
    applyUiPreferences(state);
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
    applyUiPreferences(state);
  });
}

/**
 * Initialize first-use consent dialog and session-only choice persistence.
 * @param {import("../domain/app-store.js").AppStoreState} state
 */
export function setupConsentDialog(state) {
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
  const setOffline = (/** @type {boolean} */ shouldClose) => {
    state.offlineOnly = true;
    sessionStorage.setItem("intake_bridge_consent", "offline");
    if (shouldClose) {
      dialog.close();
      announceStatus("Offline checks only enabled for this session.");
    }
    window.setTimeout(() => document.getElementById("message-input")?.focus(), 0);
  };
  document.getElementById("consent-offline-btn")?.addEventListener("click", () => setOffline(true));
  dialog.addEventListener("cancel", () => setOffline(false));
}

/**
 * Register Service Worker, prompt-gated update notice, and offline/online status banner.
 */
export function setupOfflinePwa() {
  const offlineBanner = document.getElementById("offline-indicator");
  const syncOnline = () => offlineBanner?.classList.toggle("hidden", navigator.onLine);
  window.addEventListener("online", syncOnline);
  window.addEventListener("offline", syncOnline);
  syncOnline();

  if (!("serviceWorker" in navigator)) {
    return;
  }
  /** @type {ServiceWorkerRegistration | null} */
  let activeReg = null;
  const showUpdate = () => document.getElementById("sw-update-banner")?.classList.remove("hidden");
  void navigator.serviceWorker.register("./sw.js").then((reg) => {
    activeReg = reg;
    if (reg.waiting && navigator.serviceWorker.controller) {
      showUpdate();
    }
    reg.addEventListener("updatefound", () => {
      reg.installing?.addEventListener("statechange", (ev) => {
        const sw = /** @type {ServiceWorker | null} */ (ev.currentTarget);
        if (sw?.state === "installed" && navigator.serviceWorker.controller) {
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

/**
 * Register global error fallback and pagehide cleanup preserving user input and Call 112.
 * @param {any} state
 * @param {(stopElapsed: boolean) => void} stopActiveMediaAndTimers
 */
export function setupGlobalErrorFallback(state, stopActiveMediaAndTimers) {
  const showFallback = (/** @type {string} */ kind, /** @type {unknown} */ err) => {
    const name = err instanceof Error ? err.name.slice(0, ERROR_NAME_MAX_CHARS) : "UnexpectedError";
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
    clearToastTimer();
    state.photoModule?.clearImages();
  });
}

/**
 * Hide mobile sticky bottom bar when software keyboard opens or text input is focused.
 */
export function setupMobileKeyboardBar() {
  const bar = document.querySelector(".mobile-action-bar");
  const mainEl = document.getElementById("main-content");
  if (!bar) {
    return;
  }
  const syncBar = () => {
    const vv = window.visualViewport;
    const kbOpen = Boolean(vv && vv.height < window.innerHeight * KEYBOARD_VIEWPORT_RATIO);
    const activeTag = document.activeElement?.tagName;
    const editingText = activeTag === "TEXTAREA" || activeTag === "INPUT";
    bar.classList.toggle("keyboard-open", kbOpen || editingText);
  };
  window.visualViewport?.addEventListener("resize", syncBar);
  mainEl?.addEventListener("focusin", syncBar);
  mainEl?.addEventListener("focusout", () => window.setTimeout(syncBar, FOCUSOUT_DELAY_MS));
}
