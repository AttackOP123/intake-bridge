/**
 * Pure i18n dictionary resolver with deterministic English fallback.
 * Validates supported language codes and translates primary UI labels.
 * @module domain/i18n
 */

import { SUPPORTED_LANGUAGES } from "./config.js";

const LANG_SET = new Set(SUPPORTED_LANGUAGES);

/**
 * Normalize a language tag to supported en/hi/mr, defaulting to en.
 * @param {string | undefined} raw
 * @returns {import("./types.js").SupportedLanguage}
 */
export function normalizeLanguage(raw) {
  if (raw && LANG_SET.has(/** @type {any} */ (raw))) {
    return /** @type {import("./types.js").SupportedLanguage} */ (raw);
  }
  return "en";
}

/**
 * Look up a translation key in the selected language with English fallback.
 * @param {Record<string, Record<string, string>>} dictionary
 * @param {import("./types.js").SupportedLanguage} language
 * @param {string} key
 * @returns {string}
 */
export function translateKey(dictionary, language, key) {
  const langTable = dictionary[language];
  if (langTable && typeof langTable[key] === "string" && langTable[key]) {
    return langTable[key];
  }
  const fallback = dictionary.en;
  if (fallback && typeof fallback[key] === "string") {
    return fallback[key];
  }
  return key;
}
