# 007 — Make the intake step change interruptible

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: MEDIUM
- **Category**: Interruptibility
- **Estimated scope**: 1 file, small

## Problem

The intake card uses `AnimatePresence mode="wait"`, so the exiting step must finish its full spring
before the next step can enter. Pressing Continue quickly queues behind that exit.

```tsx
// src/components/intake/IntakeCard.tsx:60-73 — current
const stepVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -22 : 22,
  }),
};
```

```tsx
// src/components/intake/IntakeCard.tsx:221-231 — current
      <AnimatePresence mode="wait" custom={direction} initial={false}>
        {phase === "form" && currentId ? (
          <motion.div
            key={`step:${currentId}`}
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={reduce ? { duration: 0.1 } : spring.step}
```

`spring.step` is a ~500ms settle; using it for the exit is what makes the next step feel stuck.

## Target

Keep `mode="wait"` (so two form steps never overlap in normal flow) but make the exit a fast,
deliberate fade (120ms, `ease.out`). The enter keeps `spring.step`. Per-variant transitions take
precedence over the `transition` prop for that variant.

```tsx
// src/components/intake/IntakeCard.tsx:60-73 — target
const stepVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -22 : 22,
    // The system's response snaps; only the arrival is allowed to spring.
    transition: { duration: duration.micro, ease: ease.out },
  }),
};
```

No change to the `AnimatePresence` or `motion.div` lines.

## Repo conventions to follow

- `duration` and `ease` are already imported in `IntakeCard.tsx` (line 18:
  `import { duration, ease, spring } from "@/lib/motion";`).
- The same fast-exit idea already appears in `src/components/IntentBar.tsx:174`
  (`transition={{ duration: 0.16 }}` for the status line) and in `Sheet`'s overlay fade
  (`src/components/ui/Sheet.tsx:99`, 200ms `ease.out`).

## Steps

1. Add `transition: { duration: duration.micro, ease: ease.out },` to the `exit` variant as shown.
2. Leave every other line of `stepVariants`, the `AnimatePresence`, and the `motion.div` props
   unchanged.

## Boundaries

- Do NOT remove `mode="wait"`.
- Do NOT change the review phase, `advance`, `back`, or `editStep` behaviour.
- Do NOT change `spring.step` itself or any other component.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: open an intake with at least three steps and click Continue as fast as you can:
  - Each new step starts within roughly 120ms of the click; no click is swallowed.
  - The outgoing step fades rather than sliding away slowly.
  - Clicking Back shows the same responsiveness in the opposite direction.
  - With `prefers-reduced-motion`, steps still swap instantly and nothing jumps.
- **Done when**: rapid Continue presses never feel queued behind a long spring.
