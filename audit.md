# True Quote | Intelligent UI implementation audit

**Recommendation — hold the GP pilot.** The implementation can change the scope and monetary inputs of a full-year request. A separate regression lets an unfinished response supply a priced deck. Both need regression tests before wider use. The GP feature flag alone cannot undo the streaming change.

**Review boundary.** Review began with a clean local working tree at `42a1cab`. Compared `677a596...42a1cab` (24 files, commits `c571ffa` and `42a1cab`) against the original `plan.md`. The intervening workload commit was excluded. File references are relative to the True Quote repository at that revision. No app source was changed for this review.

**What to keep.** The implementation reuses the cents-based engine, shares tie and reversal explanations across two views, gives both series full names, uses neutral ink for cost differences, and preserves explicit zero counts in the handoff helper. It keeps the catalog and decision endpoint unchanged. The principal gaps occur when the UI assembles evidence, chooses products and submits the next request.

## Reproductions

These are local function-level replays with synthetic input and the existing medical fixture. They demonstrate behavior at the indicated boundaries. They do not establish that a customer saw an incorrect price or that a prohibited shortlist was accepted.

| Probe                                                                                                                                                                                     | Observed                                                                                   | Required regression assertion                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run `confirmedAnnualInputs → composeAnnualRerun(…, 7) → parseIntent([text])` on an annual request for two adults and two children aged 8 and 9, chronic spend 1234.56 and budget 3456.78. | Routed values were 1234 and 3456.                                                          | Preserve both amounts to the cent, or reject unsupported precision before presenting the action. Test zero and amounts below one rand.                                |
| Same path with zero children, Bonitas, hospital-only, limit 2, GP count 4.                                                                                                                | The new call contained the children and care counts. Provider, tier and limit were absent. | Preserve constraints through a real multi-turn replay. If widening the search is necessary, explain it before submission and retain the original pair for comparison. |
| Prepend earlier submitted details for three adults and R765 chronic spend to a rerun with only zero children specified.                                                                   | Both old values reappeared in the routed arguments.                                        | Define whether each missing value is intentionally inherited. Reject a mismatch with the reviewed baseline. Test earlier conflicting profile and chat data.           |
| Run `readAnswerEvidence` on `tests/fixtures/medical-transcript.json`, message 1, with `buildSpecFromParts` and `pending: true`.                                                           | Non-null spec, five offers, null verification report.                                      | No priced spec or offers available to the renderer until completion. Check every prefix of the stream and a complete set of parts while still busy.                   |

## Standards

### S1 · High · Failed pair resolution can disappear

`src/components/InlineGpAdjustment.tsx:114–124,200–205` returns null on failed pair resolution. Its later “outside returned results” branch tests two IDs drawn from the very list being checked. A missing requested plan cannot reach that recovery message. Preserve the requested IDs and show which one is missing with a way to choose another or retry. This follows `AGENTS.md` and `docs/mobile-first-desk-plan.md` on unavailable data and next steps.

### S2 · Medium · Decision text is too small

`InlineGpAdjustment.tsx:171,201–205` styles the crossover explanation and recovery instructions as captions. The caption token in `src/app/globals.css:115` is 14 px. Treat these as body copy under the project’s 16 px minimum. Measure the long two-plan case at 320 px and 200% text before cutting content.

### Design and maintainability judgments

- **S3.** The parallel field lists in `src/lib/annual-handoff.ts:20–31,45–63,83–101` make omissions easy. Derive the request type from the actual schema and validate an updated copy of the canonical inputs. Keep user-facing formatting outside the transport.
- **S4.** The handoff props cross three component boundaries. `AssistantReply.tsx:249,262–270,486–488` sends them to a decision branch that handles medical search while the annual inputs require a different tool. Represent the available action as one optional object. Decide explicitly which views can request a full-year calculation.
- **S5.** `src/lib/answer-plan.ts:126–139` emits a fixed annual-review action, but `AssistantReply.tsx:231–249` uses only the view and supplies no GP outcome. Either make the plan govern detail and action selection or simplify it to what the app actually consumes.

## Spec

### P1 · Release blocker · A GP edit can change other pricing inputs

The plan requires preserving confirmed assumptions. `src/lib/annual-handoff.ts:66–121` formats values for reading and sends them back as text. The parser in `src/lib/intent.ts:139–146,179–183,236–295` reads amounts and combines history. “Compare all plans” explicitly clears a tier. Provider names may be recovered from conversation history, so the failure depends on context. `src/app/api/generate-ui/route.ts:203–209,354` passes user history to this path.

**Fix.** Carry the source turn, ordered pair and edited count through a validated action. On the server retrieve the confirmed source inputs, apply only the requested change, validate the actual payload and check the normalized result. Show the user the assumptions and differences before submission. Keep direct rerun disabled if exact preservation cannot be proved. The existing whole-rand tests in `tests/unit/annual-handoff.test.ts` miss this.

