---
version: alpha
name: Quizlet
website: "https://quizlet.com"
description: >-
  A light, classroom-paper study brand: Chalk Canvas (#f6f7fb) grounds Paper
  White (#ffffff) cards and top bar, Lilac Wash (#edefff) tints alternating
  bands, Ink Charcoal (#282e3e) carries text with Deep Indigo (#2e3856) and
  Slate Veil (#586380) stepping back through secondary and tertiary copy, and
  Iris Bolt (#4255ff) supplies the electric-indigo accent. Buttons are 200px
  pills, cards are 8px, feature cards are 24px, inputs are 4px, and one soft
  blue-grey shadow (rgba(40,46,62,0.1) 0 4px 16px 0) lifts surfaces without
  heaviness. Type is a friendly geometric sans on a clear 44 / 32 / 24 / 20 /
  16 scale with normal tracking and an 80px section rhythm inside a 1200px rail.
seo:
  title: "Quizlet Design System in Lilac Wash and Iris Bolt"
  metaDescription: "Chalk Canvas, Paper White, Lilac Wash, Ink Charcoal and Iris Bolt with 200px pill buttons, 8px cards, 24px feature cards and 4px inputs. Quizlet's light study surface as a DESIGN.md."
  highlights:
    - "Classroom-paper light theme: #f6f7fb Chalk Canvas with #ffffff Paper White cards and #edefff Lilac Wash bands instead of dark gradients"
    - "One electric indigo accent: #4255ff Iris Bolt on links, active states and playful illustration; deep indigo #2e3856 carries supporting text"
    - "Pill buttons, square cards: 200px pill on every button, 8px on cards, 24px on feature cards, 4px on inputs"
    - "One soft shadow: rgba(40,46,62,0.1) 0 4px 16px 0 lifts white surfaces on the cool canvas"
    - "Pastel feature cards: 24px pastel shells (sky, pink, lilac, peach) around a white 8px inner panel for product modes"
  tags:
    - "Education"
    - "Productivity"
  lastUpdated: "2026-12-28"
  author:
    name: "Quizlet"
    url: "https://quizlet.com"
  opening: |
    Quizlet's surface reads like a well-lit study desk. The page ground is a very light cool grey (#f6f7fb), cards and the top bar are paper white (#ffffff), and alternating bands wash in the palest lilac (#edefff). Text is a soft charcoal (#282e3e), never pure black, with Deep Indigo (#2e3856) and Slate Veil (#586380) for secondary and tertiary lines. A single electric indigo, Iris Bolt (#4255ff), does the pointing: links, selected states, progress arcs and playful illustrations.

    Geometry is deliberately split. Every button, tab and filter is a 200px pill. Content cards are 8px, large feature cards are 24px, and inputs are 4px. Elevation is one diffuse blue-grey shadow at 10% alpha rather than stacked layers.

    Feed this file to Claude, Cursor, or GitHub Copilot and the agent should build light, friendly study and comparison surfaces: white cards on chalk canvas, lilac bands, pill actions, pastel feature cards, dark charcoal text and one confident indigo accent.
  related:
    - href: "https://quizlet.com"
      title: "Quizlet - official site"
      description: "The study surface this spec was extracted from."
    - href: "https://github.com/google-labs-code/design.md"
      title: "The DESIGN.md specification"
      description: "Google Labs' open spec for machine-readable design system files."
  questions:
    - id: "primary-color"
      title: "What is Quizlet's primary brand color?"
      answer: "Iris Bolt #4255ff is the single saturated accent, used on links, active controls, focus rings, progress arcs and illustration highlights. Deep Indigo #2e3856 is the darker supporting ink for secondary text. On QuoteDesk the primary button fill steps to #2f3fd6 so white labels clear WCAG AAA."
    - id: "surface-colors"
      title: "What are the surface colors?"
      answer: "Chalk Canvas #f6f7fb is the page ground, Paper White #ffffff is every card and bar, Lilac Wash #edefff is the tinted band and input wash, and Mist Border #d9dde8 is the hairline. Fog Mist #939bb4 is reserved for placeholder and disabled marks."
    - id: "shape"
      title: "How rounded is Quizlet?"
      answer: "Buttons and pill controls are 200px capsules, cards are 8px, feature cards are 24px and inputs are 4px. The contrast between capsule buttons and square-ish cards is the signature."
    - id: "typography"
      title: "What typography does Quizlet use, and what should I substitute?"
      answer: "The site uses a friendly geometric sans (Hurme Geometric Sans on the live surface). The ramp runs 44px display, 32px heading, 24px subheading, 20px title, 16px body, with weights 600 and below and letter-spacing normal. Geist is the self-hosted substitute on QuoteDesk."
    - id: "known-gaps"
      title: "What's missing from this DESIGN.md spec?"
      answer: "The spec covers the light marketing and study surface only. Dark-theme colors, error/warning/success states, focus rings, loading skeletons, motion curves and pricing/checkout flows are not captured."
colors:
  iris-bolt: "#4255ff"
  lilac-wash: "#edefff"
  ink-charcoal: "#282e3e"
  deep-indigo: "#2e3856"
  slate-veil: "#586380"
  fog-mist: "#939bb4"
  mist-border: "#d9dde8"
  chalk-canvas: "#f6f7fb"
  paper-white: "#ffffff"
  pastel-sky: "#d8f1ff"
  pastel-pink: "#ffe0f0"
  pastel-violet: "#dbdfff"
  pastel-peach: "#ffe8d6"
  on-accent: "#ffffff"
  shadow: "rgba(40,46,62,0.1)"

typography:
  display:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 44px
    fontWeight: 600
    lineHeight: 55px
  heading:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 41px
  subheading:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
  title:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
  body:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  body-medium:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 24px
  body-semibold:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
  label:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
  caption:
    fontFamily: "Hurme Geometric Sans, Geist, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px

rounded:
  input: "4px"
  card: "8px"
  feature: "24px"
  pill: "200px"
  full: "9999px"

spacing:
  xxs: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "80px"

components:
  nav-bar:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-charcoal}"
    typography: "{typography.body}"
    shadow: "0 4px 16px rgba(40,46,62,0.1)"
    padding: "{spacing.base} {spacing.lg}"
  nav-link:
    textColor: "{colors.ink-charcoal}"
    hoverBackgroundColor: "{colors.lilac-wash}"
    hoverTextColor: "{colors.iris-bolt}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
  button-primary:
    backgroundColor: "{colors.iris-bolt}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body-semibold}"
    rounded: "{rounded.pill}"
    padding: "12px 24px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.deep-indigo}"
    borderColor: "{colors.deep-indigo}"
    typography: "{typography.body-semibold}"
    rounded: "{rounded.pill}"
    padding: "12px 24px"
    height: "48px"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.iris-bolt}"
    typography: "{typography.body-semibold}"
    rounded: "{rounded.pill}"
    padding: "8px 8px"
  hero-headline:
    textColor: "{colors.ink-charcoal}"
    typography: "{typography.display}"
    padding: "0"
  section-heading:
    textColor: "{colors.ink-charcoal}"
    typography: "{typography.heading}"
  section-subheading:
    textColor: "{colors.ink-charcoal}"
    typography: "{typography.subheading}"
  card:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-charcoal}"
    borderColor: "{colors.mist-border}"
    typography: "{typography.body}"
    rounded: "{rounded.card}"
    shadow: "0 4px 16px rgba(40,46,62,0.1)"
    padding: "{spacing.lg}"
  feature-card:
    backgroundColor: "{colors.lilac-wash}"
    innerBackgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-charcoal}"
    rounded: "{rounded.feature}"
    innerRounded: "{rounded.card}"
    padding: "12px"
  input:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-charcoal}"
    placeholderColor: "{colors.fog-mist}"
    borderColor: "{colors.mist-border}"
    typography: "{typography.body}"
    rounded: "{rounded.input}"
    padding: "12px 16px"
  badge-pill:
    backgroundColor: "{colors.lilac-wash}"
    textColor: "{colors.deep-indigo}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  tinted-band:
    backgroundColor: "{colors.lilac-wash}"
    textColor: "{colors.ink-charcoal}"
    padding: "{spacing.3xl} {spacing.lg}"
  footer:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.deep-indigo}"
    borderColor: "{colors.mist-border}"
    typography: "{typography.label}"
    padding: "{spacing.xl} {spacing.lg}"
