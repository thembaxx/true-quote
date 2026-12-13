# Uber v2 design system, implemented on QuoteDesk

Source spec: `design/uber-v2.design.md` (the attached `Uber` spec: electric
blue primary, near-white frontmatter background, three type tiers, an
8-step spacing scale, sm/md/lg/pill radii and a motion section). This
note records how the spec was landed on the existing token architecture
and supersedes `design/uber-implementation.md` on `main` (the v1
black-pill mapping, kept in git history and in `design/uber.design.md`).

The spec contradicts itself in three places, resolved token-first
(the frontmatter scale governs, prose component guesses follow it):

- Frontmatter `background: #fcfcfc` against prose that calls the page
  "pure black". Token-first: the light page ground is `#fcfcfc` with
  white cards; black remains the band and dark-theme container (the
  spec's own two-container read), carried by the existing constant
  `--color-hero` black token, deliberately decoupled from the blue
  action colour.
- Prose buttons and cards at "md (8px)" against a frontmatter radius
  scale of sm 4 / md 8 / lg 20 / pill 9999. Desk roles take the scale
  directly: controls pill, cards the lg step, inputs and small chips
  md, micro tiles sm (below).
- Measured contrast claims that do not measure out: white on
  `#0000ee` is 9.40:1, not 15:1 (still AAA); blue on white is 9.40:1,
  blue on black is 2.23:1, not 21:1. The desk's AAA contract
  (`pnpm check:contrast`, 102 pairs) is the authority and the dark
  derivation below follows the measurements, not the claims.

## Colour mapping (light theme)

| Semantic token | Value | Spec source |
|---|---|---|
| `--color-accent`, `--color-accent-fill`, `--color-link`, `--color-link-blue`, `--color-mark-bg`, `--color-mark-ink`, `--color-ls-purple`, `--color-announcement`, `--color-sunshine`, `--color-sun` (legacy names converge) | `#0000ee` | `colors.primary` electric blue (white on it: 9.40:1; on `#fcfcfc`: 9.16:1) |
| `--color-accent-deep`, `--color-tangerine` (legacy name) | `#0000cc` | derived pressed blue (white on it: 11.22:1) |
| `--color-canvas`, `--color-page`, `--color-canvas-light` | `#fcfcfc` | `colors.background` (frontmatter) |
| `--color-surface`, `--color-shell`, `--color-surface-raised` | `#ffffff` | `colors.surface` |
| `--color-canvas-deep`, `--color-surface-1`, `--color-inset`, `--color-muted`, `--color-surface-app`, `--color-accent-soft` | `#efefef` | derived well step (the spec has no grey well; carried from the previous theme) |
| `--color-surface-2` | `#f3f3f3` | derived nested-input wash, as before |
| `--color-edge`, `--color-line-strong` | `#4b4b4b` | `colors.border` (meaningful borders and the strong hairline converge on the one spec border step) |
| `--color-line`, `--color-hairline`, `--color-divider-soft` | `#e2e2e2` | derived soft hairline (decorative dividers only) |
| `--color-ink` | `#000000` | `colors.text` |
| `--color-ink-muted` | `#4b4b4b` | `colors.border` as secondary text (8.72:1 on white) |
| `--color-ink-subtle` | `#4d4d4d` | derived; 7.35:1 on the well step, as before |
| `--color-ink-mute` | `#5e5e5e` | fenced large/meta step, 6.48:1 on white (as before) |
| `--color-ink-faint`, `--color-ink-disabled`, `--color-ls-gray`, `--color-hairline-mute` | `#afafaf` | derived decorative/disabled step (as before) |
| `--color-hero` | `#000000` | the spec's black container: bands and the dark page, constant across themes |
| `--color-on-hero`, `--color-on-hero-soft` | `#ffffff` | `colors.text-muted` / `on-primary`: white on black bands (21:1) |
| brand scale 25-900 | tints/shades of `#0000ee` | 25 `#f0f0fe` up to 400 `#4040f2`, 500 the primary, 600 `#0000cc` down to 900 the ink |

Functional colours are not brand colours and did not move: warn
crimson, catch amber, verify green keep their values, because the spec
captures no semantic states and the catch/error distinction is
load-bearing here.

### Fenced spec roles

- Blue on black measures 2.23:1. Blue therefore never carries text or
  focus on a black ground. In dark, the accent and link *text* roles
  lift to derived light blue `#b3b3ff` (10.81:1 on the black page,
  7.59:1 on the elevated card), while the blue *fill* stays `#0000ee`
  in both themes (white on it holds 9.40:1 either way), exactly as the
  previous theme kept its primary fill constant. The spec's required
  blue focus outline holds on light surfaces (9.40:1); on black bands
  the desk focus steps stay on-hero white, as they did on the black
  footer.
- Body grey `#5e5e5e` and mute `#afafaf` keep their previous fences:
  large/meta text and decorative/disabled steps respectively, never
  sentence text on white. Secondary sentence text sits at `#4b4b4b`.
- The spec border `#4b4b4b` on black measures ~2.4:1, as the spec
  itself admits for dividers. It is guarded here only where it sits
  on light surfaces (edge pairs, 3:1 ui bar); dark hairlines stay
  translucent white steps.

## Dark theme (derived by polarity)

The captured surface is light in the frontmatter and dark in the
prose; the desk's dark theme follows the prose's two-container read
translated onto the token architecture: black page (`#000000`), cards
stepping up the grey ladder (`#282828` elevated, `#1c1c1c` wells --
white cards on black cannot hold here because the single ink token
flips to white in dark, so card text would invert with it), the blue
pill constant across themes, accent/link text lifted to `#b3b3ff`,
grey text steps as derived under the previous theme. Every pairing is
in the 102-pair contract (51 pairs x 2 themes).

## Typography

UberMove/UberMoveText are proprietary and the v2 spec's fallback stack
names system fonts only; Geist remains the self-hosted stand-in at the
spec's weights (700 display, 400/500 text), one bundled family, no
font request leaves the origin.

The spec declares three roles and the ramp converges on them:

- Display 36px/700/1.22: `large-title` (hero) and `title-1` now cap
  at 36px.
- Heading 20px/700/1.4: `title-2` (clamp-capped at 20px) and `title-3`
  (flat 20px) take the heading tier.
- Body 16px/1.5: `body` joins `callout`, `footnote` and fields at
  16px with 1.5 leading, the spec's body tier and the desk's iOS
  floor in one step.
- Caption/micro stay at the desk's 14px floor (the spec names no
  small tier); the figure tiers are QuoteDesk's data type and keep
  their sizes and tracking; display weight stays 700 from the base
  `h1-h3` rule and the explicit display headings.

