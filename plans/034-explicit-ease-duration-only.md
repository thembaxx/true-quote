# 034 — Explicit ease on duration-only transitions, tokenize the last literals

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: LOW
- **Category**: Easing & duration (§2) + Cohesion (§7)
- **Estimated scope**: 5 files, small

## Problem

Transitions that specify only a duration silently fall back to Motion's default (weak) ease, and a few literals bypass the token system:

- `src/components/OfferDetailSheet.tsx:109,120,128,136` — sheet chrome entrances: `transition={{ duration: duration.short, delay: chromeDelay(n) }}` with no ease.
- `src/components/cards/ChartCard.tsx:184,199` — bar `opacity: { duration: duration.short }` sub-transitions, no ease.
- `src/components/intake/IntakeCard.tsx:368,474,505` — reduced-motion branches `{ duration: 0.1 }`: literal `0.1` (not the `duration.micro` token) and no ease. (Plan 028 changes the :368 condition; do this after it.)
- `src/components/easyui/ai-response.tsx:486` — Orb reset `{ duration: 0.3 }`, no ease, literal.
- `src/components/motion/primitives.tsx:43` — `EDITORIAL_DURATION = 0.45` is a second duration source outside `src/lib/motion.ts` (StepTransition's old `0.22` literal is plan 028's scope).
- `src/app/app-kit-charts.js:217` — vendored chart tooltip: `transition:opacity 120ms ease` (bare `ease` keyword + literal).

## Target

Every listed transition names `ease.out` (the house entrance curve `[0.16, 1, 0.3, 1]`, AUDIT §2 strong ease-out token in this repo) and reads durations from tokens: `duration.micro` for the IntakeCard reduced fades, `duration.short` for the Orb reset, `EDITORIAL_DURATION = duration.long` (0.48s, visually indistinguishable from 0.45), and the chart tooltip on `var(--duration-micro)` / `var(--ease-ui)` with literal fallbacks.

## Repo conventions to follow

- Token mirror discipline (`src/lib/motion.ts` header): TS durations mirror `--duration-*` in `globals.css`; `ease` object is the curve source of truth.
- `chromeDelay`/`staggerDelay` helpers in `motion.ts` are the stagger source — delays stay as-is.

## Steps

1. **OfferDetailSheet**: add `ease` to the `@/lib/motion` import; add `ease: ease.out` to the four transitions.
2. **ChartCard**: both opacity sub-transitions gain `ease: ease.out` (the file already imports `ease`).
3. **IntakeCard**: the three `{ duration: 0.1 }` branches become `{ duration: duration.micro, ease: ease.out }`.
4. **ai-response Orb** (:486): `{ duration: 0.3 }` → `{ duration: duration.short, ease: ease.out }` (file already imports both).
5. **primitives.tsx**: `EDITORIAL_DURATION` becomes `duration.long` (the file already imports `duration` from `@/lib/motion` for `duration.micro` uses — verify and reuse).
6. **app-kit-charts.js:217**: replace `transition:opacity 120ms ease` with `transition:opacity var(--duration-micro,120ms) var(--ease-ui,cubic-bezier(0.16,1,0.3,1))`. Single string edit; keep the rest of the vendored file untouched.

## Boundaries

- Do NOT change values beyond the stated token equivalents (0.1→0.12 micro is the one intended nudge, matching every other reduced fade in the app).
- Do NOT touch Tailwind-class transitions (plan 035 owns those) or the WAAPI shake options (plan 031).
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean; grep for `duration: 0.` in `src` returns only token definitions.
- **Feel check**: open an offer detail sheet — chrome rows arrive with the same decisive ease-out as the sheet spring's opacity track; no visible change expected beyond removing the default-ease lag.
- **Done when**: no duration-only motion transition remains at the listed sites and no literal duration/easing remains outside `motion.ts`.
