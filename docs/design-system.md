# Intake Bridge Design System

## Color Semantics

Every semantic hue is paired with an inline SVG icon and an explicit text label—never color alone.

| Role                          | Dark Token (Default)              | Light Token                       | Allowed Usage                                                                                   |
| :---------------------------- | :-------------------------------- | :-------------------------------- | :---------------------------------------------------------------------------------------------- |
| **Canvas / Surface / Raised** | `#1f2d45` / `#293b59` / `#33476a` | `#f6e7da` / `#fcf2e8` / `#f4e6d8` | Lifted-blue dark default and warm skin-tone cream light surfaces                                |
| **Divider / Control Border**  | `#5b7197` / `#7f98c2`             | `#e4d3c2` / `#8f7864`             | Decorative section dividers vs `>= 3.0:1` interactive borders                                   |
| **Critical (Red)**            | `#ff9f98`                         | `#b3261e`                         | **ONLY** the Call-now control (`.call-banner`) and Critical badge (`.triage-critical`)          |
| **Urgent / Caution (Amber)**  | `#ffc571`                         | `#8f4a00`                         | Urgent triage, Do NOT items, validation messages, limited/offline notices, missing-info prompts |
| **Information (Blue)**        | `#9ccbff`                         | `#1d5fa6`                         | Incident form fields, location highlights, source citations and links                           |
| **Verified / Done (Green)**   | `#93dea9`                         | `#1d6a39`                         | Verified evidence from message, completed checklist steps, confirmed items, ready offline       |
| **AI-Derived (Violet)**       | `#cbbbff`                         | `#5a3e9e`                         | Model observations requiring confirmation (e.g., photo alerts) and AI mode badge                |
| **Actions & Handover (Teal)** | `#74ddd5`                         | `#0e6b6b`                         | Primary action buttons (`--text-on-solid` `#14202f` / `#fcf2e8`), handover card, copy & share   |
| **Missing-Info Highlight**    | `#4a3e2a`                         | `#ffe3a3`                         | Highlighted follow-up gaps and missing-information prompts                                      |

## Red & Bold Policy

- **Red + Bold (`font-weight >= 700` + `--critical`)** is restricted strictly to `.call-banner` (Call-now control) and `.triage-critical` (Critical triage badge). At most two red elements appear in any view.
- **Bold (`> 600`)** is limited to headings (`600–700`), short labels/key facts, and action buttons—never full paragraphs or stacked bold+uppercase.
- Enforced automatically via `npm run lint:design`.

## Motion Principles

- Respects both `@media (prefers-reduced-motion: reduce)` and the in-app **Reduce motion** toggle (`data-reduced-motion="true"`).
- Animates `transform` and `opacity` only (`150–220 ms`).
- Critical Call-now ring pulses gently at most once every `1.4 s` and disables under reduced motion.

## Measured WCAG 2.2 Contrast Table

Generated automatically by `npm run contrast`:

<!-- CONTRAST_TABLE_START -->

