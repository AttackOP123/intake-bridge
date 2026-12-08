import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateCheckRequest } from "../../src/app/check-request.js";
import { ERROR_CODES } from "../../src/domain/errors.js";
import { INPUT_LIMITS } from "../../src/domain/config.js";

describe("validateCheckRequest", () => {
  it("validates valid full request including quickMode, overrides, and photo confirmations", () => {
    const out = validateCheckRequest({
      message: "Person fell down stairs",
      medicalNotes: "Diabetic",
      language: "en",
      quickMode: {
        breathing: "yes",
        awake: "no",
        heavyBleeding: "unknown",
        peopleHurt: "1",
        location: "Block B",
      },
      confirmedOverrides: {
        incidentType: "fracture",
        conscious: "yes",
        locationText: "Block B Stairwell",
      },
      confirmedPhotoObservations: ["person_on_ground", "ignored_bad_enum"],
    });

    assert.equal(out.message, "Person fell down stairs");
    assert.equal(out.quickMode?.awake, "no");
    assert.equal(out.confirmedOverrides?.incidentType, "fracture");
    assert.deepEqual(out.confirmedPhotoObservations, ["person_on_ground"]);
  });

  it("rejects empty payload without message or quickMode", () => {
    assert.throws(
      () => validateCheckRequest({ message: "   " }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
  });

  it("rejects oversize message or medicalNotes and invalid types", () => {
    assert.throws(
      () => validateCheckRequest({ message: "a".repeat(INPUT_LIMITS.MAX_MESSAGE_CHARS + 1) }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
    assert.throws(
      () =>
        validateCheckRequest({
          message: "ok",
          medicalNotes: "b".repeat(INPUT_LIMITS.MAX_MEDICAL_NOTES_CHARS + 1),
        }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
    assert.throws(
      () => validateCheckRequest({ message: "ok", medicalNotes: /** @type {any} */ (123) }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
    assert.throws(
      () => validateCheckRequest({ message: "ok", language: /** @type {any} */ ("fr") }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
  });

  it("rejects invalid quickMode, confirmedOverrides, and >2 images", () => {
    assert.throws(
      () =>
        validateCheckRequest({
          message: "ok",
          quickMode: { breathing: /** @type {any} */ ("maybe") },
        }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
    assert.throws(
      () =>
        validateCheckRequest({
          message: "ok",
          confirmedOverrides: { incidentType: "bad_type" },
        }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
    assert.throws(
      () =>
        validateCheckRequest(
          JSON.parse('{"message":"ok","confirmedOverrides":{"__proto__":{"polluted":"yes"}}}')
        ),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
    assert.throws(
      () =>
        validateCheckRequest({
          message: "ok",
          confirmedOverrides: { constructor: "x", unexpectedKey: "y" },
        }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
    assert.throws(
      () =>
        validateCheckRequest({
          message: "ok",
          quickMode: /** @type {any} */ ({ extra: "bad" }),
        }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.VALIDATION_ERROR
    );
    assert.throws(
      () =>
        validateCheckRequest({
          message: "ok",
          images: [
            { mimeType: "image/jpeg", dataBase64: "AAAA" },
            { mimeType: "image/jpeg", dataBase64: "AAAA" },
            { mimeType: "image/jpeg", dataBase64: "AAAA" },
          ],
        }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.INVALID_IMAGE
    );
  });
});
