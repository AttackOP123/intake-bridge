import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sanitizeText, scanRedFlags } from "../../src/domain/rules.js";
import { INPUT_LIMITS } from "../../src/domain/config.js";

describe("sanitizeText", () => {
  it("strips control characters and normalizes whitespace", () => {
    const raw = "  help\u0000\u0007   patient\t\tnot\n\nbreathing  \u001b[31m";
    const cleaned = sanitizeText(raw, 100);
    assert.equal(cleaned, "help patient not breathing [31m");
  });

  it("enforces max length", () => {
    const raw = "a".repeat(INPUT_LIMITS.MAX_MESSAGE_CHARS + 200);
    const cleaned = sanitizeText(raw, INPUT_LIMITS.MAX_MESSAGE_CHARS);
    assert.equal(cleaned.length, INPUT_LIMITS.MAX_MESSAGE_CHARS);
  });

  it("handles non-string inputs safely", () => {
    assert.equal(sanitizeText(/** @type {any} */ (null), 100), "");
    assert.equal(sanitizeText(/** @type {any} */ (undefined), 100), "");
  });
});

describe("scanRedFlags", () => {
  it("detects critical English breathing and unconsciousness keywords", () => {
    const res = scanRedFlags("He collapsed and is unconscious and not breathing at the bus stop");
    assert.equal(res.triageFloor, "critical");
    assert.ok(res.candidateTypes.includes("not_breathing"));
    assert.ok(res.candidateTypes.includes("unresponsive"));
    assert.equal(res.inferredBreathing, "no");
    assert.equal(res.inferredConscious, "no");
    assert.ok(res.matchedRules.length >= 2);
  });

  it("detects Hindi Devanagari and Hinglish red flags", () => {
    const hindi = scanRedFlags("मेरा भाई बेहोश है और सांस नहीं चल रही है");
    assert.equal(hindi.triageFloor, "critical");
    assert.ok(hindi.matchedRules.length >= 1);

    const hinglish = scanRedFlags("bohot khoon beh raha hai road accident ke baad");
    assert.equal(hinglish.triageFloor, "critical");
    assert.ok(hinglish.candidateTypes.includes("severe_bleeding"));
    assert.equal(hinglish.inferredBleeding, "yes");
  });

  it("detects Marathi Devanagari and transliterated red flags", () => {
    const marathi = scanRedFlags("साप चावला आहे आणि खूप रक्त येत आहे");
    assert.equal(marathi.triageFloor, "critical");
    assert.ok(marathi.candidateTypes.includes("snakebite"));
    assert.ok(marathi.candidateTypes.includes("severe_bleeding"));

    const marathiTranslit = scanRedFlags("saap chavla ahe shwas gheta yet nahi");
    assert.equal(marathiTranslit.triageFloor, "critical");
    assert.ok(marathiTranslit.candidateTypes.includes("snakebite"));
  });

  it("detects chest pain, stroke, choking, burns, drowning, seizure, poisoning, and fire", () => {
    assert.equal(scanRedFlags("severe chest pain radiating to left arm").triageFloor, "critical");
    assert.equal(scanRedFlags("face drooping slurred speech one arm weak").triageFloor, "critical");
    assert.equal(scanRedFlags("child is choking cannot breathe").triageFloor, "critical");
    assert.equal(scanRedFlags("kitchen gas fire and large burns on arm").triageFloor, "critical");
    assert.equal(scanRedFlags("pulled out of deep water drowning").triageFloor, "critical");
    assert.equal(
      scanRedFlags("having a seizure and shaking uncontrollably").triageFloor,
      "critical"
    );
    assert.equal(scanRedFlags("drank pesticide poison bottle").triageFloor, "critical");
  });

  it("detects urgent conditions such as snakebite, fracture, heatstroke, and floodwater", () => {
    const snake = scanRedFlags("bitten by a snake near the farm");
    assert.equal(snake.triageFloor, "urgent");
    assert.ok(snake.candidateTypes.includes("snakebite"));

    const fracture = scanRedFlags("leg looks deformed and broken bone after fall");
    assert.equal(fracture.triageFloor, "urgent");
    assert.ok(fracture.candidateTypes.includes("fracture"));

    const flood = scanRedFlags("trapped in rising floodwater on ground floor");
    assert.equal(flood.triageFloor, "urgent");
    assert.ok(flood.candidateTypes.includes("floodwater"));
  });

  it("marks minor cut without red flags as non_urgent", () => {
    const res = scanRedFlags("small paper cut on finger, awake and talking normally");
    assert.equal(res.triageFloor, "non_urgent");
    assert.ok(res.candidateTypes.includes("minor_injury"));
  });

  it("returns unknown floor when no symptoms or clues are identifiable", () => {
    const res = scanRedFlags("please help at sector 9 gate");
    assert.equal(res.triageFloor, "unknown");
    assert.ok(res.candidateTypes.includes("other"));
  });

  it("runs quickly in linear time on maximum length and adversarial near-match inputs", () => {
    const maxInput = "small bump ".repeat(250) + "chest pain";
    const start = performance.now();
    const res = scanRedFlags(maxInput.slice(0, INPUT_LIMITS.MAX_MESSAGE_CHARS));
    const elapsed = performance.now() - start;
    assert.equal(res.triageFloor, "critical");
    assert.ok(elapsed < 25, `Expected <25ms, got ${elapsed}ms`);

    const adversarial = "not breathi ".repeat(300) + "unconsciou ".repeat(80);
    const advStart = performance.now();
    const advRes = scanRedFlags(adversarial.slice(0, INPUT_LIMITS.MAX_MESSAGE_CHARS));
    const advElapsed = performance.now() - advStart;
    assert.equal(advRes.triageFloor, "unknown");
    assert.ok(advElapsed < 25, `Expected ReDoS-safe <25ms, got ${advElapsed}ms`);
  });
});
