/**
 * Pure dark-first theme and preference state helpers (Dark -> Light -> Auto).
 * First visit defaults to dark regardless of system setting; deterministic without DOM APIs.
 * @module domain/theme-pref
 */

/** @typedef {"dark" | "light" | "auto"} ThemePreference */

const THEME_CYCLE = Object.freeze(/** @type {const} */ (["dark", "light", "auto"]));

/**
 * Normalize raw stored theme string to a valid ThemePreference (dark-first default).
 * @param {string | null | undefined} raw
 * @returns {ThemePreference}
 */
export function normalizeThemePreference(raw) {
  if (raw === "dark" || raw === "light" || raw === "auto") {
    return raw;
  }
  return "dark";
}

/**
 * Advance theme preference in order: dark -> light -> auto -> dark.
 * @param {ThemePreference} current
 * @returns {ThemePreference}
 */
export function cycleThemePreference(current) {
  const idx = THEME_CYCLE.indexOf(current);
  return THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
}

/**
 * Resolve effective visual theme given user preference and OS dark-mode flag.
 * @param {ThemePreference} preference
 * @param {boolean} systemPrefersDark
 * @returns {"dark" | "light"}
 */
export function resolveEffectiveTheme(preference, systemPrefersDark) {
  if (preference === "dark" || preference === "light") {
    return preference;
  }
  return systemPrefersDark ? "dark" : "light";
}

/**
 * Format compact button label for the theme toggle.
 * @param {ThemePreference} preference
 * @returns {string}
 */
export function formatThemeButtonLabel(preference) {
  if (preference === "light") {
    return "Theme: Light";
  }
  if (preference === "auto") {
    return "Theme: Auto";
  }
  return "Theme: Dark";
}

/**
 * Format explicit accessible label announcing both mode and resolved theme.
 * @param {ThemePreference} preference
 * @param {"dark" | "light"} effectiveTheme
 * @returns {string}
 */
export function formatThemeAriaLabel(preference, effectiveTheme) {
  const active = effectiveTheme === "light" ? "light" : "dark";
  if (preference === "auto") {
    return `Theme: Auto (currently ${active}). Activate to switch theme.`;
  }
  return `Theme: ${active === "light" ? "Light" : "Dark"}. Activate to switch theme.`;
}
