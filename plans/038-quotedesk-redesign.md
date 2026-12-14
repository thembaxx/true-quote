# 038 · QuoteDesk redesign and delivery plan

The first useful outcome is a comparison a person can explain. Show the condition that matters before price, preserve the original answer and make another scenario easy to try. Never request contact as an entry requirement.

## Delivery sequence

1. **Foundation and identity.** Apply a porcelain canvas, ink type, cobalt actions, amber conditions, green checks and a charcoal night theme. Tune Geist for reading and tabular amounts. Use rounded rectangles for controls, continuous corners where available and capsules for compact selection. Check the actual colour pairs against the project thresholds. Keep the original illustrated South African landscape, mark and lightweight launch fallback.
2. **Interaction system.** Audit buttons, fields, steppers, sliders, checkboxes, segmented choices, disclosures, sheets and keyboard focus. Use the same spring vocabulary for pointer interaction. Respect reduced motion, avoid decorative delays and reserve opt-in sound for meaningful confirmation. Verify safe areas and thumb reach.
3. **Entry and workspace.** Put typing and editable examples first. Keep optional guided setup, reusable details and the last question. Let users move between turns in the current session, use saved results and get back to the question box. Collapse desktop navigation on narrow screens. Avoid adding a new store of personal details.
4. **Conversation.** Protect drafts, interruption, retry, keyboard navigation, reconnect and reading position. Batch stream updates, show real progress, reserve result geometry and expose shortcuts only when their targets exist. Keep figures out of intermediate unverified states.
5. **Generative controls.** Compose existing intake, household, budget, quote, calculation, caveat and evidence primitives with deterministic turn-level controls. Add selection, differences, follow-up and decision summaries from verified offers. The renderer cannot introduce new prices, rankings or provider facts.
6. **Product decisions.** Use medical coverage and annual costs, car excesses, loan repayment details and card-specific terms. Compare like units only. Keep exclusions in view, label missing fields, retain the original turn and support reversible what-if scenarios. Provide a plain text decision summary for deliberate copying.
7. **Personalisation.** Reuse existing local saved items and explicit preferences. Preserve shortlist removal and undo, consent review and clearing. Keep branches scoped to the current session or panel. Do not persist additional sensitive fields silently.
8. **Supporting pages.** Improve help discovery and recovery, legal and data navigation, accessibility, settings, contact and missing routes. Check keyboard and touch alternatives, status announcements, plain South African English and no dead ends.
9. **Continuity.** Review launch, first send, skeleton to content, filter, selection, save, sheet and return transitions. Use layout animation only where identity survives. Preserve reduced-motion paths. Aim for immediate press feedback, 180–240 ms reveals and interruptible movement.
10. **Release evidence.** Run the repository checks, production build, desktop and mobile browser suites, visual and accessibility audits. Exercise restored comparison fixtures, delayed streams, keyboard flow, dark mode, long text and small widths. Record misses separately from passes.

## Extension track

- Document comparison needs an extraction and review path, consent, deletion controls and validated mappings into the supported engines. Never present extracted terms as checked before reconciliation.
- Voice entry needs explicit permission, speech-processing disclosure, editable transcription and a text fallback. Native haptics must be optional and capability checked.
- Translation preparation includes variable-length labels, locale formatting and human review of Afrikaans, isiZulu and isiXhosa financial terms. Keep English as the shipped baseline until translations are verified.
- For longer-lived branching, define a retention choice and rate version history before storing scenario inputs beyond the session. Expand original illustrations product by product within the mobile transfer budget.
- On physical iPhone, Android and tablet test keyboards, swipe conflicts, browser back, VoiceOver, large type and reduced motion. Test slow networks, offline interruptions and mid-range devices. Measure p75 LCP below 2 s, INP below 150 ms and CLS below 0.05 as targets, never as assumed results.

## Implementation record

- Home, settings, onboarding and legal pages share the revised day and night tokens. The optional setup still leads directly to an editable comparison. Search filters Help in place and the missing-page screen returns to the desk.
- The conversation index is a side rail from 1440px and a plus button by the composer below that. It uses the open transcript. Suggested questions append to an unsent draft. When offline, the composer keeps the text.
- Side by side opens within a checked reply. Two native selectors switch products within the same product family. The offer-field registry supplies the available numeric rows. Conditions stay visible in differences mode. Copying includes both offers, the complete conditions and the source label.
- The scenario control reuses eight live panels and their current calculation engines. A uses the existing tab draft. B starts from the current A values and is held in memory until the panel is dismissed. Panels with a settled summary also display the other scenario's snapshot. The original reply stays intact.
- The existing optional sound, saved comparison shelf, verified detail sheets, typed intake, consent and contact paths remain in place. The existing voice and photo experiments remain behind their deployment flags. No external sharing, tracking, document upload or contact service was added.
- The production page shell is rendered on request. A prebuilt shell left a duplicate hidden composer when its framework bootstrap could not run under the existing per-request script policy. The application still caches static assets.

## Motion review

| Before                                          | After                                                                                         | Why                                                          |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| The sheet moved under an early pointer press    | Sheet.tsx tracks captured pointer coordinates and passes release velocity to the spring       | Keep the drag attached through missed frames                 |
| Incomplete cards could appear during generation | AssistantReply.tsx holds the result skeleton until the turn settles                           | Keep actionable prices out of the partial response           |
| Editing replaced the only live scenario         | LiveTuner.tsx switches the existing segmented indicator and keeps the other estimate readable | Make the change reversible without animating the entire form |
| Home examples used a longer stagger             | globals.css reveals them over 220 ms with 30 ms offsets and a reduced-motion fallback         | Keep the focus on editing the first question                 |

**Verdict.** Approve the tested browser interactions. Validate touch and assistive technology on real hardware before claiming native parity.

## Verification on 14 December 2026

- The production build completed. The production browser suite passed 63 tests in desktop and mobile Chromium. The fine-pointer removal test skips the touch project by design. WebKit and Firefox passed 16 targeted checks for gestures, interruption, drafts, scenarios and pair selection.
- The full project check passed 648 unit tests during implementation. The final focused rerun passed 80 tests across seven files. The eight static suites, TypeScript, lint, changed-source formatting and whitespace checks passed.
- The browser audits passed 123 visual checks and 12 accessibility checks. The final build rendered one visible composer and the supporting routes loaded without page errors. Physical keyboards, VoiceOver, actual network performance, live provider contact and field performance metrics remain unverified.
- Relevant code locations include src/components/ui/Sheet.tsx:117 for capture, src/components/AssistantReply.tsx:106 for stream readiness, src/components/live/LiveTuner.tsx:249 for branch state and src/app/globals.css:1357 for the example reveal.
