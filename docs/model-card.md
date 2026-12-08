# Model Card — Intake Bridge

## Intended Use

Intake Bridge is a pre-dispatch emergency communication aid designed for panicked bystanders and first responders. It structures messy text, dictated speech, optional medical notes, and scene photos into:

1. A verified dispatch incident form
2. A deterministic triage floor (`critical`, `urgent`, `unknown`, `non_urgent`)
3. A dispatcher script and one-page paramedic handover brief
4. Official first-aid checklists ("Do" and "Do NOT")

## Out-of-Scope Use

- **Not a replacement for emergency services**: Unless clearly minor (`non_urgent`), the interface always prioritizes **"Call 112 (or your local emergency number)"**.
- **Not medical diagnosis or prescribing**: Never generates diagnoses, treatment prescriptions, or medication dosages.
- **Not clinical decision automation**: Hospital triage clinicians and emergency dispatchers remain authoritative.

## Architecture & Safeguards

- **Gemini Role**: Single structured extraction call (`gemini-4-hydrogen`, `temperature: 0`, `responseJsonSchema`) with `<UNTRUSTED_*>` prompt-injection delimiters.
- **Deterministic Verifier (`src/domain/verifier.js`)**:
  - Evidence-span check drops ungrounded strings into `notFoundInMessage`.
  - Monotonic triage floor: `max(ruleFloor, quickModeFloor, geminiSuggestion, photoFloor)`.
  - Photo observations require explicit user confirmation and never diagnose a person.
  - Invalid or unavailable AI output degrades cleanly to `rules` or `offline` mode.

## Data & Sources

- Guidance entries in `data/guidance.json` (English, Hindi, Marathi) are sourced strictly from public official authorities: **NHS, International Red Cross, WHO, St John Ambulance, MoHFW India, and NDMA India**.
- All guidance entries carry `needs_review: true` and translations carry `translation_status: "needs_native_review"`.

## Evaluation Results

See [docs/evaluation.md](./evaluation.md) for current deterministic (`rules-only`) golden and adversarial benchmark scores (`0` under-triage enforced in CI).

## Known Failure Modes & Limitations

- Local rules rely on curated multilingual keywords (English, Hindi, Marathi, Hinglish); uncommon dialects or heavily typoed phrases without AI may fall back to `unknown` (treated as urgent).
- In-memory rate limiting and caching apply per-instance on serverless platforms.
- Hindi and Marathi translations require clinical native-speaker sign-off before production deployment.
