# Uber design system, implemented on QuoteDesk

Source spec: `design/uber.design.md` (copy of the attached
`uber.design.md`, Uber's marketing surface). This note records how the
spec was landed on QuoteDesk's existing token architecture, and every
place QuoteDesk's judgment rules (AGENTS.md) overrode a spec value. The
short version: spec primitives were mapped onto the semantic tokens in
`src/app/globals.css`, so components keep reading purpose names
(`accent`, `ink`, `canvas`, `line`) while the values are now Uber's:
the black-and-white duet at 999px pills and 16px cards. Radius values
changed once, in the `--radius-*` tokens, and every card, sheet, field
and control followed. The Squint taste pack `PJT-B9Z4` (bold black and
white spine) agrees with the duet; its colour accents are overridden
by the spec's no-second-accent rule.

## Colour mapping (light theme)

| Semantic token | Value | Spec source |
|---|---|---|
| `--color-accent`, `--color-accent-fill`, `--color-hero`, `--color-mark-bg`, `--color-mark-ink`, `--color-ls-purple` (legacy name) | `#000000` | `colors.primary` / `colors.ink` (white on it: 21:1) |
| `--color-accent-deep`, `--color-tangerine` (legacy name) | `#282828` | `colors.black-elevated` (hover/pressed) |
| `--color-accent-soft`, `--color-inset`, `--color-muted`, `--color-surface-1`, `--color-canvas-deep`, `--color-surface-app` | `#efefef` | `colors.canvas-soft` (wells, subtle pills, input rows) |
| `--color-surface-2` | `#f3f3f3` | `colors.canvas-softer` (nested-input wash) |
| `--color-canvas`, `--color-page`, `--color-canvas-light`, `--color-surface`, `--color-shell`, `--color-surface-raised` | `#ffffff` | `colors.canvas` (page ground and card surface alike) |
| `--color-ink` | `#000000` | `colors.ink` pure black (21:1 on white) |
| `--color-ink-muted`, `--color-edge` | `#4b4b4b` | `colors.hairline-mid` as secondary text (8.72:1 on white, 7.59:1 on canvas-soft) |
| `--color-ink-subtle` | `#4d4d4d` | derived one step lighter; still 7.35:1 on the canvas-soft well |
| `--color-ink-soft` | `#262626` | 50% mix of ink and hairline-mid |
| `--color-line`, `--color-hairline`, `--color-divider-soft` | `#e2e2e2` | `colors.surface-pressed` (the spec's divider/border step; decorative lines only) |
| `--color-line-strong`, `--color-hairline-mute`, `--color-ink-faint`, `--color-ink-disabled`, `--color-ls-gray` (legacy name) | `#afafaf` | `colors.mute` as the strong hairline / disabled step (fenced below) |
| `--color-link`, `--color-link-blue` | `#0000ee` | `colors.link`, the system's only chromatic value (9.40:1 on white) |
| `--color-on-hero-soft` | `#afafaf` | `colors.link-mute-soft` on black bands (9.57:1 on hero) |
| `--color-announcement`, `--color-sunshine`, `--color-sun` | `#000000` | legacy aliases; the duet has no yellow, decorative dots take ink |
| brand scale 25-900 | the spec grey ladder | 25 canvas-softer, 100 surface-pressed, 200 mute, 300 body, 400 hairline-mid, 500 primary; the ladder collapses at pure black, so 600-900 are the primary itself |
| shadows, scrim | pure black `rgb(0 0 0)` | spec elevation alphas, from the primary |

Functional colours are not brand colours and did not move: warn
crimson, catch amber, verify green keep their values, because the spec
captures no error, warning or success states (its Known Gaps say so)
and the catch/error distinction is load-bearing here. They were
re-verified against the white ground by `pnpm check:contrast` and
needed no adjustment.

### Fenced spec roles

Three spec hexes do not clear the desk's AAA bar as sentence text and
are fenced at their honest roles in `scripts/contrast-check.mjs`,
rather than promoted into text tokens:

- Body `#5e5e5e`: 6.48:1 on white, 5.64:1 on canvas-soft. It is
  `--color-ink-mute`, guarded as a large-text step (4.5:1) on canvas
  and surface. Secondary *sentence* text sits one step deeper at
  hairline-mid `#4b4b4b`, the spec's own muted-link colour, which
  holds AAA on every light surface.
- Mute `#afafaf`: 2.19:1 on white. On light surfaces it is decorative
  hairlines and disabled steps only, as the old hairline step was. On
  black bands the same hex is `--color-on-hero-soft`, where it holds
  9.57:1 as the spec's link-mute-soft, and it is guarded as text on
  the hero band at that pairing.
- Link `#0000ee` needs no fence on light surfaces (9.40:1 on white,
  8.17:1 on canvas-soft) and carries the inline link role, as the
  previous theme's link-inline role did. In dark it lifts to white
  (`link-on-dark`), because browser blue on black is 2.23:1.

Hairlines `#e2e2e2` / `#afafaf` are decorative lines only (1.30:1 and
2.19:1 on white). The meaningful-boundary step stays `--color-edge` at
hairline-mid, which clears 3:1 on every surface, and the secondary
button border is the ink itself, per the spec's `button-secondary`.

The Lyft-only tokens with no Uber role (`highlight`, `lyft-pink`,
`pink-soft`, `plum`) were definition-only and are deleted; their
contrast pairs are replaced by the link-blue, ink-mute and
on-hero-soft fences above.

## Dark theme (derived, not in the spec)

Uber's web has no dark mode; its polarity-flipped black bands are the
dark surface (spec: "Does Uber use polarity-flipped black sections
instead of a dark mode? Yes"). Dark is therefore derived by inversion
in the spec's own greys: the page flips to primary black `#000000`,
cards step up to black-elevated `#282828`, and wells sit one step
below at `#1c1c1c`. The accent roles flip with the page: the primary
pill inverts to white with black text (the spec's white CTA on a black
band, hover to surface-pressed `#e2e2e2`), accent text and links lift
to white (`link-on-dark`), and the decorative sun dot inverts to
white. Grey text steps are derived to hold AAA on the elevated step
(`#d6d6d6` muted, `#c4c4c4` subtle, `#a8a8a8` edge and ink-mute, the
last fenced at large text). Every dark pairing is in the 102-pair
contrast contract (51 pairs x 2 themes).

## Typography

UberMove and UberMoveText are proprietary; the spec's substitute note
names Inter 700 for display (second choice Geist 700) and Inter
400/500 for text. Geist is already self-hosted here (one family,
variable weights, no font request leaves the origin), so Geist stands
in, at the spec's weights and sizes:

- Ramp sizes are the spec tiers: 52 hero (`large-title`,
  clamp-capped at 52px display-xxl), 36 section (`title-1`), 32 promo
  (`title-2`, now capped at 32px instead of sharing the 36px cap), 24
  card (`title-3`, display-md), 18 body (`body`, body-lg), 16
  (`callout`, `footnote`, fields; body-md), 14 floor (`caption`,
  `micro`; body-sm). Clamps only interpolate between spec sizes;
  phones never take the desktop size.
- Line-heights are the spec's pixel values as unitless ratios
  (64/52, 44/36, 40/32, 32/24, 24/18, 24/16, 20/14 for the caption
  floor, which the desk already held).
- Letter-spacing is normal everywhere (spec rule); the display
  tracking stays gone.
- Display weight is 700 (spec): the `h1-h3` base rule moved from 600
  to 700 and the 27 explicit display headings that carried
  `font-semibold` on title tokens became `font-bold`, including the
  wordmark and the streamed-markdown heading renderer. Numeric figure
  inputs on title sizes keep 600: they are data type, not display.
- The `figure-*` tiers are QuoteDesk's data type (tabular rand
  amounts), outside the marketing ramp; sizes and tracking unchanged.
- 16px floor on body roles and fields stands (iOS zoom, fine-print
  legibility), overriding the spec's 14px body-sm for those roles;
  the spec's 12px caption role is not adopted, and 14px remains the
  caption/micro floor as the spec's body-sm has it.

## Radii, spacing, elevation

- Uber geometry: the 999px pill on every interactive surface
  (`pill`, `control`, `mini`), the canonical 16px card radius on
  every card tier, the 8px md tier on form inputs (`--radius-input`,
  the spec's form-field radius), and the spec's 36px tab-toggle
  (`--radius-pill-tab`, new) on the Segmented track, whose thumb
  inside stays a full pill: the spec's nested-pill hierarchy. `tile`
  50% stays as the spec's full tier. There is no intermediate card
  radius left to reach for.
- Corners stay plain circular arcs (the squircle treatment removed
  under the previous theme stays removed): 999px ends are true
  semicircles.
- Spacing: section band padding is the spec's 32px (`--spacing-band-y`
  and the container gutter `--spacing-band-x`); the button padding
  token takes the spec's 12px (`--spacing-cta-x`, token-only). Card
  paddings that were already tuned (20/24px) stay: they sit inside
  the spec's own bracket (content cards 24px, the request-form card
  16px). The spec's spacing scale (4/6/8/12/16/20/24/32) is the
  Tailwind default scale in use throughout, so no spacing token
  needed renaming.
- Elevation is the spec's four levels: Level 0 flat is now literal
  (`--shadow-rest: none`; cards lean on hairlines and polarity),
  Level 1 subtle drop (`0 4px 16px` at 12% black) on elevated cards
  and floating chrome, Level 2 card drop (16%) on sheets and dialogs,
  Level 3 pill float (`0 2px 8px` at 16%) on the floating widget.
- The halftone dot-fade backdrop is removed (CSS rule and its one
  use in `HelpGraphic`), and the desk rail's fade gradient is
  flattened to the solid deep well: the spec carries no atmospheric
  backdrops. Functional gradients stay: scroll-edge masks, the
  chart gridline hairline technique, the skeleton shimmer and
  streaming orb (state feedback; the spec's Known Gaps leave loading
  states uncaptured), and the receipt's paper grain and sheen (an
  in-product paper finish, not a brand backdrop).

