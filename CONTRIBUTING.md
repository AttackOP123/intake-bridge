# Contributing to Intake Bridge

Thank you for helping improve Intake Bridge. This codebase prioritizes clarity, determinism, safety, and zero runtime dependencies.

## Engineering Standards

1. **Zero Runtime Dependencies**: All production code (`src/`, `adapters/`, `web/`) uses standard Node.js 20+ APIs and Web platform APIs only.
2. **Layered Architecture (Ports & Adapters)**:
   - `src/domain/`: pure functions, rules, verifier, report templates (no I/O, reused by browser).
   - `src/app/`: application orchestration (`handleCheck`) with dependency injection.
   - `src/infra/`: Gemini REST client, circuit breaker, rate limiter, cache, magic-byte validator, logger.
   - `adapters/`: Netlify Functions v2 and Cloud Run HTTP server.
3. **Code Clarity**:
   - Every source file begins with a 2–4 line module header comment.
   - Every exported function has JSDoc parameter and return types checked by `npm run typecheck`.
   - Maximum nesting depth is 3, cyclomatic complexity `<= 10`, max 4 parameters, zero nested ternaries, `<= 40` lines per function, and `<= 250` lines per source module (`src/`, `adapters/`, `web/js/`).
   - Explicit imports only (no barrel `index.js` files).
   - Never use `console.log` or `innerHTML`.
4. **Safety Rule**: Gemini extracts untrusted structured JSON; deterministic code verifies evidence spans and enforces triage monotonicity (`max` of floors). Never bypass verification or generate medical advice via LLM.

## Local Workflow

```bash
npm install
npm run check
```

## Git & Commit Convention

- Work on `main` or short-lived PRs using [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `test:`, `chore:`.
- Keep each commit focused on one logical change; never commit `node_modules/`, `dist/`, or `.env`.
