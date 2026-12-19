# Intelligent UI for True Quote

A person asks which medical plan costs less if they visit the GP more often. The answer should let them change the visit count, see what changed, and understand the catch before they shortlist a plan.

**Recommendation — build a small decision layer on top of QuoteDesk.** Let the question determine which verified comparison, adjustment and evidence appear first. Keep the product identity, pricing, disclosures and permission to act under application control. Start with GP visits on two eligible plans. Test a rule-based version before paying for an extra model call.

**Scope.** This study covers the local `true-quote` working tree (HEAD `0dedd21` plus uncommitted changes), where the product also appears as QuoteDesk. It is a source review and proposed implementation plan. No production telemetry, live quotes, usability sessions or app test runs informed the conclusions. The worked example uses placeholders. The implementation estimates and thresholds below are planning proposals.

## 01 / What OpenAI actually built

[Andrew Chen and Ethan Kay’s engineering article](https://openai.com/index/how-we-built-intelligent-ui/) describes a system for composing answers. Its most important product decision is **how much interface a particular question deserves**. The two-city forecast example shows why. Repeating a complete forecast twice puts the work of comparison on the reader. Aligning just the relevant differences answers the question directly. For True Quote, the equivalent failure would be making someone remember two premiums, open two sets of terms and mentally reconcile different co-payments.

### What transfers

| OpenAI’s approach                                                                                                                | What to take into True Quote                                                                                                                       | What to leave behind                                              |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Markdown handles simple answers. Fixed cards suit familiar cases. Full HTML adds generation and mobile rendering costs.          | Use a short reply for scope questions, intake for missing facts and an interactive view only when a change could teach the user something.         | A mandatory dashboard for every request.                          |
| An MDX-like format combines Markdown, custom JSX primitives and JavaScript. Defaults reduce styling decisions and output length. | Give the planner a short list of semantic choices such as comparing costs or inspecting an exclusion. Let the renderer handle the visual defaults. | Model-written markup, monetary expressions and CSS.               |
| A server compiler can close incomplete markup and start asynchronous work before a response ends.                                | Prepare the comparison shell early. Resolve evidence as soon as a complete tool result exists.                                                     | Completing a partial financial record by guessing missing fields. |
| A sandboxed runtime reconciles updates, preserving local interaction. Native clients render the result.                          | Keep focus, input values and selections stable as later content arrives. Share one data contract across display modes.                             | A custom JS engine, mobile rewrite or WebView per answer.         |
| Specialized experiences can use HTML. OpenAI also describes isolation tests and extensive CPU optimization.                      | Use a reviewed, first-party simulator only where the existing renderer cannot express the task. Profile the full path.                             | Treating executable output as a routine extension mechanism.      |

The article reports that early workloads more than doubled server CPU use and that incremental CPU overhead fell to a low single-digit percentage by launch. That is **server CPU**, with no transferable latency target, token savings estimate or conversion result. The post establishes continuity while streaming. Restoration after a reload and proof that a quote can still be saved are separate problems. [Source and examples](https://openai.com/index/how-we-built-intelligent-ui/)

### How to judge the interaction

Take three examples from the article as design tests. A draft comparison needs an explicit baseline. A scaled recipe needs an input that changes several outputs together. A chart needs a way to inspect the exact point behind the trend. Applied here, those become a before/after assumptions view, an engine-backed scenario, and an accessible readout of a returned series. In each case the interaction should replace a calculation or a follow-up the person would otherwise perform manually.

**Public API boundary.** Treat the article as an architecture reference. The [Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs/) describes schema constraints with separate incomplete and refusal handling. [Function calling](https://developers.openai.com/api/docs/guides/function-calling/) connects a model to application tools. [Streaming](https://developers.openai.com/api/docs/guides/streaming-responses/) delivers incremental events. These are possible building blocks if the provider changes. None of those contracts supplies QuoteDesk’s verification, layout or state handling. Keep the existing provider path for the pilot.

## 02 / What True Quote already has

The biggest opportunity lies between the results and the screen. True Quote already chooses tools, computes costs, builds cards, and offers local adjustments. The question is whether the **right part** of that work is visible first for a particular request.

| Local evidence                                                                           | Current responsibility                                                                                                                                                                                           | Proposed change                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/api/generate-ui/route.ts`                                                       | Routes between gate, deterministic and model paths. Sends a catalog prompt on the model path. Pipes UI message frames to the browser and, where available, the journal.                                          | Preserve all three paths. Classify presentation separately from pricing. Keep the direct path usable without model credentials.                                                       |
| `src/lib/tools.ts`, `engine/`, `catalog.ts`                                              | Typed calls and a Zod-backed catalog. Some card props include both a formatted string and a numeric value.                                                                                                       | Bind the new presentation choices by reference. Derive the display and spoken value from one checked field and cadence.                                                               |
| `src/lib/deterministic-spec.ts`                                                          | Resolves a built spec, tries model titles and permitted leaf additions, then checks the combination. Strict builder-only mode can return null. Ordinary resolution can return the model spec if the build fails. | Keep the current resolver. Require a successful deterministic base and final verification for the new pilot. Preserve strict failure behavior. Test the ordinary fallback separately. |
| `src/components/AssistantReply.tsx`                                                      | Defers resolution while working or streaming. Converts the checked result into inline, decision, household and detailed views. Some suggestion choices inspect prompt wording.                                   | Centralize the choice of view and next action in a pure function. Leave the existing pending guard on priced content.                                                                 |
| `src/app/page.tsx`                                                                       | Builds and verifies the latest finished result for desk actions and previous comparisons. Handles reconnect and saved state.                                                                                     | Share a tested projection with the reply. Check consistency across independently built views before removing any duplicate work.                                                      |
| `src/components/registry.tsx`, `DecisionAnswer.tsx`, `InlineResult.tsx`, `OfferPair.tsx` | Existing component vocabulary and different levels of detail.                                                                                                                                                    | Arrange them through existing props and internal composition. Keep a single primary interaction in the answer.                                                                        |
| `src/lib/verify/grounding.ts`, `verify/fields.ts`, `src/app/api/decision/route.ts`       | Financial verification and a separate server decision path.                                                                                                                                                      | Prove that the selected product and assumptions correspond to the recorded result even if a local scenario changed.                                                                   |

**A constraint worth keeping.** The frozen inventory in `docs/PRODUCT_GOAL.md` lists nine tools and seventeen catalog components. `scripts/freeze-check.mjs` checks for drift. The pilot requires zero new catalog entries or pricing tools. If later evidence warrants one, change the inventory and decision log together and extend field coverage. A new internal selector does not require a new model-facing component.

**Design direction.** Plans 043 and 044 and `docs/mobile-first-desk-plan.md` already call for an integrated reply, a material catch first, one figure, one adjustment and a primary action. Keep that work. A new gallery, floating assistant, additional navigation or always-visible simulator would compete with the comparison. The design reference here is the repository’s recorded guidance and Squint research. The live Squint packs were unavailable.

## 03 / The first experience to ship

**“How many GP visits would make the other plan cheaper?”** The inline stepper answers one count at a time. The deeper `DecisionTools.tsx` already offers “Show first switch”. The proposed experience answers it directly, names the two plans being compared, and lets the person inspect the counts on either side. A second request, “What would my whole year cost?”, needs a different view even when the plans are identical.

### A phone-sized reading order

1. **Identify the pair and the scope.** Show the two scheme and plan names, the rate date and whether this view covers GP visits only. Use both plan names when the scheme is shared. Keep the original selected plan on the same side throughout.
2. **Lead with the catch.** Use the actual condition for each relevant plan. Keep a co-payment or network restriction visible before the financial result. A source link can explain a condition but cannot replace it.
3. **Answer the exact question.** For a switch question, emphasize the first count where the ordering actually reverses. For an ordinary cost question, emphasize the checked difference at the selected count. Label the scope beside the value. Preserve a tie as a tie.
4. **Offer one adjustment.** Give the existing stepper an accessible name, the current count, and a reset to the recorded assumption. For an exact crossing, offer a text action to inspect that count. Keep the original price visible and explicitly named whenever a preview is open.
5. **Choose one main action.** For an unchanged result use the existing comparison action. For an edited scenario that can be repriced, offer “Recalculate the full year”. Explain what assumptions will carry over. Keep secondary details, sources and alternate views in the reply.
6. **Close the loop.** On success, draw a new checked turn with the revised assumptions and a link back. If the full result differs from the GP ordering, explain which additional cost categories were included. Attribute the difference to an individual category only if the engine supplies that breakdown.

> **Copy test.** “These figures include premiums and GP visits only. Your full-year estimate also includes other care.” If the visitor cannot tell which amount will be saved, the design fails even when the arithmetic is correct.

### Try the state transitions

The accompanying HTML study includes a local demonstration. It deliberately contains no provider data or prices. Change the visit count before the simulated check finishes, then try late evidence, an unavailable result and a matching result. No action contacts a provider or changes True Quote.

### Visual rules for the existing desk

Use the existing body and figure styles, 16 px minimum body text and 44 px targets. Use neutral ink for rank, the catch token for material conditions, accent for an actionable choice, warning for blocked outcomes and verification green for checked facts. The current GP status uses `text-verify` even for a cheaper result. Test neutral ink there so “cheaper” does not acquire an implied endorsement. Preserve the spoken status and label every series in words.

At 320–430 px, keep a single reading column. Wrap names and switch paired values to labelled rows before text collides. At wider widths align comparable attributes in a table and keep the scope above both columns. No swipe should be necessary to discover a fee. Respect reduced motion, dark mode, keyboard operation and enlarged text. When expanding Compare all, move focus to its heading and restore it on collapse. Announce a settled change once, without reading the entire reply again. Use [WCAG 2.2](https://www.w3.org/TR/WCAG22/) for reflow, keyboard, focus, status messages and contrast checks.

The repo’s earlier medical measurements put the primary action bottom at 601 px on 320 × 720 and 667 px on 390 × 844. At 320 px only 9 px separated the secondary action from the composer. These are historical measurements from `docs/mobile-first-desk-plan.md`. Replace the existing suggestion with the relevant action before adding vertical space. Re-measure with long conditions, keyboard open and 200% text. Let the page scroll when necessary rather than clipping a condition.

## 04 / A vocabulary for decisions

Use these rows as test cases for the selector. A request can change the layout without changing the price engine. The sequence below prioritizes direct reuse and clarity of evidence, rather than anticipated traffic.

| Question                              | First useful response                                                                     | Interaction and boundary                                                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| “What does excess mean?”              | Short explanation from approved terminology.                                              | No request for household details. If the user means a particular policy, ask which one.                                                       |
| “Can you price this for my family?”   | Show the missing required detail via the existing intake gate.                            | Preserve supplied facts. Optional contact stays unchecked. Do not infer ages or dependants.                                                   |
| “When does the other plan cost less?” | Verified pair, catch and GP crossover when GP is the stated variable.                     | Show first switch and count before it. If the variable is unclear, offer GP-only or full-year scope.                                          |
| “What will a year of care cost?”      | `planMedicalYear` with premium, shortfall and annual total.                               | State event assumptions. Keep admissions at the engine default unless supplied. Mark any scenario that changes them.                          |
| “Is my hospital covered?”             | Applicable network evidence, or a direct statement that membership cannot be established. | Offer provider questions with the correct plan identity. A plan being priced is insufficient evidence of hospital access.                     |
| “What if I increase my car cover?”    | Excess or condition followed by indicative premium.                                       | Reuse `InlineInsuranceAdjustment` and match the same plan after cover changes. If unavailable, preserve the original and allow reset.         |
| “Can I lower my instalment?”          | Fee or obligation, instalment and comparable total repayment.                             | Link term to total cost using the personal or home loan engine. Show a difference only for the same principal and comparable terms.           |
| “What if I pay more on my card?”      | Payoff view with the returned duration and cost where available.                          | Distinguish a payment change from a requested limit. Use the returned balance series with an exact text reading. Avoid an invented goal line. |
| “Can our household afford this?”      | Existing household flow with scope and missing categories first.                          | Label a cheapest-line floor as partial where appropriate. Never rank unlike products as interchangeable.                                      |
| “What changed since I saved this?”    | Prior date, current date, matching product, changed assumptions.                          | Separate rate changes from input changes. If both changed, avoid assigning causation without a controlled rerun.                              |
| “Compare this uploaded quote.”        | Review extracted fields and uncertain items first.                                        | Keep imported values visibly separate from engine-checked values. Require confirmation before using extracted inputs.                         |
| “Can I save this?”                    | Review exactly which product and recorded monthly amount will be shortlisted.             | Preserve the existing proposal and confirmation checks. Explain that shortlisting does not activate cover or approve credit.                  |

### Selection rules

Apply hard gates first. A paused category, an unsupported request, missing inputs or an interrupted run must retain its existing recovery path. Next prefer explicit scope, named products and user-selected comparisons. Then use the active tool and evidence completeness. Only then use a suggested follow-up. A budget mention should not override a direct network question. A prior comparison should not silently supply an unrelated pair.

When someone asks for two tasks, answer the prerequisite first. For “Is my hospital covered and which is cheapest?”, show the network evidence gap before any ranking. If a separate price comparison is supported, offer it with the limitation visible. If no pair exists, show the single plan’s catch and invite a second selection. With multiple eligible pairs and no obvious referent, ask the user to select two. State “among these plans” and the dataset scope wherever ordering could be mistaken for a market-wide conclusion.

## 05 / Architecture and contracts

**Target model.** Keep the existing route and message stream. Add a pure, versioned presentation decision between verified evidence and the existing React components. Only the layout needs to vary. Each block that makes a claim must identify the evidence, scope and assumptions that authorize it.

```text
Question + explicit selection + confirmed assumptions
  → existing intake / unsupported / freshness / pause checks
  → deterministic path or model with permitted tools
  → typed engine results + message parts
      ├─ browser → resolve → verify → select view → React reply
      └─ journal → resolve → verify → recorded turn → decision checks
                                      ↑
Local edit → scoped preview → explicit rerun → new recorded turn
```

The two branches can complete at different times. A successful browser check allows the user to understand the result. Only the server can accept a decision. If the record is missing, keep the existing blocked response and explain how to rerun. Avoid showing a success confirmation optimistically.

### Three small modules

| Proposed file                | Inputs and outputs                                                                                                                                     | Constraints                                                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/answer-evidence.ts` | Finished parts, policy mode, existing spec and verification report → normalized read-only offers, tool inputs, caveats, source status and blocked IDs. | Keep it pure. Share resolution semantics with the journal and page. Missing metadata remains unknown. Do not bundle server storage into the client. |
| `src/lib/answer-plan.ts`     | Intent, permitted evidence references, active product selection and view capabilities → one ordered view plan plus a reason code.                      | No network or storage. Include a deterministic default. Reject unknown kinds, incompatible pairs, unsupported scope and missing fields.             |
| `src/lib/scenario-state.ts`  | Turn, ordered product IDs, scope, inputs, revision, editing and completion events → current draft and eligible actions.                                | Keep immutable baseline separate. Adapt `live/useLiveDraft.ts` for session restoration. Revalidate on restore and respect temporary mode.           |

### Example of the internal plan

```json
{
  "version": 1,
  "intent": "compare_gp_switch",
  "view": "pair",
  "scope": "premium_plus_gp",
  "subjects": ["selected", "comparison"],
  "adjustment": "gpVisitsPerYear",
  "detail": "first_switch",
  "primary": "review_annual_inputs",
  "reason": "explicit_gp_crossover"
}
```

These aliases refer to a validated ordered pair for this turn. They must resolve to different eligible medical product IDs with matching household context. The example is an internal selector output. A later model experiment should supply only an intent and candidate focus from allowlisted enums. The application fills scope, permitted actions and references. It owns labels, cadence, dates, conditions and formatting. No free-form claim, URL, script or monetary prop is accepted from the planner.

**Required checks before rendering.** Reject an invalid version, a cross-turn reference, missing catch, blocked product, stale evidence, ambiguous period or an unsupported operation. A presentation failure falls back to the existing checked view. A failed financial verification follows the existing blocked or recovery path. Never let a presentation fallback revive rejected evidence. Keep model explanations that imply “guaranteed”, “approved”, “covered” or “best” out of the trusted headline unless a specific approved rule and source support the statement.

### Where to wire it in

1. Extract the existing completed-turn resolution into a tested helper before changing behavior. Compare current and proposed results on gate, builder-only, model extras, malformed spec and aborted fixtures. Verify **both** resolved IDs and blocked status. Audit how the server’s builder-only mode reaches the browser since `runs.ts` passes the mode explicitly while the inspected reply calls the default resolver.
2. In `AssistantReply.tsx`, compute the plan beside the existing inline summary. Initially log only the reason and eligibility in a test harness. Replace the suggestion branch for eligible GP requests first. Preserve all other paths and the original deck.
3. In `DecisionAnswer.tsx` and `InlineGpAdjustment.tsx`, pass the explicit pair and controlled visits. Extract shared switch wording from `DecisionTools.tsx`. Avoid rendering a second independent switch control when the full tools open.
4. In `page.tsx`, keep submission, stop, reconnect and selection ownership. Publish the changed scenario through the existing refinement path only on explicit request. Verify typed inputs survive routing. If free text loses any required field, keep the review step and build a validated structured handoff before enabling one-tap reruns.
5. Use `runs.ts` and `decisions.ts` as independent checks. Replay the same parts through browser and journal in tests. Assert agreement on the eligible product, monthly amount, category, provider, name and completion state. A changed annual view must never be submitted as a monthly amount.

## 06 / State, streaming and trust

### The GP pilot in detail

Use `src/lib/engine/explore.ts` as the source of truth. `compareGp` uses monthly premiums and the benchmark GP member share, checks distinct products and accepts whole counts from zero through `MAX_GP_VISITS` (currently 24). It returns both annual values, the first tie, first strict reversal from the initial ordering, initial higher product and an identical flag. `visitCurve` supplies the signed gap. Keep the same left-to-right order when reading its sign.

| Engine outcome                       | What the reply should say or do                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Missing result                       | Explain that this pair cannot be compared on the available data. Keep the original comparison reachable.                             |
| Identical throughout                 | Explain that this measure cannot distinguish the plans. Offer to compare conditions.                                                 |
| Tie at zero, then separation         | Say they start equal and identify which is lower at the first unequal count. The initial sign is zero, so a null switch is expected. |
| Tie followed by reversal             | Label the tie count and the first strictly cheaper count separately. Let the user inspect either.                                    |
| Reversal without a whole-count tie   | Show the last count before the switch and the first after it. Avoid fractional visit claims.                                         |
| No switch within range               | Say “No change in order within the tested range.” Mention any end-point tie. Never claim “always cheaper”.                           |
| Selected count differs from original | Show the draft, original assumption and reset together. Preserve the user’s selection if the cheaper plan changes.                   |

**Full-year handoff.** Read the previous confirmed household and care inputs. In `src/lib/inputs.ts`, the annual schema describes defaults of four GP visits, two specialist visits and zero admissions. The inline component can initialize at zero when an initial value is absent. Distinguish an explicit zero from missing input. Do not let opening a stepper silently replace an annual assumption. Show any new defaults before a rerun, preserve other inputs including stated chronic spend, validate the complete request and call `planMedicalYear` through the existing flow. Check that both IDs returned before comparing them. A limited result set can omit an offer. Distinguish “outside returned results” from “unavailable” before making an eligibility claim.

### Stream in two releases

**Release one.** While `working || streaming`, keep the current priced tree closed. Show only known facts such as a user-entered count, a meaningful status and Stop. If the input is already clear, allow a local draft in a stable parent. An edit during the request changes the draft, never the request already sent. After completion, label the result with the submitted count and retain any newer draft alongside it. Enable the new projection only after completed-turn verification.

**Release two, conditional on measured delay.** If the gap between complete tool output and complete reply is material, introduce a versioned, server-validated read-only snapshot. Require complete rows, assumptions, catch, source and policy state for that scope. Never label partial rankings final. Keep shortlisting, share, export and final verification badges tied to the final checked record. Drop the snapshot on mismatch and explain the update. If a client cannot interpret the version, retain the existing skeleton. Skip this work if the wait is dominated by intake or model routing.

### State ownership

| State                    | Owner and lifetime                                   | Merge behavior                                                                                                             |
| ------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Original result          | Server record plus completed message parts           | Immutable. A rerun creates a new turn.                                                                                     |
| Selected pair and count  | Stable reply parent with session draft where allowed | Key by turn, scope and ordered IDs. Restore only if valid. Do not key by price, rank or incoming packet.                   |
| Generation progress      | Existing chat transport and status                   | A newer request supersedes previous output for the active view. Earlier results keep their own history.                    |
| Recalculation            | Request ID, revision and submitted input snapshot    | Accept only matching completions. If the draft moved ahead, retain it. An older result cannot clear newer edits.           |
| Presentation preferences | Existing reading and cadence controls                | Only switch periods when all visible values support that period. Never multiply an incomplete figure into an annual claim. |
| Shortlist                | Existing decision proposal and confirmation          | Bind the chosen row to its recorded turn. An edited draft cannot impersonate it. Make “save original” explicit if offered. |

**Failure recovery.** Stopping a stream leaves a stopped reply with retry. A connection loss may restore the original turn but must not duplicate a submission. If a product disappears after repricing, leave its name visible as unavailable and require a fresh choice. If a rate date changes during restoration, preserve the original as historical and require a fresh check before presenting it as current. Keep contact consent separate from every recovery action.

### Security and privacy

Treat uploaded files, extracted text, model selections and restored browser data as untrusted inputs. Validate them at each boundary. Keep file content out of instructions. Use fixed application actions with server-side authorization and explicit confirmation for consequential changes. Do not expose arbitrary fetch, HTML or executable callbacks to the planner. The [OpenAI workflow safety guidance](https://developers.openai.com/api/docs/guides/agent-builder-safety/) emphasizes checking data handoffs and review points.

Use synthetic fixtures for debugging. For pilot telemetry record coarse route, view, reason, outcome, timings and error class only. Exclude free text, medical details, amounts, identifiers, uploaded content and contact data. Use short-lived random correlation keys only where needed. Review existing deletion, temporary-session and storage behavior before adding any event. Verify durable journal configuration across instances and the published contact channel before enabling real saves. This is a design review, not a legal compliance assessment.

## 07 / Delivery plan

These are indicative engineering days for one engineer familiar with the code, with design and QA support. Validate after the first replay exercise. Recruiting users, refreshing datasets and external reviews are outside the estimates.

| Stage                                | Work and owner                                                                                                                                                               | Exit condition                                                                                                                                       |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 · Baseline, 1–2 days               | Engineering and design capture the current medical flow at five widths, collect synthetic parts and time each route. Include both the inline stepper and deeper switch tool. | A replay reproduces existing behavior and timing. Differences between browser and journal are documented.                                            |
| 1 · Evidence, 2–3 days               | Engineering extracts shared projections and tests current resolver modes. Trace proposal and confirmation.                                                                   | No new UI. Fixtures show the same eligible products and amounts across reply, desk and recorded evidence. Resolve any discrepancy before continuing. |
| 2 · Adaptive GP reply, 3–5 days      | Design and frontend implement pair choice, shared switch output, scoped labels, controlled draft, reset and full-year review.                                                | All GP cases above pass. The original flow remains available under a flag. No new model turn for local edits.                                        |
| 3 · Handoff and resilience, 2–4 days | Backend and frontend validate submitted scenarios, replay stop and reconnect, test missing data, historical restore and blocked decisions.                                   | No stale response overwrites a draft. A changed scenario reaches a new verified record or stops safely.                                              |
| 4 · Pilot, 2–3 days plus observation | Product and QA run comprehension tasks, inspect timings, then enable a small eligible cohort.                                                                                | Hold or expand using the gates below. Rollback rehearsed.                                                                                            |
| 5 · Expansion, estimate per category | Reuse the selector for insurance cover, then loan term and card payoff. Treat household comparisons and imported quotes as separate reviews.                                 | Each category has a clear question, authoritative fields, failure state and baseline comparison.                                                     |

**Pilot envelope: 10–17 engineering days.** Prioritize the pair selector and the verified rerun. Defer progressive financial snapshots, new tools, new providers, model-written programs and new native clients. If the rerun cannot preserve typed inputs in this window, release the scoped read-only comparison with the existing review flow and keep direct rerun disabled.

### First implementation tickets

1. **Pin the behavior.** Add replay fixtures to the existing decision, inline and journal suites. Include one plan, two plans, a pair chosen out of rank order and a medical result with a missing GP benchmark. Capture which view wins today.
2. **Make the pair explicit.** The inline component currently finds the first other same-category offer. Add a tested pair resolver so an explicit second selection wins. Never silently substitute the next result for a named plan.
3. **Share the answer.** Extract the decision logic for switch, tie and identical outcomes. Use it for the inline and expanded versions. Assert the same wording, units and selected count across both.
4. **Handle change.** Integrate the existing session draft mechanism. Test opening details, closing them, reloading, editing during a run, switching pairs, resetting and restoring a temporary session.
5. **Protect commitment.** Reprice through existing typed tools, check input equality, and keep the original proposal distinct. Confirm that exported, spoken and copied content describes the same scope as the visible answer.
6. **Evaluate the selector.** Run explicit GP questions, general medical questions, hospital-access questions and unrelated credit questions through old and new paths. Record false activations and misses. Expand only after reviewing them.

### When a model earns a larger role

Start with deterministic routing for explicit selections and supported intents. Build a held-out set of ambiguous, abbreviated and multi-intent questions, including South African terminology and any languages the app actually supports. Ask reviewers to label the useful presentation, unacceptable claims and acceptable fallback before running experiments.

If rules miss enough valid cases, request a compact focus hint during an existing model turn. Compare its performance with the deterministic selector on the same examples. Reject unknown output and ignore late suggestions after the user has interacted. Do not add a second model call to deterministic turns by default. Measure total input and output tokens, added latency, repair attempts and cost per correctly completed task. A shorter payload is only useful if people still choose correctly.

## 08 / How to decide whether it works

### Test against today’s best flow

Compare the current reply **with DecisionTools available** to the adaptive reply. Give participants equivalent tasks in alternating order with different pairs. A first round of six to eight participants can reveal usability problems. Use a larger measured pilot for a rollout decision. Include people using narrow screens, slower connections and assistive technology. Use synthetic household fixtures.

| Task                                                 | Correct outcome                                                                       | Failure worth investigating                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Find the first GP count at which the order reverses. | Names both plans, exact whole count and any separate tie.                             | Confuses equality with reversal or answers for the wrong pair.                                |
| Explain the yearly figure to someone else.           | Distinguishes GP-only cost from full-year cost and identifies the material condition. | Treats the preview as a complete cost or live provider price.                                 |
| Edit during a slow reply, then restore the original. | New count survives. Reset restores the submitted value.                               | Focus jumps, value snaps back or a stale response wins.                                       |
| Review the full year and shortlist a plan.           | Identifies which result was recorded and saves the intended row without contact.      | Original saved as edited, contact perceived as required, or shortlist mistaken for enrolment. |
| Ask about an unsupported hospital.                   | Recognizes the unknown and finds a way to verify it.                                  | Interprets lack of evidence as covered or excluded.                                           |

### Proposed launch gates

- **Hard stop.** Zero accepted mismatched decisions, invented financial facts, silently substituted products, unlabelled indicative quotes or contact gates in the release suite. Any observed production instance disables the affected view immediately.
- **Correctness.** Require all labelled safety cases and exact arithmetic fixtures to pass. Check every whole GP count from 0 through 24 for each fixture pair. Reverse pair order and confirm the signed gap flips, ties remain ties, and costs stay with their products.
- **User benefit.** Aim for at least a 10 percentage point gain in correct scope-and-catch recall, or 20% faster median correct completion with no loss of comprehension. Define success before launch. Estimate the necessary cohort from baseline rates and report uncertainty. Do not declare a win from the first interviews.
- **Responsiveness.** Proposed budgets are p95 under 100 ms for a local edit to update the display on the target phone, zero model calls per step, and no more than 10% regression in p95 time to first checked answer within the same route. Measure warm and cold runs separately.
- **Reliability.** Track eligible turns, selector fallbacks, verification reverts, interrupted sessions, decision blocks and successful reviews by route. Use eligible turns as the denominator for activation and fallback rates. Investigate any increase in verification failures before expanding.
- **Accessibility.** No page overflow at 320, 360, 390, 430 and 1280 px. Check large text, dark mode, reduced motion, keyboard-only interaction and a screen reader. Confirm the composer does not cover the active control.

### Verification and rollback

Extend `tests/unit/explore.test.tsx`, `inline-adjustments.test.tsx`, `decision-reply.test.tsx`, `decision-route.test.ts` and `decisions.test.js`. Add a shared fixture replay for journal and browser. Follow the repo’s e2e skill for app browser tests. Use the existing commands below during implementation. These are proposed checks, not results of this study.

```sh
pnpm typecheck
pnpm lint
pnpm check:freeze
pnpm check:coverage
pnpm check:grounding
pnpm check:decisions
pnpm check
pnpm eval:agents
pnpm test:e2e:fast
```

Run the full relevant browser journeys even when the changed-file filter omits them. Exercise the project’s routing and UI evaluations with approved fixtures and configured test providers. Instrument request accepted, tool complete, answer checked, first interactive display and decision acknowledged. Keep server processing and browser elapsed durations separate. Use the timings to decide whether streaming work is worthwhile.

**Rollout.** Start in replay, then staff-only, then 5%, 25% and 100% of eligible GP comparisons. Hold each step until the correctness review and sample requirements are met. Use a proposed view-specific flag in addition to existing category controls. Turning it off restores the original reply without rewriting recorded turns. On failure, retain only permitted diagnostic information, reproduce with a synthetic fixture, add a regression test and repeat the prior stage.

## 09 / Decision record and sources

**Approve first:** one question-aware GP response using the existing engines and components. **Decide after the pilot:** whether ambiguity warrants a model hint, whether waiting warrants an early snapshot, and which category should follow. **Keep out of scope:** generated executable UI, unrestricted actions, new pricing formulas and a wholesale redesign.

The strongest evidence for this approach is already in the app. The price engine can compute the answer, and the deeper comparison tools can show it. The first experiment is whether bringing that answer into the conversation at the right moment helps people make a better-informed choice.

### Reading map

- [OpenAI engineering study](https://openai.com/index/how-we-built-intelligent-ui/) — original design experiments, response format, compiler, sandbox, platform rendering and performance discussion.
- [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs/), [function calling](https://developers.openai.com/api/docs/guides/function-calling/) and [streaming](https://developers.openai.com/api/docs/guides/streaming-responses/) — public implementation primitives and their limits.
- [Workflow safety](https://developers.openai.com/api/docs/guides/agent-builder-safety/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/) — review of handoffs and accessibility acceptance criteria.
- Local product evidence includes `AGENTS.md`, `docs/PRODUCT_GOAL.md`, `docs/mobile-first-desk-plan.md`, `plans/044-ack-card-grammar-full-implementation.md`, `docs/research/squint-content-research.md` and `src/app/globals.css`. Code references throughout are relative to the True Quote repository. The working tree can move independently of the cited commit.