## Components

- `button-primary`: black 999px pill, white text, hover to
  black-elevated. (Existing `md` size at the desk's 48px/24px tuning;
  `sm` keeps the 44px floor with the spec's subtle-pill 16px padding.)
- `button-secondary`: white pill, 1px ink border (the ink token
  flips in dark, so the outline stays the foreground step; in dark
  the primary pill itself inverts to white).
- `button-subtle` / category chips: canvas-soft fills through the
  `muted` and `accent-soft` tokens; the accent `Pill` is now the
  black pill.
- Cards: white on the white canvas at 16px, hairline only, flat.
  Where the page ground was warm canvas and cards stepped up to
  white, ground and card are now the same white and the hairline
  alone separates them, which is the spec's Level 0 read. Cards stay
  inside the assistant turn's flow (QuoteDesk rule); this retheme
  does not change card placement, only their values.
- Fields: 8px corners on the canvas-softer fill (`bg-surface-2`, the
  spec's `text-input-on-soft` step) with the meaningful edge border
  kept, since desk fields sit on white cards where the spec's
  borderless soft row would still need a boundary cue at AAA.
- Nav, sheets, segmented controls, sliders and toggles retheme
  through the tokens; the Segmented track additionally takes the
  36px pill-tab radius.
- Footer: the entry screen's legal footer is now the spec's
  deep-black band (`bg-hero` / `text-on-hero`, constant across
  themes), with nav links in `link-mute-soft` grey and the credit
  line on the hero tone; hover and focus steps are on-hero white so
  they stay visible on black in both themes.
- The entry screen's big black CTA pill takes the Level 3 pill-float
  shadow, the spec's floating-pill treatment.
- Favicon (`src/app/icon.svg`), PWA manifest colours, viewport
  `themeColor` and the Open Graph card follow the same hexes (the
  OG card is now the black band with white type).
- `src/app/app-kit.css` (token-only import) and the vendored
  `app-kit-charts.js` fallbacks were aligned so no magenta or
  cordovan values remain in `src/`.

## Explicit non-changes (judgment overrides)

- No photography or editorial illustration system was added: the
  spec's 4:3 promo illustrations are a marketing-surface pattern;
  QuoteDesk cards are data cards that sit in the conversation, and
  stock imagery would spend bandwidth without carrying a rate-table
  line. The polarity/hairline depth system lands without it.
- No ride-request form card, mid-page promo bands or showcase card:
  the desk is a conversation, not a marketing page. The spec's
  black-band polarity lands where the desk already has bands (the
  footer, the dark theme, hero-toned chrome).
- Functional colours are not brand colours and did not move (above).
- Contact, comparison and catch behaviour are untouched: this change
  is values, radii, display weights and the noted band/backdrop
  edits. No figure, provider, rate or copy changed.
- The 44px minimum target stands over the spec's captured ~44px pill
  height at 12px padding; `md` controls stay 48px tall with 24px
  horizontal padding, and `sm` controls are 44px visual boxes, not
  padded-up smaller ones.
