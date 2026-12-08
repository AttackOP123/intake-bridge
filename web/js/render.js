/**
 * Safe DOM renderer for Intake Bridge results using textContent only.
 * Never uses innerHTML or inline style attributes; pairs icons, text, and color.
 * @module web/render
 */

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

/**
 * Create an inline SVG sprite reference icon.
 * @param {string} symbolId
 * @returns {SVGSVGElement}
 */
function makeIcon(symbolId) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = /** @type {SVGSVGElement} */ (document.createElementNS(ns, "svg"));
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", `#${symbolId}`);
  svg.append(use);
  return svg;
}

/**
 * Remove all child nodes safely from an element.
 * @param {HTMLElement} el
 */
export function clearNode(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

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
    const tone =
      line.provenance === "from your message"
        ? "tag-verified"
        : line.provenance === "from your notes"
          ? "tag-info"
          : "tag-urgent";
    tag.className = `badge-tag ${tone}`;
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
      makeIcon("icon-alert"),
      document.createTextNode(
        "Offline check active: running local safety rules and cached guidance."
      )
    );
  } else if (report.limitedCheck) {
    notice.className = "notice";
    notice.append(
      makeIcon("icon-alert"),
      document.createTextNode(
        "Limited check (AI unavailable): verified safety rules and official guidance are active."
      )
    );
  } else {
    notice.className = "notice notice-ai";
    notice.append(
      makeIcon("icon-spark"),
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
    title.append(makeIcon(meta.icon), document.createTextNode(meta.label));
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
 * Render missing-information follow-up questions or a calm verified empty state.
 * @param {HTMLElement | null} followList
 * @param {string[]} questions
 */
function renderFollowUpQuestions(followList, questions) {
  if (!followList) {
    return;
  }
  clearNode(followList);
  if (questions.length === 0) {
    const li = document.createElement("li");
    li.className = "empty-state";
    li.append(
      makeIcon("icon-check"),
      document.createTextNode(
        "No immediate missing details — confirm summary or add context above if needed."
      )
    );
    followList.append(li);
    return;
  }
  for (const q of questions) {
    const li = document.createElement("li");
    li.textContent = q;
    followList.append(li);
  }
}

/**
 * Render contradiction alerts, follow-up questions, and ungrounded items.
 * @param {import("../../src/domain/types.js").CheckReport} report
 */
function renderAlertsAndQuestions(report) {
  const contradictionsBox = document.getElementById("contradictions-box");
  if (contradictionsBox) {
    clearNode(contradictionsBox);
    if (report.contradictions.length > 0) {
      const heading = document.createElement("span");
      heading.className = "key-fact";
      heading.textContent = "Please double-check conflicting details:";
      const ul = document.createElement("ul");
      for (const msg of report.contradictions) {
        const li = document.createElement("li");
        li.textContent = msg;
        ul.append(li);
      }
      contradictionsBox.append(makeIcon("icon-alert"), heading, ul);
      contradictionsBox.classList.remove("hidden");
    } else {
      contradictionsBox.classList.add("hidden");
    }
  }

  renderFollowUpQuestions(document.getElementById("followup-list"), report.followUpQuestions);

  const notFoundBox = document.getElementById("not-found-box");
  const notFoundList = document.getElementById("not-found-list");
  if (notFoundBox && notFoundList) {
    clearNode(notFoundList);
    if (report.notFoundInMessage.length > 0) {
      for (const item of report.notFoundInMessage) {
        const li = document.createElement("li");
        li.textContent = item;
        notFoundList.append(li);
      }
      notFoundBox.classList.remove("hidden");
    } else {
      notFoundBox.classList.add("hidden");
    }
  }
}

/**
 * Render photo observation confirmation prompts with toggle buttons.
 * @param {import("../../src/domain/types.js").PhotoConfirmationItem[]} items
 * @param {(observation: string, confirmed: boolean) => void} [onTogglePhoto]
 */
function renderPhotoConfirmations(items, onTogglePhoto) {
  const photoBox = document.getElementById("photo-confirm-box");
  const photoList = document.getElementById("photo-confirm-list");
  if (!photoBox || !photoList) {
    return;
  }
  clearNode(photoList);
  if (items.length === 0) {
    photoBox.classList.add("hidden");
    return;
  }
  for (const item of items) {
    const row = document.createElement("div");
    row.className = "photo-confirm-row";
    const span = document.createElement("span");
    span.textContent = item.promptText;
    const badge = document.createElement("span");
    badge.className = "badge-tag tag-ai";
    badge.textContent = "AI-derived";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-secondary btn-sm";
    btn.textContent = item.confirmed ? "Confirmed ✓" : "Confirm yes";
    btn.setAttribute("aria-pressed", item.confirmed ? "true" : "false");
    btn.addEventListener("click", () => onTogglePhoto?.(item.observation, !item.confirmed));
    row.append(span, badge, btn);
    photoList.append(row);
  }
  photoBox.classList.remove("hidden");
}

/**
 * Render the deterministic "Why this result" panel with info links.
 * @param {import("../../src/domain/types.js").CheckReport["whyThisResult"]} why
 */
function renderWhyPanel(why) {
  const whyPanel = document.getElementById("why-panel");
  if (!whyPanel) {
    return;
  }
  clearNode(whyPanel);
  const reasonTitle = document.createElement("h4");
  reasonTitle.textContent = "Triage rules and signals applied";
  const reasonList = document.createElement("ul");
  reasonList.className = "plain-list";
  const reasons =
    why.triageReasons.length > 0 ? why.triageReasons : ["Default safety caution applied."];
  for (const reason of reasons) {
    const li = document.createElement("li");
    li.textContent = reason;
    reasonList.append(li);
  }
  const sourceTitle = document.createElement("h4");
  sourceTitle.textContent = "Official guidance sources";
  const sourceList = document.createElement("ul");
  sourceList.className = "plain-list";
  for (const src of why.guidanceSources) {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.className = "source-link";
    link.href = src.sourceUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `${src.title} — ${src.sourceName}`;
    li.append(link);
    if (src.needsReview) {
      const badge = document.createElement("span");
      badge.className = "badge-tag tag-info";
      badge.textContent = "clinical review pending";
      li.append(badge);
    }
    sourceList.append(li);
  }
  whyPanel.append(reasonTitle, reasonList, sourceTitle, sourceList);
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
  const results = document.getElementById("results-section");
  results?.classList.remove("hidden");
  if (!opts.preserveFocus) {
    document.getElementById("results-heading")?.focus();
  }
}
