# 004 — Reveal disclosures with opacity and transform, not height

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: MEDIUM
- **Category**: Performance
- **Estimated scope**: 2 files, small

## Problem

Three one-off reveals animate `height: 0 → auto`. Height is a layout property: the browser measures
and lays out the subtree on every frame, and the animation cannot be handed to the compositor.

```tsx
// src/components/LockQuoteSheet.tsx:498-507 — current
          <AnimatePresence initial={false}>
            {callback && !bound && (
              <motion.div
                initial={{ opacity: 0, y: -4, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -4, height: 0 }}
                transition={spring.gentle}
                className="overflow-hidden"
              >
```

```tsx
// src/components/easyui/ai-response.tsx:792-800 — current
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SPRING}
            className="overflow-hidden"
          >
```

```tsx
// src/components/easyui/ai-response.tsx:901-909 — current
      <AnimatePresence initial={false}>
        {open && tools.length > 0 && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SPRING}
            className="overflow-hidden"
          >
```

## Target

Animate only `opacity` and `y`. The container takes its final height in one step when it mounts;
the content then fades and slides into place. This is the deliberate tradeoff: the reveal no
longer pushes the content below it frame by frame, but no layout runs during the animation.

```tsx
// src/components/LockQuoteSheet.tsx:498-507 — target
          <AnimatePresence initial={false}>
            {callback && !bound && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={spring.gentle}
              >
```

```tsx
// src/components/easyui/ai-response.tsx:792-800 and 901-909 — target
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
          >
```

(For the second block keep its `{open && tools.length > 0 && (` condition.)

## Repo conventions to follow

- `EASE_OUT` already exists in `src/components/easyui/ai-response.tsx:136`; use it rather than a new
  curve.
- `spring.gentle` is the app's card/crossfade spring (`src/lib/motion.ts:17`).
- The app already uses a layout-based accordion at `src/app/globals.css:605-617` (`.reveal`). Do not
  convert these to that pattern: the point of this plan is to stop animating layout entirely.

## Steps

1. In `src/components/LockQuoteSheet.tsx`, remove `height` from `initial`, `animate` and `exit`, and
   delete `className="overflow-hidden"` on the motion wrapper (the inner `<div>` keeps its styles).
2. In `src/components/easyui/ai-response.tsx`, replace the height/opacity targets in both
   `motion.ul` blocks (lines 795-798 and 904-907) with the opacity/y target above, and remove
   `className="overflow-hidden"` from both so focus rings on links are not clipped.
3. Leave the surrounding conditions, list markup and `SPRING` constant untouched (`SPRING` may still
   be used elsewhere; if it becomes unused, remove it and say so in your report).

## Boundaries

- Do NOT change the callback consent copy, the Toggle, or when the consent block appears.
- Do NOT change the sources/tools lists, their links, or their click handlers.
- Do NOT add dependencies.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**:
  - Turn the callback toggle on and off in the lock sheet: the consent block fades/slides in and
    out, and the rest of the sheet settles once rather than being pushed frame by frame.
  - Open and close the Sources and Used-tools disclosures: content fades in, and keyboard focus
    rings on the links are fully visible (not clipped).
  - DevTools Performance while opening each: no Layout entries during the animation.
  - With `prefers-reduced-motion`, opacity still fades but no movement occurs.
- **Done when**: no `height` animation remains in either file and both disclosures are keyboard
  usable.
