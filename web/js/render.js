/**
 * Safe DOM renderer for Intake Bridge results using textContent only.
 * Never uses innerHTML to prevent XSS from untrusted user or model text.
 * @module web/render
 */

/** @type {Record<import("../../src/domain/types.js").TriageLevel, { icon: string, label: string }>} */
const TRIAGE_LABELS = {
  critical: { icon: "⛔", label: "CRITICAL — Immediate life threat" },
  urgent: { icon: "⚠️", label: "URGENT — Needs immediate medical care" },
  unknown: { icon: "⚠️", label: "URGENT CHECK — Key safety details unknown" },
  non_urgent: { icon: "✓", label: "NON-URGENT — Monitor closely" },
};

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
    tag.className = "provenance-tag";
    tag.textContent = line.provenance;
    li.append(spanText, tag);
    listEl.append(li);
  }
}

/**
 * Render guidance steps or do-not items with source attribution.
 * @param {HTMLElement} listEl
 * @param {import("../../src/domain/types.js").ChecklistStep[]} items
 */
function renderGuidanceList(listEl, items) {
  clearNode(listEl);
  for (const item of items) {
    const li = document.createElement("li");
    li.textContent = `${item.text} (${item.sourceName})`;
    listEl.append(li);
  }
}

/**
 * Populate editable incident form controls from the verified report.
 * @param {import("../../src/domain/types.js").IncidentForm} form
 */
function populateEditableForm(form) {
  const typeEl = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("edit-incident-type")
  );
  const locEl = /** @type {HTMLInputElement | null} */ (document.getElementById("edit-location"));
  const peopleEl = /** @type {HTMLInputElement | null} */ (document.getElementById("edit-people"));
  const consciousEl = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("edit-conscious")
  );
  const breathingEl = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("edit-breathing")
  );
  const bleedingEl = /** @type {HTMLSelectElement | null} */ (
    document.getElementById("edit-bleeding")
  );
  if (typeEl) {
    typeEl.value = form.incidentType;
  }
  if (locEl) {
    locEl.value = form.locationText;
  }
  if (peopleEl) {
    peopleEl.value = form.peopleAffected;
  }
  if (consciousEl) {
    consciousEl.value = form.conscious;
  }
  if (breathingEl) {
    breathingEl.value = form.breathing;
  }
  if (bleedingEl) {
    bleedingEl.value = form.bleeding;
  }
}

/**
 * Render triage banner, emergency call visibility, and mode notice.
 * @param {import("../../src/domain/types.js").CheckReport} report
 */
function renderHeaderBanners(report) {
  const topCall = document.getElementById("top-call-112");
  if (topCall) {
    topCall.classList.toggle("hidden", !report.showEmergencyCallBanner);
  }
  const notice = document.getElementById("mode-notice");
  if (notice) {
    if (report.mode === "offline") {
      notice.textContent = "Offline check active: running local safety rules and cached guidance.";
      notice.classList.remove("hidden");
    } else if (report.limitedCheck) {
      notice.textContent =
        "Limited check (AI unavailable): verified safety rules and official guidance are active.";
      notice.classList.remove("hidden");
    } else {
      notice.classList.add("hidden");
    }
  }
  const banner = document.getElementById("triage-banner");
  if (banner) {
    clearNode(banner);
    banner.className = `triage-banner triage-${report.triageLevel}`;
    const meta = TRIAGE_LABELS[report.triageLevel];
    const title = document.createElement("strong");
    title.textContent = `${meta.icon} ${meta.label}`;
    const reason = document.createElement("p");
    reason.textContent = report.triageReason;
    banner.append(title, reason);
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
      const heading = document.createElement("strong");
      heading.textContent = "Please double-check conflicting details:";
      const ul = document.createElement("ul");
      for (const msg of report.contradictions) {
        const li = document.createElement("li");
        li.textContent = msg;
        ul.append(li);
      }
      contradictionsBox.append(heading, ul);
      contradictionsBox.classList.remove("hidden");
    } else {
      contradictionsBox.classList.add("hidden");
    }
  }

  const followList = document.getElementById("followup-list");
  if (followList) {
    clearNode(followList);
    const items =
      report.followUpQuestions.length > 0
        ? report.followUpQuestions
        : ["No immediate follow-up questions."];
    for (const q of items) {
      const li = document.createElement("li");
      li.textContent = q;
      followList.append(li);
    }
  }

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
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-secondary btn-sm";
    btn.textContent = item.confirmed ? "Confirmed ✓" : "Confirm yes";
    btn.setAttribute("aria-pressed", item.confirmed ? "true" : "false");
    btn.addEventListener("click", () => onTogglePhoto?.(item.observation, !item.confirmed));
    row.append(span, btn);
    photoList.append(row);
  }
  photoBox.classList.remove("hidden");
}

/**
 * Render the deterministic "Why this result" panel.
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
    const reviewLabel = src.needsReview ? " [clinical review pending]" : "";
    li.textContent = `${src.title} — ${src.sourceName} (${src.sourceUrl})${reviewLabel}`;
    sourceList.append(li);
  }
  whyPanel.append(reasonTitle, reasonList, sourceTitle, sourceList);
}

/**
 * Render the entire CheckReport safely into the DOM and focus results heading.
 * @param {import("../../src/domain/types.js").CheckReport} report
 * @param {{ onTogglePhoto?: (observation: string, confirmed: boolean) => void }} [opts]
 */
export function renderReport(report, opts = {}) {
  renderHeaderBanners(report);
  renderAlertsAndQuestions(report);
  renderPhotoConfirmations(report.photoConfirmations, opts.onTogglePhoto);
  renderWhyPanel(report.whyThisResult);

  const scriptEl = document.getElementById("dispatcher-script-list");
  const checklistEl = document.getElementById("checklist-items");
  const donotEl = document.getElementById("donot-items");
  const handoverEl = document.getElementById("handover-list");
  if (scriptEl) {
    renderProvenanceLines(scriptEl, report.dispatcherScript);
  }
  if (checklistEl) {
    renderGuidanceList(checklistEl, report.checklist);
  }
  if (donotEl) {
    renderGuidanceList(donotEl, report.doNotList);
  }
  if (handoverEl) {
    renderProvenanceLines(handoverEl, report.handoverBrief);
  }

  populateEditableForm(report.incidentForm);
  const results = document.getElementById("results-section");
  results?.classList.remove("hidden");
  document.getElementById("results-heading")?.focus();
}
