/**
 * Browser share controls updating WhatsApp and SMS links safely.
 * Excludes medical notes unless the user checks the explicit opt-in box.
 * @module web/share-ui
 */

import { buildShareLinks } from "../domain/share.js";

/**
 * Refresh share anchor hrefs from the current report and explicit opt-in checkbox.
 * @param {import("../../src/domain/types.js").CheckReport | null} report
 * @param {string} locationNote
 */
export function updateShareLinks(report, locationNote) {
  const waLink = /** @type {HTMLAnchorElement | null} */ (document.getElementById("share-wa-link"));
  const smsLink = /** @type {HTMLAnchorElement | null} */ (
    document.getElementById("share-sms-link")
  );
  const notesBox = /** @type {HTMLInputElement | null} */ (
    document.getElementById("share-include-notes")
  );
  if (!report || !waLink || !smsLink) {
    return;
  }
  const { whatsappUrl, smsUrl } = buildShareLinks({
    report,
    includeMedicalNotes: Boolean(notesBox?.checked),
    locationNote,
  });
  waLink.href = whatsappUrl;
  smsLink.href = smsUrl;
}

/**
 * Initialize opt-in checkbox listener for share links.
 * @param {() => import("../../src/domain/types.js").CheckReport | null} getReport
 * @param {() => string} getLocationNote
 */
export function initShareControls(getReport, getLocationNote) {
  document.getElementById("share-include-notes")?.addEventListener("change", () => {
    updateShareLinks(getReport(), getLocationNote());
  });
}
