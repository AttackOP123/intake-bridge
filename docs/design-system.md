# Intake Bridge Design System

## Color Semantics

Every semantic hue is paired with an inline SVG icon and an explicit text label—never color alone.

| Role                          | Light Token | Dark Token | Allowed Usage                                                                                   |
| :---------------------------- | :---------- | :--------- | :---------------------------------------------------------------------------------------------- |
| **Critical (Red)**            | `#b3261e`   | `#ff9f98`  | **ONLY** the Call-now control and the Critical triage badge/meter segment                       |
| **Urgent / Caution (Amber)**  | `#8f4a00`   | `#ffc571`  | Urgent triage, Do NOT items, validation messages, limited/offline notices, missing-info prompts |
| **Information (Blue)**        | `#1d5fa6`   | `#92bfff`  | Incident form fields, location highlights, source citations and links                           |
| **Verified / Done (Green)**   | `#1d6a39`   | `#92dba8`  | Verified evidence from message, completed checklist steps, confirmed items, ready offline       |
| **AI-Derived (Violet)**       | `#5a3e9e`   | `#c6b5ff`  | Model observations requiring confirmation (e.g., photo alerts) and AI mode badge                |
| **Actions & Handover (Teal)** | `#0e6b6b`   | `#74d8d2`  | Primary action buttons, handover brief card, copy and share actions                             |
| **Missing-Info Highlight**    | `#ffe3a3`   | `#5a4a1e`  | Highlighted follow-up gaps and missing-information prompts                                      |

## Red & Bold Policy

- **Red + Bold (`font-weight >= 700` + `--critical`)** is restricted strictly to `.call-banner`, `.sticky-call`, `.triage-critical`, and `.meter-seg-critical`. At most two red elements appear in any view.
- **Bold (`> 600`)** is limited to headings (`600–700`), short labels/key facts, and action buttons—never full paragraphs or stacked bold+uppercase.
- Enforced automatically via `npm run lint:design`.

## Motion Principles

- Respects both `@media (prefers-reduced-motion: reduce)` and the in-app **Reduce motion** toggle (`data-reduced-motion="true"`).
- Animates `transform` and `opacity` only (`150–220 ms`).
- Critical Call-now ring pulses gently at most once every `1.4 s` and disables under reduced motion.

## Measured WCAG 2.2 Contrast Table

Generated automatically by `npm run contrast`:

<!-- CONTRAST_TABLE_START -->

