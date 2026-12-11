# 025 — Deck glide: instant for keyboard, strong ease-in-out under 300ms for pointer

- **Status**: DONE (2026-12-11) — keyboard-instant shipped in aa40940 (boolean `instant` flag instead of an opts object, same behaviour, call sites verified: only the keyboard handler passes it); pointer glide moved to `ease.inOutStrong` at `duration.short` (200ms) in the commit closing this plan.
- **Commit**: 460d6ff
- **Severity**: HIGH
- **Category**: Purpose & frequency (§1) + Easing & duration (§2) + Interruptibility (§4)
- **Estimated scope**: 2 files, small

## Problem

The phone/wide deck glide (`src/components/cards/SectionGrid.tsx`) animates **keyboard-initiated** navigation. AUDIT §1: elements hit via keyboard get "No animation. Ever." The keyboard handler at `:824-838` calls the same animated path as the Prev/Next buttons:

```tsx
onKeyDown={(event) => {
  if (cardCount <= 1) return;
  if (event.key === "ArrowRight") {
    event.preventDefault();
    scrollDeck(1);
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    scrollDeck(-1);
  } else if (event.key === "Home") {
    event.preventDefault();
    scrollToIndex(0);
  } else if (event.key === "End") {
    event.preventDefault();
    scrollToIndex(cardCount - 1);
  }
}}
```

The glide itself (`:443,461`) samples the house `ease.out` curve `[0.16, 1, 0.3, 1]` and runs at `duration.medium` = 320ms. AUDIT §2: on-screen movement takes the strong ease-in-out `cubic-bezier(0.77, 0, 0.175, 1)`, and UI animations stay under 300ms. Pointer-initiated glides are the legitimate animated case; rapid re-clicks already retarget from the current `scrollLeft` (`:435-436`) — that part is correct and stays.

Note the existing comment at `:404-406` documents the glide as deliberate for "Prev/Next buttons and keyboard arrows" — this plan supersedes the keyboard half of that tradeoff per AUDIT §1; update the comment in step 4.

## Target

- `src/lib/motion.ts`: add to the `ease` object (keeping the existing keys untouched):
  ```ts
  /** Strong symmetric curve for on-screen movement that travels a distance (deck glide). AUDIT §2 value. */
  inOutStrong: [0.77, 0, 0.175, 1] as const,
  ```
- `src/app/globals.css` motion block (after `--ease-inout` at `:183`): `--ease-inout-strong: cubic-bezier(0.77, 0, 0.175, 1);`
- `scrollToIndex(rawIndex: number, opts?: { instant?: boolean })`: the existing jump branch becomes `if (reducedMotion || opts?.instant || typeof el.scrollLeft !== "number")`.
- Glide timing: `const totalMs = duration.short * 1000;` (200ms) and destructured curve from `ease.inOutStrong` instead of `ease.out`.
- Keyboard handler: `scrollDeck(1, true)` / `scrollDeck(-1, true)` / `scrollToIndex(0, { instant: true })` / `scrollToIndex(cardCount - 1, { instant: true })`; `scrollDeck(direction, instant = false)` forwards to `scrollToIndex(activeRef.current + direction, { instant })`. Prev/Next button call sites unchanged (animated).

## Repo conventions to follow

- Tokens: `src/lib/motion.ts` is the source of truth, mirrored in `globals.css` (`motion.ts:1-6` header). Duration tokens are seconds in TS, ms in CSS. Exemplar: `ease.out` at `motion.ts:48` mirrored by `--ease-ui` at `globals.css:180`.
- The instant-jump branch already exists for reduced motion (`SectionGrid.tsx:429-433`) — reuse it via the flag rather than duplicating scroll-set code.
- `cancelGlide()` semantics unchanged: pointer/touch/wheel still cancel a pointer glide.

## Steps

1. `src/lib/motion.ts`: add `inOutStrong: [0.77, 0, 0.175, 1] as const` to the `ease` object with the comment above.
2. `src/app/globals.css`: add `--ease-inout-strong: cubic-bezier(0.77, 0, 0.175, 1);` after `--ease-inout`.
3. `SectionGrid.tsx`: change `scrollToIndex` signature and jump condition; swap curve source `ease.out` → `ease.inOutStrong`; change `totalMs` to `duration.short * 1000`.
4. `SectionGrid.tsx`: thread `instant` through `scrollDeck`; update the four keyboard call sites; rewrite the `:404-406` comment to: pointer glides (200ms ease-in-out-strong, retargets from current position); keyboard jumps instantly.
5. Grep `scrollDeck(` and `scrollToIndex(` call sites; confirm only the keyboard handler passes instant, button handlers unchanged.

## Boundaries

- Do NOT touch the `popLayout`/`layout` card transitions (`:854`, separate runner-up finding) or `syncDeckMetrics`.
- Do NOT change the reduced-motion branch behaviour, snap suspension (`scrollSnapType`), or `cancelGlide` wiring.
- Do NOT change `duration.medium`'s value (shared token; other surfaces verified under it in plan 006).
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` — clean. E2E: the wide-viewport glide test in `tests/desk.e2e.ts` ("filtering on a wide viewport glides…") still passes — it drives filtering, not keyboard.
- **Feel check**: focus the deck, press ArrowRight/End — cards snap instantly, no 200ms travel. Click Next — one card travels in ~200ms with a symmetric ease (fast middle, soft landing both ends, not the old fast-start/decelerate). Spam Next: each press retargets from the current position, no restart-from-zero jump. Touch-drag mid-glide still cancels instantly.
- **Done when**: keyboard navigation is instant; pointer glide uses `ease.inOutStrong` at 200ms; grep shows no other callers changed behaviour.
