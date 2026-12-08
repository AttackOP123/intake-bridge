/**
 * Micro-benchmark for the rules-only pipeline on a maximum-size input.
 * Verifies deterministic parsing, red-flag scanning, verification, and reporting < 50 ms.
 * @module scripts/bench
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INPUT_LIMITS } from "../src/domain/config.js";
import { indexGuidance } from "../src/domain/guidance.js";
import { buildCheckReport } from "../src/domain/report.js";
import { scanRedFlags } from "../src/domain/rules.js";
import { verifyExtraction } from "../src/domain/verifier.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const guidanceIndex = indexGuidance(
  JSON.parse(readFileSync(path.join(ROOT, "data", "guidance.json"), "utf8"))
);

const maxMessage = (
  "Road accident near highway exit, person unconscious and not breathing, severe bleeding. " +
  "Additional bystander details ".repeat(120)
).slice(0, INPUT_LIMITS.MAX_MESSAGE_CHARS);

const maxNotes = "Takes blood thinners daily, allergic to penicillin. "
  .repeat(75)
  .slice(0, INPUT_LIMITS.MAX_MEDICAL_NOTES_CHARS);

const ITERATIONS = 50;
const start = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  const ruleScan = scanRedFlags(maxMessage, maxNotes);
  const verification = verifyExtraction({
    ruleScan,
    extraction: null,
    quickMode: undefined,
    confirmedOverrides: undefined,
    confirmedPhotoObservations: undefined,
  });
  buildCheckReport({
    requestId: `bench-${i}`,
    mode: "rules",
    ruleScan,
    verification,
    guidanceIndex,
    language: "en",
  });
}
const avgMs = (performance.now() - start) / ITERATIONS;
process.stdout.write(
  `Rules-only max-input benchmark: ${avgMs.toFixed(2)} ms avg (${ITERATIONS} runs)\n`
);
if (avgMs >= 50) {
  process.stderr.write(`Benchmark exceeded 50ms budget: ${avgMs.toFixed(2)}ms\n`);
  process.exit(1);
}
