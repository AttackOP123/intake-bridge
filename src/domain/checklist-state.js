/**
 * Pure in-memory checklist completion and one-step focus-mode state helpers.
 * Tracks progress without persisting personal emergency state.
 * @module domain/checklist-state
 */

/**
 * @typedef {Object} ChecklistState
 * @property {number} total
 * @property {boolean[]} completed
 * @property {boolean} focusMode
 * @property {number} activeIndex
 */

/**
 * Create a fresh checklist state for N guidance steps.
 * @param {number} total
 * @returns {ChecklistState}
 */
export function createChecklistState(total) {
  const safeTotal = Math.max(0, total);
  return {
    total: safeTotal,
    completed: Array.from({ length: safeTotal }, () => false),
    focusMode: false,
    activeIndex: 0,
  };
}

/**
 * Toggle step completion and advance activeIndex to the next incomplete step.
 * @param {ChecklistState} state
 * @param {number} index
 * @returns {ChecklistState}
 */
export function toggleChecklistStep(state, index) {
  if (index < 0 || index >= state.total) {
    return state;
  }
  const completed = state.completed.map((val, i) => (i === index ? !val : val));
  const nextIncomplete = completed.findIndex((done) => !done);
  return {
    ...state,
    completed,
    activeIndex: nextIncomplete === -1 ? state.activeIndex : nextIncomplete,
  };
}

/**
 * Move active focus step forward or backward within bounds.
 * @param {ChecklistState} state
 * @param {-1 | 1} delta
 * @returns {ChecklistState}
 */
export function stepChecklistFocus(state, delta) {
  if (state.total === 0) {
    return state;
  }
  const next = Math.min(state.total - 1, Math.max(0, state.activeIndex + delta));
  return { ...state, activeIndex: next };
}

/**
 * Format completion progress as "X of Y done".
 * @param {ChecklistState} state
 * @returns {string}
 */
export function formatChecklistProgress(state) {
  const done = state.completed.filter(Boolean).length;
  return `${done} of ${state.total} done`;
}
