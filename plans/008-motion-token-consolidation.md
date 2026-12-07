# 008 — Replace four hardcoded motion values with tokens

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 4 files, one line each

## Problem

Four components hand-type values that already exist in `src/lib/motion.ts`. Near-duplicates drift:
the press spring is a different spring from every other press in the app, and two easings are
built-in strings when the app has its own curves.

```tsx
// src/components/ui/PressButton.tsx:33-34 — current
      whileTap={{ scaleX: 0.96, scaleY: 0.92 }}
      transition={{ type: "spring", stiffness: 380, damping: 30, mass: 0.5 }}
```

```tsx
// src/components/easyui/animated-tabs.tsx:107 — current
              transition={{ duration: reduce ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
```

```tsx
// src/components/ui/Skeleton.tsx:13 — current
        transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.2 }}
```

```tsx
// src/components/audit/AuditStepRow.tsx:7 and :41 and :67 — current
const EASE = [0.32, 0.72, 0, 1] as const;
...
          transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
...
      transition={{ duration: 0.24, delay: index * 0.05, ease: EASE }}
```

## Target

```tsx
// src/components/ui/PressButton.tsx:34
      transition={spring.snappy}
```

```tsx
// src/components/easyui/animated-tabs.tsx:107
              transition={{ duration: reduce ? 0 : 0.18, ease: ease.out }}
```

```tsx
// src/components/ui/Skeleton.tsx:13
        transition={{ duration: 1.6, ease: "linear", repeat: Infinity, repeatDelay: 0.2 }}
```

```tsx
// src/components/audit/AuditStepRow.tsx:41
          transition={{ repeat: Infinity, duration: 1.4, ease: ease.inOut }}
// src/components/audit/AuditStepRow.tsx:67
      transition={{ duration: 0.24, delay: index * 0.05, ease: ease.out }}
```

Delete the local `const EASE` at `AuditStepRow.tsx:7` (it is used only at line 67).

## Repo conventions to follow

- Tokens live in `src/lib/motion.ts`: `spring.snappy` (press/toggle), `ease.out` (entrances),
  `ease.inOut` (on-screen movement/pulses).
- Exemplar: `src/components/ui/Button.tsx:72-73` uses `whileTap={press}` with
  `transition={spring.snappy}`.
- The `EASE` constant in `AuditStepRow` is exactly `ease.inOut` (`[0.32, 0.72, 0, 1]`); the pulse's
  `"easeInOut"` is the built-in version of the same curve.

## Steps

1. `src/components/ui/PressButton.tsx`: add `import { spring } from "@/lib/motion";` after the
   `motion/react` import and replace line 34 with `transition={spring.snappy}`.
2. `src/components/easyui/animated-tabs.tsx`: change line 5 to
   `import { ease, spring } from "@/lib/motion";` and line 107 to use `ease: ease.out`.
3. `src/components/ui/Skeleton.tsx`: change `ease: "easeInOut"` to `ease: "linear"`.
4. `src/components/audit/AuditStepRow.tsx`: add `import { ease } from "@/lib/motion";`, delete the
   `EASE` constant, and use `ease.inOut` at line 41 and `ease.out` at line 67.

## Boundaries

- Do NOT change any durations, spring shapes, or visual layout beyond the substitutions above.
- Do NOT touch `src/lib/motion.ts`.
- Do NOT add dependencies.
- If a file has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**:
  - Press the lock button on a live panel: the squash feels like every other button press.
  - Switch tabs: content still fades/slides the same way.
  - Loading skeletons still sweep; the sweep is now even (constant speed).
  - The audit "active" dot pulses with the same rhythm as before, and rows still arrive staggered.
- **Done when**: no literal `[0.16, 1, 0.3, 1]` / `[0.32, 0.72, 0, 1]` / bespoke press spring remains
  in these four files.
