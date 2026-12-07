# 001 — Animate progress fills with transforms

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: HIGH
- **Category**: Performance
- **Estimated scope**: 2 files, small

## Problem

`src/components/ui/Slider.tsx:50-58` drives the track fill by animating `width`, so every drag frame
triggers layout:

```tsx
// src/components/ui/Slider.tsx:50-58 — current
      <div className="relative flex h-11 items-center">
        <span
          aria-hidden
          className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-line/75"
        >
          <span
            className="block h-full rounded-full bg-accent-fill transition-[width] duration-micro ease-ui"
            style={{ width: `${pct}%` }}
          />
        </span>
```

`src/components/intake/IntakeCard.tsx:253-261` does the same with a Motion spring:

```tsx
// src/components/intake/IntakeCard.tsx:253-261 — current
                {steps.length > 1 && (
                  <div aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className="h-full rounded-full bg-accent-fill"
                      animate={{ width: `${progress}%` }}
                      transition={reduce ? { duration: 0 } : spring.snappy}
                    />
                  </div>
                )}
```

`width` is a layout property. It is recalculated and repainted on every update, and because it is
not a transform, `MotionConfig reducedMotion="user"` cannot disable it.

## Target

Slider: the fill stays full width and is slid left with a transform. The rounded right cap is
preserved because the parent clips with `overflow-hidden rounded-full`. There is deliberately no
transition, so the fill tracks the thumb 1:1.

```tsx
// src/components/ui/Slider.tsx:50-58 — target
      <div className="relative flex h-11 items-center">
        <span
          aria-hidden
          className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-line/75"
        >
          <span
            className="block h-full w-full rounded-full bg-accent-fill"
            style={{ transform: `translateX(-${100 - pct}%)` }}
          />
        </span>
```

IntakeCard: scale from the left edge inside the existing clipped track.

```tsx
// src/components/intake/IntakeCard.tsx:253-261 — target
                {steps.length > 1 && (
                  <div aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className="h-full w-full origin-left rounded-full bg-accent-fill"
                      animate={{ scaleX: progress / 100 }}
                      transition={reduce ? { duration: 0 } : spring.snappy}
                    />
                  </div>
                )}
```

## Repo conventions to follow

- Transform-only bar animation already exists at `src/components/cards/AnnualCostCard.tsx:100-115`:
  `style={{ transformOrigin: "left" }}` with `initial={{ scaleX: 0 }}` / `animate={{ scaleX: 1 }}`.
- Motion tokens live in `src/lib/motion.ts`; do not add new ones.
- Keep the `pct` derivation at `src/components/ui/Slider.tsx:32` unchanged; only how it is applied
  changes.

## Steps

1. In `src/components/ui/Slider.tsx`, replace the fill span (lines 55-58) with the target above:
   add `w-full`, drop `transition-[width] duration-micro ease-ui`, and replace `width` with
   `translateX`.
2. In `src/components/intake/IntakeCard.tsx`, replace the `motion.div` (lines 255-259) with the
   target above: add `w-full origin-left` and replace the `width` target with `scaleX`.
3. Confirm `spring` and `reduce` are still referenced in `IntakeCard.tsx` (they are), and that no
   unused import is left in `Slider.tsx` (it imports only `useId`).

## Boundaries

- Do NOT change slider min/max/step logic, `aria-valuetext`, or the native input.
- Do NOT change intake step logic, `progress`, or `steps.length`.
- Do NOT add dependencies or new motion tokens.
- If the code at these lines has drifted from the commit stamp, STOP and report instead of
  improvising.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: run `pnpm dev`, open a comparison with a what-if panel, and drag every slider:
  - The fill edge stays glued to the thumb, with no lag or rubber-banding.
  - In DevTools → Performance, record a drag: no Layout entries attributable to the fill.
  - In the intake steps, press Continue: the progress bar grows from the left, not the centre.
  - Toggle `prefers-reduced-motion` (Rendering panel): the intake bar jumps to each value, never
    animates, and is always the correct length.
- **Done when**: no `width` animation remains in either file and both bars read correctly at 0%,
  50% and 100%.
