import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { indexGuidance } from "../../src/domain/guidance.js";
import { scanRedFlags } from "../../src/domain/rules.js";
import { verifyExtraction } from "../../src/domain/verifier.js";
import { buildCheckReport } from "../../src/domain/report.js";
import { SAFETY_MESSAGES } from "../../src/domain/config.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const guidanceData = JSON.parse(readFileSync(path.join(ROOT, "data", "guidance.json"), "utf8"));
const guidanceIndex = indexGuidance(guidanceData);

describe("buildCheckReport", () => {
  it("builds verified dispatcher script, handover brief, and emergency banner", () => {
    const ruleScan = scanRedFlags(
      "Person collapsed and not breathing near Gate 4",
      "Has asthma inhaler in bag"
    );
    const verification = verifyExtraction({
      ruleScan,
      extraction: null,
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });
    const report = buildCheckReport({
      requestId: "req-1",
      mode: "rules",
      ruleScan,
      verification,
      guidanceIndex,
      language: "en",
    });

    assert.equal(report.disclaimer, SAFETY_MESSAGES.DISCLAIMER);
    assert.equal(report.showEmergencyCallBanner, true);
    assert.equal(report.limitedCheck, true);
    assert.ok(report.dispatcherScript.some((l) => l.provenance === "from your notes"));
    assert.ok(report.handoverBrief.some((l) => l.provenance === "from your message"));
    assert.ok(report.whyThisResult.guidanceSources.length >= 1);
  });

  it("hides emergency call banner only when triage is clearly non_urgent", () => {
    const ruleScan = scanRedFlags("Small paper cut on finger, awake and talking normally");
    const verification = verifyExtraction({
      ruleScan,
      extraction: {
        incident_type: "minor_injury",
        location_text: "",
        people_affected: "1",
        patient_age_group: "adult",
        conscious: "yes",
        breathing: "yes",
        bleeding: "no",
        hazards: [],
        onset_text: "",
        symptoms: ["paper cut"],
        medical_note_facts: [],
        photo_observations: [],
        suggested_triage: "non_urgent",
      },
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });
    const report = buildCheckReport({
      requestId: "req-2",
      mode: "ai",
      ruleScan,
      verification,
      guidanceIndex,
      language: "en",
    });

    assert.equal(report.triageLevel, "non_urgent");
    assert.equal(report.showEmergencyCallBanner, false);
    assert.equal(report.limitedCheck, false);
  });
});
