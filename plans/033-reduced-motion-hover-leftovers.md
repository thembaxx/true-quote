# 033 — Reduced-motion and hover-gate leftovers

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: MEDIUM
- **Category**: Accessibility (§6)
- **Estimated scope**: 5 files, small

## Problem

Four leftovers escaped the app-wide reduced-motion/hover gating:

1. `src/components/audit/AuditStepRow.tsx:37-42` — the active-step pulse (`scale: [1, 1.45, 1]`, `opacity: [0.7, 1, 0.7]`, `repeat: Infinity`) has no `useReducedMotion` in the file. The root `MotionConfig` zeroes only the scale under reduced motion; the opacity loop pulses forever (AUDIT §6: keep opacity feedback, drop movement — a perpetual pulse is neither).
2. `src/components/ui/Button.tsx:81` — `whileTap` press scale is not branched on the file's own `reduceMotion` (used only for the blur mask at :70). `Button` also renders on `src/app/error.tsx`, outside the root `MotionConfig`, so press scaling animates even for reduced-motion users there.
3. `src/app/globals.css` `.card-specular:hover` — the sole ungated `:hover` left in the codebase (all Tailwind hovers carry the gate); touch taps stick the lift shadow.
4. Named-group hovers without the gate: `src/components/ui/Toggle.tsx:71` (`group-hover/toggle:border-ink-subtle/60`) and `src/components/live/LiveOptionRow.tsx:65` (`group-hover/row:border-ink-subtle`) — the earlier app-wide gating sweep covered `hover:`/`group-hover:` tokens but not named groups.

## Target

Reduced motion: AuditStepRow's active dot renders statically (no loop); Button press is off when the user's own preference says so, regardless of `MotionConfig` ancestry. Hover: every remaining hover gated behind `@media (hover: hover) and (pointer: fine)`.

## Repo conventions to follow

- Reduced-motion branching exemplar: `src/components/ui/Dots.tsx` (duration 0 under reduce) and every `useReducedMotion` branch in `src/lib/motion.ts` consumers.
- Hover gate spelling: `[@media(hover:hover)_and_(pointer:fine)]:` prefix (used app-wide); in raw CSS, `@media (hover: hover) and (pointer: fine) { … }`.
- Receipt sheen already demonstrates the file-local gate pattern (`finePointer && !reduceMotion`).

## Steps

1. **AuditStepRow**: import `useReducedMotion` from `motion/react`; in `Marker`, when reduced and state is active, render the static dot (`size-1.5 rounded-full bg-verify opacity-70`) instead of the pulsing `motion.span`.
2. **Button**: `whileTap={blocked || reduceMotion ? undefined : press}` (the `reduceMotion` const already exists in the file).
3. **globals.css**: wrap both `.card-specular:hover` rules (light and dark blocks) in `@media (hover: hover) and (pointer: fine)`.
4. **Toggle.tsx:71**: prefix becomes `[@media(hover:hover)_and_(pointer:fine)]:group-hover/toggle:border-ink-subtle/60`.
5. **LiveOptionRow.tsx:65**: same prefix for `group-hover/row:border-ink-subtle`.

## Boundaries

- Do NOT change non-reduced-motion behaviour at any site.
- Do NOT touch the already-gated Tailwind hovers.
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean; grep shows no ungated `group-hover/` or `.card-specular:hover` outside a hover media query.
- **Feel check**: emulate reduced motion (DevTools Rendering) — audit rows show a steady dot, buttons give colour-only feedback on press; on a touch viewport, tap a card/Toggle/LiveOptionRow — no stuck hover shadow or border.
- **Done when**: grep-clean per above and both emulations behave as described.