| Theme | Pair                     | Foreground | Background |    Ratio    |  Min  | Status |
| :---- | :----------------------- | :--------: | :--------: | :---------: | :---: | :----: |
| light | Body text on bg          | `#2a2018`  | `#f6e7da`  | **13.17:1** | 4.5:1 |  PASS  |
| light | Body text on surface     | `#2a2018`  | `#fcf2e8`  | **14.42:1** | 4.5:1 |  PASS  |
| light | Body text on surface-alt | `#2a2018`  | `#eedbca`  | **11.85:1** | 4.5:1 |  PASS  |
| light | Muted text on bg         | `#5a4838`  | `#f6e7da`  | **7.18:1**  | 4.5:1 |  PASS  |
| light | Muted text on surface    | `#5a4838`  | `#fcf2e8`  | **7.86:1**  | 4.5:1 |  PASS  |
| light | Critical text on surface | `#b3261e`  | `#fcf2e8`  | **5.92:1**  | 4.5:1 |  PASS  |
| light | Critical text on tint    | `#b3261e`  | `#fbdad6`  | **5.01:1**  | 4.5:1 |  PASS  |
| light | Critical button text     | `#fcf2e8`  | `#b3261e`  | **5.92:1**  | 4.5:1 |  PASS  |
| light | Urgent text on surface   | `#8f4a00`  | `#fcf2e8`  | **6.04:1**  | 4.5:1 |  PASS  |
| light | Urgent text on tint      | `#8f4a00`  | `#fbe3c4`  | **5.37:1**  | 4.5:1 |  PASS  |
| light | Missing-info highlight   | `#2a2018`  | `#ffe3a3`  | **12.72:1** | 4.5:1 |  PASS  |
| light | Info text on surface     | `#1d5fa6`  | `#fcf2e8`  | **5.87:1**  | 4.5:1 |  PASS  |
| light | Info text on tint        | `#1d5fa6`  | `#d9e7f8`  | **5.17:1**  | 4.5:1 |  PASS  |
| light | Verified text on surface | `#1d6a39`  | `#fcf2e8`  | **5.99:1**  | 4.5:1 |  PASS  |
| light | Verified text on tint    | `#1d6a39`  | `#d7eedd`  | **5.41:1**  | 4.5:1 |  PASS  |
| light | AI text on surface       | `#5a3e9e`  | `#fcf2e8`  | **7.26:1**  | 4.5:1 |  PASS  |
| light | AI text on tint          | `#5a3e9e`  | `#e6dff7`  | **6.21:1**  | 4.5:1 |  PASS  |
| light | Teal text on surface     | `#0e6b6b`  | `#fcf2e8`  | **5.70:1**  | 4.5:1 |  PASS  |
| light | Teal button text         | `#fcf2e8`  | `#0e6b6b`  | **5.70:1**  | 4.5:1 |  PASS  |
| light | Border on bg             | `#8b735e`  | `#f6e7da`  | **3.68:1**  | 3.0:1 |  PASS  |
| light | Border on surface        | `#8b735e`  | `#fcf2e8`  | **4.03:1**  | 3.0:1 |  PASS  |
| light | Focus ring on bg         | `#0b57d0`  | `#f6e7da`  | **5.28:1**  | 3.0:1 |  PASS  |
| light | Focus ring on surface    | `#0b57d0`  | `#fcf2e8`  | **5.78:1**  | 3.0:1 |  PASS  |
| dark  | Body text on bg          | `#f2eee7`  | `#2b303a`  | **11.45:1** | 4.5:1 |  PASS  |
| dark  | Body text on surface     | `#f2eee7`  | `#363c48`  | **9.57:1**  | 4.5:1 |  PASS  |
| dark  | Body text on surface-alt | `#f2eee7`  | `#414856`  | **7.94:1**  | 4.5:1 |  PASS  |
| dark  | Muted text on bg         | `#c9c3b9`  | `#2b303a`  | **7.56:1**  | 4.5:1 |  PASS  |
| dark  | Muted text on surface    | `#c9c3b9`  | `#363c48`  | **6.32:1**  | 4.5:1 |  PASS  |
| dark  | Critical text on surface | `#ff9f98`  | `#363c48`  | **5.62:1**  | 4.5:1 |  PASS  |
| dark  | Critical text on tint    | `#ff9f98`  | `#4f2e31`  | **6.03:1**  | 4.5:1 |  PASS  |
| dark  | Critical button text     | `#2b303a`  | `#ff9f98`  | **6.72:1**  | 4.5:1 |  PASS  |
| dark  | Urgent text on surface   | `#ffc571`  | `#363c48`  | **7.11:1**  | 4.5:1 |  PASS  |
| dark  | Urgent text on tint      | `#ffc571`  | `#4b3a1f`  | **7.00:1**  | 4.5:1 |  PASS  |
| dark  | Missing-info highlight   | `#f2eee7`  | `#5a4a1e`  | **7.46:1**  | 4.5:1 |  PASS  |
| dark  | Info text on surface     | `#92bfff`  | `#363c48`  | **5.86:1**  | 4.5:1 |  PASS  |
| dark  | Info text on tint        | `#92bfff`  | `#2c405e`  | **5.55:1**  | 4.5:1 |  PASS  |
| dark  | Verified text on surface | `#92dba8`  | `#363c48`  | **6.81:1**  | 4.5:1 |  PASS  |
| dark  | Verified text on tint    | `#92dba8`  | `#2a4636`  | **6.37:1**  | 4.5:1 |  PASS  |
| dark  | AI text on surface       | `#c6b5ff`  | `#363c48`  | **6.04:1**  | 4.5:1 |  PASS  |
| dark  | AI text on tint          | `#c6b5ff`  | `#40386b`  | **5.74:1**  | 4.5:1 |  PASS  |
| dark  | Teal text on surface     | `#74d8d2`  | `#363c48`  | **6.59:1**  | 4.5:1 |  PASS  |
| dark  | Teal button text         | `#2b303a`  | `#74d8d2`  | **7.88:1**  | 4.5:1 |  PASS  |
| dark  | Border on bg             | `#8891a0`  | `#2b303a`  | **4.16:1**  | 3.0:1 |  PASS  |
| dark  | Border on surface        | `#8891a0`  | `#363c48`  | **3.48:1**  | 3.0:1 |  PASS  |
| dark  | Focus ring on bg         | `#a8c7fa`  | `#2b303a`  | **7.70:1**  | 3.0:1 |  PASS  |
| dark  | Focus ring on surface    | `#a8c7fa`  | `#363c48`  | **6.44:1**  | 3.0:1 |  PASS  |

<!-- CONTRAST_TABLE_END -->

## Component Inventory

- **Header & Controls**: Theme switcher (`Auto` / `Light` / `Dark`), `Emergency mode`, `Reduce motion`, and `Language` (`en`/`hi`/`mr`).
- **Jump Navigation**: Sticky pill bar (`Call`, `Form`, `Checklist`, `Handover`, `Missing info`) with colored indicators and text labels.
- **Pipeline Stepper & Skeletons**: Real-stage status indicator (`Reading` → `Safety rules` → `AI extraction / Skipped` → `Verify` → `Build plan`).
- **Triage Meter**: 4-segment bar (`Unknown`, `Non-urgent`, `Urgent`, `Critical`) + icon + plain-language rationale.
- **Evidence Highlights**: Interactive message span viewer with unique underline styles and field focus sync.
- **Interactive Checklist & CPR Helper**: Step counter (`N of M done`), Focus Mode (1 step at a time), and conditional drift-corrected hands-only CPR beat counter.
- **Mobile Bottom Bar**: Safe-area sticky `Call`, `Copy script`, and `Share` actions.
