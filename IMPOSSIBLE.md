# IMPOSSIBLE

Things the assistant cannot honestly do yet, and things it could not do before.

The rule is simple. An entry is only "blocked" when a check proves the capability is
missing. When the check starts passing, the entry moves to Resolved in the same
change, or the check fails. That is what `pnpm check:impossible` enforces.

Each entry has a prose heading with a stable anchor and a machine entry in the list at
the bottom of this file. The prose explains why. The machine entry names the probe.

## Household year in one total {#household-year}

- **Task:** "What will medical aid, insurance and the loan cost our household over a year?"
- **Input:** one main member age, children, a monthly budget, and optionally a car or home to
  insure and a loan to repay.
- **Check that now passes:** `planHousehold` returns a numeric `annualTotalZar` with at least
  one priced part.
- **What changed:** `planHousehold` fans out to the three search engines, picks the cheapest
  line in each category and returns one monthly total and one annual total. The annual total
  is not twelve months of premiums: it includes the medical care gap and the credit initiation
  fee, and says so in its caveats.
- **Resolved:** 2026-12-04.

## Twelve months of care in one figure {#plan-year}

- **Task:** "What does this plan actually cost me over a year, not just in January?"
- **Input:** an age, children, and the expected year of care.
- **Check that now passes:** `planMedicalYear` returns `annualTotalZar` per plan, and every
  option's annual total equals its twelve premiums plus its out-of-pocket gap.
- **What changed:** `planMedicalYear` promotes `annualShortfall` into a search result, and
  `AnnualCostCard` renders the year total with the three figures that make it up. The verifier
  now re-derives the arithmetic, not just the source of each number.
- **Resolved:** 2026-12-04.

## Which hospitals are on the network {#network-list}

- **Task:** "Is my hospital covered on this plan?"
- **Input:** a plan, a hospital, and a procedure.
- **Failing check:** no tool returns a hospital or network field. `pnpm check:impossible`
  probes the search output for any hospital or network key and finds none.
- **Why it stays impossible:** the dataset is indicative premiums and cover percentages. A
  real network list is licensed per scheme, changes by year, and naming a hospital without it
  would be an invented fact.
- **Unlocks when:** a licensed network feed is loaded, with the scheme, plan, year and
  hospital id, and the assistant can cite the row it read.

## Price against a dated rate card {#live-rate-card}

- **Task:** "How current is this premium, and where does it come from?"
- **Input:** a plan and the date the comparison is made.
- **Check that now passes:** `pnpm check:impossible` finds `effectiveFrom`, `rateCardVersion` and
  `sourceUrl` in the search output, and `pnpm check:engines` fails once a row is more than a
  year past its effective date.
- **What changed:** every medical row now carries its scheme's published 2027 contribution,
  the effective date, the document version and the URL of the scheme's own rate table. The
  search output exposes them, so the assistant can name the rate card behind a figure. The
  premium no longer carries an invented age loading: contributions are community rated, as
  the Medical Schemes Act 131 of 1998 requires.
- **Still not claimed:** the figure is dated, not live. A new scheme year can supersede it
  between releases; the freshness check makes that visible instead of silent.
- **Resolved:** 2026-12-07.

## Rank across categories {#cross-category-rank}

- **Task:** "Rank everything by value, medical aid against car cover against the loan."
- **Input:** one budget and at least two categories.
- **Failing check:** no output carries a normalised unit such as cover per rand.
  `pnpm check:impossible` probes the insurance and credit outputs for a per-unit key and
  finds none.
- **Why it stays impossible:** a rand of premium buys a hospital admission, a car repair or a
  loan repayment. Ranking those is a judgement about what the household values, so the
  assistant sorts inside a category and leaves the trade-off to the reader.
- **Unlocks when:** a stated household objective converts cover into one unit, and that
  conversion is shown on screen rather than hidden in a ranking.

## Run the list

```sh
pnpm check           # grounding, engines, and this list
pnpm check:impossible
```

The list is data, so editing it is a code change with a failure mode: if a blocked probe
starts passing, the check fails and tells you to move the entry to Resolved.

<!-- impossible-list -->

```json
[
  {
    "id": "household-year",
    "status": "resolved",
    "probe": "household-year",
    "title": "Household year in one total"
  },
  {
    "id": "plan-year",
    "status": "resolved",
    "probe": "plan-year",
    "title": "Twelve months of care in one figure"
  },
  {
    "id": "network-list",
    "status": "blocked",
    "probe": "network-list",
    "title": "Which hospitals are on the network"
  },
  {
    "id": "live-rate-card",
    "status": "resolved",
    "probe": "live-rate-card",
    "title": "Price against a dated rate card"
  },
  {
    "id": "cross-category-rank",
    "status": "blocked",
    "probe": "cross-category-rank",
    "title": "Rank across categories"
  }
]
```
