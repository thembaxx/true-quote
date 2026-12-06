# True Quote — redesign plan (2026)

Status: implemented on `main` (August 2026). This document is the design record and the
source of truth for follow-up work; the sections below describe the shipped interface.
Scope: visual system, layout, interaction and motion for the landing page (`/`) and the
quote desk (`/quote`). It is a redesign, not a product rewrite.

### Implementation notes

- The comparison, pricing, verifier, storage keys and API routes are unchanged. Visual
  evidence lives in `design/redesign-2026/`.
- The catch is set at 16px (`--text-callout`), not 15px. It is the product, so it gets the
  body size; secondary notes stay at 15px.
- The table keeps the phone layout as labelled stacked rows rather than a horizontally
  scrolling table with a pinned column. Every row shows plan, price, the catch and the
  blocked reason without sideways scrolling; the real `<table>` is retained for desktop
  and assistive technology.
- The three-column result grid starts at a 56rem container, because the 5xl reading column
  is the largest result surface. At 80rem the extra space would leave the table view too
  wide for comfortable line lengths.
- The callback choice is recorded only when the dated summary is saved. The switch is
  disabled after binding and the sheet reports the stored value returned by the server; the
  receipt note repeats the outcome before the fold.
- The lock sheet remounts on every open, so callback consent and a saved receipt never leak
  from one quote to the next.
- Share uses `navigator.share` where available and falls back to copying the quote text.
- The pinned verdict is shown whenever a finished, verified summary exists, not only after
  scrolling. It expands upward so the 56px bar never changes height. At 320px the bar uses a
  short label ("Cheapest premium", "Cheapest annual care"); the expanded panel keeps the
  full label.
- A one-column product section with three or more tiles still joins the three-column layout
  at 56rem, and its phone deck uses the same 86% cards. Pagination counts the rendered cards,
  not the repeated-list wrapper, so a five-plan answer shows five dots.
- The empty desk uses the full 5xl reading surface so the three starter cards are not
  squeezed by the composer's 3xl column. At 320px the starter action is an arrow; the label
  would force a second line at that width.

Supersedes the visual direction in `design/true-quote-agent-prompt.md`. That brief's
"Product truth — do not break" section still applies in full and is repeated below.

---

## 1. Design thesis

**A calm instrument that shows its work.**

Three moves, in order, on every screen:

1. **One question in.** A single composer, nothing else competing for the first tap.
2. **The work, shown.** While the engines price, the user sees which rate tables are being
   read and with what figures, not a spinner.
3. **The verdict, catch first.** A figure, the material terms beside it, and a receipt.

The interface is warm paper and ink with one saturated accent. It is typographic rather
than decorative: hierarchy comes from size, weight and spacing, not from boxes and
gradients. Motion exists to explain where things came from and where they went.

What "modern" means here, concretely: a docked composer that collapses when you read,
segmented controls instead of tabs, sheets instead of modals, a table view for people who
want to scan, a real dark theme, and springs that can be interrupted.

### Non-goals

- No new product surface (no accounts, no saved quotes list, no broker chat).
- No change to the catalog of six cards, the JSONL streaming, the tools, the verifier, the
  storage keys or the API routes.
- No native app shell, no PWA install flow in this round (see Phase 8, optional).

---

## 2. Product truths that must survive

Copied from the existing brief because every phase is checked against them.

- This is a **generative comparison UI**, not a chat wrapper. The model arranges six
  components; typed engines calculate every figure; `verifySpec` re-derives every number
  before a card may offer Lock Quote.
- Never invent a figure, provider claim, testimonial, customer count, network name or
  hospital name.
- Rates are **indicative**, not a live rate card or a bound policy. Final underwriting and
  NCA affordability checks apply. This is visible fine print on the page, not only in a
  modal.
- Contact is opt-in. Comparison is never gated behind a phone number.
- `finePrintCatch` stays a required catalog prop, visible on the card, compared character
  for character by the verifier.
- Preserve `/quote` behaviour, storage keys (`truequote.chat`, legacy `clearcompare.chat`,
  `truequote.pending`), API routes (`/api/generate-ui`, `/api/generate-ui/resume`,
  `/api/decision`) and the verification gate.
- The landing prompt stays a **native GET form** (`action="/quote"`, `method="get"`, input
  `name="q"`). No `router.push`.
- Keep the six-card catalog and the JSONL patch stream.

---

## 3. What is taken from each reference

| Reference | What to take | Where it lands | What not to take |
| --- | --- | --- | --- |
| **ChatGPT (iOS)** | One rounded composer bar; send button that changes with state; almost no chrome; the pulsing dots as the "working" signal | Docked composer (§6.3), `Dots` working state (§6.5), header reduced to 44px | Grey-bubble chat look for everything; a voice orb; the sidebar of chats |
| **Muse** | Centred hero, mascot, one obvious composer, pill controls, generous type | Empty state (§6.2), landing hero (§6.8) | Meta assets or branding |
| **The best iOS chat-driven, generative-component apps** (the pattern behind ChatGPT's rich answer surfaces, Gemini's component replies, Apple Intelligence-era results: a chat thread where the answer *is* the component, each component carries its own action, and the thread stays the spine) | Answers arrive as composed components, not walls of text; every component carries its own next action (Lock Quote); the thread reads top-down and stays the spine; status lives in the thread, not in overlays | Turn structure (§6.1), card anatomy and its built-in action (§6.4), working card inside the thread (§6.5), verification as a pill in the thread (§6.5) | Turning the whole page into chat bubbles; nesting the page inside an fake phone chrome; floating action overlays that hide the thread |
| **grug** (ADA 2026, Delight and Fun) | One idea, nothing extraneous, a hand-made touch that does not take itself seriously | Tru mascot used sparingly; receipt stamp as the one moment of delight | Cartoon styling in the data surfaces |
| **Guitar Wiz** (ADA 2026, Inclusivity) | Dynamic Type, Increased Contrast, Differentiate Without Color, real VoiceOver labels | Accessibility acceptance criteria (§9) | — |
| **Moonlitt** (ADA 2026, Interaction) | Complexity hidden under a quiet interface that "breathes"; spot-on interactions | What-if sheet, dots, spring sheet | 3D, skeuomorphic moon |
| **Tide Guide** (ADA 2026, Visuals and Graphics) | Dense numbers turned into something glanceable; palette that shifts with conditions | Figure-first cards, annual-cost bar, light and dark as two real moods | Aquatic gradients, glass everywhere |
| **Primary** (ADA 2026, Social Impact) | Typographic hierarchy carrying depth | Type-led landing page, no icon-card grids | — |
| **NBA** (ADA 2026, Innovation) | Live, real-time updates that do not make the user refresh | Streaming arrival of cards and figures | Live Activities (not applicable on web) |

