import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { QUICK_QUESTIONS, formatQuickModeSummary } from "../../src/domain/quick-mode.js";
import { evaluateQuickModeFloor } from "../../src/domain/verifier.js";

describe("quick-mode domain logic", () => {
  it("exposes 5 calm questions covering breathing, awake, bleeding, count, and location", () => {
    assert.equal(QUICK_QUESTIONS.length, 5);
    assert.deepEqual(
      QUICK_QUESTIONS.map((q) => q.id),
      ["breathing", "awake", "heavyBleeding", "peopleHurt", "location"]
    );
  });

  it("treats not breathing or heavy bleeding as critical and Not sure as unknown", () => {
    assert.equal(evaluateQuickModeFloor({ breathing: "no" }).floor, "critical");
    assert.equal(evaluateQuickModeFloor({ heavyBleeding: "yes" }).floor, "critical");
    assert.equal(evaluateQuickModeFloor({ awake: "no" }).floor, "critical");
    assert.equal(
      evaluateQuickModeFloor({ breathing: "unknown", awake: "yes", heavyBleeding: "no" }).floor,
      "unknown"
    );
    assert.equal(
      evaluateQuickModeFloor({ breathing: "yes", awake: "yes", heavyBleeding: "no" }).floor,
      "non_urgent"
    );
  });

  it("formats a plain-language summary for rules and report generation", () => {
    const summary = formatQuickModeSummary({
      breathing: "no",
      awake: "unknown",
      heavyBleeding: "yes",
      peopleHurt: "2",
      location: "Platform 3",
    });
    assert.match(summary, /not breathing/i);
    assert.match(summary, /Heavy bleeding/i);
    assert.match(summary, /Platform 3/);

    const calm = formatQuickModeSummary({
      breathing: "yes",
      awake: "yes",
      heavyBleeding: "no",
    });
    assert.match(calm, /Breathing reported yes/i);
    assert.match(calm, /Awake and responding/i);
    assert.match(calm, /No heavy bleeding/i);

    const unsure = formatQuickModeSummary({
      breathing: "unknown",
      awake: "no",
      heavyBleeding: "unknown",
    });
    assert.match(unsure, /Breathing status not sure/i);
    assert.match(unsure, /unconscious/i);
    assert.match(unsure, /Bleeding status not sure/i);
  });
});
