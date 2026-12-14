# Flexibility tradeoffs: proposals for QuoteDesk

**Status:** Implemented (P1–P5; P6 was a deliberate no-change). Verified by
`pnpm check` (all gates + 645 unit tests) and the saved-compare e2e in both
`tests/desk.e2e.ts` and `tests/e2e/desk.spec.ts`. Each item states its
evidence link, its cost under the frozen surface (`docs/PRODUCT_GOAL.md`:
9 tools, 17 catalog components, enforced by `pnpm check:freeze`), and how it
could be proven wrong. Evidence base:
`docs/research/flexibility-tradeoffs.md` (59 graded sources). Site audit of
the originating RPDC page was done separately; its Lidwell PDF link is dead
(404) and its Instagram case is grade-4 anecdote.

**Label key:** **[E]** = supported by cited evidence · **[I]** = inference
from evidence to this product · **[O]** = opinion/judgement call.

## Thesis

The folklore axis ("more features ↔ less usability", driven by option
count) is misdrawn [E: research §3.2–3.4, §7.1]. The separable costs that
actually recur are: discoverability, adoption/learning, spatial stability,
error consequences under uncertainty, and bandwidth/input constraints.

QuoteDesk's cell in that space is specific [E+I: research §4.1, §7.2]:

- **Encounter frequency: low.** Annual, anxious comparison — not daily use.
- **Preference uncertainty + task difficulty + set complexity: high.**
  71 medical schemes (CMS 2023); open schemes average ~6–7 benefit options
  (CMS Industry Report 2024).
- **Access: mobile-dominant.** 72.6% of households could access the
  internet via mobile technology; 14.5% had fixed internet at home
  (Stats SA GHS 2023, Table 14.1).
- **Stakes: high, errors predictable** under nonlinear contracts +
  information frictions (US Medicare evidence, grade 1 there; SA transfer
  is a hypothesis, research §4.1).

Chernev et al.'s moderators (preference uncertainty, task difficulty, set
complexity, effort-minimising goal) are plausibly all elevated here
[E: §3.3], so the _conditional_ choice-overload findings are more relevant
to QuoteDesk than the universal law (refuted, mean ≈ 0) ever was. Every
flexibility addition must therefore name which moderator it reduces —
or be rejected.

## What QuoteDesk already gets right (keep, do not "flex" further)

