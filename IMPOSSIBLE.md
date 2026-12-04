# IMPOSSIBLE.md

What the agent tried and could not do yet. Each entry keeps the task, the input
it got and the check that failed, so a model bump or a sharper check can be
measured against the same bar instead of a memory.

Re-run an entry when a new model ships, when the check gets sharper, or when a
tool starts returning data it did not have. Most things land here because the
task was underspecified, not because the work is impossible.

## Household year in one total (2026-12-02)
- Task: "Compare medical aid, gap cover and a loan for my house of four and tell me the cheapest 12-month total."
- Input: two adults, two children, R5 000 a month across categories, R40 000 loan over 24 months.
- Failing check: the answer must show one rand total across all three categories, built only from tool results.
- Why: each tool prices one category. Nothing joins them into a household budget, so the model either invents the total or refuses it. The refusal is correct today.
- Unlocks when: a household tool returns a monthly and annual total per category mix.

## Which hospitals are on the network (2026-12-02)
- Task: "Is my hospital covered on Discovery Essential Smart?"
- Input: a hospital name and a plan id.
- Failing check: the answer must cite the network list of the scheme that owns the plan.
- Why: the dataset is a premium and cover table. Networks, hospital counts and provider lists are not in it, and the system prompt tells the agent to say so.
- Unlocks when: the plan dataset carries a network reference and a source URL per plan.

## Price against the live rate card (2026-12-02)
- Task: "What does Bonitas BonStart Plus actually cost for a 34-year-old and two children?"
- Input: age, dependants, scheme and plan.
- Failing check: the premium must equal the scheme's current published rate card for that age band.
- Why: the app prices from a static indicative 2025 table with a synthetic age loading (x0.85 under 35, x1.3 from 55). It is honest about that in the fine print, but it is not the scheme's number.
- Unlocks when: a rate card feed exists, or a check can diff our figure against a fetched scheme rate table.

## Rank across categories (2026-12-02)
- Task: "Which is better value: hospital cover for R2 210 or life cover for R2 210?"
- Input: one medical plan and one life plan, same monthly premium.
- Failing check: the ordering must show cost per unit of cover, not cost per month.
- Why: the cards rank on monthlyZar only. There is no normalised measure across categories, so any cross-category ranking is judgement dressed up as arithmetic.
- Unlocks when: a per-category unit of cover exists in the data and in the catalog props.