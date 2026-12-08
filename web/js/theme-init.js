/**
 * Synchronous blocking head script preventing flash of wrong theme before first paint.
 * Wraps localStorage access in try/catch and defaults first visit to dark regardless of OS setting.
 * @module web/theme-init
 */
(() => {
  /** @returns {string} */
  const readThemePref = () => {
    try {
      const stored = window.localStorage.getItem("intake_bridge_theme_v2");
      return stored === "dark" || stored === "light" || stored === "auto" ? stored : "dark";
    } catch {
      return "dark";
    }
  };
  const pref = readThemePref();
  document.documentElement.setAttribute("data-theme", pref);

  const systemLight = Boolean(window.matchMedia?.("(prefers-color-scheme: light)").matches);
  const isLight = pref === "light" || (pref === "auto" && systemLight);
  const meta = document.querySelector('meta[name="theme-color"]');
  const color = isLight ? meta?.getAttribute("data-light") : meta?.getAttribute("data-dark");
  if (meta && color) {
    meta.setAttribute("content", color);
  }
})();