- **IntakeCard asks exactly the missing fields, nothing more** (system
  rules: "Ask exactly those field ids, no more"; one card, alone in its
  turn). This is progressive disclosure done in its only evidenced form:
  conditional and linear, not a "More" menu [I from research §3.7 + RPDC
  Progressive Disclosure page's own caveat].
- **Catch-first cards + differences-only compare** attack the replicated
  harm (cost misweighting, information friction), not option count [E: §4.1].
- **Freeze gate** is Cost-Benefit/Tesler operationalised: complexity is
  conserved, so additions must displace or justify [O].
- **Session profile + device-wide saved quotes + persisted cadence/
  differences preferences** are the real "tailor frequent actions" — see
  P4 for what does and does not persist across tabs.

## Proposals (priority order)

### P1. Make deck order a stated, stable contract — never adaptive [E+I]

- **Change:** Every priced deck carries one line adjacent to the figures:
  ordering basis + coverage ("Sorted by annual cost · catch first ·
  5 shown from indicative dataset — not live quotes"). Same query after
  a refine returns the same anchor order; only an explicit compare or
  tuner change re-orders.
- **Why:** Arrangement/omission is read as endorsement [I from §3.10,
  §4.2]; unpredictable rearrangement imposes relearning cost [E: §3.8];
  no longitudinal study shows LLM rearrangement preserves learnability
  [E: §6 Q1]. Stability is an efficiency feature [O: §7.3].
- **Cost:** System-prompt/builder rule + one rendered line. **No new
  component, no unfreeze.**
- **Falsifier:** Re-run identical ask after one refine; if users cannot
  re-find the previously chosen plan in ≤1 scroll, the contract failed.
  Measure in `docs/USER_TESTING.md` protocol.

### P2. Harmonise the two compare defaults, then test — don't assume [E]

- **Finding (verified in code):** generative `CompareTableCard` defaults
  `differencesOnly = true`; `CompareSavedSheet` defaults it `false`
  (`useDifferencesOnlyPreference(false)`). Same user, opposite defaults.
- **Change:** Single shared default + visible toggle label stating the
  consequence ("Only differences" / "All rows"). Pick the default by
  test, not by taste: first-time medical compare vs returning user.
- **Why:** Expertise reversal predicts guidance helping novices can burden
  experts [E: §3.6]; recognition-first-encounter is plausible, universal
  recognition-over-recall is false [E: §3.9]. The toggle already exists —
  this is consistency + evidence, not new flexibility.
- **Cost:** One shared default. **No unfreeze.**
- **Falsifier:** Comprehension pass bar (state the catch + annual cost
  back) by cohort; if diffs-only-on does not beat off for first-timers,
  default off everywhere.

### P3. Tuner: direct manipulation yes, control sprawl no [E+I]

- **Change:** (a) Labelling honest effort on the tuner entry ("Adjust
  details" already exists — add count + consequence: "4 details ·
  re-prices from the same rate table"). (b) Prefer slider/stepper direct
  manipulation over prose RefineButtons for _numeric_ what-ifs — revision
  by manipulation beat chat-only revision 50% faster in DirectGPT
  [E: §4.2], cited correctly here (manipulation, not model arrangement).
  (c) Household panel (~13 controls, broadest surface) should not expose
  all controls at once: sequence it by category, reusing panels already
  priced — medium breadth/depth beat broadest/shallowest [E: §3.4];
  complexity moved to system sequencing, not removed [E: Tesler, §3.11].
- **Why:** Provision ≠ discovery ≠ adoption; satisficing falsifies
  "non-use = ignorance" [E: §3.6]. Count of controls provided is not
  flexibility delivered [O: §7.4].
- **Cost:** Labelling + household sequencing inside existing panels.
  **No unfreeze** unless a panel splits (then price it in decision log).
- **Falsifier:** Tuner open→complete rate, abandonment mid-panel, and
  changed-figure accuracy; if sequencing does not raise completion,
  revert to flat household panel.

### P4. The mobile accelerator is remembered state, not shortcuts [E+I]

- **Change:** Returning-user fast path on the entry surface: "Re-run
  last comparison" with the last ask filled into the composer. Only the
  ask itself persists device-wide (with saved quotes); the profile and
  chat are session-scoped (`sessionStorage`) and do not survive a new
  tab, so the return path replays the ask text only and unstated details
  are re-collected by intake. Visible, one tap to fill — never auto-sent,
  so carried details stay editable. Explicitly **reject** a keyboard-shortcut
  programme: mobile-first population + adoption bottleneck evidence
  [E: §3.6]; there are currently no shortcuts to speak of (only an
  IntakeSelect typing guard).
- **Why:** This is Nielsen #7 translated to the actual encounter
  frequency: accelerator = carried-forward state, unseen until relevant.
  Squint mobile pack (`PJT-B9Z4`: Payment Swipe, Cash App Transfer,
  ChatGPT photo-attach gesture, path-menu) hints at gesture/chat-native
  manipulation — used as a hint only; hidden gestures fail the adoption
  evidence, so the accelerator must be _visible_.
- **Cost:** Entry-state composition from existing stores. **No new tool;
  new component only if a recents row needs one — price the unfreeze.**
- **Falsifier:** Returning-user time-to-quote vs fresh-start cohort;
  if pre-fill causes wrong-detail reuse errors (stale household),
  require visible confirmation of carried details per turn.

### P5. Sequence transparency after the decision aid [I]

- **Change:** Keep verification/audit disclosure, but render order stays:
  verdict/cards → compare differences → caveats → workings on demand.
  (In `AssistantReply`, `UnderwritingAuditFeed` currently renders at
  line 264, before `LiveTuner` at 341 — audit the _rendered_ order on
  mobile before changing anything.)
- **Why:** Transparency disclosure both builds mental models and harms
  (distraction, error visibility, broken heuristics) in the same
  programme [E: §3.7]. Financial-detail provision alone is a weak lever
  (~0.1% variance, decaying) [E: §4.1] — just-in-time comprehension
  support is the defensible remainder, sequenced after choice.
- **Cost:** Ordering only. **No unfreeze.**
- **Falsifier:** A/B rendered order; measure catch-recall + correct
  shortlist. If audit-first wins on comprehension, keep it and drop P5.

### P6. Keep voice/photo bets off until inclusion is evidenced [E+I]

- **Change:** No enablement work. Voice is `en-ZA` with a language
  selector; photo intake is wizard-of-oz (image never uploaded, choice
  picked from a list) behind `NEXT_PUBLIC_BET_*` build flags.
- **Why:** An accelerator usable only in English excludes the majority
  mobile population it claims to flex for [I]; a simulated photo flow
  risks trust miscalibration if users believe an image was assessed
  [I from §3.10]. Adoption evidence required before flexibility credit
  is claimed [E: §3.6].
- **Cost:** None. **No unfreeze.**
- **Falsifier/enabler:** Comprehension + task success in ≥2 SA languages
  on low-end Android over throttled network, per `docs/USER_TESTING.md`.

## Explicit rejects (flexibility that fails its own cost-benefit)

| Tempting addition                                    | Why rejected                                                                                                                                                                                        |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Simple/advanced two-mode toggle                      | No controlled evidence located; mode-error + transition costs predicted [E: §3.11, §6 Q3]. Expertise reversal is handled contextually (intake, diffs-only, remembered state), not by a global mode. |
| Density / compact-view toggle                        | No dose–response evidence [E: §3.11]; compact density collides with 16px body / 44px target judgment rules and low-bandwidth mobile reality.                                                        |
| Keyboard-shortcut system                             | Provision≠adoption [E: §3.6]; wrong population (mobile-only). See P4.                                                                                                                               |
| Adaptive re-ranking / personalised arrangement       | Mixed-to-weak base [E: §3.8]; stability cost [E: §3.8]; trust-as-endorsement risk [I: §3.10]. P1 instead.                                                                                           |
| More entry categories / card types "for optionality" | H3 ("unclear needs → diversity helps") is unevidenced as stated [E: §1]; feature fatigue shows pre-use capability appeal reverses post-use [E: §3.2]. Freeze gate already prices this — use it.     |
| Education/detail dumps to fix choice errors          | Meta-analytic effect ≈0.1% variance, decaying [E: §4.1]. Just-in-time catch/differences is the supported remainder.                                                                                 |

## Measurement (existing instruments only)

- `docs/USER_TESTING.md` comprehension protocol: catch + annual-cost
  restatement, correct shortlist — the pass bar for P2/P5.
- Product-goal engineering signals: grounding revert rate, time to
  decision, kill rate — guardrails for P1/P3/P4 (any flexibility change
  that raises revert rate or decision time without comprehension gain
  is a failed tradeoff, whatever its engagement).
- Local SA error structure is unmeasured [E: §6 Q8] — US Medicare
  mechanisms are hypotheses here until QuoteDesk's own turns say otherwise.

## Bottom line [O]

Spend the flexibility budget where encounter frequency × uncertainty
justifies it: stable order with stated basis, one honest compare
default, manipulable (not sprawling) tuners, remembered state as the
accelerator. Everything else the folklore recommends — modes, density,
hidden gestures, adaptive rearrangement, more options "just in case" —
is provision without adoption, complexity moved onto the user, or both.
