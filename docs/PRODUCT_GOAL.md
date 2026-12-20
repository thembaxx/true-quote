# Product goal archive

The durable record of what True Quote is for, what it refuses to be, and how
we will know whether it works. Product instructions may be questioned and
revised; this goal is the constraint they are questioned against. The short
version lives in `AGENTS.md` ("What this is" and "Judgment the checks cannot
make"); this file is the fuller archive.

## Goal

A generative comparison UI for South Africans aged roughly 22–55 — from a
first car loan to a family on a hospital plan — where a person describes a
need in plain language and receives a comparison they can trust and act on,
without surrendering contact details first.

"Generative" means: intent in, the best _deterministic_ view out. The model
routes and arranges; typed engines over dated rate tables compute every
figure; a verifier re-derives every displayed rand from those tables;
shortlisting is re-checked server-side against the recorded turn.
Generative freedom ends where a figure begins.

## Non-goals

- Not a broker, lender, scheme or underwriter. Shortlisting records a
  decision; it does not bind cover, approve credit, or enrol anyone in a
  medical scheme. Final terms always sit with the provider.
- Not live pricing. Medical rows are published but dated; insurance and
  credit rows are indicative, labelled as not a live quote from the named
  provider, adjacent to the figure.
- Not cross-category optimisation. A rand buys unlike things; the household
  total is a cheapest-line floor to budget from, never a recommendation.
- Not a general chatbot. Questions the data cannot price get an honest
  refusal with a next step (`IMPOSSIBLE.md`), never the closest engine.
- Not novel views for their own sake. A widget earns its place only if it
  makes a verified comparison clearer (chart of a returned series, scenario
  switcher). Decorative or generated imagery never carries a claim.

## Success measures

Engineering signals (already recorded): grounding revert rate, time to
decision, kill rate. Product measures still to be collected with real users:

- Comprehension: can the person state the catch and the annual/true cost
  back correctly after using a comparison?
- Task success: correct product shortlisted for their stated household,
  within a mobile/low-bandwidth session.
- Refusal correctness: unsupported asks refused, supported asks never
  refused.
- Coverage honesty: dataset size is stated wherever a sorted list implies
  "the market".

## Kill / pause criteria

- A category pauses when its figures cannot be sourced to a dated document
  or a labelled indicative review, or when freshness lapses.
- A view pauses when live turns show it truncating or failing grounding at
  a rate the deterministic builder cannot absorb.
- Any feature that makes an indicative figure read as a live provider quote
  is removed or relabelled before further work ships.

## Frozen surface

The tool and component surface is frozen while the freeze gates above are
open. `pnpm check:freeze` enforces this list mechanically: adding a tool or
a catalog component requires editing this block _and_ adding a decision-log
entry below, in the same change. That friction is the point.

<!-- frozen-surface:start -->

tools: calculateCreditCardOptions, calculateCreditOptions, calculateHomeLoanOptions, planHousehold, planMedicalYear, searchCreditCards, searchInsuranceQuotes, searchMedicalPlans, simulateOutOfPocket
components: ActionButton, AnnualCostCard, CaveatsCard, ChartCard, CompareTableCard, CreditCardLimitCard, CreditCardPayoffCard, HomeLoanCard, InsuranceCard, IntakeCard, MedicalAidCard, MetricCard, MicroToolCard, PersonalLoanCard, QuoteCheckCard, RefineButton, ScenarioSimulatorCard, SectionGrid, UnavailableCard
<!-- frozen-surface:end -->

## Decision log

- 2026-12-20 — Added `QuoteCheckCard` to the frozen inventory. It is a
  checkable before-you-choose list for one priced row: the questions are
  derived by the app from that product's declared rate-table gaps (the same
  source as the provider call sheet), the card carries no figures or
  model-written items, and the verifier requires its product to be a row
  the turn priced. The tool list and public release gates remain unchanged.

- 2026-12-20 — Added the existing `MicroToolCard` to the frozen inventory.
  It compares two medical plans from a prior search as the reader adjusts
  annual GP visits. The engine calculates the figures. The tool list and
  public release gates remain unchanged.