## Radii, spacing, motion

- Radii take the frontmatter scale by role: pill controls at 9999px
  (`pill`, `control`, `mini`, and the slider-thumb pills), card tiers
  at the lg step 20px (`card`, `sheet`, `row`, `lg` through `3xl`),
  inputs and small chips at md 8px (`input`, `md`), micro tiles at sm
  4px (`sm`, `xs`). The desk's 36px pill-tab stays for the Segmented
  track (at its 44px height it rounds the same ends the pill token
  would); tile 50% stays for circles.
- Spacing tokens take scale steps: section bands and the container
  gutter are the 48px macro step (`--spacing-band-y/x`), the button
  padding token the 16px step (`--spacing-cta-x`). Component-level
  Tailwind spacing utilities are untouched, as in previous rethemes.
- Motion durations take the spec tiers in both mirror files
  (`src/lib/motion.ts` and the CSS `--duration-*` tokens): micro and
  short share fast 200ms, medium is base 500ms, long is slow 1500ms
  (a token with no current consumer, kept as the orchestrated tier).
- The spec easing `cubic-bezier(0.22, 1, 0.36, 1)` already exists
  here as `--ease-editorial` / `EASE_EDITORIAL`; it stays the
  editorial curve. The house interaction curve and the spring system
  (including the 40ms stagger rule, against the spec prose's 200ms
  stagger) are desk behaviour, not brand tokens, and do not move.
- Breakpoints are not remapped: the desk keeps the Tailwind tiers
  (its 768px tablet tier coincides with the spec's) and its existing
  custom header rule.

## Components

- `button-primary`: electric blue pill, white text, hover pressed
  blue; the fill stays blue in dark. `button-secondary`: white pill,
  1px ink border. Sizes and the 44px target floor are unchanged.
- Cards: white surfaces at 20px on the `#fcfcfc` ground, hairline
  only, flat. The spec prose's 8px card guess and 2-4px dark card
  border are not adopted (above); fields keep the 8px md radius on
  the canvas-softer fill with the meaningful `#4b4b4b` edge border,
  which is the spec's own input recipe (white field, dark border,
  md radius) on the desk's wells.
- Footer: still the black band (`--color-hero` is the black
  container, not the blue action colour) with white text-muted links;
  the entry CTA is now the blue pill with its pill-float shadow.
- Favicon, manifest, viewport `themeColor` and the Open Graph card
  follow the new hexes (OG card: blue band, white type).
  `app-kit.css` tokens were aligned; the vendored chart fallbacks
  already read the unchanged ink/muted hexes and needed no change.

## Explicit non-changes (judgment overrides)

- Contrast claims in the spec prose were measured, not trusted
  (above): white-on-blue is 9.40:1 and blue-on-black 2.23:1. The AAA
  contract decided every fence.
- The prose's black page with white cards is not the light theme:
  frontmatter `#fcfcfc` governs light, and dark keeps elevated grey
  cards for the single-ink-token reason above.
- Functional colours, contact/catch/comparison behaviour, figures,
  providers, rates and copy are untouched. This change is values,
  radii, ramp caps and duration tiers.
- Motion architecture (springs, two easing voices, 40ms stagger,
  reduced-motion handling) stands; only duration values and the
  already-identical editorial easing token align to the spec.
