# Intake Bridge

**Turn panicked emergency notes, speech, photos, and unstructured medical history into verified dispatch forms, triage levels, dispatcher scripts, official checklists, and one-page paramedic handovers.**

[![CI](https://github.com/AttackOP123/intake-bridge/actions/workflows/ci.yml/badge.svg)](https://github.com/AttackOP123/intake-bridge/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0f766e.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B%20%7C%2022%2B-339933.svg)](./.nvmrc)

> **Safety notice**: This tool does not contact emergency services and is not medical advice. Unless clearly minor (`non_urgent`), **Call 112 (or your local emergency number)** is always the primary action shown.

## Contents

- [60-Second Quick Start](#60-second-quick-start)
- [3-Minute Judge Demo Script](#3-minute-judge-demo-script)
- [Judge's Quick Tour](#judges-quick-tour)
- [Problem Statement Alignment](#problem-statement-alignment)
- [Core Principle: Gemini Extracts, Code Verifies, Trusted Data Speaks](#core-principle)
- [Architecture & Pipeline](#architecture--pipeline)
- [Deployment (Google Cloud Run & Netlify)](#deployment-google-cloud-run--netlify)
- [Environment Variables & API](#environment-variables--api)
- [Threat Model, Limitations & Honest Notes](#threat-model-limitations--honest-notes)

## 60-Second Quick Start

```bash
git clone https://github.com/AttackOP123/intake-bridge.git
cd intake-bridge
npm install
npm run check       # eslint, lint:design, contrast, cycles, format, tsc, >=85% coverage, eval, bench, build
node adapters/cloudrun/server.mjs
# Open http://localhost:8080 (works with zero API key using deterministic safety rules)
```

To enable Gemini multimodal extraction, set `GEMINI_API_KEY` in your environment (see [.env.example](./.env.example)).

## 3-Minute Judge Demo Script

Works with zero API key (`Offline checks only` or `rules` fallback) using built-in **fake sample data**:

1. **0:00–0:45 — Messy Multilingual Panic → Verified Critical Plan**: Click **"Use offline checks only"** (or **"Continue with AI + safety rules"**), click fake sample **"Not breathing"** in the left column, and submit. Observe the real pipeline stepper advance (`Reading` → `Safety rules` → `Verify` → `Build plan`), red **Call 112** banner & Critical triage meter, highlighted evidence spans (`collapsed`, `not breathing`), hands-only CPR rhythm helper (`110 BPM` from `data/guidance.json`), and provenance tags (`from your message`, `from your notes`, `system safety`) on the right.
2. **0:45–1:45 — Messy Medical History Sample (Honest Rules Behavior)**: Click **"Clear"**, then click fake sample **"Medical history"** (`Dad dizzy...` + `[FAKE SAMPLE]` diabetes/stent/meds notes) and submit. With no API key (`rules-only`), because no explicit critical keyword is present, the verifier conservatively flags `unknown` (**Urgent Check**, Call 112 stays visible), asks up to 3 follow-up questions (`breathing`, `awake`, `bleeding`), and preserves all `[FAKE SAMPLE]` notes verbatim in the dispatcher script and handover brief.
3. **1:45–2:30 — Editable Dispatch Form, Local Re-check & Language Switch**: Change `Breathing normally` to `No` in `#form-section`, click **"Re-check (local, no AI)"** (notice monotonic escalation to `Critical`), then switch header language to **हिन्दी** or **मराठी** (`data/i18n.json` + `data/guidance.json`).
4. **2:30–3:00 — Verification & Cloud Run Health Check**: Visit `/api/v1/health` (`{"status":"ok","version":"v1","aiConfigured":false,"circuitState":"closed",...}`) and click **"Print handover"** or toggle **Light** / **Emergency** mode in the compact single-line header.

## Judge's Quick Tour

| Criterion             | Evidence in This Repository                                                                                                                                                                                                                                                                                             |
| :-------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Code Quality**      | Zero runtime dependencies ([package.json](./package.json)); Ports & Adapters ([docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)); strict JSDoc (`tsconfig.json`); ESLint `complexity <= 10`, `<= 40` lines/fn, `<= 250` lines/file (`0` violations), `check-cycles.mjs` (`61` modules, `0` cycles)                         |
| **Problem Statement** | Two-column Intent → Verification Bridge ([web/index.html](./web/index.html)); fake samples & zero-key fallback; phrase traceability in [REQUIREMENTS.md](./REQUIREMENTS.md); Cloud Run [Dockerfile](./Dockerfile) & [server.mjs](./adapters/cloudrun/server.mjs); final review [docs/scorecard.md](./docs/scorecard.md) |
| **Security**          | `<UNTRUSTED_*>` delimiters & monotonic floor ([src/infra/gemini-client.js](./src/infra/gemini-client.js), [src/domain/verifier.js](./src/domain/verifier.js)); strict CSP & headers ([netlify.toml](./netlify.toml)); allowlisted overrides & ReDoS/secret audit ([SECURITY.md](./SECURITY.md))                         |
| **Efficiency**        | Sub-millisecond rules benchmark ([scripts/bench.mjs](./scripts/bench.mjs)); 1 Gemini call max + SHA-256 cache ([src/infra/cache.js](./src/infra/cache.js)); `57.50 KB` JS / `5.52 KB` CSS gzipped ([docs/performance.md](./docs/performance.md))                                                                        |
| **Accessibility**     | WCAG 2.2 AA dark-first `#1F2D45` & cream Light `#F6E7DA` ([web/tokens.css](./web/tokens.css)); `52/52` contrast checks ([docs/design-system.md](./docs/design-system.md)); `0` `axe-core` violations & Lighthouse `100` A11y ([docs/accessibility.md](./docs/accessibility.md))                                         |
| **Testing**           | `98 / 98` passing `node:test` suites at `98.0%` coverage ([scripts/check-coverage.mjs](./scripts/check-coverage.mjs)); `0` under-triage safety eval ([docs/evaluation.md](./docs/evaluation.md)); `135+` file review ([docs/review-log.md](./docs/review-log.md))                                                       |

## Problem Statement Alignment

| Problem Statement Requirement          | Intake Bridge Satisfies It Via                                                                                                                                | Key Files & Tests                                                                                                                      | Screen Section                            |
| :------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------- |
| Universal bridge: intent → systems     | Left-to-right desktop bridge workspace collapsing cleanly to single column on phones/200% zoom; structured dispatch form & handover output                    | [web/index.html](./web/index.html), [src/app/handle-check.js](./src/app/handle-check.js)                                               | `Verified Action Bridge` workspace        |
| Messy real-world input                 | Multilingual text (`en`/`hi`/`mr`/Hinglish), `[FAKE SAMPLE]` medical notes, Web Speech dictation, up to 2 EXIF-stripped photos, 5-step Quick Mode             | [web/js/voice.js](./web/js/voice.js), [web/js/photos.js](./web/js/photos.js), [test/domain/rules.test.js](./test/domain/rules.test.js) | Left col: Quick check & intake form       |
| Gemini structured extraction           | Single `gemini-4-hydrogen` call (`temperature: 0`, `responseJsonSchema`) outputting strict enum/array JSON; automatic rules fallback when no key is set       | [src/infra/gemini-client.js](./src/infra/gemini-client.js), [test/infra/gemini-client.test.js](./test/infra/gemini-client.test.js)     | Mode notice & AI photo confirm cards      |
| Verify output before suggesting action | Normalized evidence-span verification (`notFoundInMessage`), contradiction alerts, monotonic triage floor (`max` of rules, quick mode, model, photo)          | [src/domain/verifier.js](./src/domain/verifier.js), [test/domain/verifier-property.test.js](./test/domain/verifier-property.test.js)   | `What was understood` & `Why this result` |
| Clear, verified life-saving actions    | Call-112 banner, 4-segment triage meter, provenance dispatcher script, cited `NHS/WHO/Red Cross/NDMA` checklists (`en`/`hi`/`mr`), CPR helper, handover brief | [src/domain/report.js](./src/domain/report.js), [data/guidance.json](./data/guidance.json)                                             | Right col: Verified Emergency Summary     |
| Easy to use, accessible & secure       | Dark-first UI, `>= 44x44` targets, `>= 16px` inputs, `0` `innerHTML`, strict CSP, magic-byte validation, metadata-only logs                                   | [web/tokens.css](./web/tokens.css), [scripts/contrast.mjs](./scripts/contrast.mjs), [SECURITY.md](./SECURITY.md)                       | Header toggles, Consent dialog, Results   |
| Deployed on Cloud Run                  | Non-root Node 22 Alpine container (`Dockerfile`) serving bundled `dist/` and `/api/v1/health` & `/api/v1/check`                                               | [Dockerfile](./Dockerfile), [adapters/cloudrun/server.mjs](./adapters/cloudrun/server.mjs)                                             | `GET /api/v1/health`                      |

## Core Principle

**Gemini extracts, deterministic code verifies, trusted data speaks.** Gemini never writes medical advice and can never downgrade urgency.

1. **Sanitize & Scan**: [src/domain/rules.js](./src/domain/rules.js) & [src/domain/rules-data.js](./src/domain/rules-data.js) strip control characters and scan English, Hindi, Marathi, and Hinglish red flags in linear time.
2. **Extract Once**: [src/infra/gemini-client.js](./src/infra/gemini-client.js) wraps untrusted text, notes, and resized images in `<UNTRUSTED_*>` delimiters (`temperature: 0`).
3. **Verify Deterministically**: [src/domain/verifier.js](./src/domain/verifier.js) enforces evidence spans (moving ungrounded text to `notFoundInMessage`), flags contradictions, computes `triage = max(ruleFloor, quickModeFloor, geminiSuggestion, photoFloor)`, and requires user confirmation for photo observations.
4. **Speak From Trusted Data**: [src/domain/report.js](./src/domain/report.js) builds scripts, handovers, and checklists solely from verified fields and cited official entries in [data/guidance.json](./data/guidance.json).

## Architecture & Pipeline

```mermaid
flowchart LR
  Browser["Browser PWA (web/ + domain/)"] -->|"POST /api/v1/check"| Adapters["Netlify Functions v2 / Cloud Run"]
  Adapters --> App["handleCheck (src/app/)"]
  App --> Rules["Red-Flag Rules (src/domain/rules.js)"]
  App --> Gemini["Gemini REST Client (20s deadline, breaker)"]
  App --> Verifier["Verifier (src/domain/verifier.js)"]
  Verifier --> Report["Verified Report + data/guidance.json"]
```

Deep dive: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/CODEMAP.md](./docs/CODEMAP.md), and [docs/adr/001-zero-runtime-dependencies.md](./docs/adr/001-zero-runtime-dependencies.md).

## Deployment (Google Cloud Run & Netlify)

### Google Cloud Run (Primary Target)

```bash
# Build & deploy from source using Dockerfile (sets port 8080 and zero-dep production image)
gcloud run deploy intake-bridge \
  --source . \
  --platform managed \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars GEMINI_MODEL=gemini-4-hydrogen,LOG_LEVEL=info \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```

Required / supported Cloud Run environment variables: `PORT` (`8080`), `HOST` (`0.0.0.0`), `GEMINI_API_KEY` (optional; if omitted, runs deterministic rules-only safely), `GEMINI_MODEL` (default `gemini-4-hydrogen`), `LOG_LEVEL` (`info` | `warn` | `error`).

> **Local container verification note**: Neither `docker` nor `gcloud` is installed on the local development host where edits were verified, so live Google Cloud Run deployment could not be executed locally. Container build + `/api/v1/health` verification is enforced in GitHub Actions CI ([.github/workflows/ci.yml](./.github/workflows/ci.yml)), and the Cloud Run HTTP server (`adapters/cloudrun/server.mjs`) is verified directly by integration tests and fresh-clone startup checks.

### Netlify (Secondary Serverless Adapter)

Push to `main` (or run `netlify deploy --prod`) using [netlify.toml](./netlify.toml) (`publish = "dist"`, `functions = "adapters/netlify"`).

## Screenshots

|            Dark-First Intake (`160.0 KB`)             |               Dark Emergency Summary (`180.2 KB`)                |                  Light Cream Summary (`186.5 KB`)                  |             Mobile 375px View (`58.6 KB`)             |
| :---------------------------------------------------: | :--------------------------------------------------------------: | :----------------------------------------------------------------: | :---------------------------------------------------: |
| ![Dark intake](./docs/screenshots/01-dark-intake.jpg) | ![Dark verified results](./docs/screenshots/02-dark-results.jpg) | ![Light verified results](./docs/screenshots/03-light-results.jpg) | ![Mobile 375px](./docs/screenshots/04-mobile-375.jpg) |

## Environment Variables & API

| Variable         |     Required      | Default             | Purpose                                                            |
| :--------------- | :---------------: | :------------------ | :----------------------------------------------------------------- |
| `GEMINI_API_KEY` | No (AI mode only) | `""`                | Server-side Gemini key; if unset, routes safely to rules-only mode |
| `GEMINI_MODEL`   |        No         | `gemini-4-hydrogen` | Configurable Gemini multimodal model ID                            |
| `PORT`           |        No         | `8080`              | Cloud Run HTTP listen port (`1–65535`)                             |
| `HOST`           |        No         | `0.0.0.0`           | Cloud Run HTTP bind host                                           |
| `LOG_LEVEL`      |        No         | `info`              | Structured logger verbosity (`info`, `warn`, `error`)              |

| Endpoint         | Method | Purpose                                                               | Contract                                 |
| :--------------- | :----: | :-------------------------------------------------------------------- | :--------------------------------------- |
| `/api/v1/health` | `GET`  | Service status, `aiConfigured`, circuit state                         | [docs/openapi.yaml](./docs/openapi.yaml) |
| `/api/v1/check`  | `POST` | Validate, extract, verify, and return `CheckReport` or `problem+json` | [docs/openapi.yaml](./docs/openapi.yaml) |

## Threat Model, Limitations & Honest Notes

- **Threat model**: Prompt injection (`<UNTRUSTED_*>` delimiters + monotonic floor), hallucination (evidence-span filter), XSS (`textContent`-only + strict CSP), spoofed uploads (EXIF-strip + magic bytes), zero stored PII ([SECURITY.md](./SECURITY.md), [PRIVACY.md](./PRIVACY.md)).
- **Sample medical-history preset limit**: In rules-only mode (without a Gemini API key), clicking **"Medical history"** passes `[FAKE SAMPLE]` diagnoses/medications through the real deterministic pipeline, which preserves notes verbatim in the handover brief and returns `unknown` (`Urgent Check`, Call 112 banner shown) rather than parsing arbitrary medication dosages without an LLM.
- **Clinical & deployment limitations**: All `data/guidance.json` entries carry `needs_review: true` and `hi`/`mr` translations carry `translation_status: "needs_native_review"` pending clinical & native-speaker sign-off ([docs/model-card.md](./docs/model-card.md)); rate limiting and response caching are per-instance in memory.
