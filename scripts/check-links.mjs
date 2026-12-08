/**
 * Verifies that all relative markdown file links in README.md and docs/ resolve on disk.
 * Exits non-zero if any broken relative link is detected.
 * @module scripts/check-links
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LINK_RE = /\[[^\]]+\]\(([^)]+)\)/g;

/**
 * Collect markdown files in README.md and docs/.
 * @param {string} dir
 * @returns {string[]}
 */
function collectMarkdown(dir) {
  /** @type {string[]} */
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectMarkdown(full));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      files.push(full);
    }
  }
  return files;
}

function main() {
  const mdFiles = [path.join(ROOT, "README.md"), ...collectMarkdown(path.join(ROOT, "docs"))];
  let broken = 0;

  for (const file of mdFiles) {
    if (!existsSync(file)) {
      continue;
    }
    const content = readFileSync(file, "utf8");
    for (const match of content.matchAll(LINK_RE)) {
      const target = match[1].split("#")[0].trim();
      if (!target || target.startsWith("http://") || target.startsWith("https://")) {
        continue;
      }
      const resolved = path.resolve(path.dirname(file), target);
      if (!existsSync(resolved)) {
        process.stderr.write(`Broken link in ${path.relative(ROOT, file)}: ${target}\n`);
        broken += 1;
      }
    }
  }

  if (broken > 0) {
    process.exit(1);
  }
  process.stdout.write(`Verified ${mdFiles.length} markdown files: 0 broken links.\n`);
}

main();
