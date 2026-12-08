/**
 * Interactive checklist controller with large tick targets, progress counter, and Focus Mode.
 * Stores completion strictly in memory for the active screen session.
 * @module web/checklist-ui
 */

import {
  createChecklistState,
  formatChecklistProgress,
  stepChecklistFocus,
  toggleChecklistStep,
} from "../domain/checklist-state.js";
import { clearNode } from "./dom-utils.js";

/**
 * Resolve CSS modifier class for one checklist row.
 * @param {boolean} done
 * @param {boolean} isCurrent
 * @returns {string}
 */
function resolveRowClass(done, isCurrent) {
  if (done) {
    return "check-row check-row-done";
  }
  return isCurrent ? "check-row check-row-current" : "check-row";
}

/**
 * Render one interactive checklist row safely via textContent.
 * @param {import("../../src/domain/types.js").ChecklistStep} item
 * @param {number} index
 * @param {import("../domain/checklist-state.js").ChecklistState} state
 * @param {(idx: number) => void} onToggle
 * @returns {HTMLLIElement}
 */
function buildCheckRow(item, index, state, onToggle) {
  const done = state.completed[index];
  const isCurrent = index === state.activeIndex && !done;
  const li = document.createElement("li");
  li.className = resolveRowClass(done, isCurrent);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "check-toggle-btn";
  btn.setAttribute("aria-pressed", done ? "true" : "false");
  btn.setAttribute("aria-label", `Step ${index + 1}: ${done ? "done" : "mark done"}`);
  btn.textContent = done ? "✓" : String(index + 1);
  btn.addEventListener("click", () => onToggle(index));

  const body = document.createElement("div");
  const textP = document.createElement("span");
  textP.textContent = item.text;
  const srcSpan = document.createElement("span");
  srcSpan.className = "badge-tag tag-info";
  srcSpan.textContent = item.sourceName;
  body.append(textP, srcSpan);

  li.append(btn, body);
  return li;
}

/**
 * Redraw checklist rows, progress pill, and Focus Mode navigation state.
 * @param {import("../../src/domain/types.js").ChecklistStep[]} items
 * @param {import("../domain/checklist-state.js").ChecklistState} state
 * @param {(idx: number) => void} onToggle
 */
function renderChecklistDom(items, state, onToggle) {
  const listEl = document.getElementById("checklist-items");
  const progressEl = document.getElementById("checklist-progress");
  const focusBtn = document.getElementById("checklist-focus-btn");
  const focusNav = document.getElementById("checklist-focus-nav");
  const prevBtn = /** @type {HTMLButtonElement | null} */ (
    document.getElementById("checklist-prev-btn")
  );
  const nextBtn = /** @type {HTMLButtonElement | null} */ (
    document.getElementById("checklist-next-btn")
  );
  if (!listEl) {
    return;
  }
  clearNode(listEl);
  if (progressEl) {
    progressEl.textContent = formatChecklistProgress(state);
  }
  focusBtn?.setAttribute("aria-pressed", state.focusMode ? "true" : "false");
  focusNav?.classList.toggle("hidden", !state.focusMode || items.length === 0);
  if (prevBtn) {
    prevBtn.disabled = state.activeIndex === 0;
  }
  if (nextBtn) {
    nextBtn.disabled = state.activeIndex >= items.length - 1;
  }
  items.forEach((item, index) => {
    if (!state.focusMode || index === state.activeIndex) {
      listEl.append(buildCheckRow(item, index, state, onToggle));
    }
  });
}

/**
 * Create and manage interactive checklist state and Focus Mode controls.
 * @param {(msg: string) => void} announce
 */
export function createChecklistController(announce) {
  /** @type {import("../../src/domain/types.js").ChecklistStep[]} */
  let currentItems = [];
  let state = createChecklistState(0);

  const redraw = () =>
    renderChecklistDom(currentItems, state, (idx) => {
      state = toggleChecklistStep(state, idx);
      redraw();
      announce(`Checklist ${formatChecklistProgress(state)}.`);
    });

  document.getElementById("checklist-focus-btn")?.addEventListener("click", () => {
    state = { ...state, focusMode: !state.focusMode };
    redraw();
    announce(state.focusMode ? "Checklist focus mode enabled." : "Showing all checklist steps.");
  });
  document.getElementById("checklist-prev-btn")?.addEventListener("click", () => {
    state = stepChecklistFocus(state, -1);
    redraw();
  });
  document.getElementById("checklist-next-btn")?.addEventListener("click", () => {
    state = stepChecklistFocus(state, 1);
    redraw();
  });

  return {
    /**
     * Load fresh checklist items from a new report.
     * @param {import("../../src/domain/types.js").ChecklistStep[]} items
     */
    setItems(items) {
      currentItems = items;
      state = createChecklistState(items.length);
      redraw();
    },
  };
}
