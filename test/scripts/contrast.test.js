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
      :root {
        --bg: #f6e7da; --surface: #fcf2e8; --surface-alt: #eedbca; --text: #f0e2d5;
        --muted: #5a4838; --border: #8b735e; --critical: #b3261e; --critical-tint: #fbdad6;
        --critical-on-solid: #fcf2e8; --urgent: #8f4a00; --urgent-tint: #fbe3c4;
        --missing-bg: #ffe3a3; --missing-text: #2a2018; --info: #1d5fa6; --info-tint: #d9e7f8;
        --verified: #1d6a39; --verified-tint: #d7eedd; --ai: #5a3e9e; --ai-tint: #e6dff7;
        --teal: #0e6b6b; --teal-on-solid: #fcf2e8; --focus: #0b57d0;
      }
      :root[data-theme="dark"] {
        --bg: #2b303a; --surface: #363c48; --surface-alt: #414856; --text: #f2eee7;
        --muted: #c9c3b9; --border: #8891a0; --critical: #ff9f98; --critical-tint: #4f2e31;
        --critical-on-solid: #2b303a; --urgent: #ffc571; --urgent-tint: #4b3a1f;
        --missing-bg: #5a4a1e; --missing-text: #f2eee7; --info: #92bfff; --info-tint: #2c405e;
        --verified: #92dba8; --verified-tint: #2a4636; --ai: #c6b5ff; --ai-tint: #40386b;
        --teal: #74d8d2; --teal-on-solid: #2b303a; --focus: #a8c7fa;
      }
    `;
    const result = evaluatePaletteContrast(badCss);
    assert.equal(result.passed, false);
  });
});
