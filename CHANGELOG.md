# Changelog

All notable changes to Intake Bridge are documented in this file.

## [1.2.2] - 2026-12-08

### Added & Hardened (Pass D Alignment & Pass E Security)

- **Strict Override & Quick Mode Key Allowlisting (`src/app/check-request.js`, `docs/openapi.yaml`)**: Restricted `confirmedOverrides` and `quickMode` to explicitly allowlisted own keys (`400 VALIDATION_ERROR` on unknown fields, `__proto__`, `constructor`, or `prototype`).
- **Desktop Intent-to-Action Bridge & Fake Medical History Preset (`web/index.html`, `web/js/app.js`)**: Added DOM-ordered two-column desktop layout (`>= 1080px`) and `[FAKE SAMPLE]` medical history preset routed through the real pipeline.
- **Security & ReDoS Verification (`SECURITY.md`, `test/domain/rules.test.js`)**: Verified 4,000-char near-match ReDoS linearity (`< 25 ms`), full git history secret scan (`0` secrets), and `npm audit --audit-level=high` (`0` vulnerabilities).
- **Efficiency, Accessibility & Scorecard (`docs/performance.md`, `docs/accessibility.md`, `docs/scorecard.md`)**: Optimized `evidence-spans.js` single-pass lowercasing (`0.136 ms -> 0.046 ms`), verified Chrome `axe-core` (`0` violations across 7 states/languages) & Google Lighthouse (`94 / 100 / 100`), switched desktop two-column breakpoint to `67.5rem`, streamlined `.github/workflows/ci.yml` (`npm run check` + `docker-health`), and documented final fresh-clone verification in `docs/scorecard.md`.

## [1.2.1] - 2026-12-08

### Fixed (Pass B Correctness & Edge Cases)

- **Malformed Path Handling (`adapters/cloudrun/server.mjs`)**: Guarded `decodeURIComponent` against invalid percent-encoded paths and return structured `400 application/problem+json`.
- **Evidence Focus Token & Manifest Theme (`web/styles/main.css`, `web/manifest.webmanifest`)**: Corrected `.ev-span-active` outline from undefined `--focus-ring` to `--focus`, and aligned PWA manifest colors to dark-first `#1F2D45`.
- **Quick Mode Reset & Language-Switch Preservation (`web/js/quick-mode-ui.js`, `web/js/app.js`)**: Reset closed-over Quick Mode answers when reopening at step 0, and re-localized active checklist/sources cleanly via `selectGuidance` during language switches without erasing AI symptoms, photo confirmations, or reassessment timelines.

## [1.2.0] - 2026-12-08

### Added & Fixed (Dark-First Theme, Mobile-First Layout, Bug Hunt & Store Refactor)

- **Dark-First Lifted Blue Theme System**: Set dark mode (`#1F2D45` / `#293B59` / `#33476A`) as the first-visit default with blocking [web/js/theme-init.js](./web/js/theme-init.js) (`try/catch` guarded, dynamic `theme-color`, `color-scheme`), `Dark → Light → Auto` header cycling with explicit `aria-label`, `52 / 52` passing contrast pairs in [scripts/contrast.mjs](./scripts/contrast.mjs), strict 2-red-element HTML/CSS check in [scripts/lint-design.mjs](./scripts/lint-design.mjs), and [ADR 005](./docs/adr/005-dark-first-lifted-blue-theme.md).
- **Mobile-First Responsive & Touch Polish**: Added `viewport-fit=cover`, `100dvh`, `env(safe-area-inset-*)`, `>= 16px` form inputs (`select.btn` included), `>= 44x44px` tap targets (`0` under `44px`), `overflow-wrap: anywhere` unbroken-string wrapping across 18 portrait/landscape sizes + `200%` zoom, `visualViewport` sticky-bar hiding when keyboard opens, inline SVG bridge emblem, and calm empty/toast states.
- **Bug Hunt & Domain Store**: Extracted [src/domain/app-store.js](./src/domain/app-store.js), added `AbortController` race cancellation, double-submit guard, metadata-only global error fallback preserving input & Call 112, Quick Mode `Escape`/`popstate` navigation, full timer/voice/TTS/photo cleanup on Clear & `pagehide`, prompt-gated SW reload (no `controllerchange` auto-reload), and regression tests in [test/web/store-and-bugs.test.js](./test/web/store-and-bugs.test.js) and [docs/bug-log.md](./docs/bug-log.md).

## [1.1.0] - 2026-12-08

### Added & Improved (UI & UX Upgrade)

- **Design Tokens & Accessibility**: Introduced [web/tokens.css](./web/tokens.css) with warm skin-tone cream Light palette, lifted-slate Dark palette, `Auto`/`Light`/`Dark` header theme toggle, `Emergency` high-contrast sizing, `prefers-contrast: more`, `forced-colors: active`, Devanagari-safe typography (`1.6` line-height), and in-app `Reduce motion` toggle.
- **Automated Design & Contrast Gates**: Added `npm run contrast` ([scripts/contrast.mjs](./scripts/contrast.mjs), 46/46 passing pairs) and `npm run lint:design` ([scripts/lint-design.mjs](./scripts/lint-design.mjs), enforcing strict Red & Bold policy, zero hard-coded colours outside tokens, and zero inline styles), wired into `npm run check` and CI.
- **Calm Interactive Emergency UX**: Added live 3-step pipeline stepper with skeletons, 4-segment triage meter, clickable evidence-span highlights synced to fields, interactive checklist with Progress & Focus Mode, elapsed timer pill, conditional Hands-Only CPR rhythm helper (`100–120 BPM` read from `data/guidance.json`), 8 visual Quick Mode incident tiles, unified inline SVG sprite, sticky Jump navigation, mobile sticky bottom bar, and toast notifications.
- **Documentation & Baseline Audit**: Added [docs/ui-audit.md](./docs/ui-audit.md), [docs/design-system.md](./docs/design-system.md), [ADR 004](./docs/adr/004-warm-palette-and-red-bold-policy.md), and refreshed [docs/accessibility.md](./docs/accessibility.md).

## [1.0.0] - 2026-12-07

### Added

- **P0**: Pure domain pipeline (`rules.js`, `verifier.js`, `guidance.js`, `report.js`), curated multilingual `data/guidance.json`, consent dialog, Netlify Functions v2 & Cloud Run HTTP adapters, strict security headers, OpenAPI 3.1 contract, zero-dep build & benchmark scripts.
- **P1**: Guided Quick Mode, Web Speech dictation, client-side EXIF-stripping photo upload & server magic-byte validation, offline PWA with versioned service worker, evaluation harness & model card, explainability panel, and local reassessment timeline.
- **P2**: Hindi & Marathi UI/checklist switcher (`data/i18n.json`), safe WhatsApp & SMS share builder, and client-only approximate location helper.
