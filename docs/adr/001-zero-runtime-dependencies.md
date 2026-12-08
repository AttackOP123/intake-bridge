# ADR 001: Zero Runtime Dependencies

- **Status**: Accepted
- **Context**: An emergency response tool must start fast on serverless functions and Cloud Run, minimize supply-chain attack surface, and share pure logic directly with the browser without a heavy bundler.
- **Decision**: Use Node.js 20+ built-in APIs (`fetch`, `node:http`, `node:crypto`, `node:test`) and standard browser ES modules with **zero runtime dependencies**. Restrict `npm` packages strictly to `devDependencies` for linting, formatting, and JSDoc typechecking.
- **Consequences**: Smaller container images, zero third-party runtime CVEs, sub-second cold starts, and identical code running in Node and the browser.
