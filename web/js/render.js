/**
 * Safe DOM renderer for Intake Bridge results using textContent only.
 * Never uses innerHTML or inline style attributes; pairs icons, text, and color.
 * @module web/render
 */

import { clearNode, makeSpriteIcon } from "./dom-utils.js";
import {
  renderAlertsAndQuestions,
  renderPhotoConfirmations,
  renderWhyPanel,
} from "./render-sections.js";

/** @type {Record<import("../../src/domain/types.js").TriageLevel, { icon: string, label: string }>} */
const TRIAGE_LABELS = {
  critical: { icon: "icon-alert", label: "CRITICAL — Immediate life threat" },
  urgent: { icon: "icon-alert", label: "URGENT — Needs immediate medical care" },
  unknown: { icon: "icon-help", label: "URGENT CHECK — Key safety details unknown" },
  non_urgent: { icon: "icon-check", label: "NON-URGENT — Monitor closely" },
};

/** @type {readonly { id: import("../../src/domain/types.js").TriageLevel, label: string }[]} */
const METER_SEGMENTS = [
  { id: "unknown", label: "Unknown" },
  { id: "non_urgent", label: "Non-urgent" },
  { id: "urgent", label: "Urgent" },
  { id: "critical", label: "Critical" },
];

/** @type {Record<import("../../src/domain/types.js").ScriptLine["provenance"], string>} */
const PROVENANCE_TONES = {
  "from your message": "tag-verified",
  "from your notes": "tag-info",
  "from quick check": "tag-urgent",
  "system safety": "tag-urgent",
};

export { clearNode };

/**
 * Render provenance-tagged lines (script or handover) safely via textContent.
 * @param {HTMLElement} listEl
 * @param {import("../../src/domain/types.js").ScriptLine[]} lines
 */
function renderProvenanceLines(listEl, lines) {
  clearNode(listEl);
  for (const line of lines) {
    const li = document.createElement("li");
    const spanText = document.createElement("span");
    spanText.textContent = line.text;
    const tag = document.createElement("span");
    tag.className = `badge-tag ${PROVENANCE_TONES[line.provenance] ?? "tag-urgent"}`;
    tag.textContent = line.provenance;
    li.append(spanText, tag);
    listEl.append(li);
  }
}

/**
 * Render Do-NOT items with explicit caution badge.
 * @param {HTMLElement} listEl
 * @param {import("../../src/domain/types.js").ChecklistStep[]} items
 */
function renderDoNotList(listEl, items) {
  clearNode(listEl);
  for (const item of items) {
    const li = document.createElement("li");
    const text = document.createElement("span");
    text.textContent = item.text;
    const tag = document.createElement("span");
    tag.className = "badge-tag tag-urgent";
    tag.textContent = item.sourceName;
    li.append(text, tag);
    listEl.append(li);
  }
}

/**
 * Populate editable incident form controls from the verified report.
 * @param {import("../../src/domain/types.js").IncidentForm} form
 */
function populateEditableForm(form) {
  const fields = {
    "edit-incident-type": form.incidentType,
    "edit-location": form.locationText,
    "edit-people": form.peopleAffected,
    "edit-conscious": form.conscious,
    "edit-breathing": form.breathing,
    "edit-bleeding": form.bleeding,
  };
  for (const [id, val] of Object.entries(fields)) {
    const el = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (
      document.getElementById(id)
    );
    if (el) {
      el.value = val;
    }
  }
}

/**
 * Render mode status notice banner.
 * @param {import("../../src/domain/types.js").CheckReport} report
 */
function renderModeNotice(report) {
  const notice = document.getElementById("mode-notice");
  if (!notice) {
    return;
  }
  clearNode(notice);
  if (report.mode === "offline") {
    notice.className = "notice";
    notice.append(
      makeSpriteIcon("icon-alert"),
      document.createTextNode(
        "Offline check active: running local safety rules and cached guidance."
      )
    );
  } else if (report.limitedCheck) {
    notice.className = "notice";
    notice.append(
      makeSpriteIcon("icon-alert"),
      document.createTextNode(
        "Limited check (AI unavailable): verified safety rules and official guidance are active."
      )
    );
  } else {
    notice.className = "notice notice-ai";
    notice.append(
      makeSpriteIcon("icon-spark"),
      document.createTextNode(
        "AI extraction active: all details verified by deterministic safety rules."
      )
    );
  }
}

/**
 * Render Call-now visibility, mode notice, triage banner, and 4-segment meter.
 * @param {import("../../src/domain/types.js").CheckReport} report
 */
function renderHeaderBanners(report) {
  const topCall = document.getElementById("top-call-112");
  const stickyCall = document.getElementById("sticky-call-112");
  if (topCall) {
    topCall.classList.toggle("hidden", !report.showEmergencyCallBanner);
    topCall.classList.toggle("pulse-critical", report.triageLevel === "critical");
  }
  stickyCall?.classList.toggle("hidden", !report.showEmergencyCallBanner);
  renderModeNotice(report);

  const banner = document.getElementById("triage-banner");
  if (banner) {
    clearNode(banner);
    banner.className = `triage-banner triage-${report.triageLevel}`;
    const meta = TRIAGE_LABELS[report.triageLevel];
    const title = document.createElement("div");
    title.className = "triage-badge";
    title.append(makeSpriteIcon(meta.icon), document.createTextNode(meta.label));
    const reason = document.createElement("p");
    reason.textContent = report.triageReason;
    banner.append(title, reason);
  }

  const meter = document.getElementById("triage-meter");
  if (meter) {
    clearNode(meter);
    for (const seg of METER_SEGMENTS) {
      const div = document.createElement("div");
      const active = seg.id === report.triageLevel;
      div.className = `meter-seg meter-seg-${seg.id}${active ? " meter-seg-active" : ""}`;
      div.textContent = active ? `● ${seg.label}` : seg.label;
      if (active) {
        div.setAttribute("aria-current", "step");
      }
      meter.append(div);
    }
  }
}

/**
 * Render the entire CheckReport safely into the DOM and optionally preserve focus.
 * @param {import("../../src/domain/types.js").CheckReport} report
 * @param {{
 *   onTogglePhoto?: (observation: string, confirmed: boolean) => void,
 *   setChecklistItems?: (items: import("../../src/domain/types.js").ChecklistStep[]) => void,
 *   preserveFocus?: boolean
 * }} [opts]
 */
export function renderReport(report, opts = {}) {
  renderHeaderBanners(report);
  renderAlertsAndQuestions(report);
  renderPhotoConfirmations(report.photoConfirmations, opts.onTogglePhoto);
  renderWhyPanel(report.whyThisResult);

  const scriptEl = document.getElementById("dispatcher-script-list");
  const donotEl = document.getElementById("donot-items");
  const handoverEl = document.getElementById("handover-list");
  if (scriptEl) {
    renderProvenanceLines(scriptEl, report.dispatcherScript);
  }
  opts.setChecklistItems?.(report.checklist);
  if (donotEl) {
    renderDoNotList(donotEl, report.doNotList);
  }
  if (handoverEl) {
    renderProvenanceLines(handoverEl, report.handoverBrief);
  }

  populateEditableForm(report.incidentForm);
  document.getElementById("results-section")?.classList.remove("hidden");
  if (!opts.preserveFocus) {
    document.getElementById("results-heading")?.focus();
  }
}
