import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  cycleThemePreference,
  formatThemeButtonLabel,
  normalizeThemePreference,
  resolveEffectiveTheme,
} from "../../src/domain/theme-pref.js";

describe("theme-pref helpers", () => {
  it("normalizes invalid values to auto and cycles auto -> light -> dark -> auto", () => {
    assert.equal(normalizeThemePreference(undefined), "auto");
    assert.equal(normalizeThemePreference("sepia"), "auto");
    assert.equal(normalizeThemePreference("dark"), "dark");

    assert.equal(cycleThemePreference("auto"), "light");
    assert.equal(cycleThemePreference("light"), "dark");
    assert.equal(cycleThemePreference("dark"), "auto");
  });

  it("resolves effective theme from preference and OS color scheme", () => {
    assert.equal(resolveEffectiveTheme("auto", true), "dark");
    assert.equal(resolveEffectiveTheme("auto", false), "light");
    assert.equal(resolveEffectiveTheme("light", true), "light");
    assert.equal(resolveEffectiveTheme("dark", false), "dark");
    assert.equal(formatThemeButtonLabel("auto"), "Theme: Auto");
    assert.equal(formatThemeButtonLabel("light"), "Theme: Light");
    assert.equal(formatThemeButtonLabel("dark"), "Theme: Dark");
  });
});
