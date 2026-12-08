# UI & UX Baseline Audit (Dark-First, Mobile-First & Bug-Hunt Cycle)

This Step 0 audit evaluates the current repository state (`dist/` & `web/`) against the Dark-First Theme, Mobile-First Responsive, Accessibility, and Code Efficiency requirements before making code changes.

---

## 1. Dark-First Theme & Palette Audit

| Check                                  | Current Baseline Behaviour                                                                                                             | Target Requirement                                                                                                                                   | Status           |
| :------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------- |
| **Default first-visit theme**          | Opens in Light cream (`#F6E7DA`, `data-theme=null`) when OS prefers light (`src/domain/theme-pref.js` defaults `"auto"`)               | Always opens in **Dark** mode on first visit regardless of OS setting; toggle cycles **Dark → Light → Auto**                                         | **FAIL**         |
| **Zero-flash theme init (`<head>`)**   | No blocking `<head>` script; theme applies after `web/js/app.js` loads (`type="module"`)                                               | Tiny external blocking same-origin `<script src="./js/theme-init.js">` in `<head>`, updates `theme-color` & `color-scheme`                           | **FAIL**         |
| **Dark tokens (lifted blue vs slate)** | Slate `#2B303A` bg, `#363C48` surface, `#414856` surface-alt, `#F2EEE7` text, `#8891A0` border; lacks `--divider` / `--control-border` | Lifted blue `#1F2D45` bg, `#293B59` surface, `#33476A` raised, `#EAF0F8` text, `#5B7197` divider, `#7F98C2` control-border, `#14202F` solid-btn text | **FAIL**         |
| **Light tokens**                       | Warm cream `#F6E7DA`/`#FCF2E8`; uses `#8B735E` border (`--divider` not separated)                                                      | Keep cream `#F6E7DA`/`#FCF2E8`, update `--control-border` to `#8F7864`, add subtle `--divider` (`#E7D7C7`)                                           | **NEEDS UPDATE** |
| **Static `<meta name="theme-color">`** | Hard-coded `#0E6B6B` in `web/index.html:6`                                                                                             | Dynamically updated per effective theme (`#1F2D45` Dark, `#F6E7DA` Light)                                                                            | **FAIL**         |
| **Header logo mark**                   | Plain `+` glyph wrapper inside `.brand-mark`                                                                                           | Clean inline SVG logo mark alongside product name, theme toggle, language switcher, Emergency, and Reduce motion                                     | **NEEDS UPDATE** |

---

## 2. Contrast, Red & Bold, and Semantic Carrier Audit

- **Previous contrast baseline**: All 46 current Light/Dark pairs in `web/tokens.css` pass (`5.01:1–14.42:1` text; `3.48:1–7.70:1` borders).
- **Proposed Dark-first token ratios (verified via `scripts/contrast.mjs` formula)**:
  - Body text (`#EAF0F8`) on bg (`#1F2D45`): **`12.05 : 1`**; on raised (`#33476A`): **`8.14 : 1`**
  - Muted text (`#BAC8DC`) on surface (`#293B59`): **`6.64 : 1`**
  - Action button text (`#14202F`) on `--action` (`#74DDD5`): **`10.21 : 1`**
  - Control border (`#7F98C2`) on bg (`#1F2D45`): **`4.72 : 1`**; on surface (`#293B59`): **`3.85 : 1`** (`>= 3.0:1` UI boundary)
  - Light control border (`#8F7864`) on surface (`#FCF2E8`): **`3.77 : 1`**; on bg (`#F6E7DA`): **`3.45 : 1`** (`>= 3.0:1` UI boundary)
  - Dark semantic tints: Critical `5.87:1`, Urgent `6.69:1`, Info `5.11:1`, Verified `6.40:1`, AI `5.37:1` (`>= 4.5:1`).
- **Remaining Red/Bold & Semantic Carrier gaps**:
  1. Inline `#toast-region` copy/share confirmations lack icon pairing; empty/error states in `renderReport` lists lack consistent dedicated empty-state icons + next-step guidance.
  2. Need `scripts/contrast.mjs` updated to verify `--divider`, `--control-border`, `--raised`, `--action`, and `--text-on-solid` in Dark & Light themes.

---

## 3. Mobile-First, Viewport & Tap-Target Audit (Real Chrome)

Tested in headless Chrome at all 18 portrait/landscape viewport combinations (`320x568`, `360x640`, `375x667`, `390x844`, `412x915`, `768x1024`, `1024x768`, `1280x800`, `1440x900`) plus `200%` text zoom:

| Check                                       | Measured Baseline Result                                                                           | Target Requirement                         | Status   |
| :------------------------------------------ | :------------------------------------------------------------------------------------------------- | :----------------------------------------- | :------- |
| `viewport-fit=cover` in `<meta viewport>`   | `width=device-width, initial-scale=1` (missing `viewport-fit=cover`)                               | Add `viewport-fit=cover` + safe-area CSS   | **FAIL** |
| Viewport `100vh` vs `dvh`                   | Uses fixed padding / lacks `min-height: 100dvh` & safe-area-aware bottom bar                       | Use `dvh` and `env(safe-area-inset-*)`     | **FAIL** |
| Input `font-size` at `320px–390px` phones   | `clamp(0.98rem, ...)` computes below `16px` (`15.68px–15.9px`) on narrow phones                    | `>= 16px` (`max(1rem, var(--text-base))`)  | **FAIL** |
| Long unbroken string overflow at `320x568`  | **Horizontal overflow (`scrollWidth > innerWidth` = `true`)** on unbroken URLs                     | **0 overflow** (`overflow-wrap: anywhere`) | **FAIL** |
| Interactive tap targets `>= 44x44px`        | **6 targets below 44px**: `.ev-span` (`33px` H), checkboxes (`24x24px`), `.source-link` (`22px` H) | All visible interactive controls `>= 44px` | **FAIL** |
| Sticky mobile bar + on-screen keyboard      | Does not hide/reposition when `visualViewport` shrinks for software keyboard                       | Hide/reposition cleanly on keyboard open   | **FAIL** |
| `touch-action: manipulation` on tap targets | Not applied globally on buttons/links/tiles                                                        | Add `touch-action: manipulation`           | **FAIL** |

