# 020 - Premium minimal refinement

Status: DONE
Depends on: 016, 017, 018, 019 (refines their surface; rebuilds nothing)

Refine, don't rebuild: the motion system, card vocabulary and token
architecture stay. This plan makes seven targeted passes so the UI reads
premium and minimal while every AGENTS.md rule still holds (catch first,
16px body floor, 44px targets, no hover-only affordance, cards inside the
conversation flow). No figure, provider, hospital, network or rate changed;
no copy changed except comments.

## 1. Palette: purple leads

- The announcement bar paints deep purple (brand-700, white text 13.5:1)
  instead of sunshine. The compare-count badge is a white pill with
  brand-700 text instead of a sunshine pill.
- The below-hero split panel is brand-700 (left) and the violet wash
  (right, ink text) instead of hot pink and soft pink.
- Sunshine, hot pink, soft pink, orchid plum and tangerine tokens remain
  as raw spec values for illustration use only (the help graphic's
  plum-on-ink tile is the one live user). No UI surface paints them.
- The light lavender wash (#feebfc) is retinted to a violet wash
  (#f0eafd) on surface-2, muted and accent-soft, pulling the pink cast.
- `pnpm check:contrast` now guards 98 pairs including on-hero/brand-700,
  brand-700/on-hero and ink/accent-soft in both themes: all pass.

## 2. Hero entrance

- `EmptyState` headline uses the existing `WordReveal` (word-by-word,
  ease.out). Subcopy, composer, caption, example rows and the trust block
  fade up (opacity + transform only) on the one 40ms stagger capped at
  six steps (`staggerDelay`), settling in under a second.
- Reduced motion renders the settled state immediately (WordReveal's own
  gate plus `useReducedMotion` in EmptyState); only press feedback then
  animates, as before.
- Visual audit now measures headline descendants and reports settled at
  full opacity (1) at desktop and mobile.

## 3. Motion hygiene

- Springs: 7 to 3. `snappy` (press/feedback/checks) and `gentle`
  (cards, layout, sheets, steps, hover lifts, entrances) plus the
  reserved `bouncy` (receipt stamp/seal). `sheet`, `step`, `tactile` and
  `figure` usages remap to gentle/snappy; no call site keeps its own spring.
- Eases: 5 TS curves to 3 (`out`, `inOut`, `bounce`). The house, strong-out
  and reveal curves were strong ease-outs a few hundredths from `out`;
  their CSS token names survive as aliases onto `out` so existing class
  names keep working while one curve paints. `--ease-spring` (unused) is
  deleted.
- Durations: one ladder in both worlds, 120/200/320/480ms, mirrored
  exactly between `src/lib/motion.ts` and the `--duration-*` tokens.
  The 80ms (`duration-link-micro`) and 150ms (`duration-link-quick`,
  `duration-150`, TS `duration.quick`) steps are gone; their jobs ride
  `duration-micro` (120ms).
- Stagger: one rhythm. `DEAL_STAGGER_S` (60ms) and `CHROME_STAGGER_S`
  (30ms) constants are deleted; `dealDelay`/`chromeDelay` remain as names
  over `staggerDelay` (40ms, capped at 6). Raw list delays in ChartCard,
  AuditStepRow, LockQuoteSheet, Receipt bars, AnnualCostCard and
  CardWidgets now call `staggerDelay`. Scoped exception, documented in
  motion.ts: the Figure digit roll staggers changed digits at 35ms capped
  at 140ms, because a scrubbed readout must never lag the thumb; that is a
  per-digit roll, not a list arrival.
- Composer: the focus ring is a `.composer-focus-ring` pseudo-element
  (static ring, radius inherited) fading on opacity. No box-shadow or
  border-radius transition remains in IntentBar (form ring, stop button);
  the same fix removes a box-shadow transition in LiveOptionRow.
  CatchBlock's height bridge now reads duration/ease from the tokens
  instead of raw 280ms and a copied curve.

## 4. Type

- Callout and footnote both stay at the 16px sentence floor and differ by
  rhythm: callout is primary reading (1.6 leading, -0.01em tracking),
  footnote is dense meta (1.45 leading). Weight stays capped at 500 by
  class; `pnpm check:type` passes.
- Tabular numerals by default on both sentence roles (components layer),
  so money in attribute rows, sheet tables and inline figures aligns even
  where `.figure` is not carried. `.figure` keeps its own lining tabular.

## 5. Example rows

- The three white pills (purple disc + pencil) become one hairline list on
  the purple ground: hairline dividers top and bottom, bare on-hero
  icons (the row's ink on this ground), label in callout, detail in
  footnote at on-hero/80 (5.33:1 on the purple), no pencil (the caption
  already says the row fills the box for editing). One accent state only:
  a wash on hover (fine pointer) or press (active). Rows stay 48px tall
  buttons with the same accessible names; the fill-then-edit behaviour is
  unchanged and covered by e2e.

## 6. Offer cards at 390px

- The budget verdict pill moves from after the attribute rows to directly
  under the hero figure on both OfferCardShell and AnnualCostCard, so the
  phone glance order is catch, figure, verdict, charges, CTA.
- Attribute rows tighten to py-1 (footnote leading 1.45 helps). Nothing was
  added to the widget stack; the kinds resolution and the field dedupe
  (figures a widget shows are not repeated as rows) are unchanged.
- The 40-plus-field `OfferCardProps` union is retained deliberately: it is
  the copied tool-row vocabulary shared by every variant, and narrowing it
  would fork the shell per category. The simplification is in scan order
  and density, not in forking the shell.
- Verified live at 390px (medical aid example through intake, ages 10 and
  12): first card 625px tall, catch clamped to 3 lines (77px) leading the
  card, hero figure "R6 201 / month" next, structured co-payments visible,
  44px View details CTA closing the card. Screenshot:
  `test-results/refine-020/after/card-390-element.png`.

## 7. Dark theme: designed, not inverted

- Accent text becomes a violet step tuned for dark grounds (#a78bfa,
  5.2:1 or better as text on every dark surface, checked) instead of
  orchid plum; the plum token is illustration only. `app-kit.css` matches.
- The dark surface-2 wash is retinted violet (#221a3a) to sit on the dark
  ladder (page/shell/inset lightness steps) rather than inverted lavender.
- Caught in screenshots: the header menu glyph took `text-ink`, which is
  white on the white pill in dark. It now uses brand-700 in both themes.
  The 320px composer placeholder also wrapped mid-line; it is one line now.

## Verification

- `pnpm typecheck`: clean.
- `pnpm lint`: clean except three pre-existing unused-variable warnings in
  the vendored `src/app/app-kit-charts.js`. Two pre-existing
  set-state-in-effect errors (DeskMenu, CompareSavedSheet reset-on-close
  effects, untouched behaviour) now carry the repo's existing
  oxlint-disable precedent from IntentBar.
- `pnpm check`: 6 checks, 35,129 cases, 0 failing; 455 vitest tests pass.
  Contrast 98/98 pairs; type ramp holds.
- `pnpm test:e2e:fast`: 14/14 desk tests pass (empty state, example fill,
  phone width, catch expansion, mobile cards, appearance persistence).
- `pnpm visual:audit`: 30/30 pass at 1440 and 390, headline settled at
  opacity 1.
- Before/after screenshots (local, under `test-results/refine-020/`):
  before/home-{1440,390,320}.png, before/home-1440-panel.png;
  after/home-{1440,390,320}.png, after/home-1440-panel.png,
  after/home-390-dark.png, after/card-390-element.png. Zero horizontal
  overflow at every width. Known pre-existing 320px traits left alone:
  the announcement wraps to two lines (the dev-mode N badge overlaps it
  in captures only), and the third example row sits below the fold.
