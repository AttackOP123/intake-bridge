/**
 * Client-only approximate location helper triggered strictly by explicit user click.
 * Coordinates stay in the browser, are never sent to the server, and are never stored.
 * @module web/location
 */

/**
 * Map browser GeolocationPositionError code to a calm bystander message.
 * @param {number} code
 * @returns {string}
 */
function formatLocationError(code) {
  if (code === 1) {
    return "Location permission denied. You can type a landmark instead.";
  }
  if (code === 3) {
    return "Location request timed out. You can type a landmark instead.";
  }
  return "Location is currently unavailable. You can type a landmark instead.";
}

/**
 * Initialize the explicit-click approximate location helper.
 * @param {Object} opts
 * @param {(line: string) => void} opts.onLocationAdded
 * @param {(msg: string) => void} opts.announce
 */
export function initLocationHelper({ onLocationAdded, announce }) {
  const btn = /** @type {HTMLButtonElement | null} */ (document.getElementById("add-location-btn"));
  const previewEl = document.getElementById("location-helper-status");
  if (!btn || !previewEl) {
    return;
  }

  btn.addEventListener("click", () => {
    if (!("geolocation" in navigator)) {
      previewEl.textContent = "Approximate location is not supported on this browser.";
      announce("Location not supported in this browser.");
      return;
    }
    btn.setAttribute("aria-busy", "true");
    previewEl.textContent = "Checking approximate browser location (stays on your device)...";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        btn.removeAttribute("aria-busy");
        const lat = pos.coords.latitude.toFixed(5);
        const lon = pos.coords.longitude.toFixed(5);
        const acc = Math.round(pos.coords.accuracy);
        const line = `Approx location (${lat}, ${lon}, ±${acc}m) https://maps.google.com/?q=${lat},${lon}`;
        previewEl.textContent = `Added approximate location (±${acc} m accuracy). Stays in your browser only.`;
        onLocationAdded(line);
        announce(`Approximate location added with ${acc} meter accuracy.`);
      },
      (err) => {
        btn.removeAttribute("aria-busy");
        const msg = formatLocationError(err.code);
        previewEl.textContent = msg;
        announce(msg);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 }
    );
  });
}
