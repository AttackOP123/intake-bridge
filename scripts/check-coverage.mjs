/**
 * Cross-platform test runner and coverage threshold enforcer for src/domain and src/app.
 * Runs node:test with experimental coverage and requires >= 85% line coverage.
 * @module scripts/check-coverage
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIN_LINE_COVERAGE_PCT = 85;

/**
 * Recursively collect all *.test.js files under a directory.
 * @param {string} dir
 * @returns {string[]}
 */
function collectTests(dir) {
  /** @type {string[]} */
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTests(full));
    } else if (entry.isFile() && entry.name.endsWith(".test.js")) {
      files.push(full);
    }
  }
  return files.sort();
}

/**
 * Parse LCOV content into per-file line found/hit totals.
 * @param {string} lcovText
 * @returns {Map<string, { found: number, hit: number }>}
 */
function parseLcov(lcovText) {
  /** @type {Map<string, { found: number, hit: number }>} */
  const stats = new Map();
  let current = "";
  for (const rawLine of lcovText.split(/\r?\n/)) {
    if (rawLine.startsWith("SF:")) {
      current = rawLine.slice(3).replaceAll("\\", "/");
      stats.set(current, { found: 0, hit: 0 });
    } else if (rawLine.startsWith("LF:") && current) {
      const entry = stats.get(current);
      if (entry) {
        entry.found += Number(rawLine.slice(3));
      }
    } else if (rawLine.startsWith("LH:") && current) {
      const entry = stats.get(current);
      if (entry) {
        entry.hit += Number(rawLine.slice(3));
      }
    }
  }
  return stats;
}

/**
 * Compute coverage percentage for files matching a target path segment.
 * @param {Map<string, { found: number, hit: number }>} stats
 * @param {string[]} segments
 * @returns {{ pct: number, found: number, hit: number }}
 */
function summarizeTarget(stats, segments) {
  let found = 0;
  let hit = 0;
  for (const [filePath, counts] of stats.entries()) {
    const matches = segments.some((seg) => filePath.includes(seg));
    if (matches) {
      found += counts.found;
      hit += counts.hit;
    }
  }
  const pct = found === 0 ? 0 : (hit / found) * 100;
  return { pct, found, hit };
}

function main() {
  const coverageDir = path.join(ROOT, "coverage");
  const lcovPath = path.join(coverageDir, "lcov.info");
  mkdirSync(coverageDir, { recursive: true });
  const testFiles = collectTests(path.join(ROOT, "test"));
  const result = spawnSync(
    process.execPath,
    [
      "--test",
      "--experimental-test-coverage",
      "--test-reporter=spec",
      "--test-reporter-destination=stdout",
      "--test-reporter=lcov",
      `--test-reporter-destination=${lcovPath}`,
      ...testFiles,
    ],
    { cwd: ROOT, stdio: "inherit" }
  );

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  const lcov = readFileSync(lcovPath, "utf8");
  const stats = parseLcov(lcov);
  const domain = summarizeTarget(stats, ["src/domain/"]);
  const app = summarizeTarget(stats, ["src/app/"]);
  const combined = summarizeTarget(stats, ["src/domain/", "src/app/"]);

  process.stdout.write(
    `\nCoverage summary: src/domain=${domain.pct.toFixed(1)}% (${domain.hit}/${domain.found}), ` +
      `src/app=${app.pct.toFixed(1)}% (${app.hit}/${app.found}), ` +
      `combined=${combined.pct.toFixed(1)}% (min ${MIN_LINE_COVERAGE_PCT}%)\n`
  );

  if (domain.pct < MIN_LINE_COVERAGE_PCT || app.pct < MIN_LINE_COVERAGE_PCT) {
    process.stderr.write(
      `Coverage check failed: both src/domain and src/app must be >= ${MIN_LINE_COVERAGE_PCT}%.\n`
    );
    process.exit(1);
  }
}

main();
