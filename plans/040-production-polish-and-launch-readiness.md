# 040 · QuoteDesk production polish and launch readiness

**Implemented locally, release pending · 15 December 2026 · Baseline `b00c9ef` · Follows [039](039-quotedesk-conversation-quality.md)**

**Evidence** See the [local audit and remaining gates](../docs/research/040/README.md).

**Goal** A person on a phone can explain the catch, change one assumption, compare the result with the original and share only the terms they choose. They can do this without giving contact details or losing their place in the conversation.

**Start with the visual audit.** Use the medical transcript to follow one decision from the first question through a return visit. Fix the first obstacle that prevents someone understanding or changing the comparison. Repeat the same task before extending the change to other products.

## Scope and sequencing

[039](039-quotedesk-conversation-quality.md) already delivered the startup mark, eight focused follow-ups, branch restoration, GP scenarios, import review and acknowledged partner votes. Its local baseline was 717 tests and 35 Chromium checks. Reuse those paths. The remaining uncertainty is how well people understand and operate them on their own devices.

| Order  | Owner                               | Deliverable                                                             | Dependency                                       |
| ------ | ----------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------ |
| 1 · P0 | Design and QA                       | Screenshot set, performance baseline and prioritised defects            | Current production build with synthetic fixtures |
| 2 · P0 | Frontend                            | One polished conversation from entry to corrected result                | Audit and reproducible failures                  |
| 3 · P1 | GenUI and engine maintainers        | Evidence-based next actions, inline edits and mixed follow-ups          | Stable conversation and verified inputs          |
| 4 · P1 | Frontend and product                | Reopenable decision workspace, scenario differences and share preview   | Stable turn references and comparison rules      |
| 5 · P0 | QA and operations                   | Device results, failure recovery, staging rehearsal and rollback record | Begin alongside 1, repeat on the candidate       |
| 6 · P0 | Product, privacy and release owners | Recorded launch decision for each category                              | 2 and 5 plus evidence for every included feature |

P0 blocks release. P1 work can ship separately after its own validation. Keep experiments within the [roadmap boundaries](../docs/roadmap-q1-2027-tracker.md). The existing catalog and typed engines are sufficient for this phase. Keep the public tool and component freeze in force until the [Stream A decision](037-roadmap-q1-2027.md) is recorded.

## 1. Capture the experience before changing it

Use [the medical fixture](../tests/fixtures/medical-transcript.json) and deterministic loan, car and unsupported-network cases. Store sanitised before and after captures under `docs/research/040/`. Record commit, browser, width, theme, data fixture, steps, observed behaviour and desired outcome for every issue. Never capture real user data or invitation links.

| Journey                                               | What to inspect                                                                                                              |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Cold start, warm return and shared link               | First editable frame, pre-hydration typing, splash visibility, private information on the start screen and restored position |
| Household with missing ages                           | Keyboard clearance, sibling edits, Type instead, resume, validation, review and single submission                            |
| Personal loan and car cover                           | Decimal paste, non-preset term, excess or fee before price, period, data date and indicative wording                         |
| Question a charge and edit an assumption              | Reference chip, source row, catch, changed input, numeric difference, focus and return to the original                       |
| Save a GP scenario and switch branches                | Pair, visit count, reading position, private drafts, scope of storage and evidence after reopening                           |
| Import a mixed PDF and review with a partner          | Page reference, conflicting amounts, correction, cancellation, disagreement, reconnect and revoked invite                    |
| Interrupt a response or ask about an unknown hospital | Unavailable facts, visible next step, retry, preservation of drafts and absence of unsupported actions                       |

Capture the full sequence at 360 and 1440 px in light and dark themes. Check the narrowest and most crowded states at 320, 390 and 768 px, at 200% zoom and with reduced motion and forced colours. Include the shortlist receipt, settings, help, privacy, accessibility and data usage pages. Rank failures by harm to the decision, then how often they occur. Treat a hidden catch, wrong amount, unintended disclosure or lost draft as a blocker.

## 2. Polish the conversation and motion

Work in [EmptyState](../src/components/EmptyState.tsx), [IntentBar](../src/components/IntentBar.tsx), [IntakeCard](../src/components/intake/IntakeCard.tsx), [AssistantReply](../src/components/AssistantReply.tsx) and [global styles](../src/app/globals.css).

- Align prose, catches, prices, evidence and actions on the same reading edge. Keep one dominant amount with its period. Wrap long restrictions and provider names. Use AAA tokens, 16 px minimum body text, 44 px targets and visible keyboard focus.
- Give the composer one active context and a clear way to dismiss or resume it. Preserve partial edits and input focus through keyboard changes. Keep exact text entry available alongside steppers, sliders and pickers.
- Make one action prominent per answer. Keep the complete result, evidence and optional tools discoverable through labelled controls. Keep the active branch visible while reading.
- Remain anchored when earlier turns are being read. Show a new-answer affordance only when useful. Announce checking, interruption and completion once. Preserve the original turn during retry.

| Trigger                  | Feedback                                                         | Fallback                                                   |
| ------------------------ | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| Resume intake            | Reveal the saved question in the existing dock                   | Immediate focus for keyboard and reduced motion            |
| Open or dismiss an offer | Reuse the turn and product IDs for the existing sheet transition | Instant reveal and return focus to the opener              |
| Apply an edit            | Emphasise the changed field and verified difference once         | Persistent text identifying old and new values             |
| Remove a saved item      | Offer undo for a reversible local removal                        | Explicit confirmation for permanent deletion or revocation |
| Wait for a result        | Reserve the final layout and show actual progress                | Static status text, no invented amounts or timed delays    |