---

## Overview

Quizlet's public surface is bright, calm and classroom-friendly. It does not
chase dark gradients or neon; a very light cool grey page holds white cards,
lilac-washed bands and one confident electric-indigo accent. The visual rhythm
comes from the polarity flip between Chalk Canvas and Paper White, from the
soft single shadow, and from the geometry contrast between pill buttons and
square-ish cards.

**One accent, stepped back**: Iris Bolt `#4255ff` is the only saturated brand
colour. It marks links, active controls, progress arcs, icon highlights and
illustrations. Supporting copy steps back through Deep Indigo `#2e3856` and
Slate Veil `#586380` instead of using opacity or gray-only palettes.

**Pill actions, square content**: every button and toggle is a 200px pill,
while content cards stay at 8px, inputs at 4px and feature cards at 24px. The
softness lives in the controls; the content keeps crisp corners.

**Pastel feature tiles**: product capabilities appear as 24px pastel shells
(sky, pink, violet, peach) wrapping a white 8px inner panel with an icon,
short title and one line of copy. The pastel is a frame, not a flood.

**Key Characteristics:**

- Classroom-paper light theme: `{colors.chalk-canvas}` `#f6f7fb` ground,
  `{colors.paper-white}` `#ffffff` cards and mast, `{colors.lilac-wash}`
  `#edefff` tinted bands.