---

## 4. Baseline Performance, Bundle & Memory Metrics

- **Chrome LCP**: `920 ms`, **CLS**: `0.0492`
- **20-check interactive average**: `104.9 ms/run`; **JS Heap growth over 20 checks**: `3,065 KB → 3,209 KB` (`+144 KB`).
- **Asset sizes (`dist/`)**: Total JS `47,866 B` (`46.7 KB` gz), Unique CSS `4,985 B` (`4.9 KB` gz). (Will track before/after cleanly in `docs/performance.md`.)

---

## 5. Prior UI Upgrade Reference (Historical Context)

The earlier light-cream & lifted-slate baseline established `web/tokens.css`, `npm run lint:design`, `npm run contrast`, inline SVG sprite, interactive checklist, CPR rhythm helper, evidence spans, and Jump nav; the Dark-First & Mobile-First upgrade extends those modules directly without duplicating them.

---

## 6. Post-Upgrade Verification (After Dark-First & Mobile-First Fixes)

| Check                                                    | Baseline Result                                | Post-Upgrade Verified Result                                                                                | Status   |
| :------------------------------------------------------- | :--------------------------------------------- | :---------------------------------------------------------------------------------------------------------- | :------- |
| **Default first-visit theme (OS light)**                 | Light cream (`#F6E7DA`, `data-theme=null`)     | **Dark-first (`#1F2D45`, `data-theme="dark"`)** via blocking `theme-init.js` + `theme-color`                | **PASS** |
| **Contrast gate (`npm run contrast`)**                   | 46/46 slate/cream pairs                        | **52 / 52** lifted-blue Dark + cream Light pairs (`5.01:1–14.42:1` text; `3.45:1–9.03:1` UI)                | **PASS** |
| **Red & Bold policy (`lint:design`)**                    | 2–3 red regions possible                       | **0 violations**; static HTML `<= 2` red check; red strictly on `.call-banner` & `.triage-critical`         | **PASS** |
| **18 viewports + `200%` zoom + `320px` unbroken string** | `320px` unbroken string overflowed (`true`)    | **0 overflow failures** across all 18 portrait/landscape viewports, `200%` zoom, & `320px` unbroken strings | **PASS** |
| **Tap targets & mobile input sizes**                     | 6 targets `< 44px`; `#ui-lang-select` `< 16px` | **0 targets `< 44px`**; **0 inputs `< 16px`**; `viewport-fit=cover`, `100dvh`, `visualViewport` hide        | **PASS** |
| **Perf, CLS & 20-check heap growth**                     | `LCP 920 ms`, `CLS 0.0492`, `+144 KB` heap     | `LCP 1004 ms`, **`CLS 0.038`**, **`+82 KB` heap** over 20 checks; Lighthouse `95`/`100`/`100`               | **PASS** |

---

## 6. Post-Upgrade Verification (After Dark-First & Mobile-First Fixes)

| Check                                                    | Baseline Result                                | Post-Upgrade Verified Result                                                                                | Status   |
| :------------------------------------------------------- | :--------------------------------------------- | :---------------------------------------------------------------------------------------------------------- | :------- |
| **Default first-visit theme (OS light)**                 | Light cream (`#F6E7DA`, `data-theme=null`)     | **Dark-first (`#1F2D45`, `data-theme="dark"`)** via blocking `theme-init.js` + `theme-color`                | **PASS** |
| **Contrast gate (`npm run contrast`)**                   | 46/46 slate/cream pairs                        | **52 / 52** lifted-blue Dark + cream Light pairs (`5.01:1–14.42:1` text; `3.45:1–9.03:1` UI)                | **PASS** |
| **Red & Bold policy (`lint:design`)**                    | 2–3 red regions possible                       | **0 violations**; static HTML `<= 2` red check; red strictly on `.call-banner` & `.triage-critical`         | **PASS** |
| **18 viewports + `200%` zoom + `320px` unbroken string** | `320px` unbroken string overflowed (`true`)    | **0 overflow failures** across all 18 portrait/landscape viewports, `200%` zoom, & `320px` unbroken strings | **PASS** |
| **Tap targets & mobile input sizes**                     | 6 targets `< 44px`; `#ui-lang-select` `< 16px` | **0 targets `< 44px`**; **0 inputs `< 16px`**; `viewport-fit=cover`, `100dvh`, `visualViewport` hide        | **PASS** |
| **Perf, CLS & 20-check heap growth**                     | `LCP 920 ms`, `CLS 0.0492`, `+144 KB` heap     | `LCP 1004 ms`, **`CLS 0.038`**, **`+82 KB` heap** over 20 checks; Lighthouse `95`/`100`/`100`               | **PASS** |
