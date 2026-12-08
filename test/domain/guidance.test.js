import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { indexGuidance, selectGuidance } from "../../src/domain/guidance.js";
import { INCIDENT_TYPES } from "../../src/domain/config.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
/** @type {import("../../src/domain/types.js").GuidanceEntry[]} */
const guidanceData = JSON.parse(readFileSync(path.join(ROOT, "data", "guidance.json"), "utf8"));
const VALID_TYPES = new Set(INCIDENT_TYPES);
const DOSING_RE = /\b(\d+\s?(mg|ml|mcg|tablets?|pills?))\b/iu;

describe("guidance.json schema and translation parity", () => {
  it("contains at least 15 reviewed entries with valid sources and needs_review true", () => {
    assert.ok(guidanceData.length >= 15, `Expected >=15 entries, got ${guidanceData.length}`);
    for (const entry of guidanceData) {
      assert.ok(entry.id && entry.title);
      assert.equal(entry.needs_review, true);
      assert.ok(entry.incident_types.length >= 1);
      for (const type of entry.incident_types) {
        assert.ok(VALID_TYPES.has(type), `Unknown incident type: ${type}`);
      }
      assert.ok(entry.steps.length >= 2);
      assert.ok(entry.do_not.length >= 1);
      assert.ok(entry.source.name && entry.source.url.startsWith("https://"));
    }
  });

  it("has Hindi and Marathi translation parity with needs_native_review status", () => {
    for (const entry of guidanceData) {
      for (const lang of /** @type {const} */ (["hi", "mr"])) {
        const tr = entry.translations[lang];
        assert.ok(tr, `Missing ${lang} translation for ${entry.id}`);
        assert.equal(tr.translation_status, "needs_native_review");
        assert.equal(tr.steps.length, entry.steps.length, `${entry.id} ${lang} step count`);
        assert.equal(tr.do_not.length, entry.do_not.length, `${entry.id} ${lang} do_not count`);
      }
    }
  });

  it("contains no medication dosing anywhere in guidance", () => {
    for (const entry of guidanceData) {
      const combined = [...entry.steps, ...entry.do_not].join(" ");
      assert.equal(DOSING_RE.test(combined), false, `Found dosing in ${entry.id}`);
    }
  });

  it("selects localized guidance deterministically", () => {
    const index = indexGuidance(guidanceData);
    const res = selectGuidance({
      guidanceIndex: index,
      primaryType: "burns",
      candidateTypes: ["burns"],
      triageLevel: "urgent",
      language: "hi",
    });
    assert.ok(res.checklist.length >= 3);
    assert.ok(res.doNotList.length >= 2);
    assert.match(res.checklist[1].text, /20/);
  });
});