- Single indigo accent: `{colors.iris-bolt}` `#4255ff` for links, focus,
  active state and illustration; `{colors.deep-indigo}` `#2e3856` for
  supporting text.
- Geometry mix: `{rounded.pill}` 200px buttons and chips,
  `{rounded.card}` 8px cards, `{rounded.feature}` 24px feature cards,
  `{rounded.input}` 4px inputs.
- One diffuse shadow: `0 4px 16px rgba(40,46,62,0.1)` under the mast, white
  cards and feature panels, never stacked.
- Geometric sans type on a 44 / 32 / 24 / 20 / 16 ramp, weight 600 maximum,
  normal tracking.
- 80px section spacing inside a centred 1200px rail.

## Colors

### Brand & Accent

- **Iris Bolt** (`{colors.iris-bolt}` - `#4255ff`): the single electric-indigo
  accent. Used for links, active states, focus rings, progress arcs, icon
  highlights and illustration shapes. On QuoteDesk's AAA contrast contract it
  is a decorative/large-text role only; the primary button fill and sentence
  links step to the darker indigo recorded in `design/quizlet-implementation.md`.
- **Lilac Wash** (`{colors.lilac-wash}` - `#edefff`): the pale indigo tint.
  Alternating section bands, hover backgrounds, selected chips, message
  bubbles and soft badges.

### Surface

- **Chalk Canvas** (`{colors.chalk-canvas}` - `#f6f7fb`): the page ground and
  inset wells. A cool near-white that lets Paper White cards read as cards
  without heavy borders.
- **Paper White** (`{colors.paper-white}` - `#ffffff`): cards, navigation mast,
  inputs and inner feature panels.
- **Mist Border** (`{colors.mist-border}` - `#d9dde8`): 1px hairlines on
  cards, inputs, dividers and footer.
- **Fog Mist** (`{colors.fog-mist}` - `#939bb4`): placeholder text, disabled
  marks and low-emphasis icon strokes. Never body copy.

### Text

