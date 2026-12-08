import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { verifyExtraction } from "../../src/domain/verifier.js";
import { scanRedFlags } from "../../src/domain/rules.js";

describe("verifyExtraction", () => {
  it("retains evidence-backed fields and drops hallucinated free-text into notFoundInMessage", () => {
    const message = "Man fell off scooter near Metro Gate 2, bleeding from leg, conscious";
    const notes = "Takes metformin daily";
    const ruleScan = scanRedFlags(message, notes);

    const verified = verifyExtraction({
      ruleScan,
      extraction: {
        incident_type: "road_accident",
        location_text: "Metro Gate 2",
        people_affected: "1",
        patient_age_group: "adult",
        conscious: "yes",
        breathing: "unknown",
        bleeding: "yes",
        hazards: ["traffic", "chemical spill"],
        onset_text: "10 minutes ago",
        symptoms: ["bleeding from leg", "hallucinated coma"],
        medical_note_facts: ["Takes metformin daily", "Allergic to penicillin"],
        photo_observations: [],
        suggested_triage: "urgent",
      },
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });

    assert.equal(verified.incidentForm.locationText, "Metro Gate 2");
    assert.deepEqual(verified.incidentForm.medicalNoteFacts, ["Takes metformin daily"]);
    assert.ok(verified.notFoundInMessage.includes("chemical spill"));
    assert.ok(verified.notFoundInMessage.includes("10 minutes ago"));
    assert.ok(verified.notFoundInMessage.includes("hallucinated coma"));
    assert.ok(verified.notFoundInMessage.includes("Allergic to penicillin"));
    assert.equal(verified.usedFallback, false);
  });

  it("falls back cleanly to rules-only when extraction fails schema validation", () => {
    const ruleScan = scanRedFlags("Person not breathing near main bazaar");
    const verified = verifyExtraction({
      ruleScan,
      extraction: /** @type {any} */ ({ incident_type: "invalid_enum", bad: true }),
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });

    assert.equal(verified.usedFallback, true);
    assert.equal(verified.triageLevel, "critical");
    assert.equal(verified.incidentForm.incidentType, "not_breathing");
  });

  it("flags contradictions between user message/quick mode and model extraction", () => {
    const ruleScan = scanRedFlags("He is conscious and talking but chest hurts");
    const verified = verifyExtraction({
      ruleScan,
      extraction: {
        incident_type: "chest_pain",
        location_text: "",
        people_affected: "1",
        patient_age_group: "adult",
        conscious: "no",
        breathing: "yes",
        bleeding: "no",
        hazards: [],
        onset_text: "",
        symptoms: ["chest hurts"],
        medical_note_facts: [],
        photo_observations: [],
        suggested_triage: "critical",
      },
      quickMode: { awake: "yes", breathing: "yes", heavyBleeding: "no" },
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });

    assert.equal(verified.incidentForm.conscious, "yes");
    assert.ok(verified.contradictions.length >= 1);
  });

  it("produces at most 3 prioritized follow-up questions", () => {
    const ruleScan = scanRedFlags("Someone collapsed");
    const verified = verifyExtraction({
      ruleScan,
      extraction: null,
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });

    assert.ok(verified.followUpQuestions.length <= 3);
    assert.ok(verified.followUpQuestions.length >= 1);
  });

  it("treats photo observations as requiring confirmation and never produces a diagnosis", () => {
    const ruleScan = scanRedFlags("Need help near market");
    const verified = verifyExtraction({
      ruleScan,
      extraction: {
        incident_type: "other",
        location_text: "market",
        people_affected: "1",
        patient_age_group: "unknown",
        conscious: "unknown",
        breathing: "unknown",
        bleeding: "unknown",
        hazards: [],
        onset_text: "",
        symptoms: [],
        medical_note_facts: [],
        photo_observations: ["visible_smoke_or_fire"],
        suggested_triage: "non_urgent",
      },
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: [],
    });

    assert.equal(verified.photoConfirmations.length, 1);
    assert.equal(verified.photoConfirmations[0].confirmed, false);
    assert.match(verified.photoConfirmations[0].promptText, /AI saw this in your photo/i);
    assert.equal(verified.triageLevel, "critical");
  });

  it("treats unknown triage as urgent in emergency messaging while keeping triageLevel unknown", () => {
    const ruleScan = scanRedFlags("Unclear situation at railway crossing");
    const verified = verifyExtraction({
      ruleScan,
      extraction: null,
      quickMode: undefined,
      confirmedOverrides: undefined,
      confirmedPhotoObservations: undefined,
    });

    assert.equal(verified.triageLevel, "unknown");
    assert.match(verified.triageReason.toLowerCase(), /urgent/);
  });

  it("lets user-confirmed overrides supersede model extraction", () => {
    const ruleScan = scanRedFlags("Fall near stairs");
    const verified = verifyExtraction({
      ruleScan,
      extraction: {
        incident_type: "minor_injury",
        location_text: "stairs",
        people_affected: "1",
        patient_age_group: "adult",
        conscious: "yes",
        breathing: "yes",
        bleeding: "no",
        hazards: [],
        onset_text: "",
        symptoms: [],
        medical_note_facts: [],
        photo_observations: [],
        suggested_triage: "non_urgent",
      },
      quickMode: undefined,
      confirmedOverrides: {
        locationText: "2nd floor stairwell",
        breathing: "no",
      },
      confirmedPhotoObservations: undefined,
    });

    assert.equal(verified.incidentForm.locationText, "2nd floor stairwell");
    assert.equal(verified.incidentForm.breathing, "no");
    assert.equal(verified.triageLevel, "critical");
  });
});
