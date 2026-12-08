/**
 * Shared JSDoc type definitions for Intake Bridge domain, application, and adapters.
 * Provides strict structural types checked by TypeScript without a build step.
 * @module domain/types
 */

/**
 * @typedef {"critical" | "urgent" | "non_urgent" | "unknown"} TriageLevel
 */

/**
 * @typedef {"yes" | "no" | "unknown"} TriState
 */

/**
 * @typedef {"en" | "hi" | "mr"} SupportedLanguage
 */

/**
 * @typedef {"ai" | "rules" | "offline"} ExecutionMode
 */

/**
 * @typedef {"unresponsive" | "not_breathing" | "severe_bleeding" | "choking" | "burns" | "snakebite" | "drowning" | "seizure" | "stroke" | "chest_pain" | "heatstroke" | "poisoning" | "road_accident" | "fire" | "electric_shock" | "fracture" | "floodwater" | "minor_injury" | "other"} IncidentType
 */

/**
 * @typedef {"visible_smoke_or_fire" | "visible_heavy_bleeding" | "vehicle_collision" | "deep_water" | "snake_present" | "person_on_ground" | "none_visible"} PhotoObservation
 */

/**
 * @typedef {Object} QuickModeAnswers
 * @property {TriState} [breathing]
 * @property {TriState} [awake]
 * @property {TriState} [heavyBleeding]
 * @property {string} [peopleHurt]
 * @property {string} [location]
 */

/**
 * @typedef {Object} ImageInput
 * @property {string} mimeType
 * @property {string} dataBase64
 * @property {string} [alt]
 */

/**
 * @typedef {Object} CheckRequestInput
 * @property {string} message
 * @property {string} [medicalNotes]
 * @property {QuickModeAnswers} [quickMode]
 * @property {ImageInput[]} [images]
 * @property {SupportedLanguage} [language]
 * @property {Record<string, string>} [confirmedOverrides]
 * @property {string[]} [confirmedPhotoObservations]
 */

/**
 * @typedef {Object} RuleMatch
 * @property {string} id
 * @property {IncidentType} incidentType
 * @property {TriageLevel} floor
 * @property {string} reason
 * @property {string[]} matchedTerms
 */

/**
 * @typedef {Object} RuleScanResult
 * @property {string} cleanMessage
 * @property {string} cleanNotes
 * @property {TriageLevel} triageFloor
 * @property {IncidentType[]} candidateTypes
 * @property {RuleMatch[]} matchedRules
 * @property {TriState} inferredBreathing
 * @property {TriState} inferredConscious
 * @property {TriState} inferredBleeding
 */

/**
 * @typedef {Object} GeminiExtraction
 * @property {IncidentType} incident_type
 * @property {string} location_text
 * @property {string} people_affected
 * @property {string} patient_age_group
 * @property {TriState} conscious
 * @property {TriState} breathing
 * @property {TriState} bleeding
 * @property {string[]} hazards
 * @property {string} onset_text
 * @property {string[]} symptoms
 * @property {string[]} medical_note_facts
 * @property {PhotoObservation[]} photo_observations
 * @property {TriageLevel} suggested_triage
 */

/**
 * @typedef {Object} GuidanceSource
 * @property {string} name
 * @property {string} url
 * @property {string} last_reviewed
 */

/**
 * @typedef {Object} GuidanceTranslation
 * @property {string[]} steps
 * @property {string[]} do_not
 * @property {"needs_native_review" | "reviewed"} translation_status
 */

/**
 * @typedef {Object} CprRhythmSpec
 * @property {number} bpm_min
 * @property {number} bpm_max
 * @property {number} target_bpm
 * @property {GuidanceSource} source
 * @property {boolean} needs_review
 */

/**
 * @typedef {Object} GuidanceEntry
 * @property {string} id
 * @property {string} title
 * @property {IncidentType[]} incident_types
 * @property {string[]} triggers
 * @property {string[]} steps
 * @property {string[]} do_not
 * @property {GuidanceSource} source
 * @property {CprRhythmSpec} [cpr_rhythm]
 * @property {boolean} needs_review
 * @property {{ hi: GuidanceTranslation, mr: GuidanceTranslation }} translations
 */

/**
 * @typedef {Object} IncidentForm
 * @property {IncidentType} incidentType
 * @property {string} locationText
 * @property {string} peopleAffected
 * @property {string} patientAgeGroup
 * @property {TriState} conscious
 * @property {TriState} breathing
 * @property {TriState} bleeding
 * @property {string[]} hazards
 * @property {string} onsetText
 * @property {string[]} symptoms
 * @property {string[]} medicalNoteFacts
 */

/**
 * @typedef {Object} PhotoConfirmationItem
 * @property {PhotoObservation} observation
 * @property {boolean} confirmed
 * @property {TriageLevel} impliedFloor
 * @property {string} promptText
 */

/**
 * @typedef {Object} VerificationResult
 * @property {TriageLevel} triageLevel
 * @property {string} triageReason
 * @property {IncidentForm} incidentForm
 * @property {string[]} notFoundInMessage
 * @property {string[]} contradictions
 * @property {string[]} followUpQuestions
 * @property {PhotoConfirmationItem[]} photoConfirmations
 * @property {boolean} usedFallback
 * @property {string[]} explainabilityReasons
 */

/**
 * @typedef {Object} ChecklistStep
 * @property {string} text
 * @property {string} guidanceId
 * @property {string} sourceName
 * @property {string} sourceUrl
 */

/**
 * @typedef {Object} ScriptLine
 * @property {string} text
 * @property {"from your message" | "from your notes" | "from quick check" | "system safety"} provenance
 */

/**
 * @typedef {Object} TimelineEvent
 * @property {string} offsetLabel
 * @property {string} summary
 * @property {TriageLevel} triageLevel
 */

/**
 * @typedef {Object} CheckReport
 * @property {string} requestId
 * @property {ExecutionMode} mode
 * @property {boolean} limitedCheck
 * @property {string} disclaimer
 * @property {boolean} showEmergencyCallBanner
 * @property {string} emergencyNumberLabel
 * @property {TriageLevel} triageLevel
 * @property {string} triageReason
 * @property {IncidentForm} incidentForm
 * @property {ScriptLine[]} dispatcherScript
 * @property {ChecklistStep[]} checklist
 * @property {ChecklistStep[]} doNotList
 * @property {ScriptLine[]} handoverBrief
 * @property {string[]} followUpQuestions
 * @property {string[]} contradictions
 * @property {string[]} notFoundInMessage
 * @property {PhotoConfirmationItem[]} photoConfirmations
 * @property {{ triageReasons: string[], guidanceSources: { id: string, title: string, sourceName: string, sourceUrl: string, needsReview: boolean }[] }} whyThisResult
 * @property {TimelineEvent[]} [timeline]
 */

/**
 * @typedef {Object} ProblemDetails
 * @property {string} type
 * @property {string} title
 * @property {number} status
 * @property {string} detail
 * @property {string} code
 * @property {string} requestId
 */

export const TYPES_VERSION = 1;
