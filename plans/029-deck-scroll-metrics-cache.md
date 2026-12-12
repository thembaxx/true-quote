# 029 — Stop reading layout every scroll frame on the deck

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: HIGH
- **Category**: Performance (§5)
- **Estimated scope**: 3 files, medium

## Problem

The phone/wide deck does layout reads per scroll frame on the busiest surface in the app:

`src/components/cards/SectionGrid.tsx:397` — `syncDeckMetrics` (via `measureDeckStep` :355-362 plus the per-item loop) calls `getBoundingClientRect()` on every item, every scroll frame (`onScroll` rAF at :916) and every glide frame; each read after the previous frame's `scrollLeft` write forces a fresh layout.

`src/components/motion/primitives.tsx:319-348` — `MobileDeckCard`'s scroll-linked `useTransform` reads `scrollWidth`, `clientWidth` (and rects in the no-index fallback) for every card on every scroll tick.

The phone-deck CSS also keeps a permanent `will-change: transform, opacity` on every `[data-mobile-deck-card]` (`src/app/globals.css` phone-deck block), promoting all deck cards (including off-screen ones) for the page's lifetime.

Target per AUDIT §5: animate transform/opacity only, no per-frame layout reads; set values directly, cache measurements at change time.

## Target

Snap offsets and deck step are measured when the layout actually changes (resize, card set change) and cached; the scroll path reads only `el.scrollLeft`. Card depth transforms read cached container metrics (invalidated by `ResizeObserver`), never layout per tick. No permanent `will-change` on deck cards.

## Repo conventions to follow

- `measureGridShape` (:369-380) already exists precisely to keep style reads off the scroll path (its comment says so) — extend that pattern: populate the cache there.
- `ResizeObserver` measuring precedent: `DeckSlot.tsx` (measures slot/deck heights, updates state only on >1px change).
- `offsetLeft` differences between siblings sharing an offsetParent are transform-independent layout positions — the correct snap geometry basis (rects include the depth scale, which is visual only).

## Steps

1. **SectionGrid cache**: add `snapCacheRef = useRef<{ offsets: number[]; step: number } | null>(null)` and a `measureSnapOffsets()` that (re)measures: for each deck item, offset relative to the first item via `offsetLeft` differences (items share the scroller flow; guard `offsetParent` null by falling back to rect math once, here in the measure path only). Call it from `measureGridShape` (resize / visible-items effect) and after `selectProvider` resets scroll. Invalidate (null) when the item count changes.
2. **syncDeckMetrics**: read only `el.scrollLeft` plus the cache; if the cache is empty, measure once (existing rect math) and store it. Keep the nearest-index and active-commit logic byte-identical. Keep `measureDeckStep` for `scrollToIndex`'s target math, but source `step` from the cache when present.
3. **MobileDeckCard** (`primitives.tsx`): add a metrics ref `{ viewport: number; slot: number; scrollable: boolean }` maintained by a `ResizeObserver` on the container element (and initial measure), keyed on container identity + `step` prop. The `useTransform` callback reads only the ref (plus the explicit `viewportWidth`/`step`/`scrollX` props when given). The rect-based fallback (only when neither `index` nor `cardCenter` is passed) may keep its reads — it does not run for SectionGrid cards.
4. **globals.css**: remove `will-change: transform, opacity;` from the `[data-mobile-deck-card]` rule (keep `transform-origin: center 35%`). Motion promotes animating elements itself while transforms change.

## Boundaries

- Do NOT change pager maths semantics: nearest-index by snap offset must land on the same cards; verify against the existing e2e deck tests.
- Do NOT touch card entrance/layout/exit animation props (`layout`, `popLayout`) — that tradeoff is settled.
- Do NOT add dependencies.
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean; full Playwright suite green in CI mode (`CI=true pnpm exec playwright test`), especially the deck swipe/paging and filtering-glide tests.
- **Feel check**: on a phone viewport, fling the deck repeatedly — paging lands on the same snap points as before, depth scaling still tracks the finger, no visible hitch vs before; resize the window mid-scroll — paging stays correct after the resize settles.
- **Done when**: no `getBoundingClientRect`/`scrollWidth`/`clientWidth` reads remain in `syncDeckMetrics` or the `MobileDeckCard` depth callback on the scroll path (grep-verifiable), and deck paging behaviour is unchanged.
