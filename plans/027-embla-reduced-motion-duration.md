# 027 — Embla: honour reduced motion with jump scrolls, tune programmatic duration

- **Status**: DONE (moot) — `src/components/ui/Carousel.tsx` had no imports anywhere and was removed with the `embla-carousel-react` dependency; the OnboardingFlow slide travel already rides `StepTransition`'s reduced-motion variants.
- **Commit**: 460d6ff (onboarding code is uncommitted working-tree state; excerpts authoritative)
- **Severity**: MEDIUM
- **Category**: Accessibility (§6) + Cohesion (§7)
- **Estimated scope**: 2 files, small

## Problem

Embla sits outside Motion, so the app-wide `MotionConfig reducedMotion="user"` (`src/app/page.tsx:979`) does not govern it. `src/components/ui/Carousel.tsx:74-80` scrolls animatedly in all cases:

```tsx
const scrollPrev = React.useCallback(() => {
  api?.scrollPrev();
}, [api]);

const scrollNext = React.useCallback(() => {
  api?.scrollNext();
}, [api]);
```

AUDIT §6: under `prefers-reduced-motion`, remove position changes (keep opacity/colour feedback). Continue/Back, arrow keys, progress segments and the gated-swipe bounce-back in `OnboardingFlow.tsx` all animate the slide travel for reduced-motion users.

Second defect (cohesion): programmatic scrolls inherit Embla's default tween duration (25 frames ≈ 420ms at 60fps) inside a popup whose every other motion rides `spring.gentle`/`duration.short` (200ms). AUDIT §2 budgets UI at ≤300ms; §7 wants one motion voice per surface.

## Target

- `Carousel.tsx`: read `const reduce = useReducedMotion();` (already the house pattern, e.g. `Segmented.tsx:35`) and pass Embla's jump flag:
  ```tsx
  const scrollPrev = React.useCallback(() => {
    api?.scrollPrev(reduce === true);
  }, [api, reduce]);
  const scrollNext = React.useCallback(() => {
    api?.scrollNext(reduce === true);
  }, [api, reduce]);
  ```
  (Embla API: `scrollPrev(jump?: boolean)` / `scrollNext(jump?: boolean)` — jump = instant, no tween.)
- `OnboardingFlow.tsx` `goTo`: `api?.scrollTo(target - 1, reduce === true);` (Embla `scrollTo(index, jump?, direction?)`). The component already has `reduce` from `useReducedMotion()` (`:299` region).
- `OnboardingFlow.tsx` carousel opts: add `duration: 18` (≈300ms tween at 60fps) beside the existing `align: "start", loop: false`. This tunes programmatic scrolls only; drag/swipe physics (pointer-tracked) are unaffected.

## Repo conventions to follow

- Reduced-motion branching exemplar: `Segmented.tsx:62` (`transition={reduce ? { duration: 0 } : spring.snappy}`) and `OnboardingFlow.tsx` celebration (`reduce ? 250 : 1100`). Same shape: boolean branch to the instant path, never remove feedback entirely.
- The gated-swipe bounce-back (`api.scrollTo(from)` in the select handler) automatically becomes a jump under reduce once `goTo`/scroll helpers pass the flag — but the select handler calls `api.scrollTo(from)` directly; update that call site too: `api.scrollTo(from, reduceRef.current)` where `reduceRef` mirrors `reduce` (the handler is registered once per `api`, so read the latest value via a ref updated in the existing refs effect at `OnboardingFlow.tsx` ~`:262`, alongside `stepRef`).

## Steps

1. `src/components/ui/Carousel.tsx`: import `useReducedMotion` from `motion/react`; compute `reduce`; pass `reduce === true` as the jump argument in `scrollPrev`/`scrollNext`; add `reduce` to both callback dep arrays.
2. `src/components/OnboardingFlow.tsx`: add `duration: 18` to the carousel `opts`.
3. `OnboardingFlow.tsx`: `goTo` → `api?.scrollTo(target - 1, reduce === true)`.
4. `OnboardingFlow.tsx`: add `reduceRef` next to `stepRef`/`hasCategoryRef` (init `useRef(reduce === true)`, update in the existing refs effect); select-handler bounce-back → `api.scrollTo(from, reduceRef.current)`.
5. Confirm no other `api.scrollTo` call sites exist in the file (grep `scrollTo(`) — each must pass the jump flag under reduce.

## Boundaries

- Do NOT alter drag/swipe physics, `loop`, `align`, the forward-gating logic, or celebration timing.
- Do NOT add Embla plugins (no autoplay) or dependencies.
- Swipe gestures under reduced motion still track the pointer 1:1 (direct manipulation is comprehension feedback, AUDIT §6 keeps it); only programmatic travel becomes instant.
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` — clean. `pnpm exec e2e run tests/desk.e2e.ts` — onboarding tests pass (they run without reduced-motion emulation; behaviour unchanged there except the 300ms tween).
- **Feel check**: DevTools Rendering → emulate `prefers-reduced-motion: reduce`; open onboarding, press Continue — the next slide is simply there, no travel; swipe still drags and settles on release. Without emulation: Continue travels in ~300ms (compare against the old ~420ms — subtle but perceptibly snappier); segments and arrows match. Celebration timing unchanged.
- **Done when**: under reduce, no programmatic Embla animation occurs (grep: every `scrollTo/scrollPrev/scrollNext` call site passes a jump flag bound to the reduced-motion value); normal mode tween ≈300ms.
