# Performance & Efficiency Benchmarks

## Before vs After Measured Results

| Metric                                            |   Target Budget   | Baseline (Before)      | Current (After)                        |
| :------------------------------------------------ | :---------------: | :--------------------- | :------------------------------------- |
| Total client/shared JS (`dist/`, gzipped)         |    `<= 60 KB`     | `47,866 B` (`46.7 KB`) | **`52,653 B` (`51.4 KB`, 32 files)**   |
| Total CSS (`dist/`, gzipped)                      |    `<= 15 KB`     | `4,985 B` (`4.9 KB`)   | **`5,484 B` (`5.4 KB`, 3 CSS assets)** |
| Rules-only max-input pipeline (`npm run bench`)   |     `< 50 ms`     | `1.43 ms` avg          | **`0.57–1.60 ms` avg** (50 runs)       |
| Gemini API calls per check                        |      `1` max      | `1` (`temperature: 0`) | **`1`** (cached by SHA-256)            |
| External runtime dependencies / CDNs / fonts      |        `0`        | `0`                    | **`0`** (system font stacks, pure ESM) |
| Chrome Lighthouse (Perf / A11y / Best Practices)  | `90+ / 100 / 95+` | `95 / 100 / 100`       | **`95 / 100 / 100`**                   |
| Chrome LCP / CLS                                  | Low layout shift  | `920 ms` / `0.0492`    | **`1004 ms` / `0.038`**                |
| 20 repeated checks JS heap delta (`HeapProfiler`) |  Minimal growth   | `+144 KB`              | **`+82 KB`** (`9,683 KB → 9,765 KB`)   |

## Optimization Techniques

- **Precompiled RegEx & O(1) Maps**: `src/domain/rules.js` precompiles multilingual red-flag patterns once at module load; `src/domain/guidance.js` indexes guidance into a `Map<IncidentType, GuidanceEntry[]>`.
- **Single-Pass Incremental Rendering**: `web/js/render.js` separates section builders cleanly; `src/domain/app-store.js` coalesces concurrent submissions with `AbortController` to avoid redundant DOM rebuilds.
- **Lazy Dynamic Imports**: Rarely needed browser modules (`voice.js`, `photos.js`, `location.js`, `share-ui.js`, `i18n.js`, `highlights.js`, `cpr-helper.js`) load on demand via native `import()`.
- **Clean Asset Build & Caching**: `scripts/build.mjs` emits only fingerprinted CSS (`dist/assets/`), stamps `sw.js` with `__BUILD_HASH__`, and avoids duplicate unhashed CSS copies.