- **Ink Charcoal** (`{colors.ink-charcoal}` - `#282e3e`): headings, body copy
  and primary labels. A soft blue-charcoal rather than pure black.
- **Deep Indigo** (`{colors.deep-indigo}` - `#2e3856`): secondary headings,
  supporting copy and outlined-button labels.
- **Slate Veil** (`{colors.slate-veil}` - `#586380`): tertiary metadata,
  footer links, captions and icon strokes.

### Status and Data

The captured Quizlet surface does not expose error, warning or success colors.
On QuoteDesk those functional states remain load-bearing and keep their own
tested values: warn crimson `#9b1432`, catch amber `#7c3e06`, verify green
`#06573d` on their soft washes, because a co-payment or excess is a warning
and must read as one.

## Typography

### Font Family

The live Quizlet surface sets its type in Hurme Geometric Sans, a friendly
geometric sans with open apertures, rounded terminals and normal tracking. One
family covers display and body; weight differentiates the tiers rather than a
second face.

### Hierarchy

| Token | Size | Weight | Line Height | Use |
|---|---|---|---|---|
| `{typography.display}` | 44px | 600 | 55px | Landing hero headline. |
| `{typography.heading}` | 32px | 600 | 41px | Section headings. |
| `{typography.subheading}` | 24px | 600 | 32px | Feature headings, preview titles. |
| `{typography.title}` | 20px | 600 | 28px | Card titles, option labels. |
| `{typography.body}` | 16px | 400 | 24px | Default paragraph copy and controls. |
| `{typography.body-medium}` | 16px | 500 | 24px | Emphasised inline body. |
| `{typography.body-semibold}` | 16px | 600 | 24px | Buttons, strong labels. |
| `{typography.label}` | 14px | 600 | 20px | Nav links, badges, metadata. |
| `{typography.caption}` | 12px | 400 | 16px | Fine annotation on dense widgets. |

### Principles

- **Weights 400 to 600 only.** Display and headings top out at 600; 700 is
  reserved for compact feature labels if needed.
- **Normal letter-spacing.** No tight display tracking, no uppercase micro
  labels.
- **Short lines.** Headlines balance and stay around 20 characters per line;
  body copy stays near 46 characters.
- **Mobile does not shrink below readable.** Marketing sizes clamp between
  mobile and desktop values; QuoteDesk keeps a 16px floor for body and fields.

### Note on Font Substitutes

Hurme Geometric Sans is proprietary. Geist, self-hosted on QuoteDesk, is the
substitute: its geometric skeleton and open apertures match the feel without a
second network font request. Inter or Plus Jakarta Sans are workable
alternatives if Geist is unavailable.

## Layout

### Spacing System

- **Base unit**: 8px. The rhythm runs 4, 8, 12, 16, 24, 32, 48, 80px.
- **Section padding**: `{spacing.3xl}` 80px top and bottom on major marketing
  bands; `{spacing.2xl}` 48px on tighter inner bands.
- **Card interior**: 24px for content cards and feature panels; 16px for
  compact tiles.
- **Control padding**: pill CTAs use 24px horizontal and 12px vertical with a
  48px minimum height; compact pills use 8px / 16px with a 44px target floor.
- **Inline gaps**: 8px between icon and label, 12px between sibling chips,
  16px between form rows.

### Grid & Container

- **Max width**: 1200px rail (`75rem`), centred with fluid gutters up to 72px.
- **Column patterns**:
  - Hero: centred stack (eyebrow pill, display headline, lede, actions,
    assurance line) over a four-up feature-card row.
  - Product demo: two columns, 0.8fr copy and 1.2fr interactive preview at
    desktop, single column below 66rem.
  - Steps: three equal cards at desktop; one column at mobile.
- **Breakpoints**: 1200px rail, 66rem copy/demo collapse, 56rem feature grid
  to two up, 36rem to one up.

### Whitespace Philosophy

