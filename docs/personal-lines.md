# Personal lines · offline evaluation

See the [Phase 3C sandbox investigation](research/phase-3c-sandbox.md) for outstanding partner evidence and the first authorised run.
The [Phase 3C.4 contract review](research/phase-3c4-contracts.md) covers observed Nedbank payloads, three-way verification and the evidence needed before sandbox access.

Run `pnpm insurance:personal-lines` without keys or customer information. It reads the [recorded response](../tests/fixtures/insurance/nedbank-quote.json) and checks the two documented items, one policy total, blocked contents request and an independent underinsurance example. No quote application, lead, acceptance or network call occurs. The customer desk, saved comparisons and household totals use their existing paths.

## 3C.1 through 3C.3 · Rehearse a quotation offline

Run `pnpm insurance:rehearse` with Node 26. The CLI runs fixed synthetic cases without credentials or arguments, with Node's [network permission](https://nodejs.org/api/cli.html#--allow-net) withheld. CI runs it separately from the regular Node 24 checks. Run `pnpm exec vitest run tests/unit/rehearsal.test.ts` for the complete fault suite. No insurer endpoints or customer routes are registered.

| Case                           | Expected evidence                                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Motor and buildings separately | Each trace has one application, one risk, one quote and a verification read.                               |
| Bundle                         | Both risks belong to one application. One policy reconciles against the separate schedule.                 |
| Contents                       | The example adapter has no contents code. Preflight stops before the first write.                          |
| Expired or partial             | An expired quote or incomplete asset set stops before verification.                                        |
| Lost quote reply               | The write is reserved. Explicit recovery uses three lookups and zero new writes, then verifies the result. |

**3C.1** · The [workflow](../src/lib/insurers/rehearsal/workflow.ts) binds a run to the adapter, issuing entity, contract edition, reference catalog, risk revision, cover start, scope and ordered assets. Only application, risk and quote writes are available. Each risk must have a supported code and a unique item binding. An opaque prerequisite flag stands in for reviewed test data and score availability.

**3C.2** · The [scripted adapter](../tests/fixtures/insurance/scripted.ts) constructs the receipt and comparison record separately before dispatch. Both use synthetic inputs from the same test factory. This exercises mismatches without establishing independent insurer provenance. The workflow requires an active quote, a separate verification response, no-lead confirmation, exact identity and policy agreement, an excess rule for every peril, and a shared incident rule for bundles. It reuses the [first-year calculation](../src/lib/engine/personal-lines.ts), checks the annual cents and instalment count, and rechecks the exclusive expiry boundary after verification. A previously confirmed issuer, reference and revision cannot silently acquire new terms in the same journal. A pass always remains a simulation. Diagnostics omit IDs, raw errors, premiums and customer data.

**3C.3** · The [SQLite journal](../src/lib/insurers/rehearsal/journal.ts) reserves a unique run and operation index before each dispatch. It stores fingerprints of synthetic data. The CLI uses a fresh in-memory journal for repeatable demonstrations. The restart tests reopen a temporary file while the simulated insurer retains its records. A normal repeat stops as a duplicate. Explicit recovery requires the original run ID, identical inputs and the same journal. It looks up every reserved step by its pre-dispatch ID and can continue with never-reserved steps. A missing result leaves the outcome unknown. Never change the run ID to resolve uncertainty.

**Adding a scripted insurer** · Implement `RehearsalAdapter` in a separate fixture module. Declare supported codes per line, map responses to the strict application, item and policy contracts, and implement distinct operation lookup and quote verification. Supply a deterministic clock and an independently prepared expected schedule. Exercise the [same failure cases](../tests/unit/rehearsal.test.ts) before adding a fixed CLI case. Keep host selection, credentials and live distribution outside this workflow.

**Limits** · Protection is scoped to one shared journal and stable logical run IDs. A fresh database or new run cannot deduplicate previous submissions. The local SQLite harness provides no distributed coordination. A real transport still requires partner-confirmed recovery semantics, authorised test records, a verified schedule, side-effect evidence and operational storage controls. Keep the public Nedbank fixture separate from synthetic billing and validity.

## 3A · Reconcile the evidence

