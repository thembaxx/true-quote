# 011 — Reveal the new-comparison confirmation, and return focus

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: LOW (additive)
- **Category**: Missed opportunity
- **Estimated scope**: 1 file, small

## Problem

The confirmation strip appears abruptly under the header:

```tsx
// src/components/DeskHeader.tsx:109-114 — current
      {confirmNew && (
        <div className="mx-auto w-full max-w-[86rem] px-5 pb-3 sm:px-8">
          <div
            ref={confirmRef}
            role="region"
            aria-label="Confirm new comparison"
            tabIndex={-1}
```

The region takes focus when it opens, but it pops into existence with no transition. Closing it
(Escape or Cancel) also leaves focus on the region as it disappears; it should return to the New
control.

## Target

Wrap it in `AnimatePresence` and fade/slide it 4px. Focus returns to the New button on Escape and
Cancel.

```tsx
// src/components/DeskHeader.tsx:109-114 and :121-123 — target
      <AnimatePresence initial={false}>
        {confirmNew && (
          <motion.div
            key="confirm-new"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={spring.gentle}
            className="mx-auto w-full max-w-[86rem] px-5 pb-3 sm:px-8"
          >
            <div
              ref={confirmRef}
              role="region"
              aria-label="Confirm new comparison"
              tabIndex={-1}
...
              <Button variant="ghost" size="sm" onClick={() => {
                setConfirmNew(false);
                newButtonRef.current?.focus();
              }}>
                Cancel
              </Button>
...
          </motion.div>
        )}
      </AnimatePresence>
```

Add `const newButtonRef = useRef<HTMLButtonElement>(null);` beside `confirmRef`, attach
`ref={newButtonRef}` to the New `motion.button` (line 77), and update the Escape handler to focus it
after closing.

## Repo conventions to follow

- `AnimatePresence`, `motion` and `spring` are already imported in `DeskHeader.tsx`.
- The app's small chrome reveals use `y: 4-8` with `spring.gentle` or `spring.snappy`
  (`src/components/UnderwritingAuditFeed.tsx:55-59`).
- Focus is moved deliberately elsewhere: `src/components/intake/IntakeCard.tsx:119-123` focuses the
  step heading on change.

## Steps

1. Add `const newButtonRef = useRef<HTMLButtonElement>(null);` after `confirmRef`.
2. Attach `ref={newButtonRef}` to the New-comparison `motion.button` at line 77.
3. Wrap the whole `{confirmNew && (...)}` block in `<AnimatePresence initial={false}>` and change
   its outer `<div>` to the `motion.div` shown above (keep the inner region `div`).
4. In the Escape handler, after `setConfirmNew(false)`, add `newButtonRef.current?.focus();`.
5. In the Cancel button, close and then focus the New button as shown.

## Boundaries

- Do NOT change the confirmation copy or the "Start new" behaviour.
- Do NOT animate height or push the whole page; only the strip's own opacity/y.
- Do NOT add dependencies.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: make a comparison, press New:
  - The strip fades in from 4px above; it does not jump.
  - Focus is on the region; Tab reaches Cancel then Start new.
  - Escape and Cancel both close it and return focus to the New button.
  - With `prefers-reduced-motion`, it appears instantly and focus behaviour is unchanged.
- **Done when**: open and close both animate, and focus never lands on a disappearing element.
