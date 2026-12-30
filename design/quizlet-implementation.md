# Quizlet design system, implemented on QuoteDesk

Source spec: `design/quizlet.design.md` (the attached Quizlet style reference,
light study surface, applied 2026-12-28). This note records how the spec was
landed on QuoteDesk's existing token architecture, and every place QuoteDesk's
judgment rules (AGENTS.md) overrode a spec value. The short version: spec
primitives were mapped onto the semantic tokens in `src/app/globals.css`, so
components keep reading purpose names (`accent`, `ink`, `canvas`, `line`)
while the values are now Quizlet's. Radii, type sizes, spacing bands and
shadows changed once in the tokens, and every component followed. The landing
page was rebuilt from a blue gradient hero into Quizlet's light classroom-paper
layout.

## Colour mapping (light theme)

| Semantic token | Value | Spec source |
|---|---|---|
| `--color-accent`, `--color-link`, `--color-link-blue`, `--color-announcement` | `#2d3cc9` | Iris Bolt family, stepped darker for AAA text (8.03:1 on white, 7.50:1 on canvas, 7.03:1 on Lilac Wash) |
| `--color-accent-fill`, `--color-mark-bg`, `--color-sun` | `#2f3fd6` | Iris Bolt family, primary fill (white on it: 7.49:1) |
| `--color-accent-deep` | `#2634b3` | pressed/hover step of the primary fill |
| `--color-accent-soft`, `--color-surface-2`, `--color-muted`, `--color-canvas-deep`, `--color-sky`, `--color-message` | `#edefff` | `Lilac Wash` tinted bands, washes and selected chips |
| `--color-iris-bolt` (new) | `#4255ff` | spec Iris Bolt, kept as the decorative highlight only |
| `--color-lilac-wash`, `--color-fog-mist`, `--color-mist-border`, `--color-slate-veil` (new) | `#edefff`, `#939bb4`, `#d9dde8`, `#586380` | spec-named roles, available for direct use |
| `--color-hero` | `#282e3e` | Ink Charcoal as the strong dark band ground |
| `--color-on-hero`, `--color-on-accent`, `--color-on-honey`, `--color-on-announcement` | `#ffffff` | Paper White |
| `--color-on-hero-soft` | `#d5dbe9` | Ink Charcoal lifted for soft copy on hero |
| `--color-canvas`, `--color-canvas-light`, `--color-page`, `--color-ground`, `--color-surface-1`, `--color-inset`, `--color-surface-app` | `#f6f7fb` | Chalk Canvas page ground and inset wells |
| `--color-surface`, `--color-surface-raised`, `--color-shell` | `#ffffff` | Paper White cards and mast |
| `--color-line`, `--color-hairline`, `--color-divider-soft`, `--color-arc-track` | `#d9dde8` | Mist Border hairlines |
| `--color-line-strong`, `--color-hairline-mute`, `--color-ink-disabled` | `#939bb4` | Fog Mist borders and disabled marks |
| `--color-edge`, `--color-ink-mute`, `--color-ink-faint`, `--color-ls-gray` | `#586380` | Slate Veil meaningful boundary (3:1 UI) and meta text |
| `--color-ink` | `#282e3e` | Ink Charcoal (12.65:1 on canvas, 13.54:1 on white) |
| `--color-ink-muted` | `#2e3856` | Deep Indigo (10.80:1 on canvas) |
| `--color-ink-subtle` | `#424d68` | one step lighter than Deep Indigo, still over 7:1 on every ground |
| `--color-ink-soft` | `#202632` | deep Ink Charcoal variant |
| `--color-brand-mark` | `#ffffff` | wordmark mark on indigo |
| `--color-mark-ink` | `#2f3fd6` | mark on paper |
| brand scale 25-900 | tints/shades of `#4255ff` | 500 is Iris Bolt, 600 is fill, 700 is accent text, 900 is midnight indigo |
| legacy `--color-honey*`, `--color-arc*`, `--color-hero-from/to/deep` | indigo/lilac equivalents | old dashboard signal names re-pointed at the single indigo family |
| shadows, scrim | `rgb(40 46 62 / 0.1)` and `rgb(40 46 62 / 0.48)` | tinted from Ink Charcoal instead of blue/honey |

Functional colours are not brand colours and did not move: warn crimson
`#9b1432`, catch amber `#7c3e06`, verify green `#06573d` and their soft washes
keep their tested values. The Quizlet spec captures no error, warning or
success states, and the catch/error distinction is load-bearing here. They
were re-verified against Chalk Canvas, Paper White and Lilac Wash by
`pnpm check:contrast` and needed no adjustment.

### Fenced spec roles

Iris Bolt `#4255ff` does not clear the desk's AAA bar for text or filled
buttons:

- On Paper White: 5.28:1
- On Chalk Canvas: 4.93:1
- On Lilac Wash: 4.63:1

So the spec's exact `#4255ff` is kept as `--color-iris-bolt` for decorative
marks only: the landing eyebrow dot, kicker marker, preview gauge strokes and
option icons. Every text, link and filled-button role steps to `#2d3cc9`
(accent text, 8.03:1 on white) or `#2f3fd6` (fill, 7.49:1 with white). The
spec's own `#4255ff` remains visible in the favicon and brand illustration
shapes where no text sits on it.

Mist Border `#d9dde8` and Fog Mist `#939bb4` are decorative hairlines,
placeholders and disabled marks only. The meaningful boundary step stays
`--color-edge` at Slate Veil `#586380`, which clears 3:1 on every surface.

## Dark theme (derived, not in the spec)

