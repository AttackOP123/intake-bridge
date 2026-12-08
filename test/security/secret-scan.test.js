import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCAN_DIRS = ["src", "adapters", "web", "data", "scripts", "docs"];
const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z_-]{30,}/,
  /GEMINI_API_KEY\s*=\s*(?!your-)[A-Za-z0-9_-]{12,}/,
];

/**
 * Collect files recursively for secret scanning.
 * @param {string} dir
 * @returns {string[]}
 */
function collectFiles(dir) {
  /** @type {string[]} */
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full));
    } else if (entry.isFile() && /\.(js|mjs|json|html|css|md|yaml|toml)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("repository secret scan", () => {
  it("contains no hardcoded Gemini API keys or real credentials", () => {
    for (const dirName of SCAN_DIRS) {
      const target = path.join(ROOT, dirName);
      for (const file of collectFiles(target)) {
        const text = readFileSync(file, "utf8");
        for (const pattern of SECRET_PATTERNS) {
          assert.equal(pattern.test(text), false, `Potential secret found in ${file}`);
        }
      }
    }
  });
});
