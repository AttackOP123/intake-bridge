# Accessibility Verification (WCAG 2.2 AA)

Intake Bridge is built dark-first for panicked bystanders in low light or bright daylight using small phones, screen readers, colour-vision deficiencies, forced-colour settings, or keyboard-only navigation.

## Automated Checks (Real Chrome & Tooling)

- **axe-core (`wcag2a`, `wcag2aa`, `wcag22aa`)**:
  - Consent dialog open (dark): **0 violations**
  - Dark theme intake view (fresh OS-light visit, post-consent): **0 violations**
  - Dark theme (`#1F2D45` / `#293B59`) verified results view: **0 violations**
  - Light theme (`#F6E7DA` / `#FCF2E8`) verified results view: **0 violations**
  - Emergency mode (extra-large, high-contrast tokens) view: **0 violations**
  - Hindi (`lang="hi"`) and Marathi (`lang="mr"`) verified results views: **0 violations**
- **Google Lighthouse Audit (`dist/` via Cloud Run adapter)**: Performance **94**, Accessibility **100**, Best Practices **100**, CLS **0**.
- **Contrast Gate (`npm run contrast`)**: **52 / 52** Dark and Light pairs pass (`5.01:1–14.42:1` text `>= 4.5:1`; `3.45:1–9.03:1` control borders and focus rings `>= 3.0:1`).
- **Design Policy Gate (`npm run lint:design`)**: **0 violations** (enforces zero hard-coded colours outside `web/tokens.css`, strict Red & Bold allowlist with `<= 2` red elements per view, and zero inline styles).

## Viewport, Device & Interaction Checklist

| Check                                                                                                                                                            | Status | Notes                                                                                     |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | :---------------------------------------------------------------------------------------- |
| Dark-first fresh profile load + `theme-init.js` + `theme-color` meta                                                                                             |  Pass  | Opens `#1F2D45` regardless of OS setting; accessible `aria-label` announces current theme |
| All 18 portrait & landscape viewports (`320x568`, `360x640`, `375x667`, `390x844`, `412x915`, `768x1024`, `1024x768`, `1280x800`, `1440x900`) & `200%` text zoom |  Pass  | **0** horizontal overflow (`scrollWidth <= innerWidth`), `viewport-fit=cover`, `100dvh`   |
| Unbroken 220-char token & URL overflow test at `320x568`                                                                                                         |  Pass  | `overflow-wrap: anywhere` & `min-width: 0` prevent horizontal overflow                    |
| Minimum `44px × 44px` tap targets & `>= 16px` mobile inputs                                                                                                      |  Pass  | **0** interactive elements `< 44px`; **0** inputs `< 16px`; `touch-action: manipulation`  |
| Mobile sticky bar + `visualViewport` keyboard hiding & safe areas                                                                                                |  Pass  | Hides smoothly when software keyboard opens or text input is focused                      |
| Quick Mode `Escape` + browser Back (`popstate`) + language-switch focus retention                                                                                |  Pass  | Focus stays on `#ui-lang-select` during language switch; consent `cancel` focuses input   |
| Colour-blindness emulation (`protanopia`, `deuteranopia`, `tritanopia`) via Chrome CDP                                                                           |  Pass  | Icons, text labels, meter segments, and 5 distinct evidence underline styles remain clear |
| `Auto` / `Dark` / `Light` / `Emergency` modes + `prefers-contrast: more` + `forced-colors`                                                                       |  Pass  | Verified in Chrome across `prefers-reduced-motion` and in-app `Reduce motion`             |
| Offline PWA reload & prompt-gated Service Worker update                                                                                                          |  Pass  | Never auto-reloads on `controllerchange`; prompts banner until user taps reload           |