Lilac bands and white cards alternate with 80px of breathing room. Inside a
card the stack is tighter (12px between title, copy and visual) so the card
reads as a single object. The hero keeps a generous 64px to 80px cushion above
the fold; feature cards sit close together on a 16px gap so they read as a
set.

## Elevation & Depth

| Level | Treatment | Use |
|---|---|---|
| Level 0 - Canvas | No shadow, no border. | Chalk Canvas background, lilac bands. |
| Level 1 - Soft shadow | `0 4px 16px rgba(40,46,62,0.1)` | Mast, cards, feature panels, phone preview. |
| Level 2 - Hairline | 1px Mist Border `#d9dde8` plus soft shadow. | Inputs, phone chrome, phone shell. |
| Level 3 - Tinted well | Chalk Canvas or Lilac Wash fill, no shadow. | Insight metric panel, mock rows, selected option frames. |

### Decorative Depth

- **Polarity flip**: Chalk Canvas, Paper White and Lilac Wash bands alternate
  instead of gradients.
- **Pastel feature shells**: a 24px pastel frame around a white 8px panel
  creates depth through colour contrast rather than elevation.
- **Soft single shadow**: one diffuse blue-grey shadow at 10% alpha lifts white
  surfaces; never stack two shadows or use dark drop shadows.
- **Illustration**: flat indigo line icons (24px) and pill bars stand in for
  skeuomorphic decoration.

## Shapes

### Border Radius Scale

| Token | Value | Use |
|---|---|---|
| `{rounded.input}` | 4px | Inputs, compact mock rows, utility fields. |
| `{rounded.card}` | 8px | Content cards, phone shell, inner feature panels. |
| `{rounded.feature}` | 24px | Large feature cards, option cards, sheets. |
| `{rounded.pill}` | 200px | Every button, tab, nav hover, badge and home indicator. |
| `{rounded.full}` | 9999px | Dots, avatars, icon circles. |

The split is intentional: controls feel pill-soft while content stays nearly
square. The 24px tier is reserved for feature cards and sheets so it does not
dilute the 8px card default.

### Illustration Geometry

- **Icons**: 24px line icons drawn from the Phosphor set at regular or duotone
  weight, tinted Iris Bolt or Ink Charcoal.
- **Mock charts**: 8px rounded bars, circular gauge arcs with round caps,
  dashed or hairline tracks in Mist Border.
- **No stock photography on core study surfaces**: Quizlet leans on
  illustration, card stacks and progress widgets; QuoteDesk follows with data
  cards and a CSS-only interactive preview.

## Components

### Buttons

**`button-primary`** - the indigo pill CTA.
- Background `{colors.iris-bolt}` `#4255ff` (QuoteDesk uses the darker
  `#2f3fd6` for AAA), text `{colors.on-accent}` `#ffffff` in
  `{typography.body-semibold}`. Height 48px, padding 12px / 24px, radius
  `{rounded.pill}` 200px, soft shadow.

**`button-secondary`** - white outlined pill.
- Background `{colors.paper-white}`, text and 1px border `{colors.deep-indigo}`
  `#2e3856`, same geometry and typography as the primary pill.

**`button-text`** - ghost text link.
- Transparent background, Iris Bolt text in `{typography.body-semibold}`, pill
  hit area, underline on hover and focus.

### Cards & Containers

**`card`** - the default white content card.
- Background `{colors.paper-white}`, 1px `{colors.mist-border}` hairline,
  `{rounded.card}` 8px, padding 24px, soft shadow. Headline in
  `{typography.subheading}` or `{typography.title}`.

**`feature-card`** - the pastel-framed capability tile.
- Outer shell `{rounded.feature}` 24px in a pastel (sky `#d8f1ff`, pink
  `#ffe0f0`, violet `#dbdfff`, peach `#ffe8d6`) with 12px padding. Inner panel
  is `{colors.paper-white}`, `{rounded.card}` 8px, with a 24px indigo icon,
  semibold title and one line of 14px supporting copy.

