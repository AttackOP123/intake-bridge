# Performance & Efficiency Benchmarks

## Pass F Measured Before vs After Results

| Metric                                           |   Target Budget    | Pre-Pass-F Baseline             | Post-Pass-F Measured                                                            |
| :----------------------------------------------- | :----------------: | :------------------------------ | :------------------------------------------------------------------------------ |
| Total client/shared JS (`dist/`, gzipped)        |     `<= 60 KB`     | `58,826 B` (`57.45 KB`, 38 JS)  | **`58,884 B` (`57.50 KB`, 38 files)**                                           |
| Total CSS (`dist/`, gzipped)                     |     `<= 15 KB`     | `5,655 B` (`5.52 KB`, 3 CSS)    | **`5,655 B` (`5.52 KB`, 3 hashed/concatenated CSS)**                            |
| Runtime startup (`createRuntime()`)              |     `< 20 ms`      | `2.64 ms`                       | **`2.64 ms`**                                                                   |
| End-to-end rules check (`handleCheck`, 50 runs)  |     `< 50 ms`      | `0.435 ms` avg                  | **`0.435 ms` avg**                                                              |
| Evidence highlighter (`segmentEvidenceMessage`)  |      `< 5 ms`      | `0.136 ms` avg                  | **`0.046 ms` avg** (`3x` speedup via single lowercasing)                        |
| Rules-only max-input pipeline (`npm run bench`)  |     `< 50 ms`      | `0.59 ms` avg                   | **`< 2 ms` avg** (verified per `npm run bench` run)                             |
| Gemini API calls per check                       |      `1` max       | `1` (`temperature: 0`)          | **`1`** (bounded SHA-256 LRU cache hit = `0` calls)                             |
| External runtime dependencies / CDNs / fonts     |        `0`         | `0`                             | **`0`** (system font stacks, pure ESM)                                          |
| Chrome CDP FCP / LCP / CLS (`1440x900`)          | `<= 1.8s / <= 0.1` | Measured in Pass F              | **`268 ms` FCP / `448 ms` LCP / `0.0494` CLS**                                  |
| Chrome Lighthouse (Perf / A11y / Best Practices) | `90+ / 100 / 95+`  | Measured post-refactor (Pass G) | **`94 / 100 / 100`** (`CLS: 0`, simulated mobile FCP `1253 ms` / LCP `2996 ms`) |
| Chrome 20-check JS heap delta (post-GC CDP)      |   Minimal growth   | Measured in Pass F              | **`+198 KB`** (`955 KB → 1,154 KB`)                                             |

> Note: All metrics above were measured directly against the built post-refactor `dist/` bundle served via `adapters/cloudrun/server.mjs` (local Node, headless Chrome DevTools Protocol, and Google Lighthouse); see [docs/accessibility.md](./accessibility.md) for Chromium `axe-core` audit details.

## Optimization Techniques

- **Precompiled RegEx & O(1) Maps**: `src/domain/rules.js` precompiles multilingual red-flag patterns once at module load; `src/domain/guidance.js` indexes guidance into a `Map<IncidentType, GuidanceEntry[]>`.
- **Single-Pass Evidence Highlighting**: `src/domain/evidence-spans.js` pre-computes `message.toLowerCase()` once per call and reuses module-scoped `TOKEN_CHAR_RE`, cutting `segmentEvidenceMessage` latency from `0.136 ms` to `0.046 ms`.
- **Single-Pass Incremental Rendering**: `web/js/render.js` and `web/js/render-sections.js` update DOM via `textContent`; `src/domain/app-store.js` coalesces concurrent submissions with `AbortController`.
- **Lazy Dynamic Imports & Fingerprinted CSS**: Rarely needed browser modules (`voice.js`, `photos.js`, `location.js`, `share-ui.js`, `i18n.js`, `highlights.js`, `cpr-helper.js`) load on demand via native `import()`; `scripts/build.mjs` concatenates all 5 CSS partials into one hashed stylesheet (`5.52 KB` gzipped) and stamps `sw.js`.
