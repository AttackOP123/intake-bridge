/**
 * Secondary safe DOM section renderers for photo confirmations, alerts,
 * follow-up questions, ungrounded facts, and the "Why this result" panel.
 * @module web/render-sections
 */

import { clearNode, makeSpriteIcon } from "./dom-utils.js";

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
      makeSpriteIcon("icon-check"),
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
export function renderAlertsAndQuestions(report) {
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
      contradictionsBox.append(makeSpriteIcon("icon-alert"), heading, ul);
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
    for (const item of report.notFoundInMessage) {
      const li = document.createElement("li");
      li.textContent = item;
      notFoundList.append(li);
    }
    notFoundBox.classList.toggle("hidden", report.notFoundInMessage.length === 0);
  }
}

/**
 * Render photo observation confirmation prompts with toggle buttons.
 * @param {import("../../src/domain/types.js").PhotoConfirmationItem[]} items
 * @param {(observation: string, confirmed: boolean) => void} [onTogglePhoto]
 */
export function renderPhotoConfirmations(items, onTogglePhoto) {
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
 * Build one guidance source list item with external safe attributes.
 * @param {import("../../src/domain/types.js").CheckReport["whyThisResult"]["guidanceSources"][number]} src
 * @returns {HTMLLIElement}
 */
function buildSourceListItem(src) {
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
  return li;
}

/**
 * Render the deterministic "Why this result" panel with info links.
 * @param {import("../../src/domain/types.js").CheckReport["whyThisResult"]} why
 */
export function renderWhyPanel(why) {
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
    sourceList.append(buildSourceListItem(src));
  }
  whyPanel.append(reasonTitle, reasonList, sourceTitle, sourceList);
}
