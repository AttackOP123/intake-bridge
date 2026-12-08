import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  cycleThemePreference,
  formatThemeAriaLabel,
  formatThemeButtonLabel,
  normalizeThemePreference,
  resolveEffectiveTheme,
} from "../../src/domain/theme-pref.js";

describe("theme-pref helpers", () => {
  it("defaults to dark on first visit and cycles dark -> light -> auto -> dark", () => {
    assert.equal(normalizeThemePreference(undefined), "dark");
    assert.equal(normalizeThemePreference(null), "dark");
    assert.equal(normalizeThemePreference("sepia"), "dark");
    assert.equal(normalizeThemePreference("light"), "light");
    assert.equal(normalizeThemePreference("auto"), "auto");

    assert.equal(cycleThemePreference("dark"), "light");
    assert.equal(cycleThemePreference("light"), "auto");
    assert.equal(cycleThemePreference("auto"), "dark");
  });

  it("resolves effective theme from preference and OS color scheme", () => {
    assert.equal(resolveEffectiveTheme("dark", false), "dark");
    assert.equal(resolveEffectiveTheme("light", true), "light");
    assert.equal(resolveEffectiveTheme("auto", true), "dark");
    assert.equal(resolveEffectiveTheme("auto", false), "light");

    assert.equal(formatThemeButtonLabel("dark"), "Theme: Dark");
    assert.equal(formatThemeButtonLabel("light"), "Theme: Light");
    assert.equal(formatThemeButtonLabel("auto"), "Theme: Auto");

    assert.equal(formatThemeAriaLabel("dark", "dark"), "Theme: Dark. Activate to switch theme.");
    assert.equal(
      formatThemeAriaLabel("auto", "light"),
      "Theme: Auto (currently light). Activate to switch theme."
    );
  });
});
