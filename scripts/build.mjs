/**
 * Zero-dependency build script producing fingerprinted static assets in dist/.
 * Copies web/, pure domain modules, and data/ with content-hashed CSS/token assets.
 * @module scripts/build
 */

import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const WEB = path.join(ROOT, "web");

/**
 * Compute 8-char SHA-256 content hash for a file buffer.
 * @param {Buffer} buf
 * @returns {string}
 */
function shortHash(buf) {
  return createHash("sha256").update(buf).digest("hex").slice(0, 8);
}

/**
 * Recursively copy a directory.
 * @param {string} src
 * @param {string} dest
 */
function copyDir(src, dest) {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

const CSS_PARTIALS = [
  "01-base.css",
  "02-cards-forms.css",
  "03-triage-evidence.css",
  "04-checklist-badges.css",
  "05-mobile-overlays.css",
];

/**
 * Concatenate ordered stylesheet partials into one stylesheet buffer.
 * @returns {Buffer}
 */
function readConcatenatedMainCss() {
  const parts = CSS_PARTIALS.map((name) => readFileSync(path.join(WEB, "styles", name), "utf8"));
  return Buffer.from(parts.join("\n"), "utf8");
}

/**
 * Write fingerprinted CSS/token assets into dist/assets/ and return their filenames.
 * @returns {{ tokensAsset: string, mainCssAsset: string, printCssAsset: string, combinedBuf: Buffer }}
 */
function buildFingerprintedCss() {
  const tokensCss = readFileSync(path.join(WEB, "tokens.css"));
  const mainCss = readConcatenatedMainCss();
  const printCss = readFileSync(path.join(WEB, "styles", "print.css"));
  const tokensAsset = `./assets/tokens.${shortHash(tokensCss)}.css`;
  const mainCssAsset = `./assets/main.${shortHash(mainCss)}.css`;
  const printCssAsset = `./assets/print.${shortHash(printCss)}.css`;

  writeFileSync(path.join(DIST, tokensAsset), tokensCss);
  writeFileSync(path.join(DIST, mainCssAsset), mainCss);
  writeFileSync(path.join(DIST, printCssAsset), printCss);
  return {
    tokensAsset,
    mainCssAsset,
    printCssAsset,
    combinedBuf: Buffer.concat([tokensCss, mainCss, printCss]),
  };
}

function build() {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(path.join(DIST, "assets"), { recursive: true });
  copyDir(path.join(ROOT, "src", "domain"), path.join(DIST, "domain"));
  copyDir(path.join(ROOT, "data"), path.join(DIST, "data"));
  copyDir(path.join(WEB, "js"), path.join(DIST, "js"));
  if (readdirSync(WEB).includes("icons")) {
    copyDir(path.join(WEB, "icons"), path.join(DIST, "icons"));
  }

  const css = buildFingerprintedCss();
  const indexHtml = readFileSync(path.join(WEB, "index.html"), "utf8")
    .replace("./tokens.css", css.tokensAsset)
    .replace("./styles/main.css", css.mainCssAsset)
    .replace("./styles/print.css", css.printCssAsset);

  const buildHash = shortHash(
    Buffer.concat([
      css.combinedBuf,
      Buffer.from(indexHtml),
      readFileSync(path.join(WEB, "js", "app.js")),
    ])
  );
  writeFileSync(path.join(DIST, "index.html"), indexHtml);
  writeFileSync(path.join(DIST, "build-meta.json"), JSON.stringify({ buildHash }, null, 2));

  const offlineHtml = readFileSync(path.join(WEB, "offline.html"), "utf8")
    .replace("./tokens.css", css.tokensAsset)
    .replace("./styles/main.css", css.mainCssAsset);
  writeFileSync(path.join(DIST, "offline.html"), offlineHtml);
  writeFileSync(
    path.join(DIST, "manifest.webmanifest"),
    readFileSync(path.join(WEB, "manifest.webmanifest"), "utf8")
  );
  const swJs = readFileSync(path.join(WEB, "sw.js"), "utf8")
    .replace("__BUILD_HASH__", buildHash)
    .replace("__TOKENS_CSS_ASSET__", css.tokensAsset)
    .replace("__MAIN_CSS_ASSET__", css.mainCssAsset)
    .replace("__PRINT_CSS_ASSET__", css.printCssAsset);
  writeFileSync(path.join(DIST, "sw.js"), swJs);
  process.stdout.write(`Built dist/ successfully (buildHash=${buildHash}).\n`);
}

build();
