# Layout rules

Plain rules for every Nuhk screen, page and notification. Values are named here; their numbers live only in `tokens.json`.

## Light and dark
- Each screen follows the system setting (`prefers-color-scheme`).
- A screen can override it with `data-theme="light"` or `data-theme="dark"` on the root element. Nothing else picks the mode.
- Dark mode changes colours only. Sizes, spacing and type are the same in both modes.
- `dist/tokens.css` sets `color-scheme` to match, so form controls and scroll bars follow.

## Spacing
- Use the spacing scale and nothing else: `s1` 4, `s2` 8, `s3` 12, `s4` 16, `s5` 24, `s6` 36 px.
- Gaps between items in a row: `s2` to `s3`. Between blocks in a column: `s4`; tight `s2`; wide `s5`.
- Padding inside a row or note: `s3` vertically, `s4` horizontally. Inside a dialog: `s5`.
- The page gutter is `gutter` (16 px): the space kept between content and the screen edge.

## Tap size
- Anything a finger can press is at least `tap` (44 px) high and wide, including its padding.

## Widths
- Running text stops at `max-prose` (65 characters).
- Dialogs stop at `max-dialog` (540 px); emails at `max-email` (520 px).
- Below those widths, content fills the space less the gutter. Nothing scrolls sideways except a wide table, inside its own scroll box.

## Breakpoints
- The approved mock-ups use none. Rows and bars wrap (`flex-wrap`, `min-width: 0`) instead of switching layout at a width.
- If a screen needs a breakpoint, it is added to `tokens.json` first. (CSS media queries cannot read custom properties, so a breakpoint will need its own generated form.)

## Type
- Two families: `display` for headings, `body` for everything else.
- Sizes: `t-s`, `t-body` (body text), `t-m`, `t-l`, `t-xl`. Line height `lh-body` for text, `lh-heading` for headings.

## Shape and motion
- Corners: `r1` for controls and notes, `r2` for lists, cards and dialogs. Borders are `hairline` thick, in `line`.
- Animations use the named durations and easings, and stop when the system asks for reduced motion.

## Status colours (UIX-02)
- Warnings are amber or yellow, and never dull: badges and notes use `warn-fill` with `on-warn` text.
- Critical is red: `crit-fill` with `on-crit` text.
- `warn` and `crit` (with their `-soft` backgrounds) are the text-and-icon forms; they are never the only sign of a warning.
- Good is green: `good` on `good-soft`.

## Enforcement
- No screen holds a raw colour, a raw length or an inline style. `nuhk-style-check` fails the build on each one.