| Theme | Pair                      | Foreground | Background |    Ratio    |  Min  | Status |
| :---- | :------------------------ | :--------: | :--------: | :---------: | :---: | :----: |
| dark  | Body text on bg           | `#eaf0f8`  | `#1f2d45`  | **12.05:1** | 4.5:1 |  PASS  |
| dark  | Body text on surface      | `#eaf0f8`  | `#293b59`  | **9.83:1**  | 4.5:1 |  PASS  |
| dark  | Body text on raised       | `#eaf0f8`  | `#33476a`  | **8.14:1**  | 4.5:1 |  PASS  |
| dark  | Body text on surface-alt  | `#eaf0f8`  | `#33476a`  | **8.14:1**  | 4.5:1 |  PASS  |
| dark  | Muted text on bg          | `#bac8dc`  | `#1f2d45`  | **8.15:1**  | 4.5:1 |  PASS  |
| dark  | Muted text on surface     | `#bac8dc`  | `#293b59`  | **6.64:1**  | 4.5:1 |  PASS  |
| dark  | Muted text on raised      | `#bac8dc`  | `#33476a`  | **5.50:1**  | 4.5:1 |  PASS  |
| dark  | Critical text on surface  | `#ff9f98`  | `#293b59`  | **5.72:1**  | 4.5:1 |  PASS  |
| dark  | Critical text on tint     | `#ff9f98`  | `#4d3042`  | **5.87:1**  | 4.5:1 |  PASS  |
| dark  | Critical button text      | `#14202f`  | `#ff9f98`  | **8.35:1**  | 4.5:1 |  PASS  |
| dark  | Urgent text on surface    | `#ffc571`  | `#293b59`  | **7.23:1**  | 4.5:1 |  PASS  |
| dark  | Urgent text on tint       | `#ffc571`  | `#4a3e2a`  | **6.69:1**  | 4.5:1 |  PASS  |
| dark  | Missing-info highlight    | `#eaf0f8`  | `#4a3e2a`  | **9.10:1**  | 4.5:1 |  PASS  |
| dark  | Info text on surface      | `#9ccbff`  | `#293b59`  | **6.65:1**  | 4.5:1 |  PASS  |
| dark  | Info text on tint         | `#9ccbff`  | `#2f4c78`  | **5.11:1**  | 4.5:1 |  PASS  |
| dark  | Verified text on surface  | `#93dea9`  | `#293b59`  | **7.11:1**  | 4.5:1 |  PASS  |
| dark  | Verified text on tint     | `#93dea9`  | `#25483d`  | **6.40:1**  | 4.5:1 |  PASS  |
| dark  | AI text on surface        | `#cbbbff`  | `#293b59`  | **6.49:1**  | 4.5:1 |  PASS  |
| dark  | AI text on tint           | `#cbbbff`  | `#43407a`  | **5.37:1**  | 4.5:1 |  PASS  |
| dark  | Action text on surface    | `#74ddd5`  | `#293b59`  | **7.00:1**  | 4.5:1 |  PASS  |
| dark  | Action text on raised     | `#74ddd5`  | `#33476a`  | **5.80:1**  | 4.5:1 |  PASS  |
| dark  | Action button text        | `#14202f`  | `#74ddd5`  | **10.21:1** | 4.5:1 |  PASS  |
| dark  | Control border on bg      | `#7f98c2`  | `#1f2d45`  | **4.72:1**  | 3.0:1 |  PASS  |
| dark  | Control border on surface | `#7f98c2`  | `#293b59`  | **3.85:1**  | 3.0:1 |  PASS  |
| dark  | Focus ring on bg          | `#b5d3ff`  | `#1f2d45`  | **9.03:1**  | 3.0:1 |  PASS  |
| dark  | Focus ring on surface     | `#b5d3ff`  | `#293b59`  | **7.36:1**  | 3.0:1 |  PASS  |
| light | Body text on bg           | `#2a2018`  | `#f6e7da`  | **13.17:1** | 4.5:1 |  PASS  |
| light | Body text on surface      | `#2a2018`  | `#fcf2e8`  | **14.42:1** | 4.5:1 |  PASS  |
| light | Body text on raised       | `#2a2018`  | `#f4e6d8`  | **13.01:1** | 4.5:1 |  PASS  |
| light | Body text on surface-alt  | `#2a2018`  | `#eedbca`  | **11.85:1** | 4.5:1 |  PASS  |
| light | Muted text on bg          | `#5a4838`  | `#f6e7da`  | **7.18:1**  | 4.5:1 |  PASS  |
| light | Muted text on surface     | `#5a4838`  | `#fcf2e8`  | **7.86:1**  | 4.5:1 |  PASS  |
| light | Muted text on raised      | `#5a4838`  | `#f4e6d8`  | **7.09:1**  | 4.5:1 |  PASS  |
| light | Critical text on surface  | `#b3261e`  | `#fcf2e8`  | **5.92:1**  | 4.5:1 |  PASS  |
| light | Critical text on tint     | `#b3261e`  | `#fbdad6`  | **5.01:1**  | 4.5:1 |  PASS  |
| light | Critical button text      | `#fcf2e8`  | `#b3261e`  | **5.92:1**  | 4.5:1 |  PASS  |
| light | Urgent text on surface    | `#8f4a00`  | `#fcf2e8`  | **6.04:1**  | 4.5:1 |  PASS  |
| light | Urgent text on tint       | `#8f4a00`  | `#fbe3c4`  | **5.37:1**  | 4.5:1 |  PASS  |
| light | Missing-info highlight    | `#2a2018`  | `#ffe3a3`  | **12.72:1** | 4.5:1 |  PASS  |
| light | Info text on surface      | `#1d5fa6`  | `#fcf2e8`  | **5.87:1**  | 4.5:1 |  PASS  |
| light | Info text on tint         | `#1d5fa6`  | `#d9e7f8`  | **5.17:1**  | 4.5:1 |  PASS  |
| light | Verified text on surface  | `#1d6a39`  | `#fcf2e8`  | **5.99:1**  | 4.5:1 |  PASS  |
| light | Verified text on tint     | `#1d6a39`  | `#d7eedd`  | **5.41:1**  | 4.5:1 |  PASS  |
| light | AI text on surface        | `#5a3e9e`  | `#fcf2e8`  | **7.26:1**  | 4.5:1 |  PASS  |
| light | AI text on tint           | `#5a3e9e`  | `#e6dff7`  | **6.21:1**  | 4.5:1 |  PASS  |
| light | Action text on surface    | `#0e6b6b`  | `#fcf2e8`  | **5.70:1**  | 4.5:1 |  PASS  |
| light | Action text on raised     | `#0e6b6b`  | `#f4e6d8`  | **5.15:1**  | 4.5:1 |  PASS  |
| light | Action button text        | `#fcf2e8`  | `#0e6b6b`  | **5.70:1**  | 4.5:1 |  PASS  |
| light | Control border on bg      | `#8f7864`  | `#f6e7da`  | **3.45:1**  | 3.0:1 |  PASS  |
| light | Control border on surface | `#8f7864`  | `#fcf2e8`  | **3.77:1**  | 3.0:1 |  PASS  |
| light | Focus ring on bg          | `#0b57d0`  | `#f6e7da`  | **5.28:1**  | 3.0:1 |  PASS  |
| light | Focus ring on surface     | `#0b57d0`  | `#fcf2e8`  | **5.78:1**  | 3.0:1 |  PASS  |

<!-- CONTRAST_TABLE_END -->

## Component Inventory

- **Header & Controls**: Theme switcher (`Auto` / `Light` / `Dark`), `Emergency mode`, `Reduce motion`, and `Language` (`en`/`hi`/`mr`).
- **Jump Navigation**: Sticky pill bar (`Call`, `Form`, `Checklist`, `Handover`, `Missing info`) with colored indicators and text labels.
- **Pipeline Stepper & Skeletons**: Real-stage status indicator (`Reading` → `Safety rules` → `AI extraction / Skipped` → `Verify` → `Build plan`).
- **Triage Meter**: 4-segment bar (`Unknown`, `Non-urgent`, `Urgent`, `Critical`) + icon + plain-language rationale.
- **Evidence Highlights**: Interactive message span viewer with unique underline styles and field focus sync.
- **Interactive Checklist & CPR Helper**: Step counter (`N of M done`), Focus Mode (1 step at a time), and conditional drift-corrected hands-only CPR beat counter.
- **Mobile Bottom Bar**: Safe-area sticky `Call`, `Copy script`, and `Share` actions.
