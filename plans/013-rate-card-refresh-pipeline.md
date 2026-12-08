# 013 — Rate-card refresh pipeline

- **Status**: DONE (pipeline + both refreshes) — `pnpm rate-cards`, the README runbook and the 2027 medical refresh landed 2026-12-08 (all five cards read from the schemes' own 2027 documents; benefit percentages/catches carried from 2026 summaries, flagged in the data file). The indicative revalidation also landed 2026-12-08: figures retained after checking the current NCA caps (unchanged), published lender rate ranges and 2026 premium reporting, with the review recorded in `rate-card.ts` and the vintage re-dated to Dec 2026 (next lapse 2029-01-01). Medical benefit percentages/catches were also re-verified against the five 2027 benefit guides on 2026-12-08 (co-payments expressed against the benchmark events; limits carried in the catches; Momentum Evolve and Bestmed Beat1 corrected to no day-to-day risk cover). Remaining scheduled items: the 2028 medical refresh (start September 2027) and the next indicative revalidation (window lapses 2029-01-01)
- **Severity**: HIGH (the check turns red on a calendar date otherwise)
- **Category**: Data operations
- **Estimated scope**: 1 new read-only script, annual data edits, no engine changes

## Problem

Every row now carries provenance (`src/lib/data/rate-card.ts`): published rows
cite a document, indicative rows state the 2025 vintage with `sourceUrl: null`.
Two clocks are ticking:

- Medical rows are 2026 cards. `publishedRateCardIsCurrent` refuses a card the
  moment the year turns, so `pnpm check` fails from 1 Jan 2027 until the 2027
  tables are loaded. That failure is intentional, but nothing in the repo says
  _how_ a refresh happens, who reads the new PDFs, or how long it takes.
- Insurance and credit rows are an indicative 2025 vintage inside a 24-month
  review window (`indicativeDatasetIsCurrent`). The window lapses in early
  2027 and demands a human revalidation, not a silent date bump.

## Target

A documented, repeatable refresh that a new contributor can run without
rediscovering the process:

1. A read-only script, `scripts/rate-cards.mjs` (`pnpm rate-cards`), that
   lists every row whose card or vintage is stale or within 90 days of
   lapsing, grouped by publisher, with the current `sourceUrl` where one
   exists. It prints, it never writes data files.
2. A dated runbook section (below) naming where each publisher's next table
   appears, when it is typically published, and what to copy: contribution
   per dependant class, child age, charged-child cap, effective date,
   document version, URL. No figure enters a data file without all five.
3. For insurance and credit, a named choice per dataset at revalidation:
   either source published rows the same way medical does (then `sourceUrl`
   becomes that document and the row is checked as published), or explicitly
   re-date the indicative vintage with a note of who revalidated it and
   against what. Bumping `effectiveFrom` without that note is the one
   forbidden move.

## Steps

1. Write `scripts/rate-cards.mjs` following `scripts/freshness-check.mjs`:
   import the three datasets, apply `publishedRateCardIsCurrent` /
   `indicativeDatasetIsCurrent`, print stale and due-soon rows, exit 0 only
   when nothing is stale. Register as `pnpm rate-cards`; do not fold it into
   `pnpm check` (the check already fails; this script explains).
2. Add the runbook to `README.md` under Deploying or a new "Refreshing the
   rate tables" section: per-publisher source and typical publication month,
   the five fields every new row needs, and the rule that a row without a
   readable publisher document does not ship.
3. Calendar the work: medical refresh starts when schemes publish (typically
   Sep–Nov for the next January), not when the check fails in January.
4. At the 2025-vintage lapse, make and record the insurance/credit choice in
   step 3 of Target, in the data file header, not only in commit messages.

## Boundaries

- Do NOT invent a source URL, effective date, or version for any row. A row
  the publisher has not published stays indicative with `sourceUrl: null`.
- Do NOT weaken either freshness rule to make a refresh unnecessary.
- Do NOT automate PDF scraping in this plan; the numbers a person copies are
  the audit trail (the URL on the row is the evidence).

## Verification

- `pnpm rate-cards` lists the 2025 indicative vintage as due before the
  window lapses, and lists nothing as stale while `pnpm check` passes.
- Deliberately backdating one row in a scratch copy makes both the script
  and `pnpm check:freshness` name that row.
- **Done when**: a contributor who has never refreshed a table can do the
  2027 medical refresh from the runbook alone, and the check passes on the
  new rows without touching a rule.
