/**
 * Server-side loader for data/guidance.json with one-time index caching.
 * Resolves paths using import.meta.url for Windows, Linux, and Netlify compatibility.
 * @module infra/guidance-loader
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { indexGuidance } from "../domain/guidance.js";

/** @type {Map<import("../domain/types.js").IncidentType, import("../domain/types.js").GuidanceEntry[]> | null} */
let cachedIndex = null;

/**
 * Load and index guidance entries once per process lifetime.
 * @param {string} [customPath]
 * @returns {Map<import("../domain/types.js").IncidentType, import("../domain/types.js").GuidanceEntry[]>}
 */
export function loadGuidanceIndex(customPath) {
  if (cachedIndex && !customPath) {
    return cachedIndex;
  }
  const baseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const target = customPath ?? path.join(baseDir, "data", "guidance.json");
  /** @type {import("../domain/types.js").GuidanceEntry[]} */
  const entries = JSON.parse(readFileSync(target, "utf8"));
  const indexed = indexGuidance(entries);
  if (!customPath) {
    cachedIndex = indexed;
  }
  return indexed;
}
