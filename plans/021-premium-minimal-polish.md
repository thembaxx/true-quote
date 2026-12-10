# 021 - Premium-minimal polish

Status: DONE
Depends on: 020 (refines its surface; rebuilds nothing)

Polish pass on the 020 surface. No figure, provider, rate or copy changed;
the catch still leads every card, visible before the flattering number.

## A. Catch clamp (phones)

- `splitCatch(text, budget = 160)` in `src/lib/catch-preview.ts` cuts the
  catch at whole sentences up to 160 characters. The lead shows; the rest
  sits behind "Read full catch" and expands in place (no fade).
- Desktop shows the full catch. Phones hide only the rest.
- Unit tests: `tests/unit/catch-preview.test.ts`.

## B. Phone attribute rows

- Label column is 46% wide. Labels break only at spaces, so hyphenated
  words stay whole. Verified at 390px.

## C. Desktop results and audit state

- `scripts/visual-audit.mjs` gains a `results` route, seeded with the
  medical transcript via `addInitScript` before first load. Audit: 40/40.
- A lone first card keeps a card's measure (34rem cap, `.result-grid`).
  This is intended; the empty right side is the second section, not a bug.
- Hyphenated catch words (co-payment, non-network) render as `nowrap`
  spans in `src/components/ui/CatchText.tsx`, so no line breaks at a hyphen.

## D. Brand presence

- `Brand` takes `crowded` (default true). The wordmark shows whenever
  nothing sits beside the lockup in the header. Verified at 320 and 390px,
  no overflow.

## E. Footer

- Trust line `mt-6`; legal row and credit line `mt-2` in
  `src/components/EmptyState.tsx`.

## F. Dark theme

- Already tokenised in 020 (`[data-theme="dark"]`, pre-paint script).
  Reviewed in a 1440px dark results capture: catch, figures and
  verification status read clearly. `pnpm check:contrast` 98/98 in both
  themes.

## G. Results motion review

- Arrival is `spring.gentle` with a 40ms stagger capped at six items
  (`staggerDelay`), so the last of five cards starts at 160ms.
- Reduced motion zeroes the arrival delay and the y/scale travel.
- Measured: after 2.5s every card is at identity transform and full
  opacity, with and without reduced motion. No code change needed.

## Verification

- `pnpm verify:local`: exit 0. Typecheck clean; lint clean except three
  pre-existing unused-variable warnings in `src/app/app-kit-charts.js`;
  format clean (298 files); `pnpm check` 6 checks, 35,199 cases, 0 failing,
  459 vitest tests pass; `pnpm test:e2e:fast` 14/14.
- `pnpm test:e2e tests/e2e/desk.spec.ts`: 56/56.
- `pnpm visual:audit`: 40/40 (includes `results` at 1440 and 390).
