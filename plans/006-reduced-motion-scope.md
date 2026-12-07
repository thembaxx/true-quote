# 006 — Scope the reduced-motion override to movement

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 1 file, small

## Problem

The global reduced-motion rule shortens every transition to 0.01ms and caps every animation at one
iteration:

```css
/* src/app/globals.css:590-603 — current */
/* ---- Reduced motion: the settled state, immediately -------------------- */
@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }

  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

Reduced motion means fewer and gentler animations, not zero feedback. As written it also removes
useful colour/opacity transitions (hover, focus, validation, theme changes) and freezes infinite
status indicators after one frame, which can leave them stuck at an arbitrary point in their cycle.

## Target

Keep movement off, keep state feedback:

```css
/* src/app/globals.css:590-603 — target */
/* ---- Reduced motion: drop movement, keep state feedback ----------------- */
@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }

  /* Keyframes are movement (sweeps, spins, pulses): run once, instantly. */
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }

  /* Transitions keep only non-moving feedback, and stay brief. Anything
     that moves (transform, width, height, top/left, grid rows) is dropped. */
  *,
  *::before,
  *::after {
    transition-property: opacity, color, background-color, border-color, box-shadow !important;
    transition-duration: 120ms !important;
  }
}
```

This preserves hover/focus/validation colour changes at 120ms while making every transform,
size and position transition instant. JS-driven Motion animations are already handled by
`MotionConfig reducedMotion="user"` at `src/app/page.tsx:553`.

## Repo conventions to follow

- CSS motion tokens live at `src/app/globals.css:130-136` (`--duration-micro: 120ms`, `--ease-ui`).
  Use the literal `120ms` here because this rule deliberately ignores the token scale.
- Do not add a new class or a JS media-query hook; the rule must stay global.

## Steps

1. Replace the media block at lines 590-603 with the target above.
2. Leave `html { scroll-behavior: auto; }` first, exactly as written.

## Boundaries

- Do NOT change any other rule in `globals.css`.
- Do NOT remove the animation-duration/iteration cap: keyframe loops must stop under reduced motion.
- Do NOT change `MotionConfig` or any component's `useReducedMotion` branch.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm lint`, `pnpm typecheck`, `pnpm check` → all pass.
- **Feel check**: enable `prefers-reduced-motion` in DevTools → Rendering:
  - Hover and focus colour changes still ease briefly (they do not strobe).
  - Sheets appear instantly with no slide or scale.
  - The audit status dot and the three-dot indicator no longer cycle; the rate-table sweep does
    not run.
  - The slider fill still updates to the right value, instantly.
  - Disable reduced motion again and confirm normal motion is unchanged.
- **Done when**: movement is off, colour/opacity feedback still transitions, and no looping
  indicator is left frozen mid-cycle.
