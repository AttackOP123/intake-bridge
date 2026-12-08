# Accessibility Verification (WCAG 2.2 AA)

Intake Bridge is engineered for panicked bystanders using small mobile screens, screen readers, or keyboard-only navigation.

## Automated Checks (Real Chrome)

- **axe-core (`wcag2a`, `wcag2aa`, `wcag22aa`)**:
  - Initial intake & consent dialog view: **0 violations**
  - Verified emergency results view (triage banner, script, checklists, editable form, handover): **0 violations**
- **Google Lighthouse Accessibility Audit**: **100 / 100**

## Manual Accessibility Checklist

| Check                                                                                | Status | Notes                                          |
| :----------------------------------------------------------------------------------- | :----: | :--------------------------------------------- |
| Semantic landmarks (`<header>`, `<main>`, `<section>`, `<footer>`) and single `<h1>` |  Pass  | Verified in DOM and `test/web/a11y.test.js`    |
| Skip link to `#main-content`                                                         |  Pass  | Visible on keyboard focus                      |
| Native `<dialog>` consent gate with focus management & `Escape` handling             |  Pass  | Moves focus to input after choice              |
| Every input has explicit `<label>`, `aria-describedby`, and live character count     |  Pass  | Debounced counter updates                      |
| Polite live region (`role="status"`, `aria-live="polite"`) & `aria-busy`             |  Pass  | Announces check progress, copy, voice, errors  |
| Focus moves to `#results-heading` when results render                                |  Pass  | Verified in `web/js/render.js`                 |
| Triage uses icon + text + color (`⛔ CRITICAL`, `⚠️ URGENT`, `✓ NON-URGENT`)         |  Pass  | Never color-only                               |
| Minimum `44px × 44px` tap targets (`56px` in Quick Mode)                             |  Pass  | Enforced in `web/styles/main.css`              |
| `320px` mobile width & `200%` zoom without horizontal overflow                       |  Pass  | `scrollWidth <= innerWidth` verified in Chrome |
| Light, Dark, and Emergency (1.2× extra-large high-contrast) modes                    |  Pass  | `data-theme` and `data-emergency` toggles      |
| `prefers-reduced-motion` respected                                                   |  Pass  | Disables animations/transitions in CSS         |
| Keyboard-only navigation across quick mode, form, edit, and share links              |  Pass  | Full Tab/Enter/Space operation                 |
| Print stylesheet for one-page paramedic handover                                     |  Pass  | `web/styles/print.css`                         |
