/**
 * Pure theme and motion preference state helpers for Auto/Light/Dark cycling.
 * Keeps UI preference resolution deterministic and testable without DOM APIs.
 * @module domain/theme-pref
 */

/** @typedef {"auto" | "light" | "dark"} ThemePreference */

const THEME_CYCLE = Object.freeze(/** @type {const} */ (["auto", "light", "dark"]));

/**
 * Normalize raw stored theme string to a valid ThemePreference.
 * @param {string | null | undefined} raw
 * @returns {ThemePreference}
 */
export function normalizeThemePreference(raw) {
  if (raw === "light" || raw === "dark" || raw === "auto") {
    return raw;
  }
  return "auto";
}

/**
 * Advance theme preference in order: auto -> light -> dark -> auto.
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
 * @returns {"light" | "dark"}
 */
export function resolveEffectiveTheme(preference, systemPrefersDark) {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  return systemPrefersDark ? "dark" : "light";
}

/**
 * Format accessible label for the theme toggle button.
 * @param {ThemePreference} preference
 * @returns {string}
 */
export function formatThemeButtonLabel(preference) {
  if (preference === "light") {
    return "Theme: Light";
  }
  if (preference === "dark") {
    return "Theme: Dark";
  }
  return "Theme: Auto";
}
