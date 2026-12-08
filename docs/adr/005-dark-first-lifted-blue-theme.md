# ADR 005: Dark-First Lifted Blue Theme & Zero-Flash Head Initialization

- **Status**: Accepted
- **Context**: Panicked bystanders often open Intake Bridge in low-light rooms, roadside scenes at night, or bright outdoor conditions on mobile. Earlier auto/light-first loading showed a light cream screen before JS mounted and used a grey slate dark palette lacking clear raised/divider/control-border hierarchy.
- **Decision**:
  1. Make **Dark mode (`#1F2D45` bg, `#293B59` surface, `#33476A` raised, `#EAF0F8` text, `#14202F` solid-button text)** the default on every first visit regardless of OS preference (`:root`), with a top-bar toggle cycling **Dark → Light (`#F6E7DA` / `#FCF2E8`) → Auto (system)** and persisting preference only via `try/catch`-guarded `localStorage`.
  2. Add a tiny external synchronous blocking `<script src="./js/theme-init.js">` in `<head>` (strictly respecting `script-src 'self'` CSP, zero inline JS/styles) that applies `data-theme` and updates `<meta name="theme-color">` (`#1F2D45` / `#F6E7DA`) before first paint.
  3. Separate decorative `--divider` (`#5B7197` / `#E4D3C2`) from interactive `--control-border` (`#7F98C2` / `#8F7864`), ensuring every interactive control border meets `>= 3.0:1` WCAG UI contrast while keeping text `>= 4.5:1` (`5.11:1–12.05:1`).
- **Consequences**: Zero theme flash on load across Dark, Light, and Auto modes, calmer low-light ergonomics by default, and full keyboard/screen-reader visibility via explicit `aria-label` announcements.
