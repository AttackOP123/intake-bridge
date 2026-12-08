/**
 * Deterministic report builder for dispatcher scripts, handover briefs, and check output.
 * Produces structured outputs exclusively from verified fields and curated guidance data.
 * @module domain/report
 */

import { SAFETY_MESSAGES } from "./config.js";
import { selectGuidance } from "./guidance.js";

/**
 * Format an incident type slug into plain English words.
 * @param {import("./types.js").IncidentType} type
 * @returns {string}
 */
function formatIncidentLabel(type) {
  return type.replaceAll("_", " ");
}

/**
 * Build provenance-tagged dispatcher script lines from verified form fields.
 * @param {import("./types.js").IncidentForm} form
 * @param {import("./types.js").TriageLevel} triageLevel
 * @returns {import("./types.js").ScriptLine[]}
 */
export function buildDispatcherScript(form, triageLevel) {
  /** @type {import("./types.js").ScriptLine[]} */
  const lines = [
    {
      text: `I am reporting a ${triageLevel.replace("_", " ")} emergency: ${formatIncidentLabel(form.incidentType)}.`,
      provenance: "system safety",
    },
  ];
  if (form.locationText) {
    lines.push({
      text: `Location: ${form.locationText}.`,
      provenance: "from your message",
    });
  } else {
    lines.push({
      text: "Location: [tell dispatcher your exact street or landmark].",
      provenance: "system safety",
    });
  }
  lines.push({
    text: `People affected: ${form.peopleAffected}. Patient awake: ${form.conscious}. Breathing: ${form.breathing}. Heavy bleeding: ${form.bleeding}.`,
    provenance: "from your message",
  });
  if (form.symptoms.length > 0) {
    lines.push({
      text: `Observed symptoms: ${form.symptoms.join(", ")}.`,
      provenance: "from your message",
    });
  }
  if (form.hazards.length > 0) {
    lines.push({
      text: `Scene hazards: ${form.hazards.join(", ")}.`,
      provenance: "from your message",
    });
  }
  if (form.medicalNoteFacts.length > 0) {
    const joinedNotes = form.medicalNoteFacts.join("; ").replace(/\.+$/, "");
    lines.push({
      text: `Medical notes (as written): ${joinedNotes}.`,
      provenance: "from your notes",
    });
  }
  return lines;
}

/**
 * Build provenance-tagged one-page paramedic handover lines.
 * @param {import("./types.js").IncidentForm} form
 * @param {import("./types.js").TriageLevel} triageLevel
 * @param {import("./types.js").TimelineEvent[] | undefined} timeline
 * @returns {import("./types.js").ScriptLine[]}
 */
export function buildHandoverBrief(form, triageLevel, timeline) {
  /** @type {import("./types.js").ScriptLine[]} */
  const brief = [
    {
      text: `Triage: ${triageLevel.toUpperCase()} | Incident: ${formatIncidentLabel(form.incidentType)}`,
      provenance: "system safety",
    },
    {
      text: `Location: ${form.locationText || "Not specified"} | People affected: ${form.peopleAffected} | Age group: ${form.patientAgeGroup}`,
      provenance: "from your message",
    },
    {
      text: `Airway/Breathing: ${form.breathing} | Consciousness: ${form.conscious} | Bleeding: ${form.bleeding}`,
      provenance: "from your message",
    },
  ];
  if (form.onsetText) {
    brief.push({ text: `Onset: ${form.onsetText}`, provenance: "from your message" });
  }
  if (form.symptoms.length > 0) {
    brief.push({
      text: `Reported signs: ${form.symptoms.join(", ")}`,
      provenance: "from your message",
    });
  }
  if (form.hazards.length > 0) {
    brief.push({
      text: `Scene hazards: ${form.hazards.join(", ")}`,
      provenance: "from your message",
    });
  }
  for (const fact of form.medicalNoteFacts) {
    brief.push({ text: `Medical history: ${fact}`, provenance: "from your notes" });
  }
  if (timeline && timeline.length > 0) {
    for (const event of timeline) {
      brief.push({
        text: `Timeline [${event.offsetLabel}]: ${event.summary} (${event.triageLevel})`,
        provenance: "system safety",
      });
    }
  }
  return brief;
}

/**
 * Assemble the complete verified CheckReport returned by API and offline mode.
 * @param {Object} params
 * @param {string} params.requestId
 * @param {import("./types.js").ExecutionMode} params.mode
 * @param {import("./types.js").RuleScanResult} params.ruleScan
 * @param {import("./types.js").VerificationResult} params.verification
 * @param {Map<import("./types.js").IncidentType, import("./types.js").GuidanceEntry[]>} params.guidanceIndex
 * @param {import("./types.js").SupportedLanguage} params.language
 * @param {import("./types.js").TimelineEvent[]} [params.timeline]
 * @returns {import("./types.js").CheckReport}
 */
export function buildCheckReport({
  requestId,
  mode,
  ruleScan,
  verification,
  guidanceIndex,
  language,
  timeline,
}) {
  const guidance = selectGuidance({
    guidanceIndex,
    primaryType: verification.incidentForm.incidentType,
    candidateTypes: ruleScan.candidateTypes,
    triageLevel: verification.triageLevel,
    language,
  });

  return {
    requestId,
    mode,
    limitedCheck: mode !== "ai",
    disclaimer: SAFETY_MESSAGES.DISCLAIMER,
    showEmergencyCallBanner: verification.triageLevel !== "non_urgent",
    emergencyNumberLabel: SAFETY_MESSAGES.EMERGENCY_CALL_LABEL,
    triageLevel: verification.triageLevel,
    triageReason: verification.triageReason,
    incidentForm: verification.incidentForm,
    dispatcherScript: buildDispatcherScript(verification.incidentForm, verification.triageLevel),
    checklist: guidance.checklist,
    doNotList: guidance.doNotList,
    handoverBrief: buildHandoverBrief(
      verification.incidentForm,
      verification.triageLevel,
      timeline
    ),
    followUpQuestions: verification.followUpQuestions,
    contradictions: verification.contradictions,
    notFoundInMessage: verification.notFoundInMessage,
    photoConfirmations: verification.photoConfirmations,
    whyThisResult: {
      triageReasons: verification.explainabilityReasons,
      guidanceSources: guidance.sources,
    },
    ...(timeline ? { timeline } : {}),
  };
}
