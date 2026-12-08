# ADR 002: Deterministic Verification Over LLM-Written Advice

- **Status**: Accepted
- **Context**: LLMs can hallucinate facts, misread negation, succumb to prompt injection, or generate unsafe medical instructions under panic.
- **Decision**: Restrict Gemini strictly to structured JSON extraction (`temperature: 0`, `responseJsonSchema`) with `<UNTRUSTED_*>` delimiters. Pass all output through `src/domain/verifier.js` to enforce evidence spans, contradiction detection, and monotonic triage escalation (`max` of rule floor, quick-mode floor, model suggestion, and photo floor). Render checklists exclusively from curated, cited `data/guidance.json`.
- **Consequences**: Even under adversarial input or AI outage, triage can never be downgraded and unverified medical advice is never shown.
