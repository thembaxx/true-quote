# 009 — Grow the toggle thumb with scale, not width

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: LOW
- **Category**: Performance
- **Estimated scope**: 1 file, small

## Problem

The switch thumb widens by 4px while pressed, animating `width`:

```tsx
// src/components/ui/Toggle.tsx:72-81 — current
        <Switch.Thumb asChild>
          <motion.span
            layout
            transition={spring.snappy}
            className={cn(
              "block size-6 rounded-full shadow-[0_1px_3px_rgb(23_22_15/0.28)] transition-[width,background-color] duration-150",
              !disabled && "group-active/toggle:w-7",
              checked ? "bg-on-accent" : "bg-surface-raised",
            )}
          />
        </Switch.Thumb>
```

A width change on press forces layout for a purely tactile flourish.

## Target

Same 4px (24px → 27.8px ≈ ×1.16) growth, done with `scaleX`. The origin follows the thumb's resting
edge so it grows inward-to-outward without escaping the track.

```tsx
// src/components/ui/Toggle.tsx:72-81 — target
        <Switch.Thumb asChild>
          <motion.span
            layout
            transition={spring.snappy}
            className={cn(
              "block size-6 rounded-full shadow-[0_1px_3px_rgb(23_22_15/0.28)] transition-[transform,background-color] duration-150",
              !disabled && "group-active/toggle:scale-x-[1.16]",
              checked ? "origin-right bg-on-accent" : "origin-left bg-surface-raised",
            )}
          />
        </Switch.Thumb>
```

## Repo conventions to follow

- Press feedback elsewhere is transform-only: `src/components/ui/Button.tsx:72` (`whileTap={press}`)
  and `src/lib/motion.ts:45` (`press = { scale: 0.975 }`).
- `cn` is already imported in this file.

## Steps

1. In `src/components/ui/Toggle.tsx`, replace the thumb `className` (lines 76-80) with the target
   above: swap `width` for `transform` in the transition, replace `group-active/toggle:w-7` with
   `group-active/toggle:scale-x-[1.16]`, and add `origin-right` / `origin-left` per checked state.

## Boundaries

- Do NOT change the Radix switch behaviour, labels, `aria-*`, or the row click handler.
- Do NOT change `spring.snappy` or the layout animation on the thumb.
- Do NOT add dependencies.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: press and hold the callback toggle in the lock sheet, and a toggle in the menu:
  - Off: the thumb stretches to the right from its left edge.
  - On: it stretches to the left from its right edge.
  - It never spills outside the track and snaps back on release.
  - With `prefers-reduced-motion`, the stretch is instant but the switch still changes state.
- **Done when**: no `width` transition remains on the thumb.
