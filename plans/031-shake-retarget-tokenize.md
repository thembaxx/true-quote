# 031 — Retarget the error shake from its current position and tokenize it

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: MEDIUM
- **Category**: Interruptibility (§4) + Cohesion (§7)
- **Estimated scope**: 2 files, small

## Problem

`src/components/intake/IntakeField.tsx:93-101` replays the shake on every value change while invalid:

```tsx
shakeRef.current?.animate(
  [
    { transform: "translateX(0)" },
    { transform: "translateX(8px)", offset: 0.2 },
    { transform: "translateX(-6px)", offset: 0.45 },
    { transform: "translateX(4px)", offset: 0.7 },
    { transform: "translateX(0)" },
  ],
  { duration: 320, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
);
```

While typing quickly in an invalid field this restarts from zero on every keystroke (keyframes/WAAPI cannot retarget; AUDIT §4 wants retarget-from-current on rapidly-triggered UI), and it is the last hand-typed cubic-bezier + millisecond literal in `src`, duplicating the `ease.out` / duration tokens. (The CSS first-onset path `.field-error-shake` in `globals.css` — plan 030 shortens its duration var.)

## Target

Each replay starts from the element's current computed `translateX`, cancels any in-flight shake animation first, and takes duration/easing from tokens: `duration.short` (200ms, matching plan 030's CSS var) and `cubic-bezier(${ease.out.join(", ")})`.

## Repo conventions to follow

- Token-derived WAAPI easing precedent: `src/components/cards/CardExtras.tsx:254` builds `` `cubic-bezier(${ease.out.join(", ")})` ``.
- CSS shake keyframes (`globals.css` `.field-error-shake` + `@keyframes field-error-shake`) remain the first-onset path; this plan touches only the WAAPI replay.

## Steps

1. In the `useEffect` replay block (IntakeField.tsx, the `changedWhileInvalid` branch): before calling `animate`, `shakeRef.current?.getAnimations().forEach((a) => a.cancel())`, then read the current offset:
   ```ts
   const el = shakeRef.current;
   const matrix = el ? getComputedStyle(el).transform : "none";
   const currentX = matrix.startsWith("matrix(")
     ? Number(matrix.slice(7, -1).split(",")[4]) || 0
     : 0;
   ```
   Prepend `{ transform: `translateX(${currentX}px)` }` as the first keyframe (offset 0), keeping the remaining stops and offsets.
2. Replace the options with `{ duration: duration.short * 1000, easing: `cubic-bezier(${ease.out.join(", ")})` }`; extend the file's `@/lib/motion` import (`duration, ease` beside the existing `press, spring`).

## Boundaries

- Do NOT change the CSS keyframes or the becoming-invalid class path.
- Do NOT change the retrigger conditions (`changedWhileInvalid`, reduced-motion guard).
- Do NOT add dependencies.
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean; grep shows no `cubic-bezier(` literal left in `src/components/intake/`.
- **Feel check**: make a money field invalid, then type quickly — each keystroke shakes from wherever the field currently is (no snap back to centre first); becoming invalid still shakes once via CSS; reduced motion still suppresses the replay.
- **Done when**: rapid typing in an invalid field shakes continuously from current position, and the WAAPI line carries tokens only.
