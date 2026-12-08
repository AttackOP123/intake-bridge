/**
 * Zero-dependency build script producing fingerprinted static assets in dist/.
 * Copies web/, pure domain modules, and data/ with content-hashed CSS/JS assets.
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

function build() {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(path.join(DIST, "assets"), { recursive: true });

  copyDir(path.join(ROOT, "src", "domain"), path.join(DIST, "domain"));
  copyDir(path.join(ROOT, "data"), path.join(DIST, "data"));
  copyDir(path.join(WEB, "js"), path.join(DIST, "js"));
  copyDir(path.join(WEB, "styles"), path.join(DIST, "styles"));
  if (readdirSync(WEB).includes("icons")) {
    copyDir(path.join(WEB, "icons"), path.join(DIST, "icons"));
  }

  let indexHtml = readFileSync(path.join(WEB, "index.html"), "utf8");
  const mainCss = readFileSync(path.join(WEB, "styles", "main.css"));
  const printCss = readFileSync(path.join(WEB, "styles", "print.css"));
  const mainCssHash = shortHash(mainCss);
  const printCssHash = shortHash(printCss);

  writeFileSync(path.join(DIST, "assets", `main.${mainCssHash}.css`), mainCss);
  writeFileSync(path.join(DIST, "assets", `print.${printCssHash}.css`), printCss);

  indexHtml = indexHtml
    .replace("./styles/main.css", `./assets/main.${mainCssHash}.css`)
    .replace("./styles/print.css", `./assets/print.${printCssHash}.css`);

  const buildHash = shortHash(
    Buffer.concat([
      mainCss,
      printCss,
      Buffer.from(indexHtml),
      readFileSync(path.join(WEB, "js", "app.js")),
    ])
  );
  writeFileSync(path.join(DIST, "index.html"), indexHtml);
  writeFileSync(path.join(DIST, "build-meta.json"), JSON.stringify({ buildHash }, null, 2));

  for (const optionalFile of ["offline.html", "manifest.webmanifest", "sw.js"]) {
    const srcPath = path.join(WEB, optionalFile);
    try {
      let content = readFileSync(srcPath, "utf8");
      if (optionalFile === "sw.js") {
        content = content
          .replace("__BUILD_HASH__", buildHash)
          .replace("__MAIN_CSS_ASSET__", `./assets/main.${mainCssHash}.css`)
          .replace("__PRINT_CSS_ASSET__", `./assets/print.${printCssHash}.css`);
      }
      writeFileSync(path.join(DIST, optionalFile), content);
    } catch {
      // Optional P1 PWA files are skipped cleanly during P0.
    }
  }

  process.stdout.write(`Built dist/ successfully (buildHash=${buildHash}).\n`);
}

build();
