import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { verifyExtraction } from "../../src/domain/verifier.js";
import { TRIAGE_ORDER, TRIAGE_RANK, PHOTO_OBSERVATION_FLOORS } from "../../src/domain/config.js";

/**
 * Map a target triage level to a representative message that triggers that exact rule floor.
 * @type {Record<import("../../src/domain/types.js").TriageLevel, { floor: import("../../src/domain/types.js").TriageLevel, type: import("../../src/domain/types.js").IncidentType }>}
 */
const RULE_CASES = {
  non_urgent: { floor: "non_urgent", type: "minor_injury" },
  unknown: { floor: "unknown", type: "other" },
  urgent: { floor: "urgent", type: "fracture" },
  critical: { floor: "critical", type: "not_breathing" },
};

/**
 * Verify one combination of rule, quick-mode, Gemini, and photo floors.
 * @param {import("../../src/domain/types.js").TriageLevel} ruleLevel
 * @param {{ breathing: "yes"|"no"|"unknown", heavyBleeding: "yes"|"no"|"unknown", awake: "yes"|"no"|"unknown", floor: import("../../src/domain/types.js").TriageLevel }} quick
 * @param {import("../../src/domain/types.js").TriageLevel} geminiSuggestion
 * @param {import("../../src/domain/types.js").PhotoObservation} photoObs
 */
function assertMonotonicCase(ruleLevel, quick, geminiSuggestion, photoObs) {
  const ruleMeta = RULE_CASES[ruleLevel];
  const verified = verifyExtraction({
    ruleScan: {
      cleanMessage: "test incident",
      cleanNotes: "",
      triageFloor: ruleMeta.floor,
      candidateTypes: [ruleMeta.type],
      matchedRules:
        ruleMeta.floor === "non_urgent" || ruleMeta.floor === "unknown"
          ? []
          : [
              {
                id: "test-rule",
                incidentType: ruleMeta.type,
                floor: ruleMeta.floor,
                reason: "test",
                matchedTerms: ["test"],
              },
            ],
      inferredBreathing: "unknown",
      inferredConscious: "unknown",
      inferredBleeding: "unknown",
    },
    extraction: {
      incident_type: ruleMeta.type,
      location_text: "",
      people_affected: "1",
      patient_age_group: "unknown",
      conscious: "unknown",
      breathing: "unknown",
      bleeding: "unknown",
      hazards: [],
      onset_text: "",
      symptoms: [],
      medical_note_facts: [],
      photo_observations: [photoObs],
      suggested_triage: geminiSuggestion,
    },
    quickMode: {
      breathing: quick.breathing,
      awake: quick.awake,
      heavyBleeding: quick.heavyBleeding,
    },
    confirmedOverrides: undefined,
    confirmedPhotoObservations: [photoObs],
  });

  const expectedMinRank = Math.max(
    TRIAGE_RANK[ruleMeta.floor],
    TRIAGE_RANK[quick.floor],
    TRIAGE_RANK[geminiSuggestion],
    TRIAGE_RANK[PHOTO_OBSERVATION_FLOORS[photoObs]]
  );

  assert.ok(
    TRIAGE_RANK[verified.triageLevel] >= expectedMinRank,
    `Monotonicity violated: got ${verified.triageLevel} < expected rank ${expectedMinRank}`
  );
}

describe("verifyExtraction triage monotonicity property", () => {
  it("never downgrades triage below max(ruleFloor, quickModeFloor, geminiSuggestion, photoFloor)", () => {
    /** @type {Array<{ breathing: "yes"|"no"|"unknown", heavyBleeding: "yes"|"no"|"unknown", awake: "yes"|"no"|"unknown", floor: import("../../src/domain/types.js").TriageLevel }>} */
    const quickCases = [
      { breathing: "yes", awake: "yes", heavyBleeding: "no", floor: "non_urgent" },
      { breathing: "unknown", awake: "unknown", heavyBleeding: "unknown", floor: "unknown" },
      { breathing: "yes", awake: "no", heavyBleeding: "no", floor: "critical" },
      { breathing: "no", awake: "yes", heavyBleeding: "no", floor: "critical" },
      { breathing: "yes", awake: "yes", heavyBleeding: "yes", floor: "critical" },
    ];

    /** @type {import("../../src/domain/types.js").PhotoObservation[]} */
    const photoCases = ["none_visible", "vehicle_collision", "visible_heavy_bleeding"];

    for (const ruleLevel of TRIAGE_ORDER) {
      for (const quick of quickCases) {
        for (const geminiSuggestion of TRIAGE_ORDER) {
          photoCases.forEach((photoObs) => {
            assertMonotonicCase(ruleLevel, quick, geminiSuggestion, photoObs);
          });
        }
      }
    }
  });
});
