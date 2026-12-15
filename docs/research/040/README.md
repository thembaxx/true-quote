# QuoteDesk decision review · 15 December 2026

Local evidence for [plan 040](../../../plans/040-production-polish-and-launch-readiness.md). Previous production build from the b00c9ef workspace and the working candidate on Windows, Chromium 159.0.8154.6, reduced motion. All examples use synthetic inputs. No invitation links or customer records are needed.

## Reproduction and priorities

Run `pnpm build` followed by `node scripts/audit-040.mjs candidate`. The script opens an empty desk, reloads the [medical transcript](../../../tests/fixtures/medical-transcript.json), opens the first plan, asks about the catch, then asks whether a hospital is covered. Loan and car answers use [typed engine fixtures](../../../scripts/fixtures-040.mjs). Use the baseline argument only in a checkout running the previous build.

| Priority and finding                                                                   | Before                                                                            | Candidate                                                                                                                           | Expected behaviour                                                                         |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1 · Correcting one household input required finding the general editor                 | [Phone](baseline/360-light-answer.png) · [Desktop](baseline/1440-dark-answer.png) | [Phone](candidate/360-light-answer.png) · [Desktop](candidate/1440-dark-answer.png) · [Change adults](candidate/360-light-edit.png) | Choose the input in the receipt. Cancel returns focus. Confirm sends one request.          |
| 2 · A hospital follow-up repeated background conditions ahead of the return action     | [Phone](baseline/360-light-network.png)                                           | [Phone](candidate/360-light-network.png)                                                                                            | See the limitation, provider question and route back together. Keep assumptions available. |
| 3 · Grouped rand amounts could break across lines and the pinned loan label could clip | [Charge](baseline/360-dark-follow-up.png) · [Loan](baseline/360-light-loan.png)   | [Charge](candidate/360-dark-follow-up.png) · [Loan](candidate/360-light-loan.png)                                                   | Keep currency groups intact and show the complete label.                                   |
| 4 · The comparison lacked a private decision record                                    | [Original](baseline/1440-light-answer.png)                                        | [Phone](candidate/360-light-decision.png) · [Desktop](candidate/1440-light-decision.png)                                            | Reopen saved choices, compare a supported field, keep notes out of the report.             |

The [browser regressions](../../../tests/e2e/decision.spec.ts) cover an edited request with a simulated service failure, report privacy across a fresh session, a mixed follow-up and scenario removal. The edit check counts requests and inspects the confirmed input. A live pricing service is outside this fixture.

## Measurement

[Baseline](baseline/measurements.json) and [candidate](candidate/measurements.json) use five new browser contexts at 360 × 800 in light mode on unthrottled localhost. Each cold entry is followed by a warm reload with a stored answer. Times use the app’s editable and first verified marks. They measure readiness and restoration. They do not measure a physical keystroke or live model latency. Transfer sizes sum resource timing entries excluding the document.

| Measurement                  | Previous median | Candidate median | Previous worst | Candidate worst |
| ---------------------------- | --------------: | ---------------: | -------------: | --------------: |
| Editable, ms                 |           471.5 |            514.4 |          796.1 |           647.7 |
| Restored verified answer, ms |           512.1 |            550.4 |         1023.0 |           603.5 |
| Warm resources, bytes        |          17,333 |           17,380 |         17,333 |          17,380 |

Both time medians rose (+9.1% and +7.5%). They remain below the proposed 10% investigation threshold. Individual runs vary widely, so repeat under a controlled mobile profile before drawing conclusions. The candidate's median cold resource transfer was 719,763 bytes. Its median summed layout shift without recent input was 0 on cold entry and 0.026 on restoration. Baseline instrumentation did not include cold bytes or shift totals. All 14 samples in each build had zero horizontal overflow. No candidate request matched the resource filter. The candidate request check matches OCR, Tesseract, traineddata and splash paths. Hashed chunks require a separate bundle inspection.

The first candidate put the medical monthly price behind the dock at 360 px. After tightening horizontal spacing the two 44 px household controls fit beside the verification marker, restoring the price to the viewport. The audit checks the alignment before capturing the rest of the journey.

## Release status

The final repository checks covered 49,984 cases. All 720 unit tests passed, with 110 rerun after tightening the input limit and spacing. All 36 desk and partner Chromium journeys passed. Type checking, lint and formatting passed. The browser matrix passed 157 tests on the first run and skipped three. The remaining four passed on rerun after updating the obsolete native select locator to the plan picker. The candidate production build passed.

Run `node scripts/rehearse-040.mjs <previous-standalone-server.js>` after building. Two local processes shared a temporary SQLite store and acknowledged simultaneous votes as revisions 1 and 2. A replacement process read both choices. The owner ended the room and the previous standalone server returned HTTP 410 for the revoked invitation. The earlier server used workspace dependencies. All four health checks passed. The build exposed a configured contact channel. The standalone test processes had no configured model. This exercise only covers synthetic room state on a shared local filesystem.

Keep public launch on hold across categories. Operations owns health, reconnects and rollback. Product engineering owns failed saves. Data owners must sign off sources and effective dates. Keep diagnostics local and omit text, notes, file contents and links. Revert to the previous approved build on a missing restriction, incorrect price, privacy leak or failed evidence check. Check store integrity and revoked rooms after rollback.

Outstanding work includes a staging rehearsal with the intended storage topology, actual low-end Android and iOS keyboard and screen-reader trials, a five-person comprehension study, source and licensing review, POPIA approval and confirmation of the public contact channel. The paired captures cover the listed paths only. They do not certify every orientation, zoom, device, import or network condition.
