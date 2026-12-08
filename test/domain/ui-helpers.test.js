import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createStepperState,
  formatStepperAnnouncement,
  updateStepperStage,
} from "../../src/domain/stepper.js";
import { segmentEvidenceMessage } from "../../src/domain/evidence-spans.js";
import {
  createChecklistState,
  formatChecklistProgress,
  stepChecklistFocus,
  toggleChecklistStep,
} from "../../src/domain/checklist-state.js";
import { formatElapsedClock } from "../../src/domain/timer.js";
import { computeBeatIntervalMs, computeNextBeatTiming } from "../../src/domain/cpr-scheduler.js";

describe("pipeline stepper state machine", () => {
  it("marks AI skipped in rules-only mode and advances stages cleanly", () => {
    const rulesSteps = createStepperState(false);
    assert.equal(rulesSteps[2].status, "skipped");
    const keptSkipped = updateStepperStage(rulesSteps, "ai", "done");
    assert.equal(keptSkipped[2].status, "skipped");

    let aiSteps = createStepperState(true);
    aiSteps = updateStepperStage(aiSteps, "read", "done");
    aiSteps = updateStepperStage(aiSteps, "rules", "active");
    assert.equal(formatStepperAnnouncement(aiSteps), "Checking safety rules...");
  });
});

describe("evidence span segmentation", () => {
  it("segments English and Devanagari spans, resolves overlaps, and never mutates raw text", () => {
    const form = {
      incidentType: /** @type {const} */ ("road_accident"),
      locationText: "गेट 2",
      peopleAffected: "2",
      patientAgeGroup: "unknown",
      conscious: /** @type {const} */ ("yes"),
      breathing: /** @type {const} */ ("yes"),
      bleeding: /** @type {const} */ ("yes"),
      hazards: ["<script>fire</script>"],
      onsetText: "",
      symptoms: ["बेहोश"],
      medicalNoteFacts: ["aspirin"],
    };
    const msg = "2 लोग गेट 2 के पास बेहोश हैं <script>fire</script> aspirin";
    const segments = segmentEvidenceMessage(msg, form);
    assert.equal(segments.map((s) => s.text).join(""), msg);
    assert.ok(segments.some((s) => s.category === "people" && s.text === "2"));
    assert.ok(segments.some((s) => s.category === "location" && s.text === "गेट 2"));
    assert.ok(segments.some((s) => s.category === "symptoms" && s.text === "बेहोश"));
    assert.ok(segments.some((s) => s.category === "hazards" && s.text === "<script>fire</script>"));
    assert.ok(segments.some((s) => s.category === "medicines" && s.text === "aspirin"));
  });

  it("picks longest span on overlap at same start index", () => {
    const segments = segmentEvidenceMessage("chest pain radiating", {
      incidentType: "chest_pain",
      locationText: "",
      peopleAffected: "unknown",
      patientAgeGroup: "unknown",
      conscious: "unknown",
      breathing: "unknown",
      bleeding: "unknown",
      hazards: [],
      onsetText: "",
      symptoms: ["chest", "chest pain"],
      medicalNoteFacts: [],
    });
    assert.equal(segments[0].text, "chest pain");
  });

  it("matches single-digit people count only on token boundaries", () => {
    const segments = segmentEvidenceMessage("2 people hurt taking 20mg aspirin", {
      incidentType: "road_accident",
      locationText: "",
      peopleAffected: "2",
      patientAgeGroup: "unknown",
      conscious: "yes",
      breathing: "yes",
      bleeding: "unknown",
      hazards: [],
      onsetText: "",
      symptoms: [],
      medicalNoteFacts: [],
    });
    const peopleSpans = segments.filter((s) => s.category === "people");
    assert.equal(peopleSpans.length, 1);
    assert.equal(peopleSpans[0].text, "2");
  });

  it("highlights rule-matched keywords when AI symptoms array is empty", () => {
    const segments = segmentEvidenceMessage(
      "Person is unconscious and not breathing",
      {
        incidentType: "unresponsive",
        locationText: "",
        peopleAffected: "unknown",
        patientAgeGroup: "unknown",
        conscious: "no",
        breathing: "no",
        bleeding: "unknown",
        hazards: [],
        onsetText: "",
        symptoms: [],
        medicalNoteFacts: [],
      },
      ["unconscious", "not breathing"]
    );
    assert.equal(segments.filter((s) => s.category === "symptoms").length, 2);
  });
});

describe("checklist state, timer, and CPR scheduler", () => {
  it("tracks checklist progress and focus stepping", () => {
    let state = createChecklistState(3);
    assert.equal(formatChecklistProgress(state), "0 of 3 done");
    state = toggleChecklistStep(state, 0);
    assert.equal(formatChecklistProgress(state), "1 of 3 done");
    assert.equal(state.activeIndex, 1);
    state = stepChecklistFocus(state, 1);
    assert.equal(state.activeIndex, 2);
    state = stepChecklistFocus(state, -1);
    assert.equal(state.activeIndex, 1);
  });

  it("formats elapsed clock in M:SS", () => {
    assert.equal(formatElapsedClock(1000, 1000), "0:00");
    assert.equal(formatElapsedClock(0, 68_000), "1:08");
  });

  it("computes drift-corrected CPR beat intervals", () => {
    const interval = computeBeatIntervalMs(110);
    assert.equal(interval, 545);
    const timing = computeNextBeatTiming(1000, 2, interval, 2115);
    assert.equal(timing.nextBeatIndex, 3);
    assert.equal(timing.driftMs, 25);
    assert.equal(timing.delayMs, 520);
  });
});
