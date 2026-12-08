# UI & UX Baseline Audit (Before Upgrade)

This audit captures the baseline state of `web/styles/main.css`, `web/styles/print.css`, `web/index.html`, `web/offline.html`, and `web/js/render.js` prior to the UI/UX upgrade.

## 1. Contrast Failures & Pure White/Black Usage

| Location                        | Pair / Tokens                                                    | Measured Ratio |            Requirement             | Status   |
| :------------------------------ | :--------------------------------------------------------------- | :------------: | :--------------------------------: | :------- |
| `web/styles/main.css` (`:root`) | `--border` (`#cbd5e1`) on `--surface` (`#ffffff`)                |  **1.48 : 1**  |      >= 3.0 : 1 (UI boundary)      | **FAIL** |
| `web/styles/main.css` (`:root`) | `--border` (`#cbd5e1`) on `--bg` (`#fafaf8`)                     |  **1.42 : 1**  |      >= 3.0 : 1 (UI boundary)      | **FAIL** |
| `web/styles/main.css` (`dark`)  | `--border` (`#475569`) on `--surface` (`#111827`)                |  **2.34 : 1**  |      >= 3.0 : 1 (UI boundary)      | **FAIL** |
| `web/styles/main.css` (`dark`)  | `--border` (`#475569`) on `--bg` (`#0b1120`)                     |  **2.48 : 1**  |      >= 3.0 : 1 (UI boundary)      | **FAIL** |
| `web/styles/main.css` (`:root`) | `--surface: #ffffff`, `--primary-text: #ffffff`                  |       —        |   No pure `#FFFFFF` / `#000000`    | **FAIL** |
| `web/styles/main.css` (`dark`)  | `--bg: #0b1120`, `--surface: #111827`                            |       —        |    Lifted slate, not near-black    | **FAIL** |
| `web/styles/print.css`          | `body` (`#000000` on `#ffffff`), `.card` border `#000000`        |       —        |     Tokenized/non-pure colors      | **FAIL** |
| `web/offline.html`              | Inline `<style>` with `#fafaf8`, `#0f172a`, `#b91c1c`, `#ffffff` |       —        | No inline styles or hard-coded hex | **FAIL** |

### Passing Baseline Text Ratios (for comparison)

- Light body text (`#0f172a` on `#fafaf8`): `17.08 : 1`; muted (`#475569` on `#fafaf8`): `7.25 : 1`
- Light primary button (`#ffffff` on `#0f766e`): `5.47 : 1`; critical banner (`#991b1b` on `#fef2f2`): `7.60 : 1`; urgent (`#92400e` on `#fffbeb`): `6.84 : 1`
- Dark body text (`#f8fafc` on `#0b1120`): `18.00 : 1`; muted (`#cbd5e1` on `#0b1120`): `12.68 : 1`; primary button (`#042f2e` on `#14b8a6`): `5.81 : 1`

---

## 2. Hard-Coded Colours Outside Tokens

1. `web/styles/main.css:125` — `.brand-mark` sets `color: #ffffff` instead of a token.
2. `web/styles/main.css:172-178` — `.call-banner` hard-codes `background: #b91c1c`, `color: #ffffff`, and `border: 2px solid #7f1d1d`.
3. `web/styles/main.css:392` — `dialog::backdrop` hard-codes `rgba(15, 23, 42, 0.7)`.
4. `web/offline.html:7-29` — Embeds inline `<style>` with hard-coded `#fafaf8`, `#0f172a`, `#b91c1c`, `#ffffff` (also violates strict `style-src 'self'` CSP if rendered under server headers).
5. `web/styles/print.css:7-8,23` — Hard-codes `#ffffff` and `#000000`.
6. `web/styles/main.css` lacks semantic tokens for **Info (blue)**, **AI-derived (violet)**, **Verified (green, separate from non-urgent)**, **Missing-info highlight**, fluid type scale, spacing scale, elevation, and motion durations.

---

## 3. Red & Bold Policy Violations

### Red Usage Outside Allowed Controls

_(Policy allows red ONLY on the Call-now control and the Critical triage badge — max 2 visible red elements per view.)_

1. `web/styles/main.css:124` — `.brand-mark` (`+` header logo) uses `background: var(--critical-border)`.
2. `web/styles/main.css:189-191` — `.danger-card` ("Do NOT do" section) uses `border-color: var(--critical-border)` instead of amber/caution.

### Bold (`>= 700`) Misuse

_(Policy limits bold `>= 700` to short labels, key facts, and buttons; headings `600–700`; never whole paragraphs.)_

