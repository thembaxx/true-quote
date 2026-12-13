# Lyft design system, implemented on QuoteDesk

Source spec: `design/lyft.design.md` (copy of the attached `lyft.design.md`,
Lyft marketing surface, extracted 2026-05-13). This note records how the
spec was landed on QuoteDesk's existing token architecture, and every place
QuoteDesk's judgment rules (AGENTS.md) overrode a spec value. The short
version: spec primitives were mapped onto the semantic tokens in
`src/app/globals.css`, so components keep reading purpose names
(`accent`, `ink`, `canvas`, `line`) while the values are now Lyft's.
Radius values changed once, in the `--radius-*` tokens, and every card,
sheet, field and control followed.

## Colour mapping (light theme)

| Semantic token | Value | Spec source |
|---|---|---|
| `--color-accent`, `--color-accent-fill`, `--color-link`, `--color-hero`, `--color-mark-bg` | `#820076` | `colors.primary` (white on it: 9.50:1) |
| `--color-accent-deep` | `#9e006d` | `colors.primary-active` (hover/pressed) |
| `--color-accent-soft`, `--color-surface-2` | `#e7e2ff` | `colors.surface-pastel` |
| `--color-pink-soft` | `#ecb1f7` | `colors.primary-soft` |
| `--color-highlight` (renamed from `hot-pink`) | `#cf0090` | `colors.highlight`, fenced (below) |
| `--color-lyft-pink` (new) | `#ff00bf` | `colors.lyft-pink`, fenced (below) |
| `--color-ink` | `#1d0c17` | `colors.ink` cordovan (18.80:1 on white) |
| `--color-ink-muted`, `--color-edge` | `#473a40` | `colors.ink-secondary` |
| `--color-ink-subtle` | `#55424c` | one step lighter, still 7.37:1 on the inset well |
| `--color-ink-soft`, `--color-ink-mute` | mixes | 50% mixes of the steps above |
| `--color-canvas`, `--color-page` | `#f1f0ec` | `colors.canvas-warm` page ground |
| `--color-surface`, `--color-shell`, `--color-surface-raised` | `#ffffff` | `colors.canvas` cards on the warm ground |
| `--color-inset`, `--color-muted`, `--color-canvas-deep` | `#e7e5e5` | `colors.hairline-soft` as the well step |
| `--color-line`, `--color-hairline` | `#e7e5e5` | `colors.hairline-soft` (decorative lines) |
| `--color-line-strong`, `--color-hairline-mute` | `#b9b2b4` | `colors.hairline` (pill borders) |
| brand scale 25-900 | tints/shades of `#820076` | 100 is spec `primary-soft`; 500 is the primary; 900 is the ink |
| shadows, scrim | cordovan `rgb(29 12 23)` | tinted from `colors.ink` instead of the old blue |

Functional colours are not brand colours and did not move: warn crimson,
catch amber, verify green and the announcement yellow keep their values,
because the spec captures no error, warning or success states (its Known
Gaps say so) and the catch/error distinction is load-bearing here. They
were re-verified against the warm ground by `pnpm check:contrast` and
needed no adjustment.

### Fenced spec roles

Two spec hexes do not clear the desk's AAA bar and are fenced at their
honest roles in `scripts/contrast-check.mjs`, rather than promoted into
text tokens:

- Highlight `#cf0090`: 5.18:1 on white, 4.54:1 on the warm canvas,
  3.53:1 on the dark surface. Guarded as a stroke/icon role (3:1
  non-text) in both themes, plus white-on-highlight at large text.
  Never sentence text, never a fill.
- Lyft Pink `#ff00bf`: 3.07:1 on the warm canvas. Guarded as a
  graphic/wordmark role (3:1 non-text) only. It has no QuoteDesk
  component today; the token exists so the role is named and fenced,
  not so it gets used as text.

Hairlines `#e7e5e5` / `#b9b2b4` are decorative lines only (1.25:1 and
2.08:1 on white). The meaningful-boundary step stays `--color-edge` at
ink-secondary, which clears 3:1 on every surface, and the secondary
button border is the ink itself, per the spec's `button-secondary`.

## Dark theme (derived, not in the spec)

