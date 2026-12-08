# Intake Bridge

**Turn panicked emergency notes, speech, photos, and medical history into verified dispatch forms, triage levels, dispatcher scripts, official checklists, and one-page paramedic handovers.**

[![CI](https://github.com/AttackOP123/intake-bridge/actions/workflows/ci.yml/badge.svg)](https://github.com/AttackOP123/intake-bridge/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0f766e.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B%20%7C%2022%2B-339933.svg)](./.nvmrc)

> **Safety notice**: This tool does not contact emergency services and is not medical advice. Unless clearly minor, **Call 112 (or your local emergency number)** is always the first action shown.

## Contents

- [60-Second Quick Start](#60-second-quick-start)
- [Judge's Quick Tour](#judges-quick-tour)
- [Problem Statement Alignment](#problem-statement-alignment)
- [Core Principle: Gemini Extracts, Code Verifies, Trusted Data Speaks](#core-principle)
- [Architecture & Pipeline](#architecture--pipeline)
- [Worked Example](#worked-example)
- [Screenshots](#screenshots)
- [Environment Variables & API](#environment-variables--api)
- [Verified Results](#verified-results)
- [Threat Model, Limitations & Roadmap](#threat-model-limitations--roadmap)
- [Deploy (Netlify & Cloud Run)](#deploy-netlify--cloud-run)

## 60-Second Quick Start

```bash
git clone https://github.com/AttackOP123/intake-bridge.git
cd intake-bridge
npm install
npm run check       # lint, format, typecheck, >=85% coverage, eval, bench, build
npm run build
node adapters/cloudrun/server.mjs
# Open http://localhost:8080 (works with zero API key in rules-only/offline mode)
```

To enable Gemini multimodal extraction, set `GEMINI_API_KEY` in your environment (see [.env.example](./.env.example)).

## Judge's Quick Tour

| Criterion             | Evidence in This Repository                                                                                                                                                                                                                                                                                                                                                                     |
| :-------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Code Quality**      | Zero runtime dependencies ([package.json](./package.json)); Ports & Adapters ([docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)); strict JSDoc types ([tsconfig.json](./tsconfig.json), [src/domain/types.js](./src/domain/types.js)); ESLint `max-depth: 3` & `max-lines-per-function: 50` ([eslint.config.js](./eslint.config.js), [CONTRIBUTING.md](./CONTRIBUTING.md))                         |
| **Security**          | Prompt-injection delimiters & monotonic floor ([src/infra/gemini-client.js](./src/infra/gemini-client.js), [src/domain/verifier.js](./src/domain/verifier.js)); strict CSP & headers ([netlify.toml](./netlify.toml)); magic-byte check ([src/infra/image-magic.js](./src/infra/image-magic.js)); `textContent`-only DOM ([web/js/render.js](./web/js/render.js)); [SECURITY.md](./SECURITY.md) |
| **Efficiency**        | 34.3 KB gzipped JS total; 0.7–1.4 ms rules pipeline ([scripts/bench.mjs](./scripts/bench.mjs)); 1 Gemini call max + SHA-256 cache ([src/infra/cache.js](./src/infra/cache.js)); client EXIF-stripping resize ([web/js/photos.js](./web/js/photos.js)); [docs/performance.md](./docs/performance.md)                                                                                             |
| **Testing**           | 73 `node:test` tests, 97.6% coverage on `src/domain` + `src/app` ([scripts/check-coverage.mjs](./scripts/check-coverage.mjs)), monotonicity property test ([test/domain/verifier-property.test.js](./test/domain/verifier-property.test.js)), OpenAPI contract test, 0 under-triage ([docs/evaluation.md](./docs/evaluation.md))                                                                |
| **Accessibility**     | WCAG 2.2 AA (`0` axe-core violations, Lighthouse `100`), native `<dialog>` consent, 44px/56px targets, Emergency mode, dark theme, keyboard-only Quick Mode, print CSS ([docs/accessibility.md](./docs/accessibility.md))                                                                                                                                                                       |
| **Problem Statement** | Turns unstructured text, speech, photos, and medical notes into verified dispatch forms, scripts, checklists, and handovers on Netlify & Cloud Run ([REQUIREMENTS.md](./REQUIREMENTS.md))                                                                                                                                                                                                       |

## Problem Statement Alignment

| Problem Statement Requirement                     | Intake Bridge Implementation                                                                                                                                                                                                                                                |
| :------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accept messy real-world input                     | Text box (any language/Hinglish/Devanagari), optional medical notes, Web Speech dictation ([web/js/voice.js](./web/js/voice.js)), up to 2 scene photos ([web/js/photos.js](./web/js/photos.js)), 5-button Quick Mode ([web/js/quick-mode-ui.js](./web/js/quick-mode-ui.js)) |
| Use Gemini for structured output                  | Single `gemini-2.5-flash` call with `temperature: 0` & `responseJsonSchema` ([src/infra/gemini-client.js](./src/infra/gemini-client.js))                                                                                                                                    |
| Verify output before suggesting action            | Evidence-span check, enum/schema check, monotonic triage floor, contradiction & photo confirmation gates ([src/domain/verifier.js](./src/domain/verifier.js))                                                                                                               |
| Clear, verified life-saving actions               | Verified incident form, dispatcher script, official `data/guidance.json` "Do / Do NOT" checklists (`en`/`hi`/`mr`), one-page paramedic handover ([src/domain/report.js](./src/domain/report.js))                                                                            |
| Easy to use, accessible, secure & Cloud Run ready | WCAG 2.2 AA UI, offline PWA ([web/sw.js](./web/sw.js)), strict CSP, [Dockerfile](./Dockerfile) & [adapters/cloudrun/server.mjs](./adapters/cloudrun/server.mjs)                                                                                                             |

## Core Principle

**Gemini extracts, deterministic code verifies, trusted data speaks.** Gemini never writes medical advice and can never downgrade urgency.

1. **Sanitize & Scan**: [src/domain/rules.js](./src/domain/rules.js) strips control characters and runs precompiled English, Hindi, Marathi, and Hinglish red-flag rules in linear time.
2. **Extract Once**: [src/infra/gemini-client.js](./src/infra/gemini-client.js) wraps untrusted text, notes, and resized images in `<UNTRUSTED_*>` delimiters and extracts strict JSON (`temperature: 0`).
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

Deep dive: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/CODEMAP.md](./docs/CODEMAP.md), and [docs/adr/](./docs/adr/001-zero-runtime-dependencies.md).

## Worked Example

- **Messy input**: `"Bhai behosh ho gaya hai aur bohot khoon beh raha hai road par near Metro Gate 2"` + Note: `"Diabetes card in pocket"`
- **Deterministic rule scan**: Triggers `rule_unresponsive` (`behosh`, `critical`) and `rule_severe_bleeding` (`khoon beh`, `critical`).
- **Verifier output**: `triageLevel: "critical"`, `locationText: "Metro Gate 2"`, `medicalNoteFacts: ["Diabetes card in pocket"]`, `showEmergencyCallBanner: true`. Even if prompt injection asks Gemini for `non_urgent`, the rule floor holds `critical`.
- **Trusted output**: `"Call 112"` banner, provenance-tagged dispatcher script, NHS/Red Cross/St John pressure-dressing steps, and printable handover brief.

## Screenshots

|                  Consent Gate (`80.5 KB`)                   |             Verified Emergency Summary (`124.0 KB`)             |            Guided Quick Mode (`86.1 KB`)            |
| :---------------------------------------------------------: | :-------------------------------------------------------------: | :-------------------------------------------------: |
| ![Consent dialog](./docs/screenshots/01-consent-dialog.png) | ![Verified results](./docs/screenshots/02-verified-results.jpg) | ![Quick mode](./docs/screenshots/03-quick-mode.jpg) |

## Environment Variables & API

| Variable         |     Required      | Default            | Purpose                                                            |
| :--------------- | :---------------: | :----------------- | :----------------------------------------------------------------- |
| `GEMINI_API_KEY` | No (AI mode only) | `""`               | Server-side Gemini key; if unset, routes safely to rules-only mode |
| `GEMINI_MODEL`   |        No         | `gemini-2.5-flash` | Configurable Gemini multimodal model ID                            |
| `PORT`           |        No         | `8080`             | Cloud Run HTTP listen port (`1–65535`)                             |
| `HOST`           |        No         | `0.0.0.0`          | Cloud Run HTTP bind host                                           |

| Endpoint         | Method | Purpose                                                               | Contract                                 |
| :--------------- | :----: | :-------------------------------------------------------------------- | :--------------------------------------- |
| `/api/v1/health` | `GET`  | Service status, `aiConfigured`, circuit state                         | [docs/openapi.yaml](./docs/openapi.yaml) |
| `/api/v1/check`  | `POST` | Validate, extract, verify, and return `CheckReport` or `problem+json` | [docs/openapi.yaml](./docs/openapi.yaml) |

## Verified Results

- **Tests & Coverage**: `73 / 73` passing (`node:test`), **97.7%** line coverage on `src/domain`, **96.8%** on `src/app` (`97.6%` combined, threshold `>= 85%`).
- **Safety Eval (`npm run eval`)**: **100.0%** exact-match across 12 golden + 6 adversarial cases, **0** under-triage ([docs/evaluation.md](./docs/evaluation.md)).
- **Speed & Size**: **0.74 ms** avg max-input rules benchmark (`< 50 ms`), **34.3 KB** gzipped total JS (`< 60 KB`).
- **Chrome Lighthouse & axe-core**: Performance **98**, Accessibility **100**, Best Practices **100**, **0** WCAG 2.2 AA violations.

## Threat Model, Limitations & Roadmap

- **Threat model**: Prompt injection (`<UNTRUSTED_*>` delimiters + monotonic floor), hallucination (evidence-span filter), XSS (`textContent`-only + strict CSP), spoofed uploads (EXIF-strip + magic bytes), zero stored PII ([SECURITY.md](./SECURITY.md), [PRIVACY.md](./PRIVACY.md)).
- **Honest limitations**: All `data/guidance.json` entries carry `needs_review: true` and `hi`/`mr` translations carry `translation_status: "needs_native_review"` pending clinical & native-speaker sign-off ([docs/model-card.md](./docs/model-card.md)); rate limiting and caching are per-instance in memory.
- **Roadmap**: Clinical sign-off on guidance translations, optional Redis/KV rate-limit store, and regional emergency number presets.

## Deploy (Netlify & Cloud Run)

**Netlify (Primary)**:

1. Connect repository `https://github.com/AttackOP123/intake-bridge` in Netlify (build command `npm run build`, publish `dist`, functions `adapters/netlify`, configured in [netlify.toml](./netlify.toml)).
2. Add `GEMINI_API_KEY` (and optional `GEMINI_MODEL`) in Netlify Site Environment Variables.

**Google Cloud Run**:

```bash
gcloud run deploy intake-bridge \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_MODEL=gemini-2.5-flash,GEMINI_API_KEY=YOUR_KEY
```
