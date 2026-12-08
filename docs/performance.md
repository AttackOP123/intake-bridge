# Performance & Efficiency Benchmarks

## Budgets & Measured Results

| Metric                                          |             Target Budget              |               Measured Result               |
| :---------------------------------------------- | :------------------------------------: | :-----------------------------------------: |
| Total client/shared JS size (`dist/`, gzipped)  |               `<= 60 KB`               |    **34.3 KB** (20 files, 110.8 KB raw)     |
| Rules-only max-input pipeline (`npm run bench`) |               `< 50 ms`                |     **~0.7–1.4 ms** avg (50 iterations)     |
| Gemini API calls per check                      | `1` max (0 on cache hit/rules/offline) | **1** (`temperature: 0`, cached by SHA-256) |
| External runtime dependencies / CDNs / fonts    |                  `0`                   | **0** (system font stack, pure ES modules)  |
| Lighthouse Performance                          |                `>= 90`                 |                **98 / 100**                 |
| Lighthouse Accessibility                        |                 `100`                  |                **100 / 100**                |
| Lighthouse Best Practices                       |                `>= 95`                 |                **100 / 100**                |

## Optimization Techniques

- **Precompiled RegEx & O(1) Maps**: `src/domain/rules.js` precompiles all multilingual red-flag patterns at module load; `src/domain/guidance.js` indexes entries once into a `Map<IncidentType, GuidanceEntry[]>`.
- **Client-Side Image Compression**: `web/js/photos.js` resizes images to `<= 1024px` longest side via `createImageBitmap` and `OffscreenCanvas` (stripping EXIF/GPS) under `500 KB` JPEG before upload.
- **Lazy Dynamic Imports**: Rarely needed modules (`voice.js`, `photos.js`, `location.js`, `share-ui.js`, `i18n.js`) load asynchronously via native `import()`.
- **Asset Fingerprinting & Cache Headers**: `scripts/build.mjs` hashes CSS assets and stamps `sw.js` with `__BUILD_HASH__`; `netlify.toml` and `adapters/cloudrun/server.mjs` serve `/assets/*` with `immutable` 1-year caching and `no-cache` for HTML and `sw.js`.
