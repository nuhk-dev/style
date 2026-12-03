# Layout rules

Plain rules for every Nuhk screen, page and notification. Values are named here; their numbers live only in `tokens.json`.

## Light and dark
- Each screen follows the system setting (`prefers-color-scheme`).
- A screen can override it with `data-theme="light"` or `data-theme="dark"` on the root element. Nothing else picks the mode.
- Dark mode changes colours only. Sizes, spacing and type are the same in both modes.
- `dist/tokens.css` sets `color-scheme` to match, so form controls and scroll bars follow.

## Spacing
- Use the spacing scale and nothing else: `s1` 4, `s2` 8, `s3` 12, `s4` 16, `s5` 24, `s6` 32, `s7` 48, `s8` 64 px.
- A size that grows with the screen is a `clamp()` between two tokens, e.g. `clamp(var(--s4), 2.6vmin, var(--s6))`. Only the middle (viewport) term is written out.
- Gaps between items in a row: `s2` to `s3`. Between blocks in a column: `s4`; tight `s2`; wide `s5`.
- Padding inside a row or note: `s3` vertically, `s4` horizontally. Inside a dialog: `s5`.
- The page gutter is `gutter` (16 px): the space kept between content and the screen edge.

## Controls
- Buttons, text fields and segmented controls are `tap` (44 px) high. Anything else a finger can press is at least `tap` high and wide, including its padding.
- Focus: an outline `focus-width` thick, `focus-offset` from the control, in `accent`.

## Widths
- A page's content stops at `max-page` (1400 px).
- Running text stops at `max-prose` (62 characters); headings and short display lines at `max-heading` (24 characters).
- Dialogs stop at `max-dialog` (540 px); emails at `max-email` (540 px).
- Below those widths, content fills the space less the gutter. Nothing scrolls sideways except a wide table, inside its own scroll box.

## Breakpoints
- Prefer none: rows and bars wrap (`flex-wrap`, `min-width: 0`) instead of switching layout at a width.
- When a screen must switch layout, it uses one of two breakpoints: `bp-medium` (600 px) and `bp-wide` (1024 px). There are no others.
- CSS media queries cannot read custom properties, so the width is written out in the query, exactly as in `tokens.json`:

  | Token | Width | Wider than | Narrower than |
  |---|---|---|---|
  | `bp-medium` | 600 px | `@media (min-width: 600px)` | `@media (width < 600px)` |
  | `bp-wide` | 1024 px | `@media (min-width: 1024px)` | `@media (width < 1024px)` |

- `dist/media.css` defines the same widths as `@custom-media --bp-medium` and `--bp-wide`, for tools that read them.
- `nuhk-style-check` allows these two widths inside `@media` and nothing else; if the tokens change, old widths fail the check.

## Type
- Two families: `display` for headings, `body` for everything else.
- Sizes: `t-xs` 12, `t-s` 14, `t-m` 16 (body text), `t-l` 20, `t-xl` 28, `t-2xl` 40 px, and `t-hero` for the one big name on a page.
- Fluid sizes for the web, which grow with the screen between two steps: `t-l-fluid` (`t-m` to `t-l`), `t-xl-fluid` (`t-l` to `t-xl`), `t-2xl-fluid` (`t-xl` to `t-2xl`). The phone app uses the fixed sizes only.
- Weights: `w-regular` 400, `w-medium` 500, `w-semibold` 600, `w-heavy` 800 (display headings).
- Line height: `lh-tight` (headings), `lh-snug` (short display lines), `lh-body` (text), `lh-prose` (long reading), `lh-hero` (`t-hero` only).
- Tracking: `ls-heading` for headings, `ls-hero` for `t-hero`, `ls-text` (none) for text, `ls-caps` for small capitals and labels.

## Shape and motion
- Corners: `r-s` for small things (focus rings, tags), `r-m` for controls and notes, `r-l` for lists, cards, dialogs and emails, `r-pill` for pills, `r-round` for dots and circles. Borders are `hairline` thick, in `line`.
- Transitions use `dur-quick` (hover, press) or `dur-standard` (open, close, move) with `ease-standard`.
- Loops have their own durations: `dur-walk`, `dur-fade`, `dur-glint`.
- Animations stop when the system asks for reduced motion.

## Artwork
- The logo and other drawings have their own sizes under `art` (`art-mark-min`, `art-mark-max`, `art-arc`, `art-glint-travel`, `art-flag`). They are drawing sizes, not part of the scale; use them only for the drawing they name.
- The Estonian flag colours are `flag-blue`, `flag-black` and `flag-white`, the same in both modes. They are for the flag rule only.

## The spook (UIX-05)
The spook is Nuhk's mark and its one character. It is drawn once, in `art/spook.json`; every logo, icon and favicon is built from that file, so replacing the drawing there replaces it everywhere (Q51). No other repository holds a copy of the drawing.

- **Drawn once.** The body, hat and glasses never change. Every variant only swaps the emblem on the chest.
- **One emblem, on the chest.** The keyhole is the base spook. Every other part of Nuhk replaces it with its own emblem, so you can tell at a glance which part is talking to you.
- **Status is the emblem's colour:** amber (`warn-fill`) for a warning, red (`crit-fill`) for critical. Everything else is in the hat's ink (`hat`).
- **Small sizes keep the outline.** Below 32 px the emblem becomes a plain disc, coloured only when there's a status. `spook()` does this by itself when `size` is under 32.
- **Colours only from tokens,** so light and dark come for free. The drawing names tokens, never values.

| Variant | Name | What it stands for |
|---|---|---|
| `base` | The Nuhk spook | The keyhole: Nuhk itself. The site, the web UI header, the app icon. |
| `detector` | Detector | The magnifier: detection on the cards. Detection settings, the engine status, zones. |
| `alerts` | Alerts | An amber "!": something needs a look. Warnings, a camera not recording. |
| `alarm` | Alarm | A red "!" and sound: the alarm is armed and something tripped it. |
| `notify` | Notifications | The bell: delivery by push, email, SMS and the rest. Notification settings. |
| `recorder` | Recorder | The reel with a red dot: recording, the archive, storage and retention. |
| `export` | Clips and evidence | The sealed parcel: exports, clip of clips, evidence packs with their seal. |
| `live` | Live view | The screen: watching a camera now. |
| `talk` | Talk | The handset: hold to talk through a camera or the doorbell. |
| `auth` | Sign-in | The key: sign-in, users, devices and tokens. |
| `settings` | Settings | The gear: settings and their history. |
| `health` | Health | The pocket watch: uptime, capacity, warnings about the system itself. |
| `assistant` | Assistant | The speech bubble: the AI assistant and the MCP connection. |
| `asleep` | Quiet | Eyes closed and a moon: nothing to show yet, alarm disarmed, quiet hours. |
| `offline` | Can't reach Nuhk | Faded with a question mark: offline, or a page that failed to load. |

## Status colours (UIX-02)
- Warnings are amber or yellow, and never dull: badges and notes use `warn-fill` with `on-warn` text.
- Critical is red: `crit-fill` with `on-crit` text.
- `warn` and `crit` (with their `-soft` backgrounds) are the text-and-icon forms; they are never the only sign of a warning.
- Good is green: `good` on `good-soft`.

## Enforcement
- No screen holds a raw colour, a raw length or an inline style. `nuhk-style-check` fails the build on each one.
