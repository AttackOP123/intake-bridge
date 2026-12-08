/**
 * Strict request payload parser and validator for /api/v1/check.
 * Rejects unknown fields, oversize inputs, empty messages, and invalid images.
 * @module app/check-request
 */

import {
  INCIDENT_TYPES,
  INPUT_LIMITS,
  PHOTO_OBSERVATIONS,
  SUPPORTED_LANGUAGES,
  TRI_STATES,
} from "../domain/config.js";
import { AppError, ERROR_CODES } from "../domain/errors.js";
import { sanitizeText } from "../domain/rules.js";
import { validateImagePayload } from "../infra/image-magic.js";

const ALLOWED_FIELDS = new Set(INPUT_LIMITS.ALLOWED_REQUEST_FIELDS);
const ALLOWED_OVERRIDE_FIELDS = new Set(INPUT_LIMITS.ALLOWED_OVERRIDE_FIELDS);
const ALLOWED_QUICK_MODE_FIELDS = new Set(INPUT_LIMITS.ALLOWED_QUICK_MODE_FIELDS);
const LANGUAGE_SET = new Set(SUPPORTED_LANGUAGES);
const TRI_STATE_SET = new Set(TRI_STATES);
const INCIDENT_SET = new Set(INCIDENT_TYPES);
const PHOTO_OBS_SET = new Set(PHOTO_OBSERVATIONS);

/**
 * Assert an untrusted object contains only allowlisted own keys.
 * Blocks __proto__, constructor, prototype, and unrecognised properties.
 * @param {Record<string, unknown>} obj
 * @param {Set<string>} allowed
 * @param {string} fieldName
 */
function assertAllowedKeys(obj, allowed, fieldName) {
  const unknown = Object.keys(obj).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      400,
      `Invalid ${fieldName} fields: ${unknown.join(", ")}.`
    );
  }
}

/**
 * Validate quickMode tri-state fields when provided.
 * @param {unknown} raw
 * @returns {import("../domain/types.js").QuickModeAnswers | undefined}
 */
function parseQuickMode(raw) {
  if (raw === undefined) {
    return undefined;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, "quickMode must be an object.");
  }
  const obj = /** @type {Record<string, unknown>} */ (raw);
  assertAllowedKeys(obj, ALLOWED_QUICK_MODE_FIELDS, "quickMode");
  /** @type {import("../domain/types.js").QuickModeAnswers} */
  const out = {};
  for (const key of /** @type {const} */ (["breathing", "awake", "heavyBleeding"])) {
    const val = obj[key];
    if (val === undefined) {
      continue;
    }
    if (!TRI_STATE_SET.has(/** @type {any} */ (val))) {
      throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, `Invalid quickMode.${key} value.`);
    }
    out[key] = /** @type {import("../domain/types.js").TriState} */ (val);
  }
  if (typeof obj.peopleHurt === "string") {
    out.peopleHurt = sanitizeText(obj.peopleHurt, 40);
  }
  if (typeof obj.location === "string") {
    out.location = sanitizeText(obj.location, 160);
  }
  return out;
}

/**
 * Validate one user-confirmed override field entry.
 * @param {string} key
 * @param {unknown} val
 * @returns {string}
 */
function validateOverrideEntry(key, val) {
  if (typeof val !== "string") {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, `Invalid override for ${key}.`);
  }
  if (key === "incidentType" && !INCIDENT_SET.has(/** @type {any} */ (val))) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, "Invalid override incidentType.");
  }
  const triKeys = key === "conscious" || key === "breathing" || key === "bleeding";
  if (triKeys && !TRI_STATE_SET.has(/** @type {any} */ (val))) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, `Invalid override ${key}.`);
  }
  return sanitizeText(val, INPUT_LIMITS.MAX_LOCATION_CHARS);
}

/**
 * Validate optional user override fields for Re-check requests.
 * @param {unknown} raw
 * @returns {Record<string, string> | undefined}
 */
function parseConfirmedOverrides(raw) {
  if (raw === undefined) {
    return undefined;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, "confirmedOverrides must be an object.");
  }
  const obj = /** @type {Record<string, unknown>} */ (raw);
  assertAllowedKeys(obj, ALLOWED_OVERRIDE_FIELDS, "confirmedOverrides");
  /** @type {Record<string, string>} */
  const out = {};
  for (const key of Object.keys(obj)) {
    out[key] = validateOverrideEntry(key, obj[key]);
  }
  return out;
}

