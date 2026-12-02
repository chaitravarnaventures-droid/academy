# Design system reference
Source: trdmsc-pixel/newbhakty (Studio OS + client portal), read-only.

- **Type:** Plus Jakarta Sans (UI), Outfit (display/numbers, `.sos-display`, `.sos-num`), tabular numerals (`.sos-tabular`); public hero adds Archivo + JetBrains Mono (studio website).
- **Tokens:** `--sos-*` on `<html class="studio-os-root">`; dark = `.studio-os-dark`; Aura = `.studio-os-aura` + `<AuraBackdrop>` (three blurred drifting fields, 40/52/60 s).
- **Academy additions:** `--academy-on-primary` (#fff light, #160F2E dark — white on the dark theme's #AA99FA fails AA).
- **Surfaces:** `.sos-card` (16px after the workspace overrides), `.sos-panel`, dark rail `.sos-panel-full > aside`.
- **Buttons:** `Button` = `.sos-pill-btn` (cursor sheen) + `.sos-shimmer` + jelly spring (stiffness 520, damping 14, mass 0.6), press 0.96, primary glow.
- **Navigation:** `ActivePill` layout animation (spring 420/34), collapsible rail, mobile drawer (spring 380/36).
- **Dialogs:** `askConfirm / askPrompt / askChoice` — never native dialogs.
- **Select:** `ThemedSelect` (glass 22px blur, 170% saturation, 750 ms sheen).
- **States:** `Loading`, `EmptyState`, `ErrorState`, `Unavailable` (honest disabled features), `StatusChip` (colour + text).
- **Motion:** all primitives honour `prefers-reduced-motion`.