[Nedbank Short Term Insurance](https://apim.nedbank.co.za/docs/short-term-insurance-api), **Create Quote → Response**, checked 29 December 2026. The fixture records the observation date. An API contract version still needs confirmation.

| Item     | Premium | Sasria | Including Sasria |
| -------- | ------: | -----: | ---------------: |
| Motor    | R293.42 |  R2.02 |          R295.44 |
| Building | R341.69 |  R3.63 |          R345.32 |

The two items and R0.00 policy fee reconcile to **R640.76** with a difference of zero cents. This is one example policy. Neither row establishes what standalone cover would cost. The receipt has no verified frequency, expiry, accepted cover, excess schedule or right to publish. Annual and monthly amounts stay null. The fixture supplies no contents price.

[reconcileNedbank](../src/lib/insurers/nedbank.ts) takes a raw response and explicit local asset-to-item bindings. The script knows the example's bindings only. Require confirmed correlation before adapting any new response. Decimal ZAR converts once into integer cents. The decoder rejects failed or missing items, unexpected fields, mismatched types, duplicate references, nonzero fees with unknown inclusion rules and unexplained differences. It emits no bank reference.

## Compare complete selections

Use synthetic data only. In PowerShell, run `Get-Content -Raw scenario.json | pnpm insurance:personal-lines --compare` with a JSON object containing `request`, `left`, `right` and `now`. The [typed contract](../src/lib/engine/personal-lines.ts) defines the fields. The [calculation tests](../tests/unit/personal-lines.test.ts) include a three-asset bundle versus separate policies, two vehicles, a renter and irregular payments. To run these examples directly use `pnpm exec vitest run tests/unit/personal-lines.test.ts`.

- Each side is a list of whole policies. Every requested asset must occur exactly once on each side. Use stable local asset IDs, a revision covering all risk inputs, an ISO cover start date and a common clock in epoch milliseconds for issue, expiry and evaluation. A change of driver, address or other risk information requires a fresh revision.
- Match valuation, insured value, perils and reviewed terms for each asset. Assign the same `termsKey` only after checking limits, exclusions, security conditions and benefits. The engine cannot establish legal equivalence from policy text. Excess differences remain visible in incident scenarios.
- Reconcile the sum of premiums and Sasria plus the policy fee less any explicit discount once per billing period. For level monthly prices multiply by twelve. For annual prices use the amount directly. For an explicitly complete first-year schedule sum instalments in increasing day order, starting with the receipt amount. Add separate upfront costs once. Divide the combined annual cost by twelve and round once for the monthly equivalent.
- For one incident, apply only the affected assets' rules for that peril. Use fixed cents or basis points of insured value or loss, rounded to cents with any floor and cap. Sum or take the highest component as specified. For multiple affected assets in a policy require a confirmed per-asset or highest-excess rule. Sum across policies. Unknown terms suppress the affected scenario and its difference. Annual cost plus contractual excess illustrates exposure. It does not predict settlement or account for uninsured loss.
- Differences are right minus left. A positive value means the right side costs more. All results remain ineligible for display. Never fill the gaps in the Nedbank receipt with synthetic terms.
- When a proportional average clause explicitly applies, `proportionalLossCents` calculates loss times the smaller of one and insured value divided by replacement cost, before other adjustments. [Naked's published example](https://www.naked.insure/definitions/average) gives R10,000 for a R20,000 loss with R50,000 insured against R100,000 replacement value. The helper is independent of Nedbank and never applied automatically.

## 3B · Qualify partners separately

Run a gap report before evaluating partner material. These PowerShell examples start with no private evidence.

```powershell
'{"partner":"nedbank","product":"car","scope":"standalone","references":{}}' | pnpm insurance:personal-lines --qualify
'{"partner":"everything_insure","product":"contents","scope":"standalone","references":{}}' | pnpm insurance:personal-lines --qualify
'{"partner":"briisk","product":"building","scope":"bundle","references":{}}' | pnpm insurance:personal-lines --qualify
```

Repeat for each product and distribution scope. Use the missing keys as a checklist. Supply only opaque evidence IDs in `references`, keeping agreements, keys, scores and customer information outside the repository. Each submission is independent. The tool checks presence, never authenticates documents or grants access. Even a complete submission requires human review.

| Partner           | First evidence to obtain                                                                                                                                                                 | Stop condition                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Nedbank           | Confirm certificate provisioning and who supplies propensity-to-claim and lapse scores, or written exemption. Request documented item mapping and redacted cases with fees and excesses. | No approved score source or exemption, uncertain application side effects or ambiguous correlation. |
| Everything.Insure | Demonstrate renter contents alone with two independent issuer decisions and terms.                                                                                                       | Car or structural cover required for the renter case, forced callback or hosted journey only.       |
| Briisk            | Verify current SA issuer connections per line and redacted independent decisions with comparison rights.                                                                                 | A panel list without accessible quote evidence.                                                     |

Use the [research and unsent enquiries](research/phase-3-personal-lines.md#draft-enquiries-unsent) for outreach after approval. Verify the licensed mandate, disclosures, data handling, commercial terms and comparison rights separately. A new provider needs its own decoder, redacted fixtures and tests for partial responses, amounts, reference mapping and unsupported risks. Reuse the [policy price contract](../src/lib/insurers/personal-lines.ts). Keep transport and live eligibility separate from this harness.
