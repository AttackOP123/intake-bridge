/**
 * Accessible Guided Quick Mode UI: one calm question per screen with large buttons.
 * Operates with zero typing and zero AI, feeding answers to the verifier.
 * @module web/quick-mode-ui
 */

import { QUICK_QUESTIONS } from "../domain/quick-mode.js";

/**
 * Render large option buttons inside optionsEl.
 * @param {HTMLElement} optionsEl
 * @param {Array<{ label: string, value: string }>} choices
 * @param {(val: string) => void} onPick
 */
function renderButtonChoices(optionsEl, choices, onPick) {
  for (const choice of choices) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-large";
    btn.textContent = choice.label;
    btn.addEventListener("click", () => onPick(choice.value));
    optionsEl.append(btn);
  }
}

/**
 * Render step 5 location text input and completion button.
 * @param {HTMLElement} optionsEl
 * @param {(val: string) => void} onPick
 */
function renderLocationStep(optionsEl, onPick) {
  const input = document.createElement("input");
  input.type = "text";
  input.id = "qm-location-input";
  input.maxLength = 160;
  input.placeholder = "Street, landmark, room, or leave blank";
  input.setAttribute("aria-label", "Where are you right now?");
  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "btn btn-primary btn-large";
  doneBtn.textContent = "Finish & show safety check";
  doneBtn.addEventListener("click", () => onPick(input.value.trim()));
  optionsEl.append(input, doneBtn);
  input.focus();
}

/**
 * Render one question screen of Guided Quick Mode.
 * @param {Object} args
 * @param {number} args.stepIndex
 * @param {HTMLElement} args.progressEl
 * @param {HTMLElement} args.promptEl
 * @param {HTMLElement} args.optionsEl
 * @param {HTMLButtonElement} args.backBtn
 * @param {(val: string) => void} args.onPick
 * @param {(msg: string) => void} args.announce
 */
function drawQuestionStep({
  stepIndex,
  progressEl,
  promptEl,
  optionsEl,
  backBtn,
  onPick,
  announce,
}) {
  const q = QUICK_QUESTIONS[stepIndex];
  progressEl.textContent = `Question ${stepIndex + 1} of ${QUICK_QUESTIONS.length}`;
  promptEl.textContent = q.prompt;
  while (optionsEl.firstChild) {
    optionsEl.removeChild(optionsEl.firstChild);
  }
  backBtn.disabled = stepIndex === 0;
  if (q.kind === "tristate") {
    renderButtonChoices(
      optionsEl,
      [
        { label: "Yes", value: "yes" },
        { label: "No", value: "no" },
        { label: "Not sure", value: "unknown" },
      ],
      onPick
    );
  } else if (q.kind === "count") {
    renderButtonChoices(
      optionsEl,
      [
        { label: "1 person", value: "1" },
        { label: "2 to 5 people", value: "2-5" },
        { label: "More than 5", value: "5+" },
        { label: "Not sure", value: "unknown" },
      ],
      onPick
    );
  } else {
    renderLocationStep(optionsEl, onPick);
  }
  announce(q.prompt);
}

/**
 * Save one quick-mode answer onto the answers object.
 * @param {import("../../src/domain/types.js").QuickModeAnswers} answers
 * @param {import("../../src/domain/quick-mode.js").QuickQuestion["id"]} id
 * @param {string} value
 */
function storeQuickAnswer(answers, id, value) {
  if (id === "breathing" || id === "awake" || id === "heavyBleeding") {
    answers[id] = /** @type {import("../../src/domain/types.js").TriState} */ (value);
  } else if (id === "peopleHurt") {
    answers.peopleHurt = value;
  } else {
    answers.location = value;
  }
}

/**
 * Initialize the 5-step Guided Quick Mode panel.
 * @param {Object} opts
 * @param {(answers: import("../../src/domain/types.js").QuickModeAnswers) => void} opts.onComplete
 * @param {(msg: string) => void} opts.announce
 */
export function initQuickMode({ onComplete, announce }) {
  const toggleBtn = document.getElementById("quick-mode-toggle-btn");
  const panel = document.getElementById("quick-mode-panel");
  const promptEl = document.getElementById("qm-prompt");
  const progressEl = document.getElementById("qm-progress");
  const optionsEl = document.getElementById("qm-options");
  const backBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("qm-back-btn"));
  if (!toggleBtn || !panel || !promptEl || !progressEl || !optionsEl || !backBtn) {
    return;
  }
  let stepIndex = 0;
  /** @type {import("../../src/domain/types.js").QuickModeAnswers} */
  const answers = {};
  const render = () =>
    drawQuestionStep({
      stepIndex,
      progressEl,
      promptEl,
      optionsEl,
      backBtn,
      onPick: (value) => {
        storeQuickAnswer(answers, QUICK_QUESTIONS[stepIndex].id, value);
        if (stepIndex + 1 < QUICK_QUESTIONS.length) {
          stepIndex += 1;
          render();
          return;
        }
        panel.classList.add("hidden");
        toggleBtn.setAttribute("aria-expanded", "false");
        onComplete({ ...answers });
      },
      announce,
    });
  toggleBtn.addEventListener("click", () => {
    const open = !panel.classList.contains("hidden");
    panel.classList.toggle("hidden", open);
    toggleBtn.setAttribute("aria-expanded", open ? "false" : "true");
    if (!open) {
      stepIndex = 0;
      render();
    }
  });
  backBtn.addEventListener("click", () => {
    if (stepIndex > 0) {
      stepIndex -= 1;
      render();
    }
  });
}
