import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { contrastRatio, evaluatePaletteContrast } from "../../scripts/contrast.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("WCAG contrast verification script", () => {
  it("computes accurate WCAG contrast ratios for known colors", () => {
    assert.ok(contrastRatio("#2a2018", "#f6e7da") > 12);
    assert.ok(contrastRatio("#f2eee7", "#2b303a") > 11);
  });

  it("passes all text (>=4.5:1) and UI boundary (>=3.0:1) checks on web/tokens.css", () => {
    const css = readFileSync(path.join(ROOT, "web", "tokens.css"), "utf8");
    const result = evaluatePaletteContrast(css);
    assert.equal(
      result.passed,
      true,
      `Failed pairs: ${JSON.stringify(result.rows.filter((r) => !r.pass))}`
    );
  });

  it("fails when a low-contrast pair is supplied", () => {
    const badCss = `
      :root,
      :root[data-theme="dark"] {
        --bg: #1f2d45; --surface: #293b59; --raised: #33476a; --surface-alt: #33476a;
        --text: #2a3c5c; --muted: #bac8dc; --control-border: #7f98c2; --critical: #ff9f98;
        --critical-tint: #4d3042; --critical-on-solid: #14202f; --urgent: #ffc571;
        --urgent-tint: #4a3e2a; --missing-bg: #4a3e2a; --missing-text: #eaf0f8; --info: #9ccbff;
        --info-tint: #2f4c78; --verified: #93dea9; --verified-tint: #25483d; --ai: #cbbbff;
        --ai-tint: #43407a; --action: #74ddd5; --text-on-solid: #14202f; --focus: #b5d3ff;
      }
      :root[data-theme="light"] {
        --bg: #f6e7da; --surface: #fcf2e8; --raised: #f4e6d8; --surface-alt: #eedbca;
        --text: #2a2018; --muted: #5a4838; --control-border: #8f7864; --critical: #b3261e;
        --critical-tint: #fbdad6; --critical-on-solid: #fcf2e8; --urgent: #8f4a00;
        --urgent-tint: #fbe3c4; --missing-bg: #ffe3a3; --missing-text: #2a2018; --info: #1d5fa6;
        --info-tint: #d9e7f8; --verified: #1d6a39; --verified-tint: #d7eedd; --ai: #5a3e9e;
        --ai-tint: #e6dff7; --action: #0e6b6b; --text-on-solid: #fcf2e8; --focus: #0b57d0;
      }
    `;
    const result = evaluatePaletteContrast(badCss);
    assert.equal(result.passed, false);
  });
});