### P2 · Release blocker · The pending guard moved too late

`src/lib/answer-evidence.ts:111–119` resolves the spec before checking pending status. The original reply explicitly returned null while busy. `AssistantReply.tsx:167–172,575–607` can set showDeck when showInline is false and pass the spec to Renderer. `DeckSlot.tsx:23–39` hides its placeholder when children exist. Blocking a shortlist is a separate safeguard and remains important.

**Fix.** Short-circuit priced resolution while pending and guard the renderer independently. Retain only safe progress metadata. Test streaming and submitted states, aborted and malformed parts, final success and a failing final check. Assert the absence of price text, interactive offers and premature success badges in the rendered reply. This path is shared with other product categories.

### P3 · High · Pair selection and rerun identity are incomplete

The plan requires an explicit pair, clarification if ambiguous, and both original IDs checked after recalculation. Neither `DecisionAnswer.tsx:213–225` nor `InlineResult.tsx:168–177` passes the supported secondId. `gp-comparison.ts:101–106` chooses the first compatible alternative. `annual-handoff.ts:117–121` carries neither ID to the next turn. The existing eligibility check occurs before submission. No automatic link back or scope-change explanation accompanies a new ordering.

**Fix.** Start with three eligible products A, B and C. Select A and C. Reorder results to B, C, A and require A and C in their original positions. Remove C and require a specific outside-results message. Distinguish a limited result from an unavailable plan and retain the original row for review. Never pick B silently.

### P4 · High · Scenario state is tested in isolation

`scenario-state.ts:93–126` implements submission and completion transitions. No production caller invokes them. `InlineGpAdjustment.tsx:75–97,190–193` keys drafts by all offers in one mode and relies on parent state in the other. The callback dispatches text without a request ID, revision, ordered pair or parent turn. `AssistantReply.tsx:304–314` removes the annual adjustment once the turn is no longer latest.

**Fix.** Give the active scenario one owner. Keep a submitted snapshot and editable draft distinct. Test a delayed run at five visits, an edit to six, a second run and late delivery of the first result. Also cover stop, reconnect, reset, product changes, reload and temporary mode. Confirm the review screen names the recorded product, amount, scope and count. The missing orchestration does not by itself prove that the server accepts a wrong shortlist.

### P5 · Medium · Two views can tell different stories

`DecisionTools.tsx:255,993–1003` has independent GP controls from `DecisionAnswer.tsx:85–107` and `InlineGpAdjustment.tsx:75–115`. `OfferPair.tsx:29–38` has its own selected IDs. Shared wording does not synchronize the pair or count. The inline view gives a statement without the planned action to inspect the crossover.

**Fix.** Pass the same controlled pair and count to all views. Add an inline action to inspect the switch and the previous count. Preserve focus, condition text and original assumption on reset. Compare the spoken, copied and exported answer against the visible scope.

### P6 · High · Pilot defaults to broad activation

`answer-plan.ts:148–171` gives most otherwise eligible medical requests the GP crossover plan by default. `view-flags.ts:10–12` passes the public value or “1” to the parser. Changing only the server variable documented in `kill-switch.ts:61–77` cannot deactivate this client path. There is no cohort assignment in this diff. This describes the code default, not observed production exposure.

**Fix.** Default to off, start with explicit GP questions and test the false-positive set against annual, network, budget and general medical prompts. Use a single effective deployment configuration with a staff cohort and tested rollback. Record only coarse reason, view, latency and outcome. The flag should restore a known-good reply, including its loading behavior.

### P7 · High · The journal parity test does not exercise the journal

`tests/unit/fixture-replay.test.ts:13–21,48–53` compares one successful fixture using the same default resolution function twice. It never records a turn or asks the decision service to propose and confirm it. `runs.ts:171–195` explicitly passes builder-only policy. `AssistantReply.tsx:128–133` and `app/page.tsx:818–832` omit it. This is an unclosed policy gap from the original application. A successful replay cannot establish equivalence under strict mode.

**Fix.** Replay real frames into an isolated journal and render the same transcript. Compare permitted IDs, cents, provider, category, completion and blocked status. Include strict mode, failed deterministic builds, invalid model additions, changed sources, aborted streams, missing journal and stale decisions. Test both rejection and successful confirmation.

## Release sequence

1. Restore the pending guard. Disable direct annual reruns until the request round-trips without changing any other input. Verify rollback on a clean build.
2. Bind the requested pair, scenario revision and source turn end to end. Add the negative journey tests before expanding the UI.
3. Unify the controls, make the selector use real capabilities and add assumption review. Fix text size and verify phone layout, keyboard focus, screen-reader output and reduced motion.
4. Collect baseline and pilot evidence. Compare scope recall and task success against the existing deeper tools. Measure local-edit p95, first checked answer and false activations. Gate each cohort on the thresholds in `plan.md`.

