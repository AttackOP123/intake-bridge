/**
 * Automated design-system policy linter for Intake Bridge UI.
 * Rejects hard-coded colors outside tokens.css, unapproved red/bold usage, and inline styles.
 * @module scripts/lint-design
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const COLOR_LITERAL_RE = /#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\s*\(/gi;
const INLINE_STYLE_HTML_RE = /\sstyle\s*=/i;
const INLINE_STYLE_JS_RE = /\.style\.\w+\s*=|setAttribute\(\s*["']style["']/i;
const CRITICAL_TOKEN_RE = /var\(\s*--critical(?:-tint|-on-solid)?\s*\)/i;
const FONT_WEIGHT_RE = /font-weight\s*:\s*([0-9]+|bold|bolder)\s*;/gi;
const RED_CLASS_IN_HTML_RE = /\bclass\s*=\s*"[^"]*\b(?:call-banner|triage-critical)\b[^"]*"/gi;

const CRITICAL_SELECTOR_ALLOWLIST = [
  /\.call-banner\b/,
  /\.triage-critical\b/,
  /\.pulse-critical\b/,
];

const BOLD_SELECTOR_ALLOWLIST = [
  /\bh[1-4]\b/,
  /\.btn\b/,
  /\.call-banner\b/,
  /\.triage-badge\b/,
  /\.key-fact\b/,
  /\.skip-link\b/,
  /\.meter-seg-active\b/,
  /\.dialog-title\b/,
];

/**
 * Strip CSS block comments before parsing rules.
 * @param {string} cssText
 * @returns {string}
 */
function stripCssComments(cssText) {
  let out = "";
  let pos = 0;
  while (pos < cssText.length) {
    const start = cssText.indexOf("/*", pos);
    if (start === -1) {
      out += cssText.slice(pos);
      break;
    }
    out += cssText.slice(pos, start);
    const end = cssText.indexOf("*/", start + 2);
    if (end === -1) {
      break;
    }
    pos = end + 2;
  }
  return out;
}

/**
 * Convert CSS font-weight value string into numeric weight.
 * @param {string} raw
 * @returns {number}
 */
function parseNumericWeight(raw) {
  const lower = raw.toLowerCase();
  if (lower === "bold") {
    return 700;
  }
  if (lower === "bolder") {
    return 800;
  }
  return Number(lower);
}

/**
 * Inspect a single CSS rule block against red, bold, and hard-coded color rules.
 * @param {string} file
 * @param {string} selector
 * @param {string} body
 * @param {string[]} errors
 */
function inspectCssRule(file, selector, body, errors) {
  if (COLOR_LITERAL_RE.test(body)) {
    COLOR_LITERAL_RE.lastIndex = 0;
    errors.push(`${file}: hard-coded color literal in "${selector}"`);
  }
  COLOR_LITERAL_RE.lastIndex = 0;

  if (CRITICAL_TOKEN_RE.test(body)) {
    const allowed = CRITICAL_SELECTOR_ALLOWLIST.some((re) => re.test(selector));
    if (!allowed) {
      errors.push(`${file}: critical red token outside allowlist in "${selector}"`);
    }
  }

  for (const match of body.matchAll(FONT_WEIGHT_RE)) {
    const raw = match[1];
    if (parseNumericWeight(raw) > 600) {
      const allowed = BOLD_SELECTOR_ALLOWLIST.some((re) => re.test(selector));
      if (!allowed) {
        errors.push(`${file}: font-weight ${raw} (>600) outside allowlist in "${selector}"`);
      }
    }
  }
}

/**
 * Lint CSS text (excluding web/tokens.css) rule-by-rule.
 * @param {string} file
 * @param {string} cssText
 * @returns {string[]}
 */
export function lintCssText(file, cssText) {
  /** @type {string[]} */
  const errors = [];
  const cleaned = stripCssComments(cssText);
  const blockRe = /([^{}@]+)\{([^{}]+)\}/g;
  for (const match of cleaned.matchAll(blockRe)) {
    const selector = match[1].trim();
    const body = match[2].trim();
    inspectCssRule(file, selector, body, errors);
  }
  return errors;
}

/**
 * Lint HTML text for inline style attributes and hard-coded colors.
 * @param {string} file
 * @param {string} htmlText
 * @returns {string[]}
 */
export function lintHtmlText(file, htmlText) {
  /** @type {string[]} */
  const errors = [];
  if (INLINE_STYLE_HTML_RE.test(htmlText) || /<style\b/i.test(htmlText)) {
    errors.push(`${file}: inline style attribute or <style> tag is forbidden`);
  }
  const withoutThemeMeta = htmlText
    .split(/\r?\n/)
    .filter((line) => !line.toLowerCase().includes('name="theme-color"'))
    .join("\n");
  if (COLOR_LITERAL_RE.test(withoutThemeMeta)) {
    COLOR_LITERAL_RE.lastIndex = 0;
    errors.push(`${file}: hard-coded color literal outside tokens.css`);
  }
  COLOR_LITERAL_RE.lastIndex = 0;

  const redMatches = htmlText.match(RED_CLASS_IN_HTML_RE) ?? [];
  if (redMatches.length > 2) {
    errors.push(
      `${file}: found ${redMatches.length} red elements in static HTML view (max 2 allowed)`
    );
  }
  return errors;
}

/**
 * Lint browser JS text for inline styles or hard-coded color literals.
 * @param {string} file
 * @param {string} jsText
 * @returns {string[]}
 */
export function lintJsText(file, jsText) {
  /** @type {string[]} */
  const errors = [];
  if (INLINE_STYLE_JS_RE.test(jsText)) {
    errors.push(`${file}: inline style mutation via JS is forbidden`);
  }
  if (COLOR_LITERAL_RE.test(jsText)) {
    COLOR_LITERAL_RE.lastIndex = 0;
    errors.push(`${file}: hard-coded color literal in JS`);
  }
  COLOR_LITERAL_RE.lastIndex = 0;
  return errors;
}

/**
 * Collect all web/ files recursively.
 * @param {string} dir
 * @returns {string[]}
 */
function collectWebFiles(dir) {
  /** @type {string[]} */
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectWebFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Run all design lint rules across web/ (excluding tokens.css and icons).
 * @param {string} [webRoot]
 * @returns {string[]}
 */
export function runDesignLint(webRoot = path.join(ROOT, "web")) {
  /** @type {string[]} */
  const errors = [];
  for (const fullPath of collectWebFiles(webRoot)) {
    const rel = path.relative(ROOT, fullPath).replaceAll("\\", "/");
    if (rel === "web/tokens.css" || rel.startsWith("web/icons/")) {
      continue;
    }
    const content = readFileSync(fullPath, "utf8");
    if (rel.endsWith(".css")) {
      errors.push(...lintCssText(rel, content));
    } else if (rel.endsWith(".html")) {
      errors.push(...lintHtmlText(rel, content));
    } else if (rel.endsWith(".js")) {
      errors.push(...lintJsText(rel, content));
    }
  }
  return errors;
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const errors = runDesignLint();
  if (errors.length > 0) {
    for (const err of errors) {
      process.stderr.write(`Design lint error: ${err}\n`);
    }
    process.exit(1);
  }
  process.stdout.write("Design lint passed: 0 violations.\n");
}
