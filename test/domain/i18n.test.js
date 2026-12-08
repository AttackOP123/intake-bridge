import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeLanguage, translateKey } from "../../src/domain/i18n.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const i18nData = JSON.parse(readFileSync(path.join(ROOT, "data", "i18n.json"), "utf8"));

describe("i18n dictionary and fallback", () => {
  it("has complete key parity across en, hi, and mr", () => {
    const enKeys = Object.keys(i18nData.en).sort();
    assert.ok(enKeys.length >= 10);
    for (const lang of ["hi", "mr"]) {
      assert.deepEqual(Object.keys(i18nData[lang]).sort(), enKeys);
      for (const key of enKeys) {
        assert.ok(i18nData[lang][key].trim().length > 0);
      }
    }
  });

  it("normalizes unknown language codes and falls back to English for missing keys", () => {
    assert.equal(normalizeLanguage("hi"), "hi");
    assert.equal(normalizeLanguage("mr"), "mr");
    assert.equal(normalizeLanguage("es"), "en");
    assert.equal(translateKey({ en: { hello: "Hello" }, hi: {} }, "hi", "hello"), "Hello");
    assert.equal(translateKey(i18nData, "hi", "callBanner"), i18nData.hi.callBanner);
    assert.equal(translateKey(i18nData, "en", "nonexistent_key"), "nonexistent_key");
  });
});
