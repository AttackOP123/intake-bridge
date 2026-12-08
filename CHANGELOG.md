# Changelog

All notable changes to Intake Bridge are documented in this file.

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
