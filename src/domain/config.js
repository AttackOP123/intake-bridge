/**
 * Central typed configuration constants, limits, thresholds, and allowed enums.
 * All validation bounds, reliability timeouts, and triage ranks come from this module.
 * @module domain/config
 */

/** @type {readonly import("./types.js").TriageLevel[]} */
export const TRIAGE_ORDER = Object.freeze(["non_urgent", "unknown", "urgent", "critical"]);

/** @type {Record<import("./types.js").TriageLevel, number>} */
export const TRIAGE_RANK = Object.freeze({
  non_urgent: 0,
  unknown: 1,
  urgent: 2,
  critical: 3,
});

/** @type {readonly import("./types.js").TriState[]} */
export const TRI_STATES = Object.freeze(["yes", "no", "unknown"]);

/** @type {readonly import("./types.js").SupportedLanguage[]} */
export const SUPPORTED_LANGUAGES = Object.freeze(["en", "hi", "mr"]);

/** @type {readonly import("./types.js").IncidentType[]} */
export const INCIDENT_TYPES = Object.freeze([
  "unresponsive",
  "not_breathing",
  "severe_bleeding",
  "choking",
  "burns",
  "snakebite",
  "drowning",
  "seizure",
  "stroke",
  "chest_pain",
  "heatstroke",
  "poisoning",
  "road_accident",
  "fire",
  "electric_shock",
  "fracture",
  "floodwater",
  "minor_injury",
  "other",
]);

/** @type {readonly import("./types.js").PhotoObservation[]} */
export const PHOTO_OBSERVATIONS = Object.freeze([
  "visible_smoke_or_fire",
  "visible_heavy_bleeding",
  "vehicle_collision",
  "deep_water",
  "snake_present",
  "person_on_ground",
  "none_visible",
]);

/** @type {Record<import("./types.js").PhotoObservation, import("./types.js").TriageLevel>} */
export const PHOTO_OBSERVATION_FLOORS = Object.freeze({
  visible_smoke_or_fire: "critical",
  visible_heavy_bleeding: "critical",
  vehicle_collision: "urgent",
  deep_water: "urgent",
  snake_present: "urgent",
  person_on_ground: "urgent",
  none_visible: "non_urgent",
});

export const INPUT_LIMITS = Object.freeze({
  MAX_MESSAGE_CHARS: 3000,
  MAX_MEDICAL_NOTES_CHARS: 4000,
  MAX_IMAGES: 2,
  MAX_IMAGE_BYTES: 500 * 1024,
  MAX_IMAGE_SIDE_PX: 1024,
  MAX_REQUEST_BODY_BYTES: 2 * 1024 * 1024,
  MAX_FOLLOW_UP_QUESTIONS: 3,
  MAX_SHARE_TEXT_CHARS: 1400,
  MAX_LOCATION_CHARS: 160,
  MAX_ONSET_CHARS: 120,
  MAX_SHORT_FIELD_CHARS: 40,
  MAX_REASSESS_NOTE_CHARS: 500,
  MAX_GUIDANCE_ENTRIES: 2,
  EVIDENCE_OVERLAP_MIN: 0.65,
  MIN_EVIDENCE_TOKEN_LEN: 3,
  ALLOWED_IMAGE_MIME_TYPES: Object.freeze(["image/jpeg", "image/png", "image/webp"]),
  ALLOWED_REQUEST_FIELDS: Object.freeze([
    "message",
    "medicalNotes",
    "quickMode",
    "images",
    "language",
    "confirmedOverrides",
    "confirmedPhotoObservations",
  ]),
  ALLOWED_OVERRIDE_FIELDS: Object.freeze([
    "incidentType",
    "locationText",
    "peopleAffected",
    "patientAgeGroup",
    "conscious",
    "breathing",
    "bleeding",
  ]),
  ALLOWED_QUICK_MODE_FIELDS: Object.freeze([
    "breathing",
    "awake",
    "heavyBleeding",
    "peopleHurt",
    "location",
  ]),
});

export const RELIABILITY_CONFIG = Object.freeze({
  REQUEST_DEADLINE_MS: 20_000,
  MIN_REMAINING_DEADLINE_MS: 1_000,
  MIN_FETCH_BUDGET_MS: 200,
  RETRY_BASE_DELAY_MS: 350,
  RETRY_MAX_JITTER_MS: 250,
  MIN_TIME_FOR_RETRY_MS: 4_000,
  CIRCUIT_FAILURE_THRESHOLD: 3,
  CIRCUIT_COOLDOWN_MS: 60_000,
  RATE_LIMIT_WINDOW_MS: 60_000,
  RATE_LIMIT_MAX_REQUESTS: 30,
  RATE_LIMIT_MAX_TRACKED_IPS: 2_000,
  CACHE_MAX_ENTRIES: 100,
  CACHE_TTL_MS: 5 * 60_000,
  DEFAULT_GEMINI_MODEL: "gemini-4-hydrogen",
  DEFAULT_PORT: 8080,
  DEFAULT_HOST: "0.0.0.0",
});

export const SAFETY_MESSAGES = Object.freeze({
  DISCLAIMER: "This tool does not contact emergency services and is not medical advice.",
  EMERGENCY_CALL_LABEL: "Call 112 (or your local emergency number)",
  LIMITED_CHECK_NOTICE:
    "Limited check (AI unavailable): verified safety rules and official first-aid guidance are active.",
  OFFLINE_NOTICE: "Offline check active: running local safety rules and cached first-aid guidance.",
});