**`tinted-band`** - alternating Lilac Wash section.
- Background `{colors.lilac-wash}` `#edefff`, padding 80px horizontal rail.
  Contains section heading, optional text link, and white cards.

**`phone-preview`** - interactive demo shell.
- White card, 8px radius, Mist Border hairline, soft shadow, with a small row
  of status dots, an inset message bubble in Lilac Wash and a tinted metric
  well.

**`option-card`** - selectable category card inside the demo.
- Pastel shell at 24px, 2px transparent border, turning to Iris Bolt border
  and soft shadow when selected (`aria-pressed="true"`).

### Typography Surfaces

**`hero-headline`** - centred display title.
- Ink Charcoal, `{typography.display}` 44px / 600 / 55px, with the emphasised
  phrase accented in indigo or marked with a Lilac Wash underline.

**`section-heading`** - recurring 32px section title.
- Ink Charcoal, `{typography.heading}` 32px / 600 / 41px. Optional 14px
  indigo kicker above with a short pill marker.

**`body-text`** - default paragraph.
- Ink Charcoal for primary copy, Deep Indigo for supporting lines,
  `{typography.body}` 16px / 400 / 24px.

### Navigation

**`nav-bar`** - sticky Paper White mast.
- Background `{colors.paper-white}`, soft shadow, 64px min height, centred
  wordmark tile (8px indigo square with white mark), pill nav links and an
  indigo pill action at the right.

**`nav-link`** - quiet pill link.
- Ink Charcoal in `{typography.label}`; hover fills Lilac Wash and flips text
  to Iris Bolt.

### Marketing Surfaces

**`section-link`** - inline "learn more" text link with arrow.
- Iris Bolt, semibold, 44px hit area, underline on hover, arrow nudges right.

**`footer`** - white closing band.
- Paper White background, Mist Border top hairline, wordmark, short note in
  Deep Indigo and a row of Slate Veil links.

## Do's and Don'ts

### Do
- Ground pages on `{colors.chalk-canvas}` `#f6f7fb` and set content in
  `{colors.paper-white}` `#ffffff`; use `{colors.lilac-wash}` `#edefff` for
  alternating bands and selection washes.
- Keep one saturated accent. Iris Bolt points; everything else is Charcoal,
  Deep Indigo, Slate Veil or Mist Border.
- Use `{rounded.pill}` 200px for every button, chip and toggle, and
  `{rounded.card}` 8px for content cards with `{rounded.feature}` 24px only on
  feature cards and sheets.
- Apply one diffuse shadow, `0 4px 16px rgba(40,46,62,0.1)`, to lifted white
  surfaces instead of borders plus heavy shadows.
- Keep display weight at 600 or below and letter-spacing normal.
- Keep body text at 16px or larger on mobile.

### Don't
- Don't use Iris Bolt `#4255ff` for small body text on white or for button
  labels if white-on-indigo must clear WCAG AAA; use the deeper indigo from the
  implementation notes.
- Don't use pure black `#000000` for text; Ink Charcoal `#282e3e` is the
  darkest body tone.
- Don't put dark gradients or saturated color blocks behind feature content;
  pastel 24px shells do that work.
- Don't use 24px radius on ordinary cards or 4px on buttons; the split between
  pill controls and square-ish cards is the signature.
- Don't use Fog Mist `#939bb4` for readable copy; it is placeholder and
  disabled only.
- Don't stack multiple shadows or exceed one soft 10% shadow layer on a card.

## Known Gaps

- **Dark theme**: the captured surface is light only; dark derivation lives in
  `design/quizlet-implementation.md`.
- **Status states**: error, warning, success and info combinations are not part
  of the captured light surface.
- **Focus rings**: the semantic indigo is the ring colour; exact pixel offsets
  are implementation-defined.
- **Motion**: no captured easing or duration tokens; QuoteDesk reuses its own
  short micro and standard UI curves.
- **Data visualisation**: the progress arc and bar mock are decorative; no
  full chart palette was extracted.
