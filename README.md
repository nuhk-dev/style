# Nuhk style

The master style guide for Nuhk. Every screen, page and notification takes its look from here: colours, light and dark mode, type, spacing, sizes and layout rules.

## The rule
- **One source.** `tokens.json` holds every value once. No other repository holds a colour, size, font or spacing value.
- **Templates only.** Screens and notifications are templates that use named values from here. No inline styles, no one-off values, no exceptions.
- **Generated, never hand-written.** Each target's form is built from `tokens.json`:
  - CSS custom properties, for the web UI, the wall display and nuhk.dev;
  - a theme module, for the Expo phone app;
  - inlined styles, for email (some mail clients read nothing else).
- **Checked.** Every client repository runs a check that fails the build on a raw colour, a raw size or an inline style.

## Status
Seeded from the approved mock-ups' tokens (29 November 2026). The generators, the layout rules and the check come next.

## Licence
MIT.
