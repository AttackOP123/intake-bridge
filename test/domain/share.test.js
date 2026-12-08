import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildShareLinks } from "../../src/domain/share.js";
import { INPUT_LIMITS, SAFETY_MESSAGES } from "../../src/domain/config.js";

/** @type {import("../../src/domain/types.js").CheckReport} */
const SAMPLE_REPORT = {
  requestId: "req-share-1",
  mode: "rules",
  limitedCheck: true,
  disclaimer: SAFETY_MESSAGES.DISCLAIMER,
  showEmergencyCallBanner: true,
  emergencyNumberLabel: SAFETY_MESSAGES.EMERGENCY_CALL_LABEL,
  triageLevel: "critical",
  triageReason: "Not breathing",
  incidentForm: {
    incidentType: "not_breathing",
    locationText: "Platform 1",
    peopleAffected: "1",
    patientAgeGroup: "adult",
    conscious: "no",
    breathing: "no",
    bleeding: "no",
    hazards: [],
    onsetText: "",
    symptoms: ["not breathing"],
    medicalNoteFacts: ["Allergic to sulfa"],
  },
  dispatcherScript: [],
  checklist: [],
  doNotList: [],
  handoverBrief: [],
  followUpQuestions: [],
  contradictions: [],
  notFoundInMessage: [],
  photoConfirmations: [],
  whyThisResult: { triageReasons: [], guidanceSources: [] },
};

describe("buildShareLinks", () => {
  it("excludes medical notes by default and builds fixed wa.me and sms: schemes", () => {
    const out = buildShareLinks({ report: SAMPLE_REPORT, includeMedicalNotes: false });
    assert.equal(out.text.includes("Allergic to sulfa"), false);
    assert.ok(out.whatsappUrl.startsWith("https://wa.me/?text="));
    assert.ok(out.smsUrl.startsWith("sms:?body="));
    assert.ok(out.text.includes(SAFETY_MESSAGES.DISCLAIMER));
  });

  it("includes medical notes only when opted in and enforces length cap", () => {
    const out = buildShareLinks({
      report: {
        ...SAMPLE_REPORT,
        incidentForm: {
          ...SAMPLE_REPORT.incidentForm,
          symptoms: ["a".repeat(2000)],
        },
      },
      includeMedicalNotes: true,
      locationNote: "Approx (19.07, 72.87)",
    });
    assert.ok(out.text.length <= INPUT_LIMITS.MAX_SHARE_TEXT_CHARS);
    assert.ok(out.text.includes("Approx (19.07, 72.87)"));
  });
});