---

## 4. Design system

### 4.1 Colour

Semantic tokens only. Components never reference a hex value.

**Light (default)** — unchanged from today, so the redesign does not lose the warm paper.

| Token | Value | Role |
| --- | --- | --- |
| `--color-canvas` | `#F8F7F3` | Page |
| `--color-canvas-deep` | `#EEECE6` | Inset wells, table header |
| `--color-surface` | `#FFFFFF` | Cards, sheets, composer |
| `--color-muted` | `#F0ECE3` | Disabled fill, quiet chips |
| `--color-line` | `#E5DED1` | Hairline |
| `--color-line-strong` | `#D6CDBD` | Control border, table rule |
| `--color-ink` | `#16150F` | Primary text |
| `--color-ink-muted` | `#5F5A4F` | Secondary text |
| `--color-ink-subtle` | `#726C5E` | Tertiary text, basis lines (AA on canvas) |
| `--color-accent` | `#1C5CFF` | The only action colour |
| `--color-accent-deep` | `#0C3ED6` | Pressed |
| `--color-accent-soft` | `#E9EFFF` | Selected wash, badges |
| `--color-on-accent` | `#FFFFFF` | Text on accent fill (5.2:1) |
| `--color-warn` | `#A3501F` | The catch |
| `--color-warn-soft` | `#FBEFE4` | Catch surface |
| `--color-verify` | `#0A6B4F` | Verified state |
| `--color-verify-soft` | `#E6F2EB` | Verified surface |
| `--color-sun` | `#F3C96E` | Receipt stamp, one highlight only |

**Dark** — "ink paper". Warm near-black, not an inversion. Surfaces step up in lightness
instead of casting shadows.

| Token | Value | Note |
| --- | --- | --- |
| `--color-canvas` | `#11110E` | |
| `--color-canvas-deep` | `#0B0B09` | |
| `--color-surface` | `#1A1915` | |
| `--color-surface-raised` | `#22211C` | Composer, pinned bar, sheets |
| `--color-muted` | `#24231E` | |
| `--color-line` | `#2C2A24` | |
| `--color-line-strong` | `#3A382F` | |
| `--color-ink` | `#F4F1E8` | |
| `--color-ink-muted` | `#B9B3A4` | |
| `--color-ink-subtle` | `#9A9485` | 6.2:1 on canvas |
| `--color-accent` | `#7BA2FF` | Accent **text and icons** in dark (7.6:1) |
| `--color-accent-fill` | `#1C5CFF` | Accent **fill** stays; white text on it is 5.2:1 |
| `--color-accent-deep` | `#A9C2FF` | |
| `--color-accent-soft` | `#17233F` | |
| `--color-warn` | `#F0A66B` | 9.3:1 on canvas |
| `--color-warn-soft` | `#2E1F14` | |
| `--color-verify` | `#4FD1A1` | 9.9:1 on canvas |
| `--color-verify-soft` | `#12261E` | |
| `--color-sun` | `#F3C96E` | |

Rule for dark: `--color-accent` means "accent as foreground"; `--color-accent-fill` means
"accent as background". Light mode maps both to `#1C5CFF`.

**Increased contrast** (`@media (prefers-contrast: more)`): `--color-line` and
`--color-line-strong` become ink at 40% and 60%; `--color-ink-muted` and
`--color-ink-subtle` become `--color-ink`; every soft surface gains a 1px border of its
semantic colour at 60%.

**Forced colours** (`@media (forced-colors: active)`): cards, sheets and the composer get
`border: 1px solid CanvasText`; the selected segmented option and the active dot use
`Highlight`; focus rings use `Highlight`; the catch and verified blocks keep their icons
and text labels so nothing depends on colour.

**Theme selection**: `auto` (default, follows `prefers-color-scheme`), `light`, `dark`.
Stored in `localStorage` under `truequote.theme`. Applied as `data-theme` on `<html>` by a
tiny inline script in `layout.tsx` before paint, so there is no flash. Tailwind v4 needs
`@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));` in `globals.css`.
`viewport.themeColor` becomes a media-pair (`#F8F7F3` light, `#11110E` dark).

No second brand colour. No purple, teal, mint or slate. Verified green and catch amber are
semantic states and always carry an icon and a text label, never colour alone.

### 4.2 Typography

Goeist Sans (display and text) and Goeist Mono (figures, eyebrows, reference codes). Goeist
Serif stays for exactly one thing: the single accent word in the landing headline.

Fluid ramp, `rem` throughout so browser zoom and user font scaling work. The `clamp()`
upper bounds are reached at 1280px.

| Token | Size (320 → 1280) | Line height | Tracking | Weight | Use |
| --- | --- | --- | --- | --- | --- |
| `--text-large-title` | 34 → 64px | 1.0 | -0.045em | 600 | Landing hero, empty-state question |
| `--text-title-1` | 26 → 40px | 1.08 | -0.035em | 600 | Landing section headings |
| `--text-title-2` | 21 → 28px | 1.15 | -0.028em | 600 | Turn heading, sheet title |
| `--text-title-3` | 19px | 1.25 | -0.02em | 600 | Card plan name |
| `--text-body` | 17px | 1.55 | -0.011em | 400 | Reading copy (minimum) |
| `--text-callout` | 16px | 1.45 | -0.006em | 400 | Composer input, catch text on phones |
| `--text-footnote` | 15px | 1.4 | 0 | 400/600 | Secondary rows, table cadence |
| `--text-caption` | 13px | 1.35 | 0 | 400/600 | Basis lines, table headers |
| `--text-micro` | 12px | 1.3 | 0.08em | 500 mono | Eyebrows, timestamps only |
| `--text-figure-hero` | 36 → 52px | 1.0 | -0.04em | 500 mono | Lock sheet, pinned verdict |
| `--text-figure` | 28 → 34px | 1.05 | -0.035em | 500 mono | Card price |
| `--text-figure-row` | 17px | 1.2 | -0.02em | 500 mono | Table cells, breakdown rows |

