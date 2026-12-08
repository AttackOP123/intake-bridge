/**
 * Browser UI renderer for the real-stage pipeline stepper and loading skeletons.
 * Updates polite announcements and hides skeletons cleanly when results arrive.
 * @module web/stepper
 */

import {
  createStepperState,
  formatStepperAnnouncement,
  updateStepperStage,
} from "../domain/stepper.js";

/**
 * Render stepper list items safely via textContent.
 * @param {HTMLElement | null} listEl
 * @param {import("../domain/stepper.js").PipelineStep[]} steps
 */
function drawSteps(listEl, steps) {
  if (!listEl) {
    return;
  }
  while (listEl.firstChild) {
    listEl.removeChild(listEl.firstChild);
  }
  for (const step of steps) {
    const li = document.createElement("li");
    li.className = `step-pill step-pill-${step.status}`;
    const prefix =
      step.status === "done"
        ? "✓"
        : step.status === "active"
          ? "…"
          : step.status === "skipped"
            ? "–"
            : "○";
    li.textContent = `${prefix} ${step.label}`;
    listEl.append(li);
  }
}

/**
 * Create a controller managing pipeline stepper progress and loading skeleton visibility.
 * @param {(msg: string) => void} announce
 */
export function createPipelineStepper(announce) {
  const box = document.getElementById("pipeline-stepper-box");
  const listEl = document.getElementById("pipeline-stepper-list");
  const skeleton = document.getElementById("results-skeleton");
  /** @type {import("../domain/stepper.js").PipelineStep[]} */
  let steps = [];

  /**
   * Initialize stepper at the start of an intake check.
   * @param {boolean} aiEnabled
   */
  function start(aiEnabled) {
    steps = createStepperState(aiEnabled);
    box?.classList.remove("hidden");
    skeleton?.classList.remove("hidden");
    drawSteps(listEl, steps);
    announce(formatStepperAnnouncement(steps));
  }

  /**
   * Advance one stage to active/done and announce updates.
   * @param {import("../domain/stepper.js").PipelineStep["id"]} doneId
   * @param {import("../domain/stepper.js").PipelineStep["id"] | null} nextActiveId
   */
  function advance(doneId, nextActiveId) {
    steps = updateStepperStage(steps, doneId, "done");
    if (nextActiveId) {
      steps = updateStepperStage(steps, nextActiveId, "active");
    }
    drawSteps(listEl, steps);
    announce(formatStepperAnnouncement(steps));
  }

  /**
   * Mark remaining active stages complete and hide skeleton placeholders.
   */
  function finish() {
    for (const s of steps) {
      if (s.status !== "skipped") {
        steps = updateStepperStage(steps, s.id, "done");
      }
    }
    drawSteps(listEl, steps);
    skeleton?.classList.add("hidden");
    announce(formatStepperAnnouncement(steps));
  }

  return { start, advance, finish };
}
