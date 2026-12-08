# Code Map

- `src/domain/` — Pure, I/O-free emergency rules (`rules-data.js`, `rules.js`), verifier (`verifier-evidence.js`, `verifier.js`), guidance index, i18n, quick mode, share, store, theme, and report builders (reused by browser).
- `src/domain/types.js` — Central JSDoc structural type definitions checked by TypeScript.
- `src/domain/config.js` — Single source of truth for limits, triage ranks, photo floors, and reliability constants.
- `src/domain/errors.js` — Stable `ERROR_CODES`, `AppError`, and `problem+json` response builder.
- `src/app/` — Request validation (`check-request.js`) and dependency-injected `handleCheck` orchestration.
- `src/infra/` — Gemini REST client, circuit breaker, bounded LRU/TTL cache, IP rate limiter, magic-byte check, env validator, JSON logger.
- `adapters/netlify/` — Netlify Functions v2 ESM handlers (`/api/v1/check`, `/api/v1/health`) and shared HTTP adapter.
- `adapters/cloudrun/` — Zero-dependency Node HTTP server (`server.mjs`, `static.mjs`) serving fingerprinted `dist/` and `/api/v1/*` with `SIGTERM` shutdown.
- `data/` — Curated multilingual first-aid `guidance.json` and UI `i18n.json` dictionaries.
- `web/` — Accessible WCAG 2.2 AA frontend, consent dialog, cohesive `web/styles/*.css` partials, and modular `web/js/` (`app.js`, `check-runner.js`, `ui-shell.js`, `dom-utils.js`, `render.js`, `render-sections.js`, progressive voice/photo/quick-mode/PWA modules).
- `scripts/` — Zero-dep `build.mjs`, `check-coverage.mjs`, `check-cycles.mjs`, `eval.mjs`, `bench.mjs`, `contrast.mjs`, `lint-design.mjs`, and `check-links.mjs`.
- `test/` — `node:test` suites covering domain, infra, app, adapters, OpenAPI contract, security, and PWA.
- `docs/` — Architecture, ADRs, OpenAPI spec, evaluation report, model card, performance, and accessibility records.
