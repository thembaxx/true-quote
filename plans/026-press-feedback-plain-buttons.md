# 026 — Add :active press feedback to plain buttons that lack it

- **Status**: DONE (2026-12-11) — saved-toast Undo/dismiss shipped as motion buttons with `whileTap={press}` in aa40940 (the house exemplar, in place of this plan's plain-button CSS); quick-amount chips gained the CSS `active:scale-[0.97]` transition in the commit closing this plan. Step 4 grep: no remaining colour-only transitions on pressable plain buttons in the touched files — the toast buttons' CSS transitions cover colour while motion owns transform, the house Button pattern.
- **Commit**: 460d6ff
- **Severity**: MEDIUM
- **Category**: Physicality & origin (§3)
- **Estimated scope**: 2 files, 4 class changes

## Problem

AUDIT §3: pressable elements need instant press feedback — `transform: scale(0.97)` on `:active`, subtle range 0.95–0.98, transition 100–160ms. House motion buttons get this via `whileTap={press}`, but three plain `<button>`s transition colour only, so taps on the intake quick-amount chips and the saved-toast actions feel dead on touch:

`src/components/intake/IntakeField.tsx:447` — current:

```tsx
"inline-flex min-h-11 items-center rounded-control border px-3.5 text-footnote font-medium transition-colors duration-short " +
```

`src/app/page.tsx:1238` — current (Undo):

```tsx
className =
  "inline-flex min-h-11 shrink-0 items-center rounded-control px-3 text-footnote font-semibold text-accent transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
```

`src/app/page.tsx:1246` — current (dismiss):

```tsx
className =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-subtle transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
```

## Target

Each of the three class strings gains transform in its transition list at the micro duration (120ms, inside AUDIT's 100–160ms press budget) and the active scale:

```tsx
// IntakeField chips (replace "transition-colors duration-short " segment)
"inline-flex min-h-11 items-center rounded-control border px-3.5 text-footnote font-medium transition-[background-color,transform] duration-micro ease-ui active:scale-[0.97] " +

// page.tsx Undo and dismiss (replace "transition-colors duration-short" token)
transition-[background-color,transform] duration-micro ease-ui active:scale-[0.97]
```

`ease-ui` is the CSS mirror of house `ease.out` (`globals.css:180`); `duration-micro` is 120ms (`globals.css:185`).

## Repo conventions to follow

- `press = { scale: 0.97 }` is the house press token (`src/lib/motion.ts:56`), applied to motion buttons via `whileTap={press}` everywhere (e.g. `Segmented.tsx:54` also uses the CSS equivalent `active:scale-[0.97]` — the direct exemplar for plain buttons).
- These three buttons are deliberately plain `<button>`s (inside forms/toasts); keep them plain — CSS `:active` is the sanctioned equivalent, no markup conversion to motion components.

## Steps

1. `src/components/intake/IntakeField.tsx:447`: apply the chips class change above. The conditional colour classes after it (`border-accent bg-accent-soft…`) stay.
2. `src/app/page.tsx:1238` (Undo): apply the transition/scale change.
3. `src/app/page.tsx:1246` (dismiss): apply the same change.
4. Grep the two files for `transition-colors` on `<button` elements; confirm remaining hits are intentional (non-pressable surfaces) — list any you find in your report rather than changing them.

## Boundaries

- Do NOT add press feedback to `IntakeSelect.tsx:168` (the full-width field trigger): vetted deliberate exclusion — form fields don't depress; its affordance is the rotating chevron. Leave it untouched.
- Do NOT convert these to `motion.button`, change markup, colours, or the `whileTap` tokens elsewhere.
- Do NOT add dependencies.
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` — clean.
- **Feel check**: on a touch viewport, press an intake quick-amount chip — it scales to 0.97 on touch-down and releases on lift; colour transition still reads. Same for Undo/dismiss on the saved toast. Keyboard focus + Enter: no scale jump (active only follows pointer). DevTools Animations at 10%: transform transition ~120ms, no layout properties.
- **Done when**: the three buttons visibly depress on press; grep shows no remaining colour-only transitions on pressable plain buttons in the two touched files (or they're reported as deliberate).