Rules:

- **The fine print is the product.** The catch renders at `--text-callout` (16px) in
  `--color-ink`, never in a muted tone, never below 15px. `--text-micro` is never used for
  a sentence the user is expected to read.
- **Every rand figure is mono with `font-variant-numeric: tabular-nums`.** Rand amounts
  keep their non-breaking spaces (`keepMoneyTogether` stays).
- Eyebrows are mono, uppercase, 12px, 0.08em, `--color-ink-subtle`, maximum one per card.
- Prose measure: 62ch. Headings: `text-wrap: balance`. Paragraphs: `text-wrap: pretty`.
- Inputs are 16px minimum so iOS Safari does not zoom on focus.
- No serif italic, no gradient text, no all-caps body, no letter-spaced body.

### 4.3 Space, shape, elevation

- **Space**: 4px base. Tokens 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 112.
  - Screen gutter: 20px (phone), 24px (≥640), 32px (≥1024).
  - Card padding: 20px (phone), 24px (≥768).
  - Landing section rhythm: 64px (phone), 96px (≥768), 128px (≥1024).
  - Results rhythm: 24px between cards in a grid, 32px between turn blocks.
- **Radius**: `--radius-control` 12px, `--radius-input` 16px, `--radius-card` 20px (24px
  at ≥768), `--radius-sheet` 28px (top corners only on phones), pill 999px for chips and
  buttons. Nested radius = outer radius minus padding.
- **Elevation**: three levels, all warm and faint.
  - Rest: 1px hairline + `0 1px 2px rgb(22 21 15 / 0.04)`.
  - Raised (composer, pinned bar): `0 12px 32px -16px rgb(22 21 15 / 0.12)`.
  - Overlay (sheet): `0 24px 64px -24px rgb(22 21 15 / 0.4)` plus scrim `rgb(22 21 15 / 0.45)`.
  - Dark mode: no shadows; raise by surface step (`surface` → `surface-raised`) plus a 1px
    top highlight `rgb(255 255 255 / 0.04)`.
- No glass. `backdrop-filter` is allowed only on the sheet scrim and the collapsed header,
  never on scrolling cards.

### 4.4 Iconography (Phosphor)

`@phosphor-icons/react` is already installed. One system, applied by rule rather than taste.

| Context | Weight | Size | Examples |
| --- | --- | --- | --- |
| Navigation, inline in prose, list rows | `regular` | 20px (24px in sheets) | `CaretLeft`, `CaretDown`, `SlidersHorizontal`, `UserCircle`, `Receipt` |
| Compact controls (≤16px), send, close | `bold` | 16px | `ArrowUp`, `X`, `Plus`, `Check` |
| Semantic status, selected state | `fill` | 16–20px | `SealCheck`, `Warning`, `ShieldCheck`, `CheckCircle` |
| Empty state and illustration scale | `duotone` | 28–40px, max 3 per screen | `MagnifyingGlass`, `FadersHorizontal` |

Rules:

- An icon's colour is the colour of the text beside it. A coloured icon next to grey text
  is a bug.
- Every icon is `aria-hidden` and paired with visible text or an `aria-label` on its
  control. Icon-only controls are 44×44px minimum with an `aria-label` that states the
  action ("Close", not "X").
- Optically centre: arrows and carets get a 1px nudge, never a different box size.
- No `Sparkle`, `MagicWand`, `Robot` or `Lightning` icons. "AI" is represented by Tru and
  the dots.
- Server components import from `@phosphor-icons/react/dist/ssr`; client components from
  `@phosphor-icons/react`.

### 4.5 Motion

Tokens live in a new `src/lib/motion.ts` and are imported, never inlined again.