1. `web/styles/main.css:127` — `.brand-mark` uses `font-weight: 800`.
2. `web/styles/main.css:175` — `.call-banner` uses `font-weight: 800`.
3. `web/styles/main.css:306` — `.notice, .alert-box` applies `font-weight: 700` to entire multi-line notice/alert paragraphs.
4. `web/styles/main.css:217` — `.btn` uses `font-weight: 700` globally instead of `600`–`700` allowlist.
5. `web/styles/main.css:364` — `.provenance-tag` uses `font-weight: 700`.
6. `web/offline.html:25` — `.call` uses `font-weight: 800`.
7. `web/index.html` & `web/js/render.js` — `<strong>` wraps multi-word warning sentences inside `#consent-dialog` and `#contradictions-box`.

---

## 4. Colour-Only or Insufficient Semantic Carriers

1. **Do NOT card (`#donot-section`)**: Relies on `.danger-card` red border alone without a caution icon or distinct amber tint.
2. **Provenance tags (`.provenance-tag`)**: Uses identical neutral grey pills for `"from your message"`, `"from your notes"`, and `"system safety"`, with no colour/icon distinction.
3. **Photo confirmation (`#photo-confirm-box`)**: Appears as a plain neutral card with no violet AI indicator or AI badge distinguishing model-derived observations from verified text.
4. **Missing info & follow-ups (`#followup-list`, `#not-found-box`)**: Uses plain bullets with no amber missing-info highlight or icon.
5. **Interactive checklists & Quick Mode**: Checklist items are static lists (`<ol>`/`<ul>`) without step progress or interactive completion; Quick Mode uses text-only buttons with no visual incident icons.
6. **Triage & Header icons**: Uses mixed Unicode glyphs (`☎`, `⛔`, `⚠️`, `✓`, `+`) rather than a consistent accessible inline SVG sprite (`aria-hidden="true"`).
7. **Navigation & Mobile Ergonomics**: No sticky section jump navigation or sticky bottom mobile action bar (`Call`, `Copy script`, `Share`).

---

## 5. After Upgrade Summary (Before vs After)

| Area                       | Before (Baseline Audit)                                                               | After (Upgraded UI)                                                                                                     |
| :------------------------- | :------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------- |
| **Borders & Surface Harm** | Border ratios **1.42–2.48:1** (FAIL); `#FFFFFF` light / `#0B1120` dark glare          | Cream light (`#F6E7DA`/`#FCF2E8`) & lifted-slate dark (`#2B303A`/`#363C48`); borders **3.48–4.16:1** (**46/46** pass)   |
| **Hard-Coded Colours**     | Scattered `#ffffff`, `#000000`, `#b91c1c`, `rgba(...)`, inline `<style>` in `offline` | All tokens in `web/tokens.css`; zero inline styles; `npm run lint:design` **0 violations**                              |
| **Red & Bold Control**     | Red `.brand-mark` and `.danger-card`; `font-weight: 700/800` on paragraphs/notices    | `--critical` & red+bold restricted solely to Call-now button & Critical triage badge/meter; headings `600`, body `400`  |
| **Semantic Redundancy**    | Color-only borders, uniform grey provenance tags, Unicode symbols                     | Inline SVG sprite + text labels across Critical red, Urgent amber, Info blue, Verified green, AI violet, Teal actions   |
| **Interactive Ergonomics** | Static checklists, text-only Quick Mode, no jump nav, no CPR rhythm or evidence trace | Pipeline stepper, 4-segment triage meter, clickable evidence spans, interactive checklist + Focus mode, CPR helper, bar |

---

## 5. After Upgrade Summary (Before vs After)

| Area                       | Before (Baseline Audit)                                                               | After (Upgraded UI)                                                                                                     |
| :------------------------- | :------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------- |
| **Borders & Surface Harm** | Border ratios **1.42–2.48:1** (FAIL); `#FFFFFF` light / `#0B1120` dark glare          | Cream light (`#F6E7DA`/`#FCF2E8`) & lifted-slate dark (`#2B303A`/`#363C48`); borders **3.48–4.16:1** (**46/46** pass)   |
| **Hard-Coded Colours**     | Scattered `#ffffff`, `#000000`, `#b91c1c`, `rgba(...)`, inline `<style>` in `offline` | All tokens in `web/tokens.css`; zero inline styles; `npm run lint:design` **0 violations**                              |
| **Red & Bold Control**     | Red `.brand-mark` and `.danger-card`; `font-weight: 700/800` on paragraphs/notices    | `--critical` & red+bold restricted solely to Call-now button & Critical triage badge/meter; headings `600`, body `400`  |
| **Semantic Redundancy**    | Color-only borders, uniform grey provenance tags, Unicode symbols                     | Inline SVG sprite + text labels across Critical red, Urgent amber, Info blue, Verified green, AI violet, Teal actions   |
| **Interactive Ergonomics** | Static checklists, text-only Quick Mode, no jump nav, no CPR rhythm or evidence trace | Pipeline stepper, 4-segment triage meter, clickable evidence spans, interactive checklist + Focus mode, CPR helper, bar |
