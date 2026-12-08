import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { EVAL_CASES, runEvaluation } from "../../scripts/eval.mjs";

describe("evaluation harness", () => {
  it("contains 12 golden cases and adversarial cases", () => {
    const golden = EVAL_CASES.filter((c) => c.category === "golden");
    const adv = EVAL_CASES.filter((c) => c.category === "adversarial");
    assert.equal(golden.length, 12);
    assert.ok(adv.length >= 5);
  });

  it("achieves zero under-triage across all golden and adversarial cases", async () => {
    const res = await runEvaluation({ live: false });
    assert.equal(res.overall.under, 0);
    assert.ok(res.overall.exactRate >= 90);
  });
});
