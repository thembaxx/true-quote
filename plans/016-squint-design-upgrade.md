# 016 — Squint design upgrade

Status: DONE (phase 1 and 2 items shipped 2026-12-09; phase 3 remains a
freeze decision, not scheduled). Verified: `pnpm check` green (26,631+
cases, 310 tests), typecheck and lint clean, live flow checked in a real
browser (empty state, intake, matched deck, detail sheet, shortlist sheet,
save toast on sheet close).
Source research: `docs/research/squint-content-research.md` (squint.to primary
source, shipped CSS values, rendered Duet flow, 2026-12-09).
Scope rule: existing components only. No new catalog component, no new tool,
no new dependency (`motion` is already on the allowlist in
`scripts/agent-text-check.mjs`), so the frozen surface in
`docs/PRODUCT_GOAL.md` is untouched. Every item keeps the catch-first card
order, 16px reading floor, 44px targets, and reduced-motion behaviour.

## What Squint teaches (values)

- One ease: `cubic-bezier(.2,.7,.2,1)`. Duration ladder by travel: colour
  160ms, popovers 220-260ms, toast/modal 280-320ms, screens 420ms, deals
  620ms, card-in 700ms, blur reveal 900ms.
- Card entrance: opacity 0, translateY(12px), delay `index * 60ms`.
- Duet deal: opacity 0, blur(6px), translateY(18px), scale(.94), 620ms,
  delay `220ms + k * 45ms`. Exit: blur(8px), translateY(-10px), 420ms.
- Blur is a material for emphasis changes, never on resting figures.
- Resting cards: 1px outline at 10% alpha, no shadow. Shadow only on
  floating layers. Hover reveals duplicated under `:focus-visible`.
- Skeletons predict final aspect ratios; one shared 1.6s shimmer sweep.
- Discrete counters roll vertically (translateY 8px, 320ms, direction
  aware). Money figures in True Quote keep the `Figure` digit roll and the
  `CountUp` accessibility contract instead.

## Phase 1 items (this change)

1. **Finished-deck deal stagger.** `ProductComparisonCard` gains a
   rank-based delay (60ms per rank, capped at rank 6) only when the turn is
   not streaming. During streaming each card already arrives as its result
   lands, per plans/015 deliberate decision, so no delay is added there.
   Reconciliation with 015: batch mounts (finished turn, restored
   transcript) deal in; stream arrivals stay cause-to-effect.
2. **Empty-state two-register headline.** Second line "Ask once. Compare
   medical aid, cover and loans." gets the unblur treatment (blur 12px to
   0, 900ms house ease, 140ms delay) as its own block, not nested inside
   the `WordReveal` headline (015: words carry the headline rise). The
   three suggestion chips deal in (blur 6px, translateY 18px, scale .94)
   replacing the plain rise. Reduced motion: opacity only.
3. **Save toast with Undo.** Solid shell pill above the docked composer:
   provider tile thumb, "Kept. Find it under Compare.", Undo button,
   auto-dismiss, `role="status"`. Chrome in `page.tsx`, not a catalog
   component. No glass blur (low-end GPU, figure legibility).
4. **Rolling discrete counters.** Saved-count badge in `DeskHeader` and
   the phone pagination count in `SectionGrid` roll vertically on change
   (direction aware, 320ms), replacing scale pops and text swaps. Final
   value always in the accessibility tree.
5. **CSS shimmer skeletons.** Replace the looping per-block `motion.span`
   in `Skeleton.tsx` with one shared CSS keyframe sweep (1.6s), off under
   reduced motion. Skeleton cards in `SectionGrid` arrive with the same
   60ms card-in as real cards.
6. **Hover/focus parity.** Mirror hover-only flourishes under
   `focus-visible` (pinned verdict arrow and label colour), gate the new
   card hover lift behind `(hover:hover) and (pointer:fine)` with the
   tactile spring, reduced motion gets opacity only.

## Phase 2 items (this change)

7. **Receipt as paper slab.** Grain overlay (inline SVG turbulence data
   URI, no asset download) on `Receipt`, pointer sheen only under
   `(hover:hover) and (pointer:fine)`, reduced motion and
   reduced transparency unaffected. Seal keeps `spring.bouncy`.
8. **Check draw-on.** The verified check in `AssistantReply` draws its
   stroke (pathLength 0 to 1) instead of only scaling, then settles with
   the existing bouncy spring. Reduced motion: static check.
9. **Sheet scrim tokenised.** Fixed black scrim becomes a `color-mix`
   over the ink token so dark mode does not wash grey over near-black.
   Scrim still follows drag opacity (`Sheet.tsx` dragY transform).
10. **Detail sheet stagger.** Hero header children (tile, provider, name,
    category line) fade in 30ms apart under the existing `spring.gentle`,
    one entrance for the sheet content as a whole (015 rule: container
    carries motion, children do not spring separately; these are opacity
    steps inside the one container entrance).
11. **Chart endpoint values count.** First/last labels in `ChartCard` use
    `CountUp` for the rand amount (final string in tree via CountUp's
    sr-only span). Bars unchanged.
12. **Composer dock choreography.** The docked composer mounts with a
    longer travel (translateY 16px, scale .98, `spring.gentle`) instead of
    the 180ms fade, reading as the inline composer travelling to the dock
    when the first turn starts. Focus semantics unchanged.

## Phase 3 (not this change, needs freeze decision)

13. **Shortlist duel** over already-verified saved quotes, ending in a
    verdict card. Requires a frozen-surface edit plus decision-log entry
    in `docs/PRODUCT_GOAL.md`, user comprehension evidence first, and the
    existing sheet drag physics. Drag sorting must never rank by taste.

## Explicitly not copied

Black gallery palette, glass blur surfaces, masonry image cards,
hover-only save, 12px base type, taste-based ranking, dead "soon"
affordances, percentage progress bars.

## Verification

- `pnpm check` (freeze, contrast, type, agents, coverage + Vitest)
- `pnpm typecheck`, `pnpm lint`
- Manual feel checks: finished deck deals in order; streaming deck does
  not lag behind arrivals; save toast undoes; reduced motion shows static
  final states; phone deck has no hover lift and no layout shift from
  counter rolls.