/**
 * Validate raw message and medicalNotes strings.
 * @param {Record<string, unknown>} obj
 * @returns {{ message: string, medicalNotes: string }}
 */
function parseTextFields(obj) {
  const rawMessage = typeof obj.message === "string" ? obj.message : "";
  if (rawMessage.length > INPUT_LIMITS.MAX_MESSAGE_CHARS) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      400,
      `message exceeds ${INPUT_LIMITS.MAX_MESSAGE_CHARS} characters.`
    );
  }
  const rawNotes = obj.medicalNotes === undefined ? "" : obj.medicalNotes;
  if (typeof rawNotes !== "string") {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, "medicalNotes must be a string.");
  }
  if (rawNotes.length > INPUT_LIMITS.MAX_MEDICAL_NOTES_CHARS) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      400,
      `medicalNotes exceeds ${INPUT_LIMITS.MAX_MEDICAL_NOTES_CHARS} characters.`
    );
  }
  return {
    message: sanitizeText(rawMessage, INPUT_LIMITS.MAX_MESSAGE_CHARS),
    medicalNotes: sanitizeText(rawNotes, INPUT_LIMITS.MAX_MEDICAL_NOTES_CHARS),
  };
}

/**
 * Validate uploaded images array and optional confirmed photo observations.
 * @param {Record<string, unknown>} obj
 * @returns {{ images: { mimeType: string, dataBase64: string, byteLength: number }[], confirmedPhotoObservations: string[] | undefined }}
 */
function parseMediaFields(obj) {
  const rawImages = obj.images === undefined ? [] : obj.images;
  if (!Array.isArray(rawImages) || rawImages.length > INPUT_LIMITS.MAX_IMAGES) {
    throw new AppError(
      ERROR_CODES.INVALID_IMAGE,
      400,
      `At most ${INPUT_LIMITS.MAX_IMAGES} images are allowed.`
    );
  }
  const images = rawImages.map((img) => validateImagePayload(img));
  let confirmedPhotoObservations;
  if (obj.confirmedPhotoObservations !== undefined) {
    if (!Array.isArray(obj.confirmedPhotoObservations)) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        400,
        "confirmedPhotoObservations must be an array."
      );
    }
    confirmedPhotoObservations = obj.confirmedPhotoObservations.filter(
      (item) => typeof item === "string" && PHOTO_OBS_SET.has(/** @type {any} */ (item))
    );
  }
  return { images, confirmedPhotoObservations };
}

/**
 * Validate and normalize an incoming /api/v1/check JSON body.
 * @param {unknown} body
 * @returns {{
 *   message: string,
 *   medicalNotes: string,
 *   quickMode: import("../domain/types.js").QuickModeAnswers | undefined,
 *   images: { mimeType: string, dataBase64: string, byteLength: number }[],
 *   language: import("../domain/types.js").SupportedLanguage,
 *   confirmedOverrides: Record<string, string> | undefined,
 *   confirmedPhotoObservations: string[] | undefined
 * }}
 */
export function validateCheckRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, "Request body must be a JSON object.");
  }
  const obj = /** @type {Record<string, unknown>} */ (body);
  const unknownKeys = Object.keys(obj).filter((k) => !ALLOWED_FIELDS.has(k));
  if (unknownKeys.length > 0) {
    throw new AppError(
      ERROR_CODES.UNKNOWN_FIELDS,
      400,
      `Unknown request fields: ${unknownKeys.join(", ")}.`
    );
  }
  const { message, medicalNotes } = parseTextFields(obj);
  const quickMode = parseQuickMode(obj.quickMode);
  if (!message && !quickMode) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      400,
      "Please enter what is happening or answer the quick safety questions."
    );
  }
  const rawLang = obj.language ?? "en";
  if (!LANGUAGE_SET.has(/** @type {any} */ (rawLang))) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 400, "Unsupported language.");
  }
  const { images, confirmedPhotoObservations } = parseMediaFields(obj);
  return {
    message,
    medicalNotes,
    quickMode,
    images,
    language: /** @type {import("../domain/types.js").SupportedLanguage} */ (rawLang),
    confirmedOverrides: parseConfirmedOverrides(obj.confirmedOverrides),
    confirmedPhotoObservations,
  };
}
