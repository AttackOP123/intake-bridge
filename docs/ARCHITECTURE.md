# Architecture

Intake Bridge uses a **Ports and Adapters (Hexagonal)** architecture with zero runtime dependencies. Pure safety logic lives in `src/domain/` and runs identically on the server (Node.js 20+) and in the browser (offline PWA & local Re-check).

## Component Diagram

```mermaid
flowchart LR
  Browser["Browser PWA (web/ + domain/)"] -->|"POST /api/v1/check"| Adapters["Adapters (Netlify / Cloud Run)"]
  Adapters --> App["Application (src/app/handle-check.js)"]
  App --> Domain["Pure Domain (rules, verifier, guidance, report)"]
  App --> Infra["Infra Ports (cache, rate-limiter, circuit-breaker, gemini-client)"]
  Infra -->|"HTTPS JSON + inlineData"| Gemini["Gemini API (gemini-4-hydrogen)"]
  Domain --> Data["Curated Data (data/guidance.json, data/i18n.json)"]
```

## Check Pipeline Sequence

```mermaid
sequenceDiagram
  participant User as Bystander Browser
  participant Adapter as API Adapter
  participant App as handleCheck
  participant Rules as rules.js
  participant Gemini as gemini-client.js
  participant Verifier as verifier.js
  participant Report as report.js

  User->>Adapter: POST /api/v1/check (text, notes, quickMode, resized JPEG)
  Adapter->>App: validateCheckRequest + rateLimiter
  App->>Rules: sanitizeText + scanRedFlags (EN/HI/MR/Hinglish)
  Rules-->>App: triageFloor + candidateTypes + ruleMatches
  alt AI enabled and circuit closed
    App->>Gemini: 1 structured call (temperature=0, responseJsonSchema, 20s deadline)
    Gemini-->>App: untrusted JSON extraction (or fallback on timeout/error)
  end
  App->>Verifier: verifyExtraction (evidence spans, monotonicity, contradictions, <=3 follow-ups)
  Verifier-->>App: verified incidentForm + final triageLevel
  App->>Report: buildCheckReport (script, handover, guidance.json steps)
  Report-->>User: Verified CheckReport + X-Request-Id
```
