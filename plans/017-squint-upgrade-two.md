# 017 — Squint upgrade, tier two

Status: DONE (2026-12-09). Verified: `pnpm check` green, typecheck and
lint clean, live browser pass over the empty state, a full car-cover flow
(intake, matched deck, annual toggle, spread bar, card morph open and
close, shortlist sheet, dated-summary receipt barcode) and a theme flip.
Chart points are covered by the unit suite and code review, not a live
chart screenshot. Item 4 needed no code: the streaming caret already
existed in `easyui/ai-response.tsx`.
Builds on `plans/016-squint-design-upgrade.md` and
`docs/research/squint-content-research.md`. Existing components only, no new
catalog surface, no new dependency. Phase 3 of 016 (shortlist duel) stays
out: it needs a freeze decision, and "implement all" in the 2026-12-09
request referred to the tier list in that conversation.

## Tier S

1. **Chart points are real controls.** `ChartCard` bars become buttons:
   tap, click or focus selects a point and states its exact value (both
   series when compared) in a status line. Dotted horizontal leaders sit
   behind the bars. The `title` hover tooltip goes away. The sr-only
   series list stays.
2. **Spread bar over each deck.** `SectionGrid` price summary gains a
   proportional range bar with one tick per priced option, cheapest tick
   in verify green, range fill animating by transform. `aria-hidden`
   because the text summary already carries the facts.
3. **Catch amounts set heavier.** New `CatchText` renders rand amounts in
   medium tabular weight inside catch prose (card, annual card, detail
   sheet, compare sheet, lock sheet callout, inline result). Same words,
   same `keepMoneyTogether` non-breaking behaviour, no new figures.
4. **Streaming caret: already shipped.** `easyui/ai-response.tsx` already
   renders a blinking caret in the last streamed block, solid under
   reduced motion. Verified in code, no change needed.
5. **Mono ledger labels.** Empty-state dataset and trust lines, plus the
   audit feed's state labels and collapsed pill count, use the system
   mono stack at caption size. Sentences stay in Geist Sans.

## Tier A

6. **Whole-card morph.** `ProductComparisonCard` gets a
   `layoutId="offer-card-<productId>"`, and the detail sheet content root
   takes the same id, extending the existing tile morph to the whole card.
   Sheet drag physics unchanged; verified live for open/close glitches,
   reverted if the drag fights the projection.
7. **Receipt ceremony.** The CSS gradient barcode becomes deterministic
   columns (from the reference characters) that scaleY in behind the
   existing seal stamp. Static when `stamped` is off.
8. **Compare shelf.** Per-group spread bar under the spread label;
   `layoutId` highlight behind the cheapest monthly cell in the matrix;
   drag-to-remove on saved rows for fine pointers only (touch keeps the
   X buttons and sheet scrolling), exiting through the existing undo
   banner flow.
9. **Empty collages.** New `EmptyCollage` (abstract tiles, asymmetric
   radii, no figures, no icon) replaces the icon tiles in the
   `SectionGrid` empty state and `UnavailableCard`.
10. **LiveTuner deal-in.** The live panel container deals in (opacity,
    translateY 12px, `spring.gentle`) when it mounts, inline on desktop
    and in the phone sheet on open. One container entrance per plan 015,
    not per-row springs.

## Tier B

11. **Theme crossfade.** Targeted CSS in the components layer: shell,
    page, surface, inset and canvas token surfaces transition
    background and border colour over the medium duration when the theme
    flips. Gated to `prefers-reduced-motion: no-preference`; elements
    with their own transition utilities keep theirs.
12. **Monthly or annual deck toggle.** `SectionGrid` gains a segmented
    monthly/annual control, shown only while every registered card in
    the section publishes a like-for-like annual figure (medical
    `annualZar`, insurance `annualPremiumZar`). Credit sections and
    annual-cost sections never show it. Cards swap hero figure and
    cadence through a deck cadence context; the price summary and spread
    bar follow the same cadence. Falls back to monthly per card while
    rows register.
13. **Transcript rendering cost.** Finished (non-latest) turns in
    `page.tsx` get `content-visibility:auto` with an intrinsic-size
    estimate, so long transcripts skip offscreen layout. Latest and
    streaming turns are untouched.

## Verification

- `pnpm check`, `pnpm typecheck`, `pnpm lint`
- Live browser pass: chart point focus, deck toggle, card morph open and
  close, compare sheet drag and highlight, receipt after save, theme
  switch, long-page scroll.
- `pnpm format:check` is expected to keep failing only on the
  pre-existing, untouched `opencode.json`.
