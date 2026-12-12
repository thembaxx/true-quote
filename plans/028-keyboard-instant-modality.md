# 028 — Make keyboard-initiated changes instant

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: MEDIUM
- **Category**: Purpose & frequency (§1)
- **Estimated scope**: 6 files, small

## Problem

Keyboard-initiated changes still animate, violating the frequency rule (100+/day keyboard: "No animation. Ever."). The deck scroll and the Segmented thumb were already made instant for keyboard input and are the exemplar; these sites were missed:

`src/components/intake/IntakeCard.tsx:289-294` — Enter advances with the spring step slide:

```tsx
if (event.key !== "Enter" || event.shiftKey) return;
if ((event.target as HTMLElement).tagName !== "INPUT") return;
event.preventDefault();
advance();
```

The step container at `:368` runs `transition={reduce ? { duration: 0.1 } : spring.gentle}` regardless of input modality.

`src/components/OnboardingFlow.tsx:796-802` — arrows call `goNext()`/`goPrev()`, and `StepTransition` (`src/components/motion/primitives.tsx:220-243`) always tweens 220ms.

`src/components/cards/SectionGrid.tsx:979,994` — keyboard scroll is instant, but the pager dot still springs (`layoutId` at :978) and `RollCount` still rolls 200ms behind it.

`src/components/easyui/animated-tabs.tsx:86` — indicator springs on Tab+Enter activation. `src/components/live/LiveOptionRow.tsx:44` — selection ring morphs on keyboard selection.

## Target

Keyboard-triggered selection/step/scroll changes land instantly (duration 0); pointer/touch changes keep their current springs. No visual change for pointer users.

## Repo conventions to follow

- Exemplar: `src/components/ui/Segmented.tsx` — capture-phase modality state: `onPointerDownCapture` sets pointer, `onKeyDownCapture` on arrows/Enter/Space sets keyboard, thumb `transition={reduce || keyboardModality ? { duration: 0 } : spring.snappy}`.
- Reduced-motion branching already uses `{ duration: 0 }` at every site below.

## Steps

1. **IntakeCard**: add `const [keyboardAdvance, setKeyboardAdvance] = useState(false)`. In `onKeyDown` (:289) set it `true` before `advance()`. At every pointer-driven `advance()` call site (grep `advance(` in the file: option clicks, step buttons) set it `false` first. Step container transition (:368, and the review-phase containers at :474/:505 if they key on step changes) becomes `transition={reduce || keyboardAdvance ? { duration: 0 } : spring.gentle}` — the reduced-motion literal is plan 034's scope; keep it here if untouched.
2. **StepTransition** (`primitives.tsx`): add optional `instant?: boolean` prop; its transition becomes `duration: reduce || instant ? 0 : duration.short` (this also tokenizes the current `0.22` literal).
3. **OnboardingFlow**: track modality like Segmented (`onPointerDownCapture`/`onKeyDownCapture` on the dialog content at :792 area; arrows set keyboard). Pass `instant={keyboardModality}` to the `StepTransition` render. Pointer steppers/segments/clicks reset it to false.
4. **SectionGrid**: add state `pagerInstant`, set from `scrollToIndex(rawIndex, instant)` (the parameter already exists: set `setPagerInstant(instant)` at its top), and reset to `false` in the existing `onPointerDown`/`onTouchStart`/`onWheel` handlers on the scroller. Pager dot transition (:979): `reducedMotion || pagerInstant ? { duration: 0 } : spring.snappy`. `RollCount` gains an `instant?: boolean` prop (in `src/components/ui/RollCount.tsx`, beside its existing reduced-motion plain-render branch at :26: render the plain value when instant); pass `instant={pagerInstant}` at :994.
5. **AnimatedTabs**: modality state like Segmented (capture handlers on the tablist container at :56); indicator transition (:86): `reduce || keyboardModality ? { duration: 0 } : spring.snappy`.
6. **LiveOptionRow**: local modality state via `onPointerDownCapture`/`onKeyDownCapture` (Enter/Space) on the row button; ring transition (:44) becomes keyboard ? `{ duration: 0 }` : `spring.snappy`. The check-pop (:68-72) keeps its spring (state feedback, not travel).

## Boundaries

- Do NOT change pointer/touch animation values anywhere.
- Do NOT touch the deck glide timing/curve (plan 025, done) or `syncDeckMetrics` maths.
- Do NOT add dependencies.
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean; `pnpm test:e2e:fast` passes.
- **Feel check**: keyboard-only pass — onboarding arrows swap steps instantly (no slide), IntakeCard Enter advances instantly, deck arrows move the dot/counter with the card (no trailing roll), AnimatedTabs and live rows select instantly; mouse/touch equivalents still glide/spring as before.
- **Done when**: no keyboard-initiated selection, step or paging change in the app animates; pointer behaviour byte-identical in feel.