The captured Lyft surface is light-only, so dark values are derived in
the ink's own hue: a cordovan-black page (`#150b13`) stepping up through
`#1e111a` / `#281824` to the deep magenta wash `#33122b`. The primary
fill stays `#820076` in both themes (9.50:1 with white either way). The
accent *text* role lifts to the spec's own `primary-soft` `#ecb1f7`,
because the light-theme primary on a dark ground is 1.96:1; the pastel
holds 9.66:1 on the dark wash. Link text follows the same step. Every
dark pairing is in the 112-pair contrast contract (56 pairs x 2 themes).

## Typography

RebelSans is proprietary; the spec's substitute note names Inter 600 for
display and Geist 600 as second choice. Geist is already self-hosted
here (one family, variable weights, no font request leaves the origin),
so Geist stands in, at the spec's weights and sizes:

- Ramp sizes are the spec tiers: 60 hero (`large-title`, clamp-capped
  at 60px), 36 section (`title-1`/`title-2`, clamp-capped at 36px),
  22 sub-card (`title-3`), 18 body (`body`), 16 (`callout`, `footnote`,
  fields), 14 floor (`caption`, `micro`). Clamps only interpolate
  between spec sizes; phones never take the desktop size.
- Line-heights are the spec's pixel values as unitless ratios
  (66/60, 45/36, 28/22, 25/18, 22/16, 20/14).
- Letter-spacing is normal everywhere (spec rule); the old tight
  display tracking and the wordmark's `-0.03em` are gone.
- Display weight is 600 (spec), including the four explicit
  `font-normal` hero/section heads that became `font-semibold`.
- The `figure-*` tiers are QuoteDesk's data type (tabular rand
  amounts), outside the marketing ramp; sizes and tracking unchanged.
- 16px floor on body, footnote and fields stands (iOS zoom, fine-print
  legibility), overriding the spec's 14px body-sm for those roles;
  14px remains the caption/micro floor as the spec has it.

## Radii, spacing, elevation

- Binary geometry: every `--radius-*` tier collapses to capsule 48px
  (controls, pills) or card 16px (cards, sheets, fields, rows, tiles).
  `tile` 50% and `mini` 999px stay as the spec's full tier. There is no
  8px or 12px tier left to reach for.
- The squircle corner treatment is removed (CSS rules and the class in
  markup): it flattened the capsule ends, which are the spec's
  signature shape. Corners are plain circular arcs now.
- Spacing: section band padding is the spec's 80px (`--spacing-band-y`);
  button horizontal padding is the spec's 24px (`px-6` on the md size).
  Card paddings that were already tuned (20/24px) stay; the spec's
  spacing scale (2/4/8/12/16/24/32/48/80) is the Tailwind default scale
  in use throughout, so no spacing token needed renaming.
- Elevation is flat-first: depth is the warm-to-white polarity flip and
  hairlines. The layered shadow tokens survive only for floating chrome
  (menus, sheets, dock), retinted cordovan.

## Components

- `button-primary`: magenta capsule, 48px tall, 24px horizontal padding,
  hover to primary-active. (Existing `md` size; `sm` keeps the 44px
  floor with the spec's 16px sign-in padding.)
- `button-secondary`: white capsule, 1px ink border (the ink token
  flips in dark, so the outline stays the foreground step).
- Cards: white on warm canvas at 16px, hairline only, no shadow.
  Cards stay inside the assistant turn's flow (QuoteDesk rule); this
  retheme does not change card placement, only their values.
- Nav, sheets, fields, segmented controls, sliders and toggles retheme
  through the tokens with no markup change beyond the squircle class
  removal.
- Favicon (`src/app/icon.svg`), PWA manifest colours, viewport
  `themeColor` and the Open Graph card follow the same hexes.
- `src/app/app-kit.css` (token-only import) and the vendored
  `app-kit-charts.js` fallbacks were aligned so no violet values remain
  in `src/`.

## Explicit non-changes (judgment overrides)

- No photography was added: the spec's 4:3 editorial promo cards are a
  marketing-surface pattern; QuoteDesk cards are data cards that sit in
  the conversation, and stock imagery would spend bandwidth without
  carrying a rate-table line. The polarity/hairline depth system lands
  without it.
- Contact, comparison and catch behaviour are untouched: this change is
  values only, plus the class/weight edits noted above. No figure,
  provider, rate or copy changed.
- The 44px minimum target stands over the spec's smaller sign-in chip
  height; `sm` controls are 44px visual boxes, not padded-up smaller ones.
