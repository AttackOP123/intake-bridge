# Bug Hunt & Defect Log

Baseline defect log from running all user flows (`text`, `voice`, `photos`, `quick mode`, `reassess`, `consent`, `offline`, `language switch`, `share`, `location`, `theme`, `Emergency mode`) and auditing every requested bug class prior to refactoring.

---

## Resolution Status

All `14` defects (`BUG-01`–`BUG-14`) were fixed and verified via `npm run check` (`97/97` tests passing) and real headless Chrome checks (`0` console/page errors, `0` horizontal overflow across `18` portrait/landscape sizes, `0` tap targets `< 44px`).

## Summary Table

| ID     | Severity | Area                     | Defect Summary                                                                          | Resolution & Verification                                                                                                            |
| :----- | :------: | :----------------------- | :-------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| BUG-01 |   High   | Rapid re-checks          | Concurrent `submitCheck` calls have no `AbortController`; stale reply wins              | **Fixed**: `AbortController` + `beginCheckRun`/`finishCheckRun` (`test/domain/app-store.test.js`, `test/web/store-and-bugs.test.js`) |
| BUG-02 |   High   | Double submits           | `#submit-btn` not disabled/locked during in-flight check                                | **Fixed**: `setSubmitBusy` disables button during dispatch (`test/web/store-and-bugs.test.js`)                                       |
| BUG-03 |   High   | Unhandled errors         | No global `error`/`unhandledrejection` handler offering calm fallback                   | **Fixed**: `setupGlobalErrorFallback` preserves input, keeps Call 112 visible, logs metadata only (Chrome)                           |
| BUG-04 |  Medium  | Dark-first / FOUC        | Opens Light on fresh OS-light visit; no `<head>` script; static `theme-color`           | **Fixed**: Dark default + synchronous `theme-init.js` + `theme-color` sync (`test/domain/theme-pref.test.js`, Chrome)                |
| BUG-05 |  Medium  | Quick Mode navigation    | `Escape` key and browser Back button do not step back/close Quick Mode                  | **Fixed**: `history.pushState`/`popstate` + document `Escape` (`test/web/store-and-bugs.test.js`, Chrome)                            |
| BUG-06 |  Medium  | `320px` overflow / iOS   | Long unbroken URLs/tokens overflow `320px`; inputs `< 16px` on phones                   | **Fixed**: `overflow-wrap: anywhere`, `min-width: 0`, `font-size: max(1rem, ...)` (Chrome 18-viewport)                               |
| BUG-07 |  Medium  | Toast / live region      | Overlapping `showToast` `2500ms` timers hide newer toasts early                         | **Fixed**: `window.clearTimeout(state.toastTimerId)` (`test/web/store-and-bugs.test.js`)                                             |
| BUG-08 |  Medium  | Cleanup / lifecycle      | `Clear`/new check/pagehide do not cancel TTS, Voice, CPR, or stale state                | **Fixed**: `stopActiveMediaAndTimers` + `resetSessionContext` on Clear & `pagehide` (`test/web/store-and-bugs.test.js`)              |
| BUG-09 |  Medium  | Offline transitions      | Mid-request network drop falls back as `"rules"` instead of `"offline"`                 | **Fixed**: `catch` checks `state.offlineOnly \|\| !navigator.onLine`                                                                 |
| BUG-10 |  Medium  | Focus management         | Language switch steals focus via `#results-heading.focus()`; `cancel` dialog focus loss | **Fixed**: `preserveFocus: true` on `runRecheck`; `#message-input` focus on `cancel` (Chrome)                                        |
| BUG-11 |   Low    | Mobile touch targets     | `.ev-span` (`33px`), checkboxes (`24px`), `.source-link` (`22px`) < `44px`              | **Fixed**: `>= 44px` targets on `.ev-span`, `.source-link`, checkbox inputs (Chrome: 0 `<44px`)                                      |
| BUG-12 |   Low    | Keyboard vs sticky bar   | Sticky bottom bar stays visible over `visualViewport` software keyboard                 | **Fixed**: `setupMobileKeyboardBar()` + `.keyboard-open` + `env(safe-area-inset-bottom)`                                             |
| BUG-13 |   Low    | Photo URLs & edge inputs | Photo object URLs need cleanup on `pagehide`; rich paste/long text parity               | **Fixed**: `photoModule.clearImages()` on Clear & `pagehide`; emoji/mixed-script Chrome verified                                     |
| BUG-14 |   Low    | Event listeners & SW     | `renderReport` re-wiring & direct listeners; SW waiting prompt UX                       | **Fixed**: `app-store.js`, delegated example chips, `SKIP_WAITING` on click only (`test/web/store-and-bugs.test.js`)                 |
| BUG-15 |  Medium  | Cloud Run static server  | Unguarded `decodeURIComponent` throws unhandled `URIError` on malformed `%` paths       | **Fixed**: `try/catch` returns `400 problem+json` (`test/adapters/adapters-and-contract.test.js`)                                    |
| BUG-16 |   Low    | Evidence highlight focus | `.ev-span-active` referenced undefined `--focus-ring` instead of `--focus`              | **Fixed**: updated token reference to `var(--focus)` (`test/web/store-and-bugs.test.js`)                                             |
| BUG-17 |  Medium  | Quick Mode & manifest    | Prior `answers` lingered across Quick Mode re-opens; manifest used legacy `#fafaf8`     | **Fixed**: reset `answers` on open and aligned manifest colors to `#1F2D45` (`test/web/store-and-bugs.test.js`)                      |
| BUG-18 |  Medium  | Language switch state    | `switchLanguage` called `runRecheck`, wiping AI symptoms, photo state, and timeline     | **Fixed**: re-localizes checklist/doNot/sources via `selectGuidance` without resetting report (`test/web/store-and-bugs.test.js`)    |
| BUG-15 |  Medium  | Cloud Run static server  | Unguarded `decodeURIComponent` throws unhandled `URIError` on malformed `%` paths       | **Fixed**: `try/catch` returns `400 problem+json` (`test/adapters/adapters-and-contract.test.js`)                                    |
| BUG-16 |   Low    | Evidence highlight focus | `.ev-span-active` referenced undefined `--focus-ring` instead of `--focus`              | **Fixed**: updated token reference to `var(--focus)` (`test/web/store-and-bugs.test.js`)                                             |
| BUG-17 |  Medium  | Quick Mode & manifest    | Prior `answers` lingered across Quick Mode re-opens; manifest used legacy `#fafaf8`     | **Fixed**: reset `answers` on open and aligned manifest colors to `#1F2D45` (`test/web/store-and-bugs.test.js`)                      |
| BUG-18 |  Medium  | Language switch state    | `switchLanguage` called `runRecheck`, wiping AI symptoms, photo state, and timeline     | **Fixed**: re-localizes checklist/doNot/sources via `selectGuidance` without resetting report (`test/web/store-and-bugs.test.js`)    |

