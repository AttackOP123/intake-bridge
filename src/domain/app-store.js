/**
 * Explicit browser session state store with pure transitions.
 * Centralizes UI preferences, request sequence state, and transient intake session data.
 * @module domain/app-store
 */

import { normalizeThemePreference } from "./theme-pref.js";

/**
 * @typedef {Object} AppStoreState
 * @property {boolean} offlineOnly
 * @property {import("./types.js").GuidanceEntry[] | null} guidanceEntries
 * @property {Map<any, any> | null} guidanceIndex
 * @property {Record<string, Record<string, string>> | null} i18nDict
 * @property {import("./types.js").SupportedLanguage} language
 * @property {import("./types.js").CheckReport | null} lastReport
 * @property {number} sessionStartMs
 * @property {Set<string>} confirmedPhotos
 * @property {string} clientLocationLine
 * @property {import("./theme-pref.js").ThemePreference} themePref
 * @property {number} requestSeq
 * @property {boolean} isSubmitting
 */

/**
 * Create initial UI session store state.
 * @param {string | null | undefined} storedTheme
 * @param {number} [nowMs]
 * @returns {AppStoreState}
 */
export function createAppStoreState(storedTheme, nowMs = Date.now()) {
  return {
    offlineOnly: false,
    guidanceEntries: null,
    guidanceIndex: null,
    i18nDict: null,
    language: "en",
    lastReport: null,
    sessionStartMs: nowMs,
    confirmedPhotos: new Set(),
    clientLocationLine: "",
    themePref: normalizeThemePreference(storedTheme),
    requestSeq: 0,
    isSubmitting: false,
  };
}

/**
 * Begin a new intake check run, advancing sequence token and marking active submission.
 * @param {AppStoreState} state
 * @param {number} [nowMs]
 * @returns {{ next: AppStoreState, seq: number }}
 */
export function beginCheckRun(state, nowMs = Date.now()) {
  const seq = state.requestSeq + 1;
  return {
    seq,
    next: {
      ...state,
      sessionStartMs: nowMs,
      requestSeq: seq,
      isSubmitting: true,
    },
  };
}

/**
 * Complete a check run only if its sequence matches the latest active request.
 * @param {AppStoreState} state
 * @param {number} seq
 * @param {import("./types.js").CheckReport | null} report
 * @returns {{ next: AppStoreState, accepted: boolean }}
 */
export function finishCheckRun(state, seq, report) {
  if (seq !== state.requestSeq) {
    return { next: state, accepted: false };
  }
  return {
    accepted: true,
    next: {
      ...state,
      isSubmitting: false,
      lastReport: report ?? state.lastReport,
    },
  };
}

/**
 * Clear active report and transient evidence confirmations / client location.
 * @param {AppStoreState} state
 * @param {number} [nowMs]
 * @returns {AppStoreState}
 */
export function resetSessionContext(state, nowMs = Date.now()) {
  return {
    ...state,
    lastReport: null,
    sessionStartMs: nowMs,
    confirmedPhotos: new Set(),
    clientLocationLine: "",
  };
}

/**
 * Toggle confirmation status for one model photo observation.
 * @param {AppStoreState} state
 * @param {string} observation
 * @param {boolean} confirmed
 * @returns {AppStoreState}
 */
export function setPhotoConfirmation(state, observation, confirmed) {
  const nextSet = new Set(state.confirmedPhotos);
  if (confirmed) {
    nextSet.add(observation);
  } else {
    nextSet.delete(observation);
  }
  return {
    ...state,
    confirmedPhotos: nextSet,
  };
}
