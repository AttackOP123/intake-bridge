# ADR 003: Dual Netlify Functions v2 and Cloud Run Adapters

- **Status**: Accepted
- **Context**: The project deploys primarily on Netlify (`publish = "dist"`, Functions v2) while also fulfilling Cloud Run containerized deployment requirements.
- **Decision**: Keep all HTTP validation, security headers, and route dispatch in `adapters/netlify/http-adapter.mjs` using standard Web `Request`/`Response` objects, wrapped by thin Netlify Functions v2 handlers (`check.mjs`, `health.mjs`) and a Node `http` server (`adapters/cloudrun/server.mjs`) with graceful `SIGTERM` handling.
- **Consequences**: Identical API behavior, headers, and error contracts on both platforms with zero duplicated business logic.
