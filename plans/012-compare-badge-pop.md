# 012 — Pop the compare count badge when a quote is saved

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: LOW (additive)
- **Category**: Missed opportunity
- **Estimated scope**: 1 file, small

## Problem

Saving a quote updates the count in the header instantly, with no acknowledgement:

```tsx
// src/components/DeskHeader.tsx:71-73 — current
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums text-ink">
                  {savedCount}
                </span>
```

The button around it animates only when it first appears, so subsequent saves feel silent.

## Target

Key the badge by the count so each change remounts it and plays a one-shot pop. Never scale from 0.

```tsx
// src/components/DeskHeader.tsx:71-73 — target
                <motion.span
                  key={savedCount}
                  initial={{ scale: 0.85, opacity: 0.6 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={spring.snappy}
                  className="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums text-ink"
                >
                  {savedCount}
                </motion.span>
```

## Repo conventions to follow

- `motion` and `spring` are already imported in `DeskHeader.tsx`.
- Scale entrances in this app start near 1, never at 0: `src/components/DeskHeader.tsx:75`
  (`scale: 0.9`) and `src/components/IntentBar.tsx:229` (`scale: 0.85`).
- `MotionConfig reducedMotion="user"` disables the scale for reduced-motion users, leaving the
  opacity change.

## Steps

1. Replace the badge `span` (lines 71-73) with the `motion.span` above.

## Boundaries

- Do NOT change the compare button's label, `aria-label`, or when it appears.
- Do NOT animate the whole button again on every count change.
- Do NOT add dependencies.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: lock and keep a quote, then keep another:
  - The badge pops once per save, settles immediately, and the number is readable throughout.
  - Removing a quote also pops (the count goes down).
  - With `prefers-reduced-motion`, the number changes without scaling.
- **Done when**: each count change plays exactly one short pop and nothing loops.
