# 005 — Bring the empty-state card entrance back under budget

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: MEDIUM
- **Category**: Easing & duration
- **Estimated scope**: 1 file, small

## Problem

The "Nothing matched these details" card waits 200ms and then tweens for 350ms, so it takes 550ms
to settle. That is past the 300ms budget for UI motion, and the values are hardcoded next to a
shared token vocabulary.

```tsx
// src/components/cards/SectionGrid.tsx:336-340 — current
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.35, ease: ease.out }}
          className="flex flex-col items-start gap-3 rounded-card border border-dashed border-line-strong bg-muted/40 p-5"
        >
```

## Target

Use the app's card spring, with no delay. It settles in roughly 300ms and matches every other card
arrival.

```tsx
// src/components/cards/SectionGrid.tsx:336-340 — target
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring.gentle}
          className="flex flex-col items-start gap-3 rounded-card border border-dashed border-line-strong bg-muted/40 p-5"
        >
```

## Repo conventions to follow

- `spring.gentle` is the token for card arrivals (`src/lib/motion.ts:17`), used by
  `src/components/cards/UnavailableCard.tsx:29` and `src/components/InlineResult.tsx:52`.
- `ease` is imported at `src/components/cards/SectionGrid.tsx:24` and used only at line 339 (verified
  by search), so the import must shrink to `{ spring }`.

## Steps

1. Replace the `transition` prop at line 339 with `transition={spring.gentle}`.
2. Change line 24 from `import { ease, spring } from "@/lib/motion";` to
   `import { spring } from "@/lib/motion";`.

## Boundaries

- Do NOT change the card's markup, copy, or the "Adjust and ask again" button.
- Do NOT touch the deck pagination dots at lines 390-399.
- Do NOT add dependencies.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: trigger a search that matches nothing (low budget or impossible details):
  - The empty card appears immediately after the turn settles, with no perceptible pause.
  - It rises 6px and fades, then stops; it does not feel slower than the result cards around it.
  - With `prefers-reduced-motion`, it appears without movement.
- **Done when**: the transition references a token and there is no delay.