The plan explicitly defers progressive financial snapshots, model hints and category expansion until measured need. Their absence is appropriate. The modified browser test in `tests/desk.e2e.ts:1205–1212` opens an existing disclosure. It does not demonstrate the new GP journey.

## Repeat the boundary checks

Run from the repository root in PowerShell. This uses the project's own module loader and fixture. It reads local files and prints projected data without saving a quote.

```powershell
@'
import fs from "node:fs";
import { buildSpecFromParts } from "@json-render/react";
import { readAnswerEvidence } from "@/lib/answer-evidence";
import { confirmedAnnualInputs, composeAnnualRerun } from "@/lib/annual-handoff";
import { parseIntent } from "@/lib/intent";

const fixture = JSON.parse(fs.readFileSync("tests/fixtures/medical-transcript.json"));
const parts = fixture.messages[1].parts;
const evidence = readAnswerEvidence({
  parts, modelSpec: buildSpecFromParts(parts), pending: true
});
console.log("pending", !!evidence.spec, evidence.offers.length, evidence.report);

for (const inputs of [
  { children: 2, childAges: [8, 9], adults: 2,
    chronicMonthlyZar: 1234.56, maxMonthlyBudgetZar: 3456.78 },
  { children: 0, providers: ["Bonitas"], tiers: ["hospital-only"],
    limit: 2, gpVisitsPerYear: 4 },
  { children: 0 }
]) {
  const base = confirmedAnnualInputs({tool: "planMedicalYear", inputs});
  const text = composeAnnualRerun(base, 7);
  const old = "- chronicMonthlyZar: R765\n- adults: 3";
  console.log(inputs, parseIntent([text]), parseIntent([old, text]));
}
'@ | node --import ./scripts/lib/alias-hooks.mjs --input-type=module
```

## Verification record

- **Passed** — `pnpm typecheck`. The full `pnpm check` passed 9 scripted checks covering 64,641 cases and 976 tests in 111 files. The run printed a simulated-browser scrollTo warning. A separate run of the eight changed unit files passed all 80 tests, a subset of the 976.
- **Independent probes** — the pending and rerun checks above reproduced gaps outside the assertions in the passing suite.
- **Limitations** — later uncommitted styling and component edits appeared during testing, including globals.css, IntentBar and several pricing cards. They were left untouched and outside the reviewed commit range. The test run used the shared working tree. No production traffic, live provider calls, browser journey suite, device measurements or participant study was used. The review establishes a pending rendering path in source and a populated pending projection in replay. It does not measure the duration or visibility of an intermediate browser frame.

**Summary.** Standards review found two documented issues and three maintainability concerns. The most consequential is silent failure when a requested pair cannot resolve. The plan review found seven gaps. The highest priority is preserving exact pricing inputs and closing the pending rendering path.

## Implementation work order

The findings above describe commit 42a1cab. The following work is scoped to the GP pilot. The default release remains off until the acceptance gates pass.

| Order                 | Owner and change                                                                                                                                           | Acceptance and rollback                                                                                                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · P2, P7            | Rendering and journal. Stop resolving pending prices, propagate strict mode with the response, align page and reply resolution.                            | Replay a busy turn, an abort and strict results. A busy turn exposes no deck. Confirm a valid row and reject a changed price in an isolated journal. Keep these guards even when the pilot is disabled. |
| 2 · P1, S3            | Server. Replace the formatted-text rerun with a typed request bound to a checked source, its inputs, chat and products. Change only GP visits.             | Replay cents, zero, filters, conflicting history and altered inputs. Reject invalid or unavailable evidence without routing to the model. Disable reruns if the source cannot be authenticated.         |
| 3 · P3–P5, S1, S2, S4 | Client. Share a pair and count across views, retain request identity, show conditions and assumptions, and resolve the requested IDs in the returned rows. | Test A/C with reordered and missing rows, edits during a request, ties, reset, reading and temporary sessions. Keep the original turn and offer recovery for missing data.                              |
| 4 · P6, S5            | Rollout. Use one server policy with explicit activation, scope the selector to GP intent and preserve the standard view.                                   | Verify absent, invalid, off and enabled modes, including unrelated requests. Exercise rollback before expanding beyond a controlled deployment.                                                         |
| 5 · Release evidence  | Engineering and product. Run type, lint, unit and integration checks, then the phone and comprehension studies in plan.md.                                 | No mismatched decision or input drift. Only expand once evidence meets the measured gates. Do not enable a public rollout in this change.                                                               |
