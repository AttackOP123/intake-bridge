/**
 * Accessible Guided Quick Mode UI with visual incident-type tiles and large buttons.
 * Operates with zero typing and zero AI, feeding answers to the verifier.
 * @module web/quick-mode-ui
 */

import { QUICK_QUESTIONS } from "../domain/quick-mode.js";
import { clearNode, makeSpriteIcon } from "./dom-utils.js";

const QUICK_LOCATION_MAX_CHARS = 160;

/** @type {readonly { id: string, label: string, icon: string, tone: string, summary: string }[]} */
const INCIDENT_TILES = Object.freeze([
  {
    id: "road",
    label: "Road accident",
    icon: "icon-car",
    tone: "tile-info",
    summary: "Road accident",
  },
  {
    id: "fire",
    label: "Fire / smoke",
    icon: "icon-flame",
    tone: "tile-urgent",
    summary: "Fire or smoke",
  },
  {
    id: "snake",
    label: "Snake / bite",
    icon: "icon-bug",
    tone: "tile-urgent",
    summary: "Snakebite",
  },
  {
    id: "heart",
    label: "Heart / breathing",
    icon: "icon-heart",
    tone: "tile-urgent",
    summary: "Chest pain or breathing issue",
  },
  {
    id: "water",
    label: "Water / flood",
    icon: "icon-wave",
    tone: "tile-info",
    summary: "Drowning or floodwater",
  },
  {
    id: "injury",
    label: "Injury / cut",
    icon: "icon-bandage",
    tone: "tile-verified",
    summary: "Injury or bleeding",
  },
  {
    id: "poison",
    label: "Poisoning",
    icon: "icon-flask",
    tone: "tile-ai",
    summary: "Suspected poisoning",
  },
  {
    id: "other",
    label: "Other",
    icon: "icon-help",
    tone: "tile-info",
    summary: "Emergency help needed",
  },
]);

const TRISTATE_CHOICES = [
  { label: "Yes", value: "yes" },
  { label: "No", value: "no" },
  { label: "Not sure", value: "unknown" },
];

const COUNT_CHOICES = [
  { label: "1 person", value: "1" },
  { label: "2 to 5 people", value: "2-5" },
  { label: "More than 5", value: "5+" },
  { label: "Not sure", value: "unknown" },
];

/**
 * Render the 8 visual incident-type picker tiles (usable without reading).
 * @param {(summary: string) => void} onSelectTile
 */
function renderIncidentTiles(onSelectTile) {
  const grid = document.getElementById("qm-incident-tiles");
  if (!grid) {
    return;
  }
  clearNode(grid);
  for (const tile of INCIDENT_TILES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `incident-tile ${tile.tone}`;
    const label = document.createElement("span");
    label.textContent = tile.label;
    btn.append(makeSpriteIcon(tile.icon, "icon icon-lg"), label);
    btn.addEventListener("click", () => onSelectTile(tile.summary));
    grid.append(btn);
  }
}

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
  input.maxLength = QUICK_LOCATION_MAX_CHARS;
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
 * @param {{ stepIndex: number, onPick: (val: string) => void, announce: (msg: string) => void }} args
 */
function drawQuestionStep({ stepIndex, onPick, announce }) {
  const promptEl = document.getElementById("qm-prompt");
  const progressEl = document.getElementById("qm-progress");
  const optionsEl = document.getElementById("qm-options");
  const backBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("qm-back-btn"));
  if (!promptEl || !progressEl || !optionsEl || !backBtn) {
    return;
  }
  const q = QUICK_QUESTIONS[stepIndex];
  progressEl.textContent = `Question ${stepIndex + 1} of ${QUICK_QUESTIONS.length}`;
  promptEl.textContent = q.prompt;
  clearNode(optionsEl);
  backBtn.disabled = stepIndex === 0;
  if (q.kind === "tristate") {
    renderButtonChoices(optionsEl, TRISTATE_CHOICES, onPick);
  } else if (q.kind === "count") {
    renderButtonChoices(optionsEl, COUNT_CHOICES, onPick);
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
 * Bind Escape and browser Back-button (popstate) handlers for Quick Mode.
 * @param {{ panel: HTMLElement, getStep: () => number, stepBack: () => void, closePanel: (rf: boolean) => void }} args
 */
function bindQuickModeNavKeys({ panel, getStep, stepBack, closePanel }) {
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !panel.classList.contains("hidden")) {
      ev.preventDefault();
      closePanel(true);
    }
  });
  window.addEventListener("popstate", () => {
    if (panel.classList.contains("hidden")) {
      return;
    }
    if (getStep() > 0) {
      stepBack();
    } else {
      closePanel(true);
    }
  });
}