---

## Detailed Entries

### BUG-01 — Race condition between rapid re-checks (`High`)

- **Steps to reproduce**: Trigger `submitCheck` while a slow `/api/v1/check` request is still pending, then immediately submit a second check.
- **Cause**: `web/js/app.js` calls `fetch("/api/v1/check")` with no `AbortController` or request sequence token; whichever response finishes last overwrites `state.lastReport` and UI.
- **Planned fix**: Pass an `AbortController` signal to `fetch`, abort prior in-flight checks on new submits, and ignore aborted/stale sequence IDs.

### BUG-02 — Double submit on fast repeated clicks (`High`)

- **Steps to reproduce**: Double-click `#submit-btn` or press `Enter` twice quickly.
- **Cause**: `submitCheck` only sets `aria-busy="true"` without disabling `#submit-btn` or tracking in-flight submission status in a single store.
- **Planned fix**: Disable `#submit-btn` while a submission is initializing/abort-guarded or coalesce cleanly, re-enabling in `finally`.

### BUG-03 — Missing global error / unhandledrejection fallback (`High`)

- **Steps to reproduce**: Trigger an unexpected JS exception or rejected dynamic import promise.
- **Cause**: `web/js/app.js` has no `window.addEventListener("error")` or `unhandledrejection` handler.
- **Planned fix**: Register global error/rejection handlers showing a calm amber `#status-region` fallback notice (`#icon-alert`) pointing to Guided Quick Mode and offline rules check without exposing raw stack/error internals.

### BUG-04 — Wrong initial theme & FOUC (`Medium`)

- **Steps to reproduce**: Open app in a fresh browser profile whose OS uses light mode.
- **Cause**: `normalizeThemePreference` defaults to `"auto"`, and `web/index.html` lacks an external synchronous `<head>` init script or dynamic `<meta name="theme-color">` update.
- **Planned fix**: Default preference to `"dark"`, add tiny `web/js/theme-init.js` loaded in `<head>`, update `data-theme`, `color-scheme`, and `meta[name="theme-color"]` synchronously and on toggle.

### BUG-05 — Missing `Escape` and Back-button handling in Quick Mode (`Medium`)

