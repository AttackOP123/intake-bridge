# Accessibility Verification (WCAG 2.2 AA)

Intake Bridge is engineered for panicked bystanders using small mobile screens, screen readers, colour-vision deficiencies, forced-colour settings, or keyboard-only navigation.

## Automated Checks (Real Chrome & Tooling)

- **axe-core (`wcag2a`, `wcag2aa`, `wcag22aa`)**:
  - Light theme intake view: **0 violations**
  - Light theme verified emergency results view (stepper, triage meter, evidence spans, checklist, CPR helper): **0 violations**
  - Dark theme (`#2B303A` / `#363C48`) results view: **0 violations**
  - Emergency mode (extra-large, high-contrast tokens) results view: **0 violations**
- **Google Lighthouse Audit**: Performance **95**, Accessibility **100**, Best Practices **100**.
- **Contrast Gate (`npm run contrast`)**: **46 / 46** Light and Dark pairs pass (`5.01:1–14.42:1` text `>= 4.5:1`; `3.48:1–7.70:1` UI boundaries and focus rings `>= 3.0:1`).
- **Design Policy Gate (`npm run lint:design`)**: **0 violations** (enforces zero hard-coded colours outside `web/tokens.css`, strict Red & Bold allowlist, and zero inline styles).

## Manual & Emulated Accessibility Checklist

| Check                                                                                         | Status | Notes                                                                                     |
| :-------------------------------------------------------------------------------------------- | :----: | :---------------------------------------------------------------------------------------- |
| Semantic landmarks (`<header>`, `<main>`, `<section>`, `<nav>`, `<footer>`) and single `<h1>` |  Pass  | Verified in DOM and `test/web/a11y.test.js`                                               |
| Skip link to `#main-content` & sticky section Jump navigation                                 |  Pass  | Visible on keyboard focus; uses semantic colour dot + label                               |
| Native `<dialog>` consent gate with focus management & `Escape` handling                      |  Pass  | Moves focus cleanly after selection                                                       |
| Every input has explicit `<label>`, `aria-describedby`, and live character count              |  Pass  | Debounced counter updates; no raw `innerHTML`                                             |
| Polite live region (`role="status"`, `aria-live="polite"`) & toast confirmation               |  Pass  | Announces pipeline steps, language switches, copy/share toasts, checklist & CPR changes   |
| Triage uses icon + text + colour + 4-segment meter                                            |  Pass  | Semantic roles paired with inline SVG icons (`aria-hidden="true"`)                        |
| Colour-blindness emulation (`protanopia`, `deuteranopia`, `tritanopia`) via Chrome CDP        |  Pass  | Icons, text labels, meter segments, and 5 distinct evidence underline styles remain clear |
| Minimum `44px × 44px` tap targets (`56px+` in Quick Mode tiles and checklist ticks)           |  Pass  | Enforced in `web/styles/main.css`                                                         |
| `320px`, `768px`, `1280px` widths & `200%` zoom (`640px` CSS viewport)                        |  Pass  | Zero horizontal overflow (`scrollWidth <= innerWidth`) verified in Chrome                 |
| `Auto` / `Light` / `Dark` / `Emergency` modes + `prefers-contrast: more` + `forced-colors`    |  Pass  | Verified media queries & high-contrast system-colour overrides                            |
| Motion sensitivity (`prefers-reduced-motion` + in-app `Reduce motion` toggle)                 |  Pass  | Disables CSS transitions, critical pulse, and beat animations immediately                 |
| Keyboard-only operation across tiles, Quick Mode, evidence spans, checklist focus, CPR helper |  Pass  | Full `Tab`/`Enter`/`Space` flow verified in headless Chrome                               |
| Print stylesheet for one-page paramedic handover (`web/styles/print.css`)                     |  Pass  | Uses safe print margins without inline style attributes                                   |
