/**
 * WCAG 2.2 contrast ratio verifier for web/tokens.css across Light and Dark themes.
 * Enforces >= 4.5:1 for text/tinted pairs and >= 3.0:1 for borders and focus rings.
 * @module scripts/contrast
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Convert sRGB 8-bit channel to relative linear luminance component.
 * @param {number} channel
 * @returns {number}
 */
function linearize(channel) {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Compute WCAG relative luminance from a 6-digit hex color.
 * @param {string} hex
 * @returns {number}
 */
export function hexLuminance(hex) {
  const clean = hex.trim().replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(clean)) {
    throw new Error(`Expected 6-digit hex color, got "${hex}"`);
  }
  const num = parseInt(clean, 16);
  const r = linearize((num >> 16) & 255);
  const g = linearize((num >> 8) & 255);
  const b = linearize(num & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Compute WCAG 2.2 contrast ratio between two hex colors.
 * @param {string} hexA
 * @param {string} hexB
 * @returns {number}
 */
export function contrastRatio(hexA, hexB) {
  const lA = hexLuminance(hexA);
  const lB = hexLuminance(hexB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Parse hex color custom properties from a CSS block body.
 * @param {string} blockBody
 * @returns {Record<string, string>}
 */
function extractHexTokens(blockBody) {
  /** @type {Record<string, string>} */
  const tokens = {};
  for (const match of blockBody.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-f]{6})\s*;/gi)) {
    tokens[match[1]] = match[2].toLowerCase();
  }
  return tokens;
}

/**
 * Parse Light (:root) and Dark (:root[data-theme="dark"]) hex token maps from tokens.css.
 * @param {string} cssText
 * @returns {{ light: Record<string, string>, dark: Record<string, string> }}
 */
export function parseTokenBlocks(cssText) {
  const rootDarkMatch = /:root\s*,\s*:root\[data-theme="dark"\]\s*\{([^}]*)\}/i.exec(cssText);
  const rootMatch = /:root\s*\{([^}]*)\}/i.exec(cssText);
  const lightOverrideMatch = /:root\[data-theme="light"\]\s*\{([^}]*)\}/i.exec(cssText);
  const darkOverrideMatch = /:root\[data-theme="dark"\]\s*\{([^}]*)\}/i.exec(cssText);

  if (rootDarkMatch && lightOverrideMatch) {
    return {
      dark: extractHexTokens(rootDarkMatch[1]),
      light: extractHexTokens(lightOverrideMatch[1]),
    };
  }
  if (rootMatch && lightOverrideMatch) {
    return {
      dark: extractHexTokens(rootMatch[1]),
      light: extractHexTokens(lightOverrideMatch[1]),
    };
  }
  if (rootMatch && darkOverrideMatch) {
    return {
      light: extractHexTokens(rootMatch[1]),
      dark: extractHexTokens(darkOverrideMatch[1]),
    };
  }
  throw new Error(
    'Could not locate Dark and Light token blocks (:root / :root[data-theme="light"]) in tokens.css'
  );
}

/** @type {readonly { label: string, fg: string, bg: string, minRatio: number, kind: string }[]} */
const CONTRAST_CHECKS = Object.freeze([
  { label: "Body text on bg", fg: "--text", bg: "--bg", minRatio: 4.5, kind: "text" },
  { label: "Body text on surface", fg: "--text", bg: "--surface", minRatio: 4.5, kind: "text" },
  {
    label: "Body text on raised",
    fg: "--text",
    bg: "--raised",
    minRatio: 4.5,
    kind: "text",
  },
  {
    label: "Body text on surface-alt",
    fg: "--text",
    bg: "--surface-alt",
    minRatio: 4.5,
    kind: "text",
  },
  { label: "Muted text on bg", fg: "--muted", bg: "--bg", minRatio: 4.5, kind: "text" },
  { label: "Muted text on surface", fg: "--muted", bg: "--surface", minRatio: 4.5, kind: "text" },
  { label: "Muted text on raised", fg: "--muted", bg: "--raised", minRatio: 4.5, kind: "text" },
  {
    label: "Critical text on surface",
    fg: "--critical",
    bg: "--surface",
    minRatio: 4.5,
    kind: "text",
  },
  {
    label: "Critical text on tint",
    fg: "--critical",
    bg: "--critical-tint",
    minRatio: 4.5,
    kind: "text",
  },
  {
    label: "Critical button text",
    fg: "--critical-on-solid",
    bg: "--critical",
    minRatio: 4.5,
    kind: "text",
  },
  { label: "Urgent text on surface", fg: "--urgent", bg: "--surface", minRatio: 4.5, kind: "text" },
  {
    label: "Urgent text on tint",
    fg: "--urgent",
    bg: "--urgent-tint",
    minRatio: 4.5,
    kind: "text",
  },
  {
    label: "Missing-info highlight",
    fg: "--missing-text",
    bg: "--missing-bg",
    minRatio: 4.5,
    kind: "text",
  },
  { label: "Info text on surface", fg: "--info", bg: "--surface", minRatio: 4.5, kind: "text" },
  { label: "Info text on tint", fg: "--info", bg: "--info-tint", minRatio: 4.5, kind: "text" },
  {
    label: "Verified text on surface",
    fg: "--verified",
    bg: "--surface",
    minRatio: 4.5,
    kind: "text",
  },
  {
    label: "Verified text on tint",
    fg: "--verified",
    bg: "--verified-tint",
    minRatio: 4.5,
    kind: "text",
  },
  { label: "AI text on surface", fg: "--ai", bg: "--surface", minRatio: 4.5, kind: "text" },
  { label: "AI text on tint", fg: "--ai", bg: "--ai-tint", minRatio: 4.5, kind: "text" },
  { label: "Action text on surface", fg: "--action", bg: "--surface", minRatio: 4.5, kind: "text" },
  { label: "Action text on raised", fg: "--action", bg: "--raised", minRatio: 4.5, kind: "text" },
  {
    label: "Action button text",
    fg: "--text-on-solid",
    bg: "--action",
    minRatio: 4.5,
    kind: "text",
  },
  {
    label: "Control border on bg",
    fg: "--control-border",
    bg: "--bg",
    minRatio: 3.0,
    kind: "ui",
  },
  {
    label: "Control border on surface",
    fg: "--control-border",
    bg: "--surface",
    minRatio: 3.0,
    kind: "ui",
  },
  { label: "Focus ring on bg", fg: "--focus", bg: "--bg", minRatio: 3.0, kind: "ui" },
  { label: "Focus ring on surface", fg: "--focus", bg: "--surface", minRatio: 3.0, kind: "ui" },
]);