The captured Quizlet surface is light-only, so dark values are derived from
Ink Charcoal's hue: a midnight page `#0d1018` stepping up through `#151a26`
surfaces and `#1b2232` inset wells to the deep indigo wash `#1e2547`. The
primary fill stays `#2f3fd6` (white on it is 7.49:1 either way). The accent
*text* role lifts to `#b5beff`, because the light-theme indigo on a dark
surface is too dim; the lifted indigo clears every dark pairing. Link text,
`--color-ink`, `--color-ink-muted` and `--color-ink-subtle` step to light
values (`#eef1f8`, `#c6cde0`, `#b2bbd2`). Every pairing is in the 102-pair
contrast contract (51 pairs x 2 themes, plus the prefers-contrast check).

The landing page's pastel feature shells are QuoteDesk's own product-card
tints (`#d8f1ff`, `#ffe0f0`, `#dbdfff`, `#ffe8d6`, matching the lilac wash
family), not semantic tokens. Under `[data-theme="dark"]` they deepen to
`#16323f`, `#3a1f31`, `#23264a`, `#3a2a1e` with light ink, so the pastel
rhythm holds without glare in dark mode.

## Typography

Hurme Geometric Sans is proprietary. Geist is already self-hosted here (one
family, variable weights, no font request leaves the origin), so Geist stands
in at the Quizlet weights and sizes:

- Ramp sizes follow the spec tiers: 44px display (`large-title`, clamp-capped
  at 2.75rem), 32px heading (`title-1`, clamp-capped at 2rem), 24px
  subheading (`title-2`), 20px title (`title-3`), 17px (`provider`), 16px
  body, 16px callout/footnote/caption, 14px micro floor.
- Line-heights are the spec's ratios: 55/44, 41/32, 32/24, 28/20, 24/16,
  20/14 as unitless values.
- Letter-spacing is normal everywhere; `--font-weight-bold` remains 600 so
  display weights top out at the spec ceiling.
- The `figure-*` tiers are QuoteDesk's data type (tabular rand amounts),
  outside the marketing ramp, sizes and tracking unchanged.
- The 16px floor on body, footnote and fields stands (iOS zoom, fine-print
  legibility), overriding the spec's 12px caption for those roles; 14px
  remains the micro floor.

## Radii, spacing, elevation

- `--radius-*` mapping: pill and control tiers (`pill`, `control`, `mini`,
  `pill-tab`) are 200px; cards and rows (`card`, `card-mid`, `card-sm`, `row`,
  `lg`, `xl`, `2xl`) are 8px; `3xl` and `sheet` are 24px for feature cards and
  sheets; inputs, `sm`, `md`, `xs` are 4px; `tile` is an 8px rounded-square
  fallback that becomes a wider squircle where `corner-shape` is supported.
- Section bands use `--spacing-band-y: 5rem` (80px) and `--spacing-band-x:
  3rem`; card padding steps to 24px (`--spacing-card: 1.5rem`); pill CTA
  horizontal padding is 20px (`--spacing-cta-x: 1.25rem`), with the 44px
  minimum target floor kept on every interactive control.
- Elevation is one soft blue-grey shadow: `--shadow-card`, `--shadow-lift`,
  `--shadow-overlay`, `--shadow-composer` and `--shadow-link-card` are
  `0 4px 16px rgb(40 46 62 / 0.1)`; the tighter `rest` and `link-widget`
  steps are `0 2px 4px rgb(40 46 62 / 0.1)`. Dark mode darkens the alpha to
  black. No layered or coloured shadows remain.

## Components and landing page

- Landing hero (`src/app/page.tsx` + `src/app/home.module.css`) rebuilt:
  the gradient hero and `BlueprintArt` illustration are gone. The mast is
  Paper White with a soft shadow, the hero is a centred stack on Chalk
  Canvas, the CTA is an indigo 200px pill, and the secondary action is a text
  link. The hero visual is a four-up row of 24px pastel feature cards (Ask,
  The catch, Compare, Shortlist), each with a white 8px inner panel and an
  indigo line icon.
- Preview demo: white 8px phone shell with Mist Border hairline and soft
  shadow, lilac assistant bubble, pastel 24px option cards that take a 2px
  indigo border when pressed, and a tinted metric well. Copy and roles are
  unchanged, so `tests/e2e/home.spec.ts` still finds "Start comparing", the
  "Car cover" option, "Compare car cover" and the editable question.
- "How it works" band switches to Lilac Wash `#edefff` with white 8px step
  cards, indigo step numbers and a single catch-amber marker on step 02.
- Footer returns to Chalk Canvas with a Mist Border top hairline.
- Cards across the app stay in the assistant turn's flow (QuoteDesk rule);
  this retheme changes their values and radii, not their placement.
- `BrandMark` tile in `src/components/brand.tsx` is now an 8px indigo square
  with a white mark (no squircle layered shadow). Favicon (`src/app/icon.svg`)
  uses Chalk Canvas and Iris Bolt, with a dark `#0d1018` / `#b5beff` scheme.
  `src/lib/brand-mark.ts` `BRAND_COLORS`, PWA manifest and viewport
  `themeColor` (`src/app/layout.tsx`) follow the same hexes; the Open Graph
  card picks them up through `BRAND_COLORS`.

## Explicit non-changes (judgment overrides)

- Contact remains opt-in and unchecked by default; no comparison is gated.
- No figure, provider, rate, network or copy claim changed. The catch
  (co-payment, excess, fee) still leads on cards, and the functional
  warn/catch/verify colours are untouched.
- Body copy stays at 16px or larger and all targets keep 44px minimums over
  the spec's denser label sizes.
- No photography or external imagery was added: the spec's pastel feature
  cards are pure CSS and SVG, keeping the page inside the bandwidth budget.
- No em dashes were introduced in user-facing copy.