| Token | Value | Use |
| --- | --- | --- |
| `spring.snappy` | stiffness 520, damping 38, mass 0.6 | Press, toggle, segmented indicator |
| `spring.gentle` | stiffness 300, damping 30, mass 0.8 | Sheet, layout change, pinned bar |
| `spring.bouncy` | stiffness 380, damping 22, mass 0.7 | Receipt stamp and verified seal only |
| `duration.micro` | 120ms | Colour, opacity, icon swap |
| `duration.short` | 200ms | Chip, row, tooltip |
| `duration.medium` | 320ms | Card arrival, sheet content |
| `duration.long` | 480ms | Route-level, hero staging |
| `ease.out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entrances |
| `ease.inOut` | `cubic-bezier(0.32, 0.72, 0, 1)` | Moves, exits |

Rules:

- Animate `transform`, `opacity` and `clip-path` only. No animating `height`, `top`,
  `filter: blur` on lists, or box-shadow on scroll.
- Press feedback: scale to 0.97 with `spring.snappy` (the current 0.90–0.92 squash reads as
  a toy). Release returns on the spring.
- One spring per element; a child never runs a second spring while its parent is moving.
- Stagger: 40ms per item, maximum six items, then all remaining arrive together.
- Figures tween only when a value actually changes (keep the existing `MetricCard`
  behaviour), 350ms, ease-out, tabular so nothing shifts.
- Ambient motion is rationed: Tru bobs only on the empty state and the landing hero, and
  stops once the user has typed or scrolled. Nothing loops in results.
- Sheets: enter from the bottom on phones (spring `gentle`), fade-and-scale from 0.96 on
  desktop; exit in 200ms along the same axis; drag-to-dismiss by offset > 120px or velocity
  > 500px/s, with the scrim fading with the drag.
- Route change `/` → `/quote` uses the View Transitions API where available
  (`document.startViewTransition`), with a plain navigation fallback.
- `prefers-reduced-motion: reduce`: no translate, no scale, no stagger, no ambient loops.
  State changes become opacity crossfades of 120ms. Springs become their settled value.
  `MotionConfig reducedMotion="user"` stays at the root.
- Target 60fps on a mid-range Android: no more than two concurrent springs on screen.

### 4.6 Primitives

Built on ui-sdk behaviours (read `node_modules/@ui-sdk/react/docs/llms.txt` and the page
for each component before coding) and styled with the tokens above.

| Primitive | File | Replaces | Notes |
| --- | --- | --- | --- |
| `Button` | `src/components/ui/Button.tsx` | `PressButton.tsx` | `primary`, `secondary`, `ghost`, `danger`; sizes `sm` (36 visual, 44 hit), `md` (48); pill radius; press spring; loading state with `CircleNotch`; `fullWidth` |
| `Sheet` | `src/components/ui/Sheet.tsx` | `BottomSheet.tsx` | ui-sdk `Dialog` for focus trap, `aria-modal`, Escape, restore-focus; drag handle on phones; snap heights `auto` and `tall`; scrim |
| `Segmented` | `src/components/ui/Segmented.tsx` | ad-hoc tabs in `app-preview.tsx` | ui-sdk `SegmentedControl` or `Tabs`; sliding indicator via `spring.snappy`; 2–3 options; 44px tall |
| `Slider` | `src/components/ui/Slider.tsx` | existing | Keep the native range input (keyboard, AT and touch behaviour are free); restyle track 6px, thumb 28px with 44px hit area; value shown above in mono; fill in accent |
| `Switch` | `src/components/ui/Switch.tsx` | existing | ui-sdk `Switch` behaviour or keep the existing button; 52×32 track, thumb spring, label and description |
| `Callout` | `src/components/ui/Callout.tsx` | `FinePrintCallout.tsx` | `tone="catch" | "verified" | "info"`; icon + label + text; catch tone is the default for `finePrintCatch` |
| `Figure` | `src/components/ui/Figure.tsx` | inline figure markup | Mono tabular money with optional tween and `pre`/`post` labels (`/ month`) |
| `Dots` | `src/components/ui/Dots.tsx` | `animate-ping` dots | Three dots; states `idle`, `working`, `done`; staggered scale and opacity, 1.4s loop; static in reduced motion |
| `Pill` | `src/components/ui/Pill.tsx` | badge spans | Rank badge, status chip, category chip; optional leading dot or icon |
| `Card` | `src/components/ui/Card.tsx` | repeated article classes | Surface, hairline, radius, padding, optional whole-card hit target; `as="article"` |

---

## 5. Information architecture

Two routes, one shell.

```
/                       Landing
/quote                  Quote desk (empty → working → result → follow-up)

