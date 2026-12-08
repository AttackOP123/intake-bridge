# ADR 004: Warm Cream / Lifted Slate Palette and Strict Red & Bold Policy

- **Status**: Accepted
- **Context**: In an emergency, stark pure white/black glares, weak neutral borders (`1.42:1`–`2.48:1`), and scattered red/bold alarms increase cognitive load and alarm fatigue. Meanwhile, strict CSP (`style-src 'self'`) prohibits inline style attributes and external fonts/CDNs.
- **Decision**:
  1. Centralize all colours, spacing, fluid `clamp()` typography, radius, elevation, and motion (`150–250 ms`) tokens in [web/tokens.css](../../web/tokens.css) using a skin-tone cream Light palette (`#F6E7DA` bg, `#FCF2E8` surface, `#2A2018` text), lifted-slate Dark palette (`#2B303A` bg, `#363C48` surface, `#F2EEE7` text), `Auto` system follow, `Emergency` high-contrast scaling, `prefers-contrast: more`, and `forced-colors: active`.
  2. Assign consistent semantic colours paired with inline SVG icons and text labels: Critical Red (`Call 112` & `Critical` badge/meter only), Urgent Amber ("Do NOT" steps, validation, offline notices, missing-info highlight), Info Blue (incident fields, citations), Verified Green (matched evidence, done checklist items), AI Violet (model-extracted suggestions/photo observations), and Teal (primary buttons, handover).
  3. Enforce strict Red & Bold limits and zero inline styles/hard-coded colours automatically via [scripts/lint-design.mjs](../../scripts/lint-design.mjs) (`npm run lint:design`) and verify WCAG 2.2 AA contrast ratios across all Light/Dark pairs via [scripts/contrast.mjs](../../scripts/contrast.mjs) (`npm run contrast`).
- **Consequences**: Every theme maintains `>= 4.5:1` text and `>= 3.0:1` UI boundary contrast, red+bold draws eye attention exclusively to calling 112 and critical severity, and regressions fail CI immediately.
