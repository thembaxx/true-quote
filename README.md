# ClearCompare SA

Intent-driven comparison for South African medical aid, short-term and life insurance,
and personal credit. You type what you need, the assistant calls the money engines, and
the answer arrives as cards whose every figure is checked against the tool results that
produced it.

The promise on the page is literal: **each figure traces back to a rate table**. The app
enforces it, and the checks prove it.

## Quick start

```sh
npm install
# put GOOGLE_GENERATIVE_AI_API_KEY=... in .env.local, or export it
# optional: GEMINI_MODEL=gemini-3.5-flash-lite (Google retires model IDs)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Without the key the assistant returns
a 503 and says why; the engines and every check still run.

### Toolchain

TypeScript 7 ships without the programmatic compiler API that typescript-eslint needs, so
the two compilers are installed side by side the way Microsoft documents: `typescript` is
aliased to `@typescript/typescript6` (the API lint imports), and `@typescript/native` is
TypeScript 7, whose `tsc` backs typechecking.

```sh
npm run typecheck   # native TypeScript 7
npm run lint        # typescript-eslint on the 6.0 API
```

## The loop

1. **Answer.** `/api/generate-ui` streams a json-render spec built from tool results.
2. **Check.** When the stream ends, `verifySpec` re-derives every figure from the tool
   results in that turn. A turn that fails is still shown, with the failing cards named
   and their Lock Quote buttons disabled.
3. **Lock.** Locking records a `lock_quote` event with the time elapsed since the answer
   finished. Unverified cards cannot lock.
4. **Bind.** With consent, the modal issues a policy reference and records `bind_cover`.

## What the checks prove

```sh
npm run check              # everything below, in order
npm run check:grounding    # 12 replay cases through the verifier
npm run check:engines      # 9 money invariants on the live engines
npm run check:impossible   # 5 IMPOSSIBLE.md entries match the code
```

No model, no network, no build. The scripts import the app's own TypeScript from Node,
resolving `@/...` through a small loader hook (`scripts/lib/alias-hooks.mjs`).

**Grounding.** A recorded answer is replayed through `verifySpec`. It catches an invented
product, a drifted price, a renamed provider, a softened fine print, a metric that is not
in any tool result, an out-of-order grid, a badge on the wrong card, and an annual total
that does not add up. Cent-exact for money, character-for-character for fine print.

**Engines.** Premiums are sorted; age loading moves the right way; a plan year is twelve
premiums plus the care gap; household totals equal the sum of their parts; the household
picks the cheapest annual plan; credit fees stay inside the NCA caps even when a lender
quotes above them.

**The impossible list.** `IMPOSSIBLE.md` is executable. Every entry has an anchor
(`{#id}`) and a machine entry naming a probe. A `blocked` entry must still fail its
probe; a `resolved` entry must still pass it. The day a blocked probe starts passing,
`npm run check` fails and tells you to move the entry.

## Signals

```sh
npm run signals            # read .data/events.jsonl
npm run signals -- --reset # clear the local log
```

The three signals are computed from one append-only JSONL file (gitignored):

| Signal | Definition | What it tells you |
| --- | --- | --- |
| Revert rate | share of finished turns whose figures failed the check | your slop meter |
| Time to decision | median ms from turn end to a locked quote | is the answer actionable |
| Kill rate | share of failed turns that never produced a lock | is the check actually gating |

Ids are deterministic (`turn:<messageId>`, `blocked:<turnId>:<productId>`), so replays and
remounts do not inflate the counters.

## Layout

| Path | Role |
| --- | --- |
| `src/lib/engine` | Pure money engines: medical, insurance, credit, household |
| `src/lib/tools.ts` | The six tools the model may call |
| `src/lib/catalog.ts` | json-render catalog, one prop per tool field |
| `src/components/cards` | The cards, including `AnnualCostCard` |
| `src/lib/verify/grounding.ts` | The verifier, import-free so it runs anywhere |
| `src/app/api/events` | Signal ingest and aggregation |
| `scripts/` | The checks and the signals report |

## Honesty rules

- Premiums are indicative 2025 rates. Final terms require underwriting and, for credit, an
  NCA affordability assessment.
- Simulations use benchmark costs, not a quote for specific treatment.
- The dataset has no hospital network list and no rate card version, so the assistant does
  not name hospitals or claim a price is live. Both are on the impossible list with the
  check that would unblock them.
