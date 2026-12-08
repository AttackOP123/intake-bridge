/**
 * Shared safe browser DOM helpers for icon sprites, clearing children, storage,
 * accessible live-region announcements, and non-blocking toast notifications.
 * @module web/dom-utils
 */

const TOAST_DURATION_MS = 2500;
let toastTimerId = 0;

/**
 * Remove all child nodes safely from an element without innerHTML.
 * @param {HTMLElement} el
 */
export function clearNode(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

/**
 * Create an inline SVG sprite reference icon with aria-hidden.
 * @param {string} symbolId
 * @param {string} [className]
 * @returns {SVGSVGElement}
 */
export function makeSpriteIcon(symbolId, className = "icon") {
  const ns = "http://www.w3.org/2000/svg";
  const svg = /** @type {SVGSVGElement} */ (document.createElementNS(ns, "svg"));
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", `#${symbolId}`);
  svg.append(use);
  return svg;
}

/**
 * Safely read a localStorage string key without throwing in restricted contexts.
 * @param {string} key
 * @returns {string | null}
 */
export function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Safely write a localStorage string key without throwing in restricted contexts.
 * @param {string} key
 * @param {string} value
 */
export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Preference persistence is optional.
  }
}

/**
 * Update polite live region with plain info or amber warning icon + text.
 * @param {string} msg
 * @param {"info" | "warning"} [tone]
 */
export function announceStatus(msg, tone = "info") {
  const el = document.getElementById("status-region");
  if (!el) {
    return;
  }
  clearNode(el);
  el.classList.toggle("status-warning", tone === "warning" && Boolean(msg));
  if (!msg) {
    return;
  }
  if (tone === "warning") {
    el.append(makeSpriteIcon("icon-alert"), document.createTextNode(msg));
    return;
  }
  el.textContent = msg;
}

/**
 * Clear any active toast timer cleanly (used on pagehide or reset).
 */
export function clearToastTimer() {
  window.clearTimeout(toastTimerId);
  toastTimerId = 0;
}

/**
 * Show a brief non-blocking toast confirmation and announce it.
 * @param {string} msg
 */
export function showToast(msg) {
  const toast = document.getElementById("toast-region");
  if (!toast) {
    return;
  }
  clearNode(toast);
  toast.append(makeSpriteIcon("icon-check"), document.createTextNode(msg));
  toast.classList.remove("hidden");
  announceStatus(msg);
  window.clearTimeout(toastTimerId);
  toastTimerId = window.setTimeout(() => toast.classList.add("hidden"), TOAST_DURATION_MS);
}
