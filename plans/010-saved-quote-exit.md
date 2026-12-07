# 010 — Animate saved quotes leaving the compare shelf

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: LOW (additive)
- **Category**: Missed opportunity
- **Estimated scope**: 1 file, medium

## Problem

Removing a saved quote, or clearing the shelf, makes the list jump instantly. There is no exit or
layout transition, so the eye cannot follow what left.

```tsx
// src/components/CompareSavedSheet.tsx:125-131 and :147-152 — current
        {groups.map((group) => (
          <section
            key={group.category}
            aria-labelledby={`saved-group-${group.category}`}
            className="flex flex-col gap-2.5"
          >
...
            <ul className="flex flex-col gap-2.5">
              {group.quotes.map((quote) => {
```

```tsx
// src/components/CompareSavedSheet.tsx:148-153 and :231-233 — current
                const cheapest = group.quotes.length > 1 && key === savedQuoteKey(group.cheapest);
                return (
                  <li key={key}>
                    <article className="rounded-card border border-line bg-surface p-4">
...
                  </li>
                );
```

## Target

Group the sections in `AnimatePresence`, make each section and row a Motion element with `layout`,
and fade/y the removed section. Rows settle into their new positions; a group that loses its last
quote fades out.

```tsx
// src/components/CompareSavedSheet.tsx:125-131 — target
        <AnimatePresence initial={false}>
          {groups.map((group) => (
            <motion.section
              key={group.category}
              layout
              exit={{ opacity: 0, y: -6 }}
              transition={spring.gentle}
              aria-labelledby={`saved-group-${group.category}`}
              className="flex flex-col gap-2.5"
            >
```

```tsx
// src/components/CompareSavedSheet.tsx:148-153 and :231-233 — target
                const cheapest = group.quotes.length > 1 && key === savedQuoteKey(group.cheapest);
                return (
                  <motion.li key={key} layout transition={spring.gentle}>
                    <article className="rounded-card border border-line bg-surface p-4">
...
                  </motion.li>
                );
```

Close the `motion.section` with `</motion.section>` and the wrapper with `</AnimatePresence>`.

## Repo conventions to follow

- `spring.gentle` is the token for cards and layout shifts (`src/lib/motion.ts:17`).
- The app already uses `layoutId` for travelling indicators
  (`src/components/ui/Segmented.tsx:59-63`) and `layout` on a thumb
  (`src/components/ui/Toggle.tsx:74`).
- `MotionConfig reducedMotion="user"` wraps this sheet through `src/app/page.tsx:553`, so layout
  and transform animations are disabled for reduced-motion users while the opacity exit remains.

## Steps

1. Add imports: `import { AnimatePresence, motion } from "motion/react";` and
   `import { spring } from "@/lib/motion";`.
2. Wrap the `groups.map(...)` block in `<AnimatePresence initial={false}>` / `</AnimatePresence>`.
3. Change `<section ...>` to `<motion.section ... layout exit={{ opacity: 0, y: -6 }}
   transition={spring.gentle}>` and its closing tag to `</motion.section>`.
4. Change the row `<li key={key}>` to `<motion.li key={key} layout transition={spring.gentle}>` and
   its closing tag to `</motion.li>`.

## Boundaries

- Do NOT change the empty state, the download/reopen actions, the grouping logic, or any figure.
- Do NOT animate the sheet itself; `Sheet` already owns its entrance and exit.
- Do NOT add dependencies.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: open the compare shelf with at least three saved quotes:
  - Remove the middle quote: the row fades out and the rows below slide up to close the gap.
  - Clear all: each group fades out rather than vanishing in one frame.
  - With `prefers-reduced-motion`, removal is instant and the list is still correct.
  - During the animation the remaining buttons stay clickable (no overlay blocking).
- **Done when**: no removal produces an instantaneous list jump.
