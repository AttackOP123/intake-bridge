/**
 * Synchronous blocking head script preventing flash of wrong theme before first paint.
 * Wraps localStorage access in try/catch and defaults first visit to dark regardless of OS setting.
 * @module web/theme-init
 */
(() => {
  let pref = "dark";
  try {
    const stored = window.localStorage.getItem("intake_bridge_theme_v2");
    if (stored === "dark" || stored === "light" || stored === "auto") {
      pref = stored;
    }
  } catch {
    pref = "dark";
  }
  document.documentElement.setAttribute("data-theme", pref);

  const isLight =
    pref === "light" ||
    (pref === "auto" && Boolean(window.matchMedia?.("(prefers-color-scheme: light)").matches));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const color = isLight ? meta.getAttribute("data-light") : meta.getAttribute("data-dark");
    if (color) {
      meta.setAttribute("content", color);
    }
  }
})();