/**
 * Manage step progression and visibility transitions for Quick Mode.
 * @param {{ toggleBtn: HTMLElement, panel: HTMLElement, answers: import("../../src/domain/types.js").QuickModeAnswers, onPick: (v: string) => void, announce: (m: string) => void }} args
 */
function createQuickController({ toggleBtn, panel, answers, onPick, announce }) {
  const state = { stepIndex: 0, incidentHint: "" };
  const closePanel = (/** @type {boolean} */ returnFocus) => {
    panel.classList.add("hidden");
    toggleBtn.setAttribute("aria-expanded", "false");
    if (returnFocus) {
      toggleBtn.focus();
    }
  };
  const openPanel = () => {
    for (const key of Object.keys(answers)) {
      delete answers[/** @type {keyof typeof answers} */ (key)];
    }
    panel.classList.remove("hidden");
    toggleBtn.setAttribute("aria-expanded", "true");
    state.stepIndex = 0;
    window.history.pushState({ quickModeStep: 0 }, "");
    drawQuestionStep({ stepIndex: state.stepIndex, onPick, announce });
  };
  const stepBack = () => {
    if (state.stepIndex > 0) {
      state.stepIndex -= 1;
      drawQuestionStep({ stepIndex: state.stepIndex, onPick, announce });
    }
  };
  return { state, closePanel, openPanel, stepBack };
}

/**
 * Initialize the 5-step Guided Quick Mode panel and visual incident picker.
 * @param {Object} opts
 * @param {(answers: import("../../src/domain/types.js").QuickModeAnswers, incidentHint?: string) => void} opts.onComplete
 * @param {(msg: string) => void} opts.announce
 */
export function initQuickMode({ onComplete, announce }) {
  const toggleBtn = document.getElementById("quick-mode-toggle-btn");
  const panel = document.getElementById("quick-mode-panel");
  if (!toggleBtn || !panel) {
    return;
  }
  /** @type {import("../../src/domain/types.js").QuickModeAnswers} */
  const answers = {};
  const onPick = (/** @type {string} */ value) => {
    storeQuickAnswer(answers, QUICK_QUESTIONS[ctrl.state.stepIndex].id, value);
    if (ctrl.state.stepIndex + 1 < QUICK_QUESTIONS.length) {
      ctrl.state.stepIndex += 1;
      window.history.pushState({ quickModeStep: ctrl.state.stepIndex }, "");
      drawQuestionStep({ stepIndex: ctrl.state.stepIndex, onPick, announce });
      return;
    }
    ctrl.closePanel(false);
    onComplete({ ...answers }, ctrl.state.incidentHint);
  };
  const ctrl = createQuickController({ toggleBtn, panel, answers, onPick, announce });
  bindQuickModeNavKeys({
    panel,
    getStep: () => ctrl.state.stepIndex,
    stepBack: ctrl.stepBack,
    closePanel: ctrl.closePanel,
  });
  renderIncidentTiles((summary) => {
    ctrl.state.incidentHint = summary;
    announce(`Selected ${summary}.`);
    if (panel.classList.contains("hidden")) {
      ctrl.openPanel();
    }
  });
  toggleBtn.addEventListener("click", () =>
    panel.classList.contains("hidden") ? ctrl.openPanel() : ctrl.closePanel(false)
  );
  document.getElementById("qm-back-btn")?.addEventListener("click", ctrl.stepBack);
}