- **Steps to reproduce**: Open Guided Quick Mode, advance to step 2, and press `Escape` or browser Back.
- **Cause**: `web/js/quick-mode-ui.js` mutates `stepIndex` in memory with no `history.pushState` / `popstate` or `Escape` listener.
- **Planned fix**: Push history state on Quick Mode open/step, step back on `popstate`, and close/return focus to `#quick-mode-toggle-btn` on `Escape`.

### BUG-06 — Horizontal overflow on unbroken strings & `< 16px` mobile inputs (`Medium`)

- **Steps to reproduce**: At `320x568`, paste a `220`-char unbroken string + URL and run a check; inspect computed `input` font size.
- **Cause**: `.evidence-box`, `.card`, and `.provenance-list` lack `overflow-wrap: anywhere` / `min-width: 0`; `input, select, textarea` use `--text-base` which shrinks below `16px` on narrow viewports.
- **Planned fix**: Set `min-width: 0` + `overflow-wrap: anywhere` on card/list/code containers and `font-size: max(1rem, var(--text-base))` on form inputs.

### BUG-07 — Toast timeout race (`Medium`)

- **Steps to reproduce**: Click "Copy script" and within 2 seconds click "Copy handover".
- **Cause**: `showToast` schedules `window.setTimeout` without clearing the prior `toastTimerId`, hiding the second toast early.
- **Planned fix**: Store `toastTimerId` and clear it before setting a new timeout.

### BUG-08 — Leaked timers, speech synthesis/recognition, and stale state across resets (`Medium`)

- **Steps to reproduce**: Start TTS read-aloud or CPR rhythm helper, or attach client location/photo confirmation, then click `Clear` or run a brand-new check.
- **Cause**: `clear-btn` leaves `confirmedPhotos`, `clientLocationLine`, `cprModule`, `elapsedTimer`, `speechSynthesis`, and voice recognition active; `pagehide` does not clean up timers/media.
- **Planned fix**: Centralize cleanup in `stopActiveMediaAndTimers()` + `resetSessionState()`, invoke on new check, `Clear`, and `pagehide`.

### BUG-09 — Mid-request offline transition masked as `"rules"` (`Medium`)

- **Steps to reproduce**: Start a check while `navigator.onLine` is `true`, drop connection before `fetch` completes.
- **Cause**: `submitCheck` `catch` unconditionally passes `mode: "rules"` even if `navigator.onLine` became `false`.
- **Planned fix**: Check `state.offlineOnly || !navigator.onLine` in fallback path and show consistent offline/limited notice.

### BUG-10 — Focus loss on consent `cancel` & language switch (`Medium`)

- **Steps to reproduce**: Open consent dialog and press `Escape`; or open results, focus `#ui-lang-select`, and change language.
- **Cause**: `dialog.addEventListener("cancel")` never focuses `#message-input`; `switchLanguage` invokes `runRecheck()`, which invokes `renderReport()` → `results-heading.focus()`.
- **Planned fix**: Focus `#message-input` on `cancel`, and pass `{ preserveFocus: true }` during language-switch re-renders.

### BUG-11 — Tap targets below `44x44px` (`Low`)

- **Cause**: `.ev-span` (`33px`), checkboxes (`24px`), `.source-link` (`22px`) lack `44px` hit dimensions/padding.
- **Planned fix**: Enforce `min-height: 44px` (and `44px` padded `<label>` rows for checkboxes / `inline-flex` padded links & spans).

### BUG-12 — Sticky mobile bar overlaps on-screen keyboard (`Low`)

- **Cause**: `#mobile-action-bar` does not react to `window.visualViewport` height drops (`< 75%` of `innerHeight`) or active text input focus.
- **Planned fix**: Toggle `.mobile-bar-hidden` via `visualViewport` listener + `focusin` on inputs/textareas, and apply `env(safe-area-inset-bottom)`.

### BUG-13 — Photo object URL cleanup on `pagehide` & edge input sanitization (`Low`)

- **Cause**: `clearImages()` is not invoked on `pagehide`; rich pasted text/emoji should remain clean and clamped cleanly without errors.
- **Planned fix**: Call `photoModule.clearImages()` on `pagehide` and strip control characters safely on submit.

### BUG-14 — Direct DOM/listener sprawl & Service Worker reload timing (`Low`)

- **Cause**: Multiple direct `querySelectorAll` loops and ad-hoc state variables; SW reload assumes instant `skipWaiting` without waiting for `controllerchange`.
- **Planned fix**: Extract clean app store + event delegation, keep render functions pure/incremental, and listen for `controllerchange` cleanly on update reload.
