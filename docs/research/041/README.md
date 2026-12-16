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

### Local results from 15 December

| Five 360 px trials       | Phase 040 median | Phase 041 median | Phase 041 worst |
| ------------------------ | ---------------: | ---------------: | --------------: |
| Editable composer        |           514 ms |           486 ms |          586 ms |
| Restored verified answer |           550 ms |           500 ms |          651 ms |
| Cold resource transfer   |    719,763 bytes |    684,384 bytes |   823,694 bytes |
| Warm resource transfer   |     17,380 bytes |     15,056 bytes |    15,056 bytes |

All 14 layout samples had zero horizontal overflow and zero matching OCR or splash requests. These are small local samples with substantial variation. The slowest restored answer took longer than the previous worst of 604 ms. Do not extrapolate these measurements to a live provider or a phone network.

The production build, type check, lint and formatting passed. All 28 targeted browser journeys passed across Chromium, mobile Chromium, WebKit and Firefox. Three additional Chromium checks passed for household consent, changed rates and budget gaps. The unit suite initially flagged duplicate sliders, a missing space in the accessible setup label and a Save button that remained active during exit. All 27 tests in the four affected and adjacent suites passed after correction. The single chart control was then rechecked on all four browser projects.

### 16 December follow-up

The composer limits hospital suggestions to medical comparisons and the GP comparison prompt to at least two plans. With a current payment entered, the budget view counts strictly lower monthly payments among the offers that meet all selected limits. Separate charges and restrictions remain visible. The captures above predate this follow-up.

The full local run passed 51,137 repository checks and 742 unit tests. The follow-up ran 14 focused unit tests, including the new suggestion guard. All six adaptive Chromium journeys passed on the production build without retries. The draft-edit case timed out once on the development server during a concurrent build, then passed in isolation. Type checking, lint, formatting and production build passed. Static assets totalled 1,623 KB gzip against the 1,700 KB budget. The largest file measured 359.1 KB against 380 KB.

## Release decision

Local-only. The live suite is excluded by request. No model provider, paid device service or external telemetry is needed for these checks. Source review, physical Android and iOS checks, user comprehension, staging persistence and legal approval remain release gates. A source version check cannot validate publisher data or replace that review. Keep personal values, drafts, document contents and room identifiers out of monitoring.