Shell (both routes)
├── Header (44px, transparent, hairline on scroll)
│   ├── Brand (mark + wordmark, links to /)
│   └── Actions: Details · More
├── Main (landmark, skip link, tabIndex -1)
└── Docked composer (quote desk only)
```

**More** opens a sheet with large rows: New comparison, Your details, Appearance
(Auto / Light / Dark), Back to site. On desktop the same sheet is used, so there is one
implementation.

**Details** (profile) moves out of the page header into that sheet. It is the same
`Profile` state and the same three fields (province, self-employed, chronic spend); the
header chip reads "Details · None set" until something is set, then summarises.

---

## 6. Screens and components

### 6.1 Quote desk: shell

`src/app/quote/page.tsx` (547 lines today; split into the pieces below).

- Header: brand left; right side has a "Details" chip (icon + summary, hidden on < 380px
  behind More) and a `Dots`-free `More` icon button. The "2025 tables" status dot moves
  into the landing footer and the turn's verification pill, not the header.
- Scroll behaviour: `scrollIntoView` on the newest user turn stays; `scroll-mt` accounts for
  the 44px header. The page keeps `min-h-dvh`, `overflow-x: clip`.
- Content column: 100% minus gutters on phones, `max-w-3xl` (768px) for prose and
  single-card grids, `max-w-5xl` (1024px) for multi-column grids, `max-w-6xl` (1152px) when
  a grid is in table view on desktop.
- Turn structure: user question (right-aligned neutral pill, `--color-muted`, ink text,
  17px) → Tru's one-line answer (max 62ch) → result blocks → verification pill → (optional)
  what-if. No avatar beside each assistant turn; the avatar appears only in the empty state
  and the working card, which removes a repeated 32px column from the phone layout.

### 6.2 Empty state

`src/components/EmptyState.tsx`.

- Centred column, `min-h-[62dvh]` on phones so the composer sits in the thumb zone.
- Tru (bobbing, 64px) above the question. Question in `--text-large-title`: "What are we
  comparing?"
- One line beneath: "One sentence is enough. I'll bring the rate tables, the catch and the
  receipt."
- **The composer renders here, inline**, directly under the question (the Muse move). When
  the first turn is sent, the composer docks to the bottom for the rest of the session.
  One `IntentBar` component, one `dock` prop, two positions.
- Three scenario cards in a horizontal snap row (86% width, peek of the next), each built
  from the real engines as today: category eyebrow, title ("Family of three"), the real
  figure in mono, and a one-line catch. Tap fills the composer and sends. On ≥768px they
  become a three-column grid.
- Trust row under the cards: "No account. No phone number to compare. One callback, only if
  you ask." Icon per item, 15px, `--color-ink-muted`.

### 6.3 Composer

`src/components/IntentBar.tsx`.

- Shape: one rounded bar (`--radius-input` 16px, or pill when single-line), surface
  background, 1px `--color-line-strong`, raised elevation, 12px padding. Focus state is a
  2px accent ring plus a 4px accent wash at 10%, no layout change.
- Field: 17px text, placeholder "Medical aid, car, loan", grows to four lines then scrolls.
- Right cluster, in order of state:
  - empty and idle: a 44px accent **send** button, disabled look (`--color-muted`,
    `--color-ink-subtle` icon).
  - has text: send button filled accent with `ArrowUp` bold.
  - busy: the button becomes a **stop** control (`Stop` icon, ink fill) that aborts the
    run. Today it is a spinner; a stop button is both more honest and more useful. The
    `Dots` indicator moves into the working card and the status line.
- Left cluster: on the docked composer, a `SlidersHorizontal` button that opens the
  what-if sheet when the turn is tunable (phones only; desktop keeps the inline section).
- Above the field, a one-line status region (`aria-live="polite"`) that shows "Checking
  rate tables" / "Comparing live" / the Enter hint. It is a fixed 20px row so nothing
  shifts when it changes.
- Collapsed mode: when the user scrolls down through a long result, the docked composer
  shrinks to a 48px pill reading "Ask a follow-up" with the send icon; tapping expands it
  and focuses the field. Expanding and collapsing animate the bar's own transform and
  opacity (no height animation).
- The fine-print line under the composer ("Prepared from indicative 2025 rate tables…")
  moves into the collapsed pill's expanded state and the lock sheet, so it does not occupy
  permanent space under the thumb. It must remain visible somewhere on the page at all
  times: show it in the pinned verdict's expanded state and in the footer of the result
  column.

### 6.4 Results: grids, cards, table

`SectionGrid.tsx`, `ProductComparisonCard.tsx`, `AnnualCostCard.tsx`,
`ScenarioSimulatorCard.tsx`, `MetricCard.tsx`, `ActionButton.tsx`.

**SectionGrid**

- Header: title in `--text-title-2`, subtitle in `--text-callout` `--color-ink-muted`.
  When the grid holds two or more product cards, the header also carries a `Segmented`
  control: **Cards | Table**.
- Cards view on phones (< 640px in the container): horizontal scroll-snap, each card 86%
  wide, 16px gap, pagination dots below (derived from the scroller's scroll position, not a
  timer). This applies to repeated one-column lists as well as generated 2/3-column
  sections. Cards take `tabIndex={0}` on the scroller as today for keyboard users.
- Cards view at ≥ 640px: 2 columns; ≥ 896px: 3 columns when the section holds three or more
  cards. Container queries stay, so a narrow column on desktop behaves like a phone.
- Empty state: `MagnifyingGlass` duotone, one sentence, and a "Widen the budget" action
  that focuses the composer.
- Streaming skeleton: two card-shaped skeletons with the same vertical rhythm as a real
  card (so arrival does not shift anything), shimmer via `transform` only.

**Table view** (new, `src/components/cards/ComparisonTable.tsx`)

- Built from the same children: `SectionGrid` reads the props of its direct
  `ProductComparisonCard` / `AnnualCostCard` children and renders rows. No catalog change,
  no model change, no new figures.
- Columns: Plan (sticky left on desktop), `/ month` (or `/ year`), then `Catch`. On
  phones each row becomes a labelled stack (plan and price first, then "The catch") instead
  of a sideways-scrolling table. On desktop all columns fit.
- Numbers are right-aligned mono tabular. The rank-1 row has an accent left border and a
  "Best match" pill in the plan cell. Catch text wraps, 16px, never truncated. Alternate
  rows carry a quiet wash so the eye stays on one line.
- A row is a button: tapping opens the Lock sheet for that product, exactly as the card's
  button does. The blocked state from `useBlockedLock` disables the row and shows the
  reason inline.
- Keyboard: arrow keys move between rows; Enter opens; the table is a real `<table>` with
  `<th scope="col">` so screen readers announce column headers with each figure.
- Only offered when every child is a product or annual-cost card. Mixed grids stay in
  cards view.

**ProductComparisonCard anatomy** (top to bottom)

1. Provider (footnote, `--color-ink-muted`) with rank pill on the right ("Best match" in
   accent-soft; no pill on unranked cards).
2. Plan name, `--text-title-3`, two lines maximum. If the badge and name cannot share a
   narrow header, the badge wraps below rather than truncating the name.
3. Price: `--text-figure` mono, `/ month` in footnote muted on the same baseline.
4. Highlight line with a `Check` icon, 16px, `--color-ink-muted`.
5. **The catch**: `Callout tone="catch"`, 16px ink text, `Warning` fill icon, label "The
   catch". Always visible, never collapsed, never behind a tap.
6. Basis line: 13px `--color-ink-subtle`, one sentence ("Indicative monthly premium,
   before the scheme's rules and waiting periods.").
7. Lock quote button: 48px, full width, `primary` for rank 1 and `secondary` otherwise,
   `Lock` regular icon. The whole card is a pointer hit target; the button keeps the
   keyboard action, a unique accessible name and stops the event from opening twice.
8. Blocked state: the button is disabled and replaced by a catch-toned line with
   `WarningCircle` and the reason. Not colour alone.

**AnnualCostCard**: same skeleton, with the annual total as the hero figure and a
three-row breakdown (premiums, expected out-of-pocket, monthly premium) using dotted
leaders and mono figures. Add a slim proportional bar (premium vs out-of-pocket) above the
breakdown, in accent and warn tints, with a text alternative in the `dl`. This is the Tide
Guide move: the shape of the cost at a glance.

**MetricCard**: label (caption), value (mono figure), hint (footnote). `tone` maps to
verify / warn / ink and is always accompanied by the label text. Row variant stays for the
what-if panel.

**ScenarioSimulatorCard**: three figures in a row on phones (benchmark, scheme pays, your
share), your share in warn; caveat as a `Callout tone="catch"`.

**ActionButton**: a `Button` that opens Lock; 48px; `ArrowUpRight` regular.

### 6.5 Working state

`UnderwritingAuditFeed.tsx`, `audit/AuditStepRow.tsx`, new `Dots.tsx`.

- While `status === "submitted"` or streaming without a spec: one card.
  - Header: `Dots` (working) on the left, title in `--text-title-3`, elapsed time in mono
    on the right.
  - Body: the real tool calls as they arrive (unchanged logic: `readAuditCalls`), each
    step a row with an icon that reflects state (`CircleNotch` spinning for active,
    `Check` for done, `WarningCircle` for failed) and the actual rand figures in mono.
  - Footer: the honest line ("Indicative 2025 rates. No broker is contacted.").
- When the turn finishes, the card **collapses to a single line**: "Checked 3 rate tables
  in 2.4s" with a `ShieldCheck` and a chevron; tapping re-expands the steps. This keeps the
  result close to the question on a phone.
- Failed: the card stays expanded, catch-toned, and says nothing from it is shown as a
  quote.
- The top hairline sweep is removed (it reads as a loading bar that never finishes); the
  dots carry "working".
- `aria-live="polite"` announcements stay, throttled to state changes only.

**Verification pill** (`VerificationStrip.tsx`): becomes a compact pill at the end of the
turn: `SealCheck` + "Checked · 14 figures · 2 tables". Tapping opens a sheet listing the
findings (the same `report` object), with each finding as a row. The unverified state is a
catch-toned pill with `WarningCircle` + "Unverified · 2 figures do not match", expanded by
default because it blocks a decision.

### 6.6 Pinned verdict and what-if

`ComparisonSummaryBar.tsx` → `PinnedVerdict.tsx`; `live/*`.

- Shown above the docked composer whenever a finished, verified summary exists. Collapsed
  to one 56px row: label (caption), figure (`--text-figure` mono), cadence, a "What if"
  button (when `liveAvailable`) and a chevron. Expanded upward: note line (saving or
  over-budget, with its baseline), count, source, basis, and the final-terms line.
- The bar height never changes. The panel is positioned above it and scrolls internally,
  so the composer does not jump. Escape closes it.
- The `sr-only` announcement of the full summary is a persistent `aria-live` region, so
  the annual view is announced when a what-if changes it.
- **What-if on phones**: the `SlidersHorizontal` button in the composer or the "What if"
  button in the pinned verdict opens the tuner in a `Sheet` (`tall` snap). Inside: the
  sliders, the live summary line, the premium-vs-out-of-pocket balance, the option rows
  (selectable), and Lock quote for the selected option. All recomputation stays on the
  device with the same engines, and the server re-derives on lock.
- **What-if on ≥ 768px**: stays inline below the turn, restyled with the same components,
  with sliders in a two-column layout and the option list beside them.
- `RiskBalance`: a two-sided bar (premium vs out-of-pocket) with both figures in mono and
  the assumption sentence in footnote. Text alternative: both amounts are in the DOM as
  text.

### 6.7 Lock quote sheet

`LockQuoteModal.tsx` → `LockQuoteSheet.tsx`.

One sheet, one primary action at a time, in three bands:

1. **The quote.** Category eyebrow, plan name (`--text-title-2`), provider, figure in
   `--text-figure-hero` with "/ month · indicative", and **the catch** as a `Callout`
   directly under the figure. If the quote came from the what-if panel, show the inputs
   used (age, children, budget) as a small mono definition list, plus the risk figure.
2. **Save the record.** Primary button "Save dated summary" (server `confirm`). While
   pending: `CircleNotch` + "Saving record". On success the band turns into the receipt:
   `SealCheck` with the `spring.bouncy` stamp, "Quote record saved", reference in mono with
   a Copy button, date, and two secondary actions: "Download schedule" and
   "Share" (`navigator.share` when available, clipboard copy as the fallback). The barcode and stamp motif from the landing
   proof is reused here, so the receipt is the same object in both places.
3. **Callback (optional, off by default).** A row with a `Switch`: "I want one
   callback", defaulting to off. The consent sentence stays visible before the switch so the
   consequence is readable before the choice; the request is recorded only when the dated
   summary is saved, in the same decision transaction. After binding the switch becomes a
   static receipt of the stored choice (requested or not requested), and the receipt note
   repeats it. No phone number is needed to compare or to lock.
4. Footer: "Underwriting and final acceptance still sit with the provider." 13px.

Errors (lock refused, network) render as a catch `Callout` with `role="alert"` inside the
band they belong to, not as a separate banner.

### 6.8 Landing page

`src/app/page.tsx` and `src/components/landing/*`. Target: half the current length, same
content claims.

1. **Header** (shared shell): brand, "Open app" `Button` (`ArrowUpRight`).
2. **Hero** — `large-title`: "Quotes that come with receipts." (the one serif word), lede,
   the native GET composer with a send button, three try-chips, and the three trust facts
   as a single wrapped row. Tru beside the headline on desktop, above it on phones. No
   second hero illustration: the rate board becomes section 3.
3. **A real comparison** — the interactive preview, rebuilt as one phone-width frame
   showing an actual question, two cards, the catch and the verification pill, using the
   same card components as the app (not a mock). A `Segmented` control switches between
   medical aid, car cover and personal loan. This replaces the marquee and the separate
   category grid.
4. **The receipt** — the dated summary with the stamp, barcode and the source line, plus
   the three "how it is checked" steps as a numbered list (not icon cards).
5. **Questions** — FAQ as a `Collapsible` list, 5 items.
6. **Footer** — brand, "Indicative 2025 rate tables", the no-broker line, links, appearance
   toggle.

Removed: `provider-marquee.tsx` (infinite ticker), the standalone `categories.tsx` grid,
`principles.tsx` as a card grid (its content folds into the numbered list and the footer),
`final-cta.tsx` (the footer carries the last composer).

### 6.9 Error and edge states

- `ErrorState`: catch `Callout`, plain-language message, "Try again" primary and "Start
  over" secondary. The composer stays usable.
- Network loss while streaming: the working card shows "Connection lost" with a Retry
  button; partial cards are not shown as quotes.
- Empty grid: see §6.4.
- Long plan names (up to 80 chars), 10-digit rand figures, 300-char catches, 3 columns at
  320px: test with worst-case data (the `break-ui` skill) before sign-off. No truncation of
  a catch; a plan name may clamp to two lines with the full name in the Lock sheet.
- 320×568 is a supported viewport. Nothing may horizontally scroll except the card deck
  and the table, both with a visible affordance.

---

## 7. Implementation phases

Each phase is independently shippable and leaves the app working. Run
`npm run typecheck && npm run lint && npm run check` at the end of every phase.

Before writing code in any phase: read the relevant page in
`node_modules/next/dist/docs/` (this is Next.js 16.5; conventions may differ from what you
remember) and, for ui-sdk components, `node_modules/@ui-sdk/react/docs/llms.txt` plus the
component page.

### Phase 0 — Foundations (no layout change)

Files: `src/app/globals.css`, `src/app/layout.tsx`, new `src/lib/motion.ts`, new
`src/lib/theme.ts`, new `scripts/contrast-check.mjs`.

1. Restructure `globals.css`: semantic tokens for light, `[data-theme="dark"]` overrides,
   `prefers-contrast: more` overrides, `forced-colors` block, `@custom-variant dark`,
   fluid type ramp, spacing and radius tokens, elevation tokens, motion tokens.
2. Theme script in `layout.tsx` (`<script>` before body, reads `truequote.theme`, sets
   `data-theme`), `viewport.themeColor` as a media pair, `viewportFit: "cover"`.
3. `src/lib/motion.ts` exports the springs, durations and easings; `src/lib/theme.ts`
   exports `useTheme()` (auto / light / dark) with storage and system-change listener.
4. Replace the hand-rolled CSS keyframes (`tru-bob`, `stage-in`, `drift-*`, `result-rise`,
   `audit-sweep`, `stamp-in`) with token-driven motion or `motion/react` variants.
5. `scripts/contrast-check.mjs`: parse the token pairs from `globals.css` and assert ≥ 4.5:1
   for text pairs and ≥ 3:1 for UI borders and large text, in both themes and in increased
   contrast. Add `check:contrast` to `package.json` and to `scripts/check-all.mjs`.

Done when: both themes render on `/` and `/quote` with no component change; the contrast
script passes; no regression in the existing screenshots' layout.

### Phase 1 — Primitives

Files: `src/components/ui/*` (new `Button`, `Sheet`, `Segmented`, `Callout`, `Figure`,
`Dots`, `Pill`, `Card`; restyled `Slider`, `Switch`, `Skeleton`), delete `PressButton.tsx`,
`BottomSheet.tsx`, `FinePrintCallout.tsx` after their call sites move.

1. `Button` with the four variants, two sizes, loading state, press spring at 0.97.
2. `Sheet` on ui-sdk `Dialog`: focus trap, Escape, restore focus, drag-to-dismiss on
   phones, scrim, safe-area padding, `snap="auto" | "tall"`.
3. `Segmented` with a sliding indicator.
4. `Callout`, `Figure`, `Dots`, `Pill`, `Card`.
5. Icon audit: one pass over every import to apply the weight and size rules in §4.4; no
   functional change.

Done when: every existing screen renders through the new primitives with identical
behaviour; `LockQuoteSheet` opens, traps focus, drags and restores focus.

### Phase 2 — Quote desk shell and empty state

Files: `src/app/quote/page.tsx` (split: `QuoteShell.tsx`, `TurnList.tsx`,
`SessionHeader.tsx`, `MoreSheet.tsx`, `DetailsSheet.tsx`), `IntentBar.tsx`,
`EmptyState.tsx`, `ProfilePanel.tsx` → `DetailsSheet.tsx`.

1. Header to 44px with Details chip and More button; More sheet with New comparison,
   Details, Appearance, Back to site.
2. Move profile into `DetailsSheet`; keep `Profile` state and `composeIntent` untouched.
3. Turn list: neutral user pill, no per-turn avatar, tightened rhythm.
4. Empty state per §6.2 with inline composer; dock the composer on first send.
5. Composer per §6.3: stop button while busy (wire `stop()` from `useChat`), fixed-height
   status row, collapsed pill on scroll.

Done when: a full comparison can be run from the empty state to a follow-up on a 320px and
a 1440px viewport; keyboard focus order is header → main → composer; the auto-send from
`?q=` still fires exactly once; reload resumes the run.

### Phase 3 — Results

Files: `cards/SectionGrid.tsx`, new `cards/ComparisonTable.tsx`, all card components,
`VerificationStrip.tsx` → `VerificationPill.tsx`, `cards/ResultSkeleton.tsx`.

1. Card anatomy per §6.4 with `Callout` for the catch and `Figure` for prices.
2. `Segmented` Cards | Table in grid headers with two or more product cards; table view.
3. Pagination dots for the phone deck; keyboard access unchanged.
4. Verification pill with findings sheet; unverified state expanded.
5. Annual cost bar on `AnnualCostCard`.

Done when: `verifySpec` still blocks the same cards; the table shows exactly the figures
the cards show; a 300-character catch does not overflow at 320px.

### Phase 4 — Working state

Files: `UnderwritingAuditFeed.tsx`, `audit/AuditStepRow.tsx`, `ui/Dots.tsx`.

1. `Dots` in the header of the working card; remove the sweep.
2. Collapsed one-line summary when finished, expandable.
3. Throttled live-region announcements.

Done when: a slow run shows real steps with real figures; a finished run occupies one line;
reduced motion shows a static "Working" label.

### Phase 5 — Pinned verdict and what-if

Files: `ComparisonSummaryBar.tsx` → `PinnedVerdict.tsx`, `live/LiveTuner.tsx`,
`live/WhatIfControls.tsx`, `live/*LivePanel.tsx`, `live/RiskBalance.tsx`,
`live/LiveOptionRow.tsx`, `live/LockQuoteButton.tsx`.

1. Pinned verdict, collapsed and expanded states, fixed heights.
2. What-if as a sheet on phones, inline on ≥ 768px, from the same panel components.
3. Restyle sliders, option rows and risk balance with the new primitives.

Done when: moving a slider still recomputes on the device and the server still re-derives
on lock; the sheet keeps scroll position and focus when reopened; the annual summary only
appears for a verified turn.

### Phase 6 — Lock quote sheet

Files: `LockQuoteModal.tsx` → `LockQuoteSheet.tsx`, `src/lib/quote-pdf.ts` (no logic
change), `src/components/receipt/*` (new, shared with landing).

1. Three bands per §6.7; switch-based callback consent, off by default.
2. Receipt component (seal stamp, reference, barcode, date) shared with the landing proof.
3. Share action where `navigator.share` exists.
4. Errors as in-band `Callout`s.

Done when: propose → confirm → reference works against `/api/decision`; the PDF schedule
still downloads on Safari; consent is recorded only when the switch is on.

### Phase 7 — Landing

Files: `src/app/page.tsx`, `src/components/landing/*` (delete `provider-marquee.tsx`,
`categories.tsx`, `principles.tsx`, `final-cta.tsx`; rewrite `hero.tsx`,
`app-preview.tsx`, `receipt-proof.tsx`, `faq.tsx`, `site-footer.tsx`, `site-header.tsx`).

1. Shared header shell.
2. Hero with the native GET composer.
3. Real-comparison preview using the app's card components and a `Segmented` switch.
4. Receipt section using the shared receipt component.
5. FAQ as a collapsible list; footer with appearance toggle and the rate-table year.

Done when: the landing prompt still submits as a native GET to `/quote?q=`; the page is at
most six sections; no infinite animation remains.

### Phase 8 — Polish and proof (optional items marked)

1. Worst-case data pass with `break-ui` at 320, 390, 768, 1440.
2. Layout-shift pass with `fix-layout-shift` (skeletons match card rhythm; pinned bar and
   composer have fixed heights per state).
3. Dark theme and increased-contrast screenshots of every state.
4. Screen-reader pass: VoiceOver on iOS and TalkBack on Android for one full run
   (question → working → cards → table → lock → receipt).
5. Performance: check the composer collapse and the deck on a throttled mid-range Android
   profile; confirm no animation runs on the main thread during scroll.
6. Optional: `manifest.webmanifest`, `apple-mobile-web-app-capable`, app icons, so the
   quote desk can be added to the home screen with the correct theme colour.

---

## 8. Anti-slop rules

A change that breaks one of these is the wrong change.

- No gradient text, no glass cards, no blurred colour blobs behind content, no neon.
- No emoji anywhere in the interface; Phosphor icons only.
- No `Sparkle` or robot iconography to signal "AI".
- No three identical icon-in-a-circle cards as a section.
- No fake social proof: no customer counts, star ratings, testimonials, "trusted by".
- No infinite tickers or marquees.
- No bounce on everything; `spring.bouncy` is reserved for the receipt stamp.
- No hover-only affordance; every hover state has a focus and a pressed equivalent.
- No centred-everything: results are left-aligned and scannable.
- No decoration that pushes the catch below the fold.
- No motion without a state change behind it.
- No new colour. If something needs emphasis, it gets space, weight or the existing
  accent.

---

## 9. Accessibility acceptance criteria

Checked at the end of Phases 2, 5 and 8.

- Body text ≥ 17px; fine print ≥ 13px and ≥ 4.5:1; UI borders ≥ 3:1 (contrast script).
- Every interactive target ≥ 44×44px; primary actions 48px tall.
- Focus is always visible (2px accent ring, 3px offset), never removed, never drawn inside
  a rounded control that clips it.
- Keyboard: full run from question to receipt without a pointer; sheets trap and restore
  focus; the card deck and the table are operable with arrow keys.
- Screen reader: each card announces plan name, price with cadence, the catch, then the
  action; table cells announce their column header; streaming status is announced once per
  state change; the annual summary is announced when it appears.
- No information by colour alone: catch, verified and blocked states carry an icon and a
  label.
- Reduced motion: no translation, scaling, stagger or looping; all content reachable.
- 200% browser zoom and 320px width: no clipped text, no horizontal scroll outside the
  deck and the table.
- `lang="en-ZA"`, landmarks (`header`, `main`, `footer`), one `h1` per route, heading
  order without gaps, skip link on both routes.
- Touch: `touch-action` correct on the sheet handle and deck; no 300ms delay; no text
  selection on long-press of controls; inputs do not trigger zoom.

---

## 10. Performance budget

- Fonts: unchanged (`next/font` local, variable, one Sans + one Mono file plus the Serif
  regular used once). No new font files.
- Icons: per-icon imports only; SSR variants in server components.
- Animations: `transform`/`opacity` only; no `backdrop-filter` on scrolling surfaces; no
  `filter` on cards.
- Streaming: no change to patch handling. The table view renders from already-present
  props; no extra data fetch.
- Targets: LCP < 1.8s on a throttled 4G profile for `/`; no long task > 50ms during a
  streaming turn; 60fps scroll through a three-card result on a mid-range Android.
- Bundle: no new runtime dependency. ui-sdk components are already installed; `motion` is
  already installed.

---

## 11. Verification

Per phase:

```
npm run typecheck
npm run lint
npm run check          # engines, grounding, decisions, PDF, properties
npm run check:contrast # new in Phase 0
```

Visual: screenshots of `/` and `/quote` at 320, 390, 768 and 1440 in light and dark, plus
reduced motion and increased contrast, saved to `design/redesign-2026/`. States to capture:
landing top, empty state, working, results (cards and table), what-if sheet, lock sheet
unbound, lock sheet bound, error, FAQ open.

Reference for "did it get better": compare against the current renders in
`design/redesign/` (`app-comparison-390-top-final.png`, `landing-390-top-final.png`).

---

## 12. Decisions (confirmed 2026, before Phase 0)

1. **Reference set**: the habit-tracker reference is dropped. The third reference is
   now the general pattern of high-quality iOS chat-driven apps with generative components
   (see §3). Confirmed.
2. **Rate-table year**: the interface says "2025 rate tables" in many places and the data
   files are 2025. Leave as is until the data is refreshed; the plan does not change it.
3. **Dark theme**: in scope, per §4.1. Confirmed (this supersedes the light-only brief in
   `design/true-quote-agent-prompt.md`).
4. **Stop button** in the composer while a run is in flight: approved. Wire `stop()` from
   `useChat`; a half-streamed turn stays visible, marked "Stopped", is not verified, and
   offers no Lock.
5. **Table view**: approved as a presentation toggle derived from card props.
6. **Profile in a sheet**: approved; the profile panel leaves the page header.
7. **Landing length**: approved; six sections, provider marquee and standalone category
   grid removed.
8. **Brand**: keep the current Tru mascot and wordmark. A redraw is out of scope.