/**
 * Evaluate all contrast checks across both Light and Dark token sets.
 * @param {string} cssText
 * @returns {{ passed: boolean, rows: Array<{ theme: string, label: string, fg: string, bg: string, ratio: number, minRatio: number, pass: boolean }> }}
 */
export function evaluatePaletteContrast(cssText) {
  const themes = parseTokenBlocks(cssText);
  /** @type {Array<{ theme: string, label: string, fg: string, bg: string, ratio: number, minRatio: number, pass: boolean }>} */
  const rows = [];
  let passed = true;

  for (const [themeName, tokens] of Object.entries(themes)) {
    for (const check of CONTRAST_CHECKS) {
      const fgHex = tokens[check.fg];
      const bgHex = tokens[check.bg];
      if (!fgHex || !bgHex) {
        rows.push({
          theme: themeName,
          label: check.label,
          fg: fgHex ?? "MISSING",
          bg: bgHex ?? "MISSING",
          ratio: 0,
          minRatio: check.minRatio,
          pass: false,
        });
        passed = false;
        continue;
      }
      const ratio = contrastRatio(fgHex, bgHex);
      const pass = ratio >= check.minRatio;
      if (!pass) {
        passed = false;
      }
      rows.push({
        theme: themeName,
        label: check.label,
        fg: fgHex,
        bg: bgHex,
        ratio,
        minRatio: check.minRatio,
        pass,
      });
    }
  }
  return { passed, rows };
}

/**
 * Format contrast audit results as a Markdown table.
 * @param {ReturnType<typeof evaluatePaletteContrast>["rows"]} rows
 * @returns {string}
 */
export function formatContrastMarkdown(rows) {
  const lines = [
    "| Theme | Pair | Foreground | Background | Ratio | Min | Status |",
    "| :--- | :--- | :---: | :---: | :---: | :---: | :---: |",
  ];
  for (const r of rows) {
    lines.push(
      `| ${r.theme} | ${r.label} | \`${r.fg}\` | \`${r.bg}\` | **${r.ratio.toFixed(2)}:1** | ${r.minRatio.toFixed(1)}:1 | ${r.pass ? "PASS" : "FAIL"} |`
    );
  }
  return lines.join("\n");
}

/**
 * Write the contrast table between markers in docs/design-system.md.
 * @param {string} tableMd
 */
function updateDesignSystemDoc(tableMd) {
  const docPath = path.join(ROOT, "docs", "design-system.md");
  if (!existsSync(docPath)) {
    return;
  }
  const startMarker = "<!-- CONTRAST_TABLE_START -->";
  const endMarker = "<!-- CONTRAST_TABLE_END -->";
  const current = readFileSync(docPath, "utf8");
  if (!current.includes(startMarker) || !current.includes(endMarker)) {
    return;
  }
  const updated = current.replace(
    new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`),
    `${startMarker}\n${tableMd}\n${endMarker}`
  );
  writeFileSync(docPath, updated, "utf8");
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const tokensCss = readFileSync(path.join(ROOT, "web", "tokens.css"), "utf8");
  const result = evaluatePaletteContrast(tokensCss);
  const tableMd = formatContrastMarkdown(result.rows);
  if (process.argv.includes("--write")) {
    updateDesignSystemDoc(tableMd);
  }
  process.stdout.write(`${tableMd}\n`);
  if (!result.passed) {
    process.stderr.write("Contrast verification FAILED.\n");
    process.exit(1);
  }
}
