import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { indexGuidance } from "../../src/domain/guidance.js";
import { buildCheckReport } from "../../src/domain/report.js";
import { applyReassessment, formatOffsetMinutes } from "../../src/domain/reassess.js";
import { scanRedFlags } from "../../src/domain/rules.js";
import { verifyExtraction } from "../../src/domain/verifier.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const guidanceIndex = indexGuidance(
  JSON.parse(readFileSync(path.join(ROOT, "data", "guidance.json"), "utf8"))
);

describe("reassess escalation and timeline", () => {
  it("formats relative minute offsets cleanly", () => {
    assert.equal(formatOffsetMinutes(1000, 1000), "+0 min");
    assert.equal(formatOffsetMinutes(0, 180_000), "+3 min");
  });

  it("escalates triage and never downgrades even when update sounds calmer", () => {
    const baseScan = scanRedFlags("Severe chest pain near office lobby");
    const baseVer = verifyExtraction({
      ruleScan: baseScan,
      extraction: null,
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });
    const baseReport = buildCheckReport({
      requestId: "base-1",
      mode: "rules",
      ruleScan: baseScan,
      verification: baseVer,
      guidanceIndex,
      language: "en",
    });

    const updated = applyReassessment({
      previousReport: baseReport,
      updateNote: "Pain feels slightly lighter now, sitting down",
      guidanceIndex,
      language: "en",
      startMs: 0,
      nowMs: 180_000,
    });

    assert.equal(updated.triageLevel, "critical");
    assert.equal(updated.timeline?.length, 2);
    assert.equal(updated.timeline?.[1].offsetLabel, "+3 min");
    assert.ok(updated.handoverBrief.some((line) => line.text.includes("+3 min")));
  });

  it("escalates urgent case to critical when patient becomes unresponsive", () => {
    const baseScan = scanRedFlags("Broken bone on leg at school yard");
    const baseVer = verifyExtraction({
      ruleScan: baseScan,
      extraction: null,
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });
    const baseReport = buildCheckReport({
      requestId: "base-2",
      mode: "rules",
      ruleScan: baseScan,
      verification: baseVer,
      guidanceIndex,
      language: "en",
    });
    assert.equal(baseReport.triageLevel, "urgent");

    const updated = applyReassessment({
      previousReport: baseReport,
      updateNote: "Patient now unresponsive and not waking up",
      overrides: { conscious: "no" },
      guidanceIndex,
      language: "en",
      startMs: 0,
      nowMs: 120_000,
    });

    assert.equal(updated.triageLevel, "critical");
  });
});
