# Adaptive comparisons · local release record

15 December 2026 · follows the [decision review audit](../040/README.md).

## How to try it

- Type “Personal loan of R50 000 over 36 months”. Choose the term, enter 39 and apply. Only that part of the draft changes. Sending remains a separate action. The controls support explicit rand amounts, counts of adults and children, and loan terms. Free text stays available for other requests.
- Drop a PDF, TXT or CSV on the composer or use the paperclip. Review the extracted row, check the source page and confirm the amount. Open a budget check and apply the reviewed value there. Imported amounts live in memory within the current desk. A branch switch or reload clears them.
- In a verified medical comparison open the GP question. Drag the plot or use the keyboard. The plotted difference is plan one's annual cost minus plan two's. The dashed line means equal costs. Visit counts are whole numbers from 0 to 24. Only premiums and the benchmark patient share for GP visits enter the calculation. This cannot predict other care or establish hospital membership.
- Enter a monthly limit in the budget check. See each catch before the amount over or under the limit. Adding a second constraint returns the matching offers with the relevant charges. A missing charge cannot meet a limit.
- In Settings, open your details and explicitly save a household shortcut. Only adult and child counts are stored. Focus a new empty draft and choose whether to reuse the counts. Remove the shortcut from the same settings panel. Tab-only mode suppresses reuse.
- Expand saved comparisons to see the number of replies, decision count and recent scenario names. A changed version or effective date on a recognised rate row flags an earlier comparison. Run a new comparison for updated figures. Old rows without source metadata cannot establish whether rates changed.

## Screens and measurement

[Phone entry](candidate/360-light-entry.png) · [Draft](candidate/360-light-draft.png) · [GP chart](candidate/360-light-chart.png) · [Desktop answer](candidate/1440-dark-answer.png) · [Decision](candidate/1440-light-decision.png)

Run `pnpm build`, then `node scripts/audit-040.mjs candidate --adaptive`. The script captures synthetic fixtures on localhost. The first five [samples](candidate/measurements.json) use a new browser context at 360 × 800 in light mode and a warm reload. Resource totals use browser transfer sizes without the document. Compare against the previous [candidate](../040/candidate/measurements.json). Browser readiness marks exclude real typing and network model latency.

RESULTS

## Release decision

Local-only. The live suite is excluded by request. No model provider, paid device service or external telemetry is needed for these checks. Source review, physical Android and iOS checks, user comprehension, staging persistence and legal approval remain release gates. A source version check cannot validate publisher data or replace that review. Keep personal values, drafts, document contents and room identifiers out of monitoring.
