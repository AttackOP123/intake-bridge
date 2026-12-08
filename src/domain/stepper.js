/**
 * Pure pipeline stepper state machine reflecting real intake processing stages.
 * Supports AI-enabled and rules-only/offline flows with explicit skipped state.
 * @module domain/stepper
 */

/** @typedef {"pending" | "active" | "done" | "skipped"} StepStatus */

/**
 * @typedef {Object} PipelineStep
 * @property {"read" | "rules" | "ai" | "verify" | "plan"} id
 * @property {string} label
 * @property {StepStatus} status
 */

/**
 * Create initial ordered pipeline steps for a check run.
 * @param {boolean} aiEnabled
 * @returns {PipelineStep[]}
 */
export function createStepperState(aiEnabled) {
  return [
    { id: "read", label: "Reading your message", status: "active" },
    { id: "rules", label: "Checking safety rules", status: "pending" },
    {
      id: "ai",
      label: aiEnabled ? "AI fact extraction" : "AI extraction (skipped — rules-only)",
      status: aiEnabled ? "pending" : "skipped",
    },
    { id: "verify", label: "Verifying details", status: "pending" },
    { id: "plan", label: "Building your plan", status: "pending" },
  ];
}

/**
 * Transition a specific pipeline stage to a new status while keeping skipped steps skipped.
 * @param {PipelineStep[]} steps
 * @param {PipelineStep["id"]} targetId
 * @param {StepStatus} nextStatus
 * @returns {PipelineStep[]}
 */
export function updateStepperStage(steps, targetId, nextStatus) {
  return steps.map((step) => {
    if (step.id !== targetId) {
      return step;
    }
    if (step.status === "skipped" && nextStatus !== "active") {
      return step;
    }
    return { ...step, status: nextStatus };
  });
}

/**
 * Summarize the currently active step for screen-reader polite live announcements.
 * @param {PipelineStep[]} steps
 * @returns {string}
 */
export function formatStepperAnnouncement(steps) {
  const active = steps.find((s) => s.status === "active");
  if (active) {
    return `${active.label}...`;
  }
  const allDone = steps.every((s) => s.status === "done" || s.status === "skipped");
  return allDone ? "Safety plan ready." : "Processing intake check.";
}