Use existing motion tokens. Test rapid open, close, back, interrupted gestures and repeated taps. Pass when focus returns predictably, no action moves under a finger, and every outcome is understandable without animation.

## 3. Make follow-ups useful in context

Extend [presentation](../src/lib/presentation.ts), [evidence resolution](../src/lib/focused-evidence.ts), [FocusedAnswer](../src/components/FocusedAnswer.tsx) and [AssumptionBar](../src/components/AssumptionBar.tsx).

1. Derive a short list of supported actions from the verified turn, available fields and active pair. Choose one primary suggestion. For example, show a GP experiment only for two compatible medical plans. Keep free text available.
2. Let the person select an assumption, edit it with the matching intake control and preview exactly what will change. Cancel restores focus. Apply creates a linked result and retains the original. Send only confirmed input changes for repricing.
3. For “Why this fee, and is my hospital covered?”, answer the charge from its original evidence and identify the missing network information separately. Offer a provider question. Ask for a choice when two references are plausible.
4. For “What would change the ranking?”, name the metric, show both catches and vary one supported input with the typed engine. State the tested range, tie and first crossover if available. Explain when the evidence cannot establish a threshold.
5. Build a decision summary from explicit preferences, verified figures, assumptions and outstanding checks. Label the scope and basis. Never infer income, approval, health needs or a whole-market ranking.

**Acceptance** Replay the eight existing intents plus ambiguous, mixed, missing, stale, interrupted and cross-branch cases. Presentation-only actions make zero pricing requests. An applied edit produces one calculation. Incompatible periods suppress deltas. Unverified figures cannot be saved, shortlisted or shared.

## 4. Carry a decision across visits

Extend [the library](../src/components/ComparisonLibrary.tsx), [branch storage](../src/lib/branches.ts), [DecisionTools](../src/components/DecisionTools.tsx), [LivePartner](../src/components/LivePartner.tsx) and [PDF generation](../src/lib/quote-pdf.ts).

- Add a **Review decision** action inside the conversation. Reopen the selected pair, field and scenario from the saved comparison. Keep existing records readable and preserve tab-only mode. Explain a conflicting save and allow recovery without overwriting a newer copy.
- Compare two named scenarios. Lead with both catches, then changed assumptions and comparable amounts. Stack by attribute on phones and use two columns when both fit. Always offer the full terms and a return to either source turn.
- Trial private notes attached to a saved option. State storage scope before saving. Support edit and deletion. Exclude notes from partner rooms, model requests, analytics and reports.
- When partners disagree, show each choice, priority and two material differences supported by the shared snapshot. Retain an undecided choice. Claim agreement only after the server confirms both votes.
- Preview a redacted comparison report before download or sharing. Include provider, catch, period, source, effective date, assumptions, exclusions and unresolved questions. Omit private drafts, notes, contact information, imported documents and room credentials. Keep an accessible text alternative.

**Acceptance** Reopen an old archive, save two scenarios, switch branches and resume in a new session. Compare every displayed and exported figure with its source. Test full storage, cleared storage, simultaneous tabs, failed download, cancelled sharing and vote changes during reconnect.

## 5. Prove reliability and accessibility

- **Devices.** Run the main flow on a low-end Android phone and iOS Safari. Repeat installed launch, rotation, keyboard-only use, VoiceOver and TalkBack through shortlist and receipt. Compare actual behaviour with the accessibility page.
- **Bandwidth.** Measure the previous build and candidate on the same device and network profile. Run five cold and five warm trials each. Record median and worst time to first accepted character, verified answer, transferred bytes and visible layout shifts. Separate restored turns from new requests. Inspect [local diagnostics](../src/lib/quality.ts) alongside recordings. Investigate a median slowdown above 10% as a proposed review threshold. Require zero extra splash requests and no OCR download during a normal comparison.
- **Recovery.** Disconnect during streaming, scan startup, save and live voting. Verify cancellation, manual entry, retry, stable drafts and no duplicate actions. Exercise expired links and simultaneous votes across the intended deployment topology.
- **Operations.** Check [health](../src/app/api/health/route.ts) and persistence after instance replacement. Verify rate freshness, source dates and category fallback. Rehearse reverting the release against a copy of the store. Verify old archives, revocations and pending work after rollback.
- **Monitoring.** Keep measurements local by default. Define owners for failed saves, repeated reconnects, stale rate data and failed health checks. Any external collection requires privacy review and a fixed event allowlist. Exclude values, free text, files, identifiers and URLs.

## 6. Decide whether to release

1. Run `pnpm check`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm build`. Use the project e2e skill for the desk and partner suites and run the cross-browser matrix. Attach results to the candidate commit.
2. Run [the five-person comprehension protocol](../docs/USER_TESTING.md) unchanged. Log outcomes against every existing threshold. Pause affected categories on a failure, correct the identified problem and retest.
3. Complete the existing legal, licensing, retention and POPIA review. Verify the public contact email in the built deployment and optional, unchecked callback consent naming the provider. Confirm comparisons remain usable without contact.
4. Record the launch decision, supporting evidence, outstanding risks, owner and rollback target in the [product decision log](../docs/PRODUCT_GOAL.md). Release only the approved scope. Pause the affected flow immediately for a misleading amount, missing catch, unintended disclosure or failed evidence check.

**First implementation handoff** Deliver the 360 px medical journey and its desktop counterpart with paired screenshots, a performance baseline, the first reproducible defect, its regression test and the corrected capture. Use that evidence to choose the next slice.

**Reference limits** The live Squint packs were unavailable during planning. Use the [recorded design research](../docs/research/inspicado-redesign-2026-12-14.md) as a preference guide and check the live packs again before visual implementation. The audit records local results separately from outstanding device trials and release reviews.