- 2026-12-13 — Operator-directed roadmap unlock on branch
  `feat/roadmap-q1-2027-unlock` (plan 037): implementation of every
  buildable Stream B/C item and the shipping-safety machinery was directed
  ahead of the Stream A gate. **Stream A has not passed**: no comprehension
  test has been run, no legal/POPIA review exists, and no screen-reader
  pass is logged, so nothing here lifts the freeze for public traffic and
  no bet ships beyond a build-time flag (default off). The frozen
  tool/component lists below are unchanged in this change: the fast path
  calls the same nine tools, kill switches reuse `UnavailableCard`, and
  every prototype (photo front door, WhatsApp deep link, voice intake,
  shortlist duel, cross-category mock) is app chrome behind
  `NEXT_PUBLIC_BET_*` flags, not catalog surface. Figure/data rules are
  unchanged: no invented provider, hospital, network or rate; extraction
  proposes and a person disposes. The launch gate therefore still stands
  exactly as written; `docs/roadmap-q1-2027-tracker.md` records what is
  built, what remains blocked on humans, and each bet's kill date.
- 2026-12-11 — Origin-informed refinements (`docs/research/origin-ai-budget-planner/`,
  `plans/origin-implementation-plan.md`): the shared offer shell gains an optional
  quantified-impact widget, a category chip and a per-card action label (all copied from
  tool rows, never computed); the pinned verdict states a like-for-like change from the
  previous comparison; the empty-state trust line and the intake header state no-account /
  no-phone positioning explicitly; the working card drops its gradient sweep for the dots
  signal and carries the honest footer. An `/accessibility` page declares supported
  features. Additive within existing components; no new catalog component and no
  frozen-surface change.
- 2026-12-10 — One card per category ask, composed at runtime: the single
  generic comparison card is replaced by MedicalAidCard (cover-share bars),
  InsuranceCard (excess spotlight), PersonalLoanCard (instalment breakdown),
  CreditCardLimitCard (wanted-limit range bar), CreditCardPayoffCard (cost
  to settle) and HomeLoanCard (total cost of credit), all on the shared
  offer shell (catch first, hero, provenance, detail sheet). The server
  builder selects the card and its widget from the tool result at runtime;
  the model still never composes priced figures. Uniqueness is anatomy and
  hero semantics per category, not a second trust model.
- 2026-12-10 — Wanting a card at a limit is its own tool (`searchCreditCards`):
  the payoff tool priced a wanted limit as a balance owed, and one stated
  amount satisfied both the balance and the payment in the intake gate, so
  "credit card for R5 000" could price a payoff nobody stated. The limit
  search returns the banks whose limit ranges cover the wanted amount,
  cheapest account fee first, reusing `ProductComparisonCard` unchanged as a
  component (fee hero, rate and limit-range attributes); no new catalog
  component. The payoff tool and its gate (a bare amount is never payment
  evidence) are unchanged for balances actually owed.
- 2026-12-09 — Builder primacy: priced cards are built deterministically
  from tool results; the model emits extras and prose only. Live evidence:
  model-composed specs failed grounding on 2 of 5 audited turns and long
  literal specs truncated mid-stream.
- 2026-12-09 — MediaCard pruned: provider identity already sits on every
  card via sourced tiles; a standalone media card added trademark/asset
  burden with no decision value.
- 2026-12-09 — User-facing "lock/bind" renamed to shortlist language:
  nothing is bound with a provider by this app.
- Feature freeze until user comprehension testing and a legal/POPIA review
  (licensing, disclosures, retention of journalled intake data) are done.
- 2026-12-09 — Freeze enforced mechanically (`check:freeze`); verification
  language changed from "checked against rate tables" to "matched to source
  datasets", with published vs indicative stated wherever a figure appears.
- 2026-12-09 — Budget verdicts are tri-state. Engines omit `withinBudget`
  when no budget was given (previously every option read "Within budget" with
  no budget stated, and the What-if panels seeded an invented budget that
  could contradict the cards). The verifier now flags a budget flag shown
  against a row that carries none; What-if budgets are opt-in.
- 2026-12-09 — Dataset copy states row facts only. Static superlatives
  ("lowest premium", "highest rate in this group") were false for some
  households and are banned by `check:engines`; ranking belongs to the
  sorted results.
- 2026-12-09 — Transcript honesty: machine-composed intake/profile lines
  render as human summaries, and a submitted intake card collapses to one
  line above the answer it produced.
- 2026-12-09 — Operator contact is configuration, not copy. The Privacy and
  Help pages and the PDF schedule print `NEXT_PUBLIC_CONTACT_EMAIL` when
  set and say plainly when it is not; callback consent names the provider
  of the quote. The email must be set before public launch (POPIA rights
  requests need a reachable channel).
- 2026-12-15 — [Decision review candidate](research/040/README.md) remains local across all categories. Public launch awaits device, comprehension, staging, source and privacy sign-off by product and release owners. Rollback rehearsal used the previous local build from the b00c9ef workspace.
