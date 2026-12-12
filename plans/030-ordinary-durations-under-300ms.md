# 030 — Bring ordinary-UI durations under 300ms

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: MEDIUM
- **Category**: Easing & duration (§2)
- **Estimated scope**: 5 files, small

## Problem

Several ordinary (non-hero, non-onboarding) surfaces exceed the 300ms UI budget:

- `src/components/motion/primitives.tsx:403` — `CatchPulseBadge` settles over `EDITORIAL_DURATION` (450ms) on ordinary result cards.
- `src/components/cards/ChartCard.tsx:222,225` — `CountUp … duration={560}` counts figures over 560ms; `CountUp`'s own default is also a literal `800` (`src/components/ui/CountUp.tsx:18`) matching no token.
- `src/components/easyui/ai-response.tsx:632` — every streamed content block enters over `duration.medium` (320ms).
- `src/app/globals.css` theme crossfade (:463-465) transitions token surfaces over `var(--duration-medium)` (320ms); `.field-error-shake` (:935) too. The WAAPI replay mirror is plan 033's scope.
- `src/components/live/RiskBalance.tsx:32,101` — both bars spring-chase slider scrubs with `spring.gentle`, lagging the thumb on a tens-of-times-a-day interaction (AUDIT §1: drastically reduce).

## Target

All of the above at or under 300ms, riding existing tokens: badge settle `duration.short` (200ms, editorial curve kept), chart counts 280ms, streamed blocks `duration.short`, theme crossfade and shake `var(--duration-short)`, balance bars tracking with `duration.micro` ease-out instead of a spring chase.

## Repo conventions to follow

- Tokens: `src/lib/motion.ts` durations (micro .12 / short .2 / medium .32 / long .48) mirrored as `--duration-*` in `globals.css` @theme.
- `CountUp`'s API is milliseconds; aliased token import avoids the param-name shadow: `import { duration as durationTokens, ease } from "@/lib/motion"` with default `duration = durationTokens.long * 1000` (480ms) — still deliberate count feel at first arrival, under budget, and token-sourced. Call sites pass explicit values.
- `Figure` (the money readout) already caps its roll at ~260ms for the same reason; bars tracking instantly matches its scrub behaviour.

## Steps

1. **primitives.tsx CatchPulseBadge** (:403): `duration: reduce ? duration.micro : duration.short` (keep `EASE_EDITORIAL`). `EDITORIAL_DURATION` itself stays for `EditorialReveal` (rare hero) — its tokenization is plan 034.
2. **ChartCard** (:222,225): `duration={560}` → `duration={280}` both.
3. **CountUp** (:18): default becomes token-derived per conventions above.
4. **ai-response** (:632): `duration.medium` → `duration.short`.
5. **globals.css**: theme crossfade (:463-465) `var(--duration-medium)` → `var(--duration-short)`; `.field-error-shake` (:935) likewise.
6. **RiskBalance**: both bar transitions (`spring.gentle` at :32 and :101) → `{ duration: duration.micro, ease: ease.out }` (add `duration, ease` to the existing `spring` import from `@/lib/motion`). Entrance from `scaleX: 0`/`x: "100%"` rides the same tween — fine.

## Boundaries

- Do NOT shorten hero/onboarding editorial motion (`EditorialReveal`, `WordReveal` at 480ms, `StaggerDeck` arrivals) — rare first-run surfaces are allowed longer budgets.
- Do NOT change the WAAPI shake replay here (plan 033 owns that line; it lands on `duration.short` too).
- Do NOT change `duration.medium`'s token value (other surfaces verified under it).
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean.
- **Feel check**: trigger a comparison — the catch badge settles briskly without feeling abrupt; chart figures count in a readable beat under 300ms; scrub a live-panel slider — balance bars now track the thumb instead of chasing it; flip the theme — surfaces crossfade a touch faster, still calm.
- **Done when**: grep shows no ordinary-UI duration over 300ms at the sites above; hero/onboarding motion unchanged.
