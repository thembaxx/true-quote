# 042 Brainstorm backlog

Every idea from the 2026-12-16 brainstorm, with a status line. Batch 1 is the
engineering/quick tier; product bets follow in later batches. Each item names
what it builds on so an executor with no context can pick it up.

Status: TODO / DOING / DONE (commit) / DROPPED (why)

## Batch 1: engineering, checks, ops

1. Launch-window e2e hardening: shared `openReady(page)` helper waiting for
   splash dismissal; fix the 5 red Playwright tests (onboarding cluster,
   ages-only intake seeding, quote-drop draft loss). DONE: all five pass;
   the intake one was also a strict-mode locator (Review vs Review a quote).
2. knip-style dead-export check (`scripts/dead-export-check.mjs`) wired into
   `check-all.mjs`, baseline in `scripts/dead-exports-baseline.json`.
   DONE
3. Render `datasetScopeLine()` on the entry screen (the file exists unused).
   DONE
4. Vitest `isolate: false` experiment (runner estimates ~18-20s saved).
   DROPPED: store-backed suites share the sqlite file, so failures became
   scheduling-order dependent (one run red, the next green). 62s vs 115s is
   not worth a nondeterministic suite.
5. CI: one server for agent readiness, product evals and Playwright.
   DONE
6. Bundle budget check (`scripts/bundle-budget.mjs`) over `.next/static`,
   budgets in `scripts/bundle-budget.json`, run in CI after the build.
   DONE
7. Ops-audit HTML summary artifact in `ops-audit.yml`
   (`scripts/ops-audit-html.mjs`). DONE

Also fixed in this batch: `eval:agents` read the deleted
`UnderwritingAuditFeed.tsx` (CI's real failure); it now reads the dataset
vintage from `src/lib/data/rate-card.ts`, and `verify:local` runs
`eval:agents` so the local mirror matches CI.

## Batch 2: product features

8. Rate-change alerts on saved comparisons (`rate-history.ts`,
   `changedSources()`). DONE (already shipped: `savedQuoteRateNotice` under
   "Figures checked" in CompareSavedSheet, asserted by the UI evals).
9. Household annual total share text / PDF (`planHousehold`, `share-plan`,
   `quote-pdf`).
10. "Why this is cheaper" delta explainer on offer cards (engine option rows).
11. Cross-category household flow behind `NEXT_PUBLIC_BET_CROSS_CATEGORY`.
12. Budget guardrails: one stated cap filters intake, what-if and saved checks
    (`maxMonthlyBudgetZar` is already an engine input).
13. Quote-drop to decision: OCR import ends in a verdict (`decisions.ts`).
14. Offline-first entry sheet (service worker). Needs a product decision on
    caching scope first.

## Batch 3: trust

15. Grounding fixtures from the ops journal (extend `journal-fixtures.mjs`).
    HELD: the script deliberately emits whitelisted counts and ids only,
    and a human converts drafts, because stored turns must not become test
    content. Automating it needs a privacy decision first.
16. Dataset freshness line on the entry screen (shares item 3's surface).
17. Late-joiner penalty estimator (`creditableCoverYears` is already an engine
    input).
18. Public `/limits` page generated from IMPOSSIBLE.md.

## Batch 4: UX polish

19. Annual-view parity in branch and compare views (the dock fix landed; audit
    the rest for the same stale gates). DONE: no other `!annualSummary`
    gate remains; the rest are display branches.

Also fixed while auditing product evals: the loading fallback was a second
`<main>` landmark, the skip-link eval raced hydration, the onboarding and
keep-one evals waited on stale copy, the catch comparison asserted a phrase
that only exists in a comment, and the saved-check eval still drove the
removed offer. UI evals now pass 222/222 against the production build.
20. "Your pre-hydration text was kept" chip on the restored draft.
21. Intake phone-width matrix test (320/360/390).
22. Reduced-motion e2e sweep.

## Batch 5: ops

23. Rate-card due-soon nudge through `ops-audit-notify.mjs`.
