# 039 · A better conversation from launch to decision

**Status** Implemented locally, automated checks passed · 14 December 2026 · follows [038](038-quotedesk-redesign.md)

**First release goal** A person can ask for a comparison, supply one missing detail, understand the main trade-off, question a charge and return to the original result without retyping or losing their place.

## Implementation record

- **Start and ask.** The Q appears only while the cold entry surface is waiting. The composer stays mounted. Returning users can continue the most recent comparison or refill the last question without seeing the question text on the home screen. Three examples cover comparing, budgeting and understanding a charge.
- **Answer.** [Presentation](../src/lib/presentation.ts) recognises eight kinds of follow-up. [Evidence resolution](../src/lib/focused-evidence.ts) rebuilds the referenced turn and checks it before [the focused reply](../src/components/FocusedAnswer.tsx) appears. These local exchanges carry references in message metadata and stay out of subsequent pricing requests. New amounts and unsupported wording continue through the regular conversation. A missing or mixed comparison can require a fresh question.
- **Edit and return.** [Entry values](../src/lib/entry-values.ts) defines rand parsing and loan duration choices. [PlanPicker](../src/components/PlanPicker.tsx) uses the existing responsive sheet and keeps the other selection unavailable. Saved GP scenarios retain the pair and whole visit count. [Branch storage](../src/lib/branches.ts) isolates drafts, keeps reading positions and guards against overwriting a newer device copy. Tab-only mode applies to new branch and scenario changes. Existing copies remain until deleted.
- **Review.** [Document review](../src/components/ImportQuote.tsx) labels sources and links PDF pages locally. The original document is never part of the transcript. [Live review](../src/components/LivePartner.tsx) waits for the revision returned by the vote request. One active host invite per tab stays accessible in conversation tools when the saved list changes. Revoke the previous review before sharing a changed selection.
- **Measure.** [Local diagnostics](../src/lib/quality.ts) uses the browser Performance timeline. Inspect entries beginning with `quotedesk.` during a session. Timings measure hydration of the composer and the first successful evidence check from navigation start, including restored turns. Fixed event names record invalid attempts subsequently corrected, accepted answers, scan corrections, failed writes or restores and reconnects. No event collector or external analytics account is required.

### Local verification

On 14 December 2026, `pnpm check` passed 49,090 static cases and 717 tests across 67 files. The Chromium desk and partner suites passed all 35 checks, including entry overflow and draft retention at 320, 360, 390, 768 and 1440 px, the GP picker at 320 px, a charge reply after reload, returning from a branch, a corrected PDF baseline, scanned input and live agreement. Production build, typecheck, lint and formatting passed. These results apply to the local environment.

### Release follow-up

| Owner              | Remaining evidence                                                                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product and design | Observe the first comparison on a real device, including first input before hydration. Obtain fluent review before expanding financial translations.                                            |
| Accessibility QA   | Exercise VoiceOver and TalkBack, 200% zoom, forced colours, reduced motion and virtual keyboard transitions on physical phones.                                                                 |
| Web performance    | Compare cold and warm timing distributions on a throttled connection against the previous release. Verify installed launch on iOS and Android.                                                  |
| Operations         | Test simultaneous sessions, reconnects, expiry and revocation across deployed instances sharing the room database. Verify interrupted OCR downloads and low-storage recovery on target devices. |

## Original experience brief

Design this sequence at 360 px and at desktop width before extending it to every product. Use the existing medical transcript fixture and real engine outputs. The copy below is illustrative. Brackets indicate slots filled from verified data.

1. **Open.** The Q and wordmark appear on the theme-matched canvas. The composer is already available. A returning visitor can reopen a saved comparison by name.
2. **Ask.** “Medical aid for two adults and two children.” Show the stated counts once. Ask only for missing ages in the dock, with a clear way to skip where permitted. Preserve free text and the keyboard.
3. **Read.** Lead with the relevant catch, then the price, cadence, basis and source. Show one useful next action, chosen from supported actions. Leave all options one tap away.
4. **Question.** “Why would I pay that?” Reply beside the referenced charge with its meaning and verified basis. If the data lacks the condition that triggers it, say so. Keep the original plan in view.
5. **Experiment.** “What if we visit the GP more often?” Open the existing two-plan comparison with the chosen pair. Show the assumptions before the result. Keep the controls, numbers and chart in one view.
6. **Return.** Keep the scenario, give it a useful name, and reopen it from the start screen. Restore the plan pair, visit count, selected field and scroll position. Revalidate before a new shortlist action.
7. **Decide together.** Open a partner review from saved offers. Let both people pick independently. When they disagree, show the two relevant differences, then let them inspect the original terms.

### Proposed phone layout for a focused answer

```text
You     Why is this plan cheaper?

Tru     [Plan] · [comparison basis]
        [Specific restriction or charge]
        [Verified amount] / [period]
        [What is included]  ·  Source ↗

        [Compare the two catches]     More ⌄

        ──────────────────────────────────
        Replying to [plan · charge]     ×
        Ask a follow-up…                 ↑
```

The answer lives on the same surface as the prose. Align the catch, amount, evidence and actions to the same left edge. Reserve colour for interaction, risk and verification. Put the action after the actual answer. On desktop use spare width for a second comparable column or an explicitly opened reference panel. Keep the conversation at its existing readable measure.

## 1. Launch and visual hierarchy

**Splash screen.** Reuse `BrandMark` and `Wordmark` in `src/components/brand.tsx`. The existing manifest already supplies install icons and a light background. Audit installed launch on Android and iOS separately. Match the supported background and theme settings to the first rendered canvas. Leave safe padding around the Q.

- For a cold web launch, show a minimal branded shell in the entry area only while startup is genuinely pending. Keep the server-rendered composer accessible. No modal, focus trap, timer, sound, network request, forced minimum display or second splash after an OS launch.
- Fast startup goes straight to the desk. Skip the branded intro on reload, branch changes, partner links, shared prompts and return from background. A warm return opens at the saved place.
- A failed restore leaves a usable composer with **Retry restore** and **Start fresh**. Do not overwrite the stored conversation from a failed read.
- Test the first frame in dark, light and forced colours with slow storage and slow JavaScript. Record time until the first character is accepted, including taps made before hydration.

**Entry.** Give new visitors a single invitation and three examples that demonstrate different jobs, such as comparing cover, checking affordability and understanding a fee. Examples fill editable drafts. For returning visitors, prioritise one specific **Continue** row with a neutral title, category, last change and branch count. Keep private amounts off the home screen. Move the full library behind **See saved comparisons**. Differentiate saved offers, reusable checks and conversation history in the labels.

**Reading.** Use the existing AAA tokens, body text of at least 16 px, tabular numbers and nonbreaking rand groups. Reserve the largest number style for one clearly labelled figure per answer. Keep the period beside the amount. Let long catches wrap before any price. Use thin separators between sections, no repeated shadows or nested frames. Show a stable provider name when a mark is missing.

**Navigation.** Show the active branch on mobile without opening the plus menu. Offer **Back to original** after a fork. Collapse the pinned verdict while editing if it competes with the keyboard. When someone reads earlier messages, stop following the stream and show a quiet **New answer below** control. Preserve the top visible message and its offset through all local updates.

## 2. Choose the input by the decision

Use `src/lib/intake.ts` for meaning, requiredness, validation and conditional visibility. Derive presentation hints from the product and tool schema. The model may choose permitted field IDs only. Reuse one parser and formatter in intake, the tuner, limits, imported values and review. Avoid a second set of business limits in `IntakeField.tsx`.

| Job                                                                  | Recommended interaction                                                                                                                                 | Acceptance detail                                                                                                                                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adults, children                                                     | Explicit quick counts, then existing stepper with direct numeric entry                                                                                  | Untouched stays unknown. Zero children removes age questions and invalidates stale dependent values.                                                                       |
| Child ages                                                           | One labelled numeric field per child with Next and Done                                                                                                 | Preserve siblings on edits, accept zero, explain why ages matter, never infer missing ages.                                                                                |
| Age or birth date                                                    | Ask for age in years if the tool only needs age and the schema permits it. Otherwise use day, month and year fields with date picker as an alternative. | Resolve schema and evidence mappings first. No scrolling through decades. Test leap days and birthdays.                                                                    |
| Prior scheme cover                                                   | Direct years with small increments and “I don’t know” when optional                                                                                     | Unknown stays different from zero. Show how uncertainty limits the answer.                                                                                                 |
| Income, insured value, balance, desired credit limit, loan principal | Labelled rand field with numeric keyboard, pasted-value parsing and visible unit                                                                        | Give balance and desired limit distinct labels. Remove generic income presets that can anchor a sensitive answer. Never coerce malformed input.                            |
| Monthly budget, recurring payment, medication spend                  | Rand field with fixed cadence, optional fine adjustment after a value exists                                                                            | Accept permitted decimal formats, preserve caret while editing, format on blur. A budget never becomes income.                                                             |
| Personal loan or bond duration                                       | Product-specific supported term chips, then exact input with months or years                                                                            | Replace the shared 11-choice list. Keep integer months canonical. Changing units never changes the duration. Unsupported values get an explanation and valid alternatives. |
| GP visits and other bounded counts                                   | Slider for exploration paired with editable count and step buttons                                                                                      | Use the engine bounds. Expose exact value and units. Avoid model requests on drag. No drag-only controls.                                                                  |
| Province                                                             | Accessible list of nine names with typeahead, native fallback                                                                                           | Use a sheet only when the keyboard or dock would clip the list. Restore focus on selection.                                                                                |
| Provider or plan pair                                                | Searchable pickers for long sets, short radio lists otherwise                                                                                           | Keep provider and plan together, exclude duplicates, preserve order, explain disabled rows.                                                                                |
| Employment, contact, preferences                                     | Explicit Yes/No for an unanswered fact, checkbox for consent, switch for an immediately applied preference                                              | Contact stays optional, unchecked and separate from saving. No hidden default.                                                                                             |
| Imports                                                              | Local file picker plus supported drop/paste, page-level review and editable candidate rows                                                              | Distinguish original text, scanned text and manual edits. Nothing applies without confirmation.                                                                            |
| Partner vote                                                         | Radio group with a clear choice action and an explicit undecided state                                                                                  | Keep both participants’ selections distinct. Reconcile with the server before claiming agreement.                                                                          |
| Branch names and reminders                                           | Suggested editable name from changed field and category, native date input                                                                              | Avoid sensitive amounts in titles. Explain calendar export and give a recovery path if download fails.                                                                     |

**Field behaviour.** Preserve partial edits. Validate on blur or attempted advance. Explain what to correct immediately below the field. Focus the first invalid field on submit. Return from review to exactly the edited question. Test hardware keyboards, IME composition, decimal commas, spaces, large text and paste. Never change an answer when the keyboard merely closes.

## 3. Generative UI that understands the follow-up

The current `AssistantReply.tsx` can render an inline result, expanded deck, pair selector, decision tools, verification and tuner in the same turn. Introduce a small, typed presentation decision before adding more components.

| User asks             | First response                                                            | On request                                             |
| --------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------ |
| “Which is cheapest?”  | Catch, lowest comparable amount, basis and count                          | Full ranked set with the same order                    |
| “Why this fee?”       | Referenced charge, frequency, source and known condition                  | Same charge across alternatives                        |
| “Which of these two?” | Biggest supported difference, both catches and same-period amounts        | All terms and missing attributes                       |
| “What changed?”       | Changed input, previous and new verified values, comparable delta         | Restore or branch                                      |
| “Can I afford it?”    | Payment against the stated limit and separately labelled once-off charges | Adjust limit. Never imply approval.                    |
| “What if…?”           | One relevant control with unchanged baseline and exclusions               | Save as scenario or make a branch                      |
| “My hospital?”        | What the table cannot confirm                                             | Copy a provider question or compare supported benefits |
| “Summarise this”      | Choices, catches, assumptions and unresolved checks                       | Redacted export or live review                         |

**Implementation contract**

1. Build a pure resolver alongside `src/lib/inline-result.ts` and `turn-summary.ts`. Inputs include intent, active turn, referenced product and field, tool evidence, verification state and available actions. Output a finite view kind, evidence references, primary action and permitted secondary actions.
2. Bind replies to stable turn, product and field IDs. Today `IntentBar.tsx` submits a readable reference. Preserve that label for the transcript. Resolve the actual evidence separately, especially when a provider appears in multiple branches. Never parse a quoted amount as a new financial input.
3. Keep the existing catalog, registry and deterministic fallback. Derive display components from verified rows first. Register a new model-selectable card only when a distinct schema and verification rule are justified. Fail closed on invalid references, missing evidence or incompatible periods.
4. An explanation about one charge should not repeat the deck. For a mixed question, keep supported results visible and name the unsupported part. If two referents are plausible, ask a short disambiguation question with both labels.
5. Give each turn one prominent next action. Put optional tools behind a labelled disclosure. Show only actions whose required data exists. Preserve a plain-text route at every step.
6. Show real execution states only. Separate streaming, checking, ready, partial, unavailable, interrupted, stale and offline. Announce meaningful state changes once. Keep incomplete figures out of saving, ranking and sharing. Retry only the failed part if the server can preserve the other evidence.
7. Link a result to its source row, data date, input assumptions and exclusions. Label imported amounts as the user's baseline and live-room figures as shared snapshots. Never present either as freshly verified provider data.

## 4. Components and Easy UI references

Use the [Easy UI catalog](https://easyui.site/components) as design research. Adapt behaviour into existing primitives using Motion, the current icon set and local tokens. Inspect dependencies, accessibility and licence before borrowing code. No package installation is assumed.

| Reference                                                                   | QuoteDesk component work                                                                                                                                                                  |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Prompt Input](https://easyui.site/components/prompt-input)                 | Extend `IntentBar` with a single context area for a reply, file or resumed form. Show the active target, remove action and one primary submit or stop control. Keep the textarea mounted. |
| [AI Response](https://easyui.site/components/ai-response)                   | Extend the existing adaptation in `src/components/easyui/ai-response.tsx`. Keep prose, inline source links and typed results in one reading order. Copy includes the catch and units.     |
| [Model Picker](https://easyui.site/components/model-picker)                 | Build a shared `PlanPicker` that uses the same selection and search state in a desktop popover and a phone sheet.                                                                         |
| [Animated File Upload](https://easyui.site/components/animated-file-upload) | Evolve `ImportQuote` into local file review with cancel, retry, page reference, extracted label and editable amount. Say “Reading on this device”.                                        |
| [Unfold Accordion](https://easyui.site/components/unfold-accordion)         | Consolidate repeated disclosure styling into `ReviewDisclosure` over native details. Summaries should say what will be revealed, for example “Fees and exclusions”.                       |
| [Bar Chart](https://easyui.site/components/bar-chart)                       | Pair the GP chart with a static text result, common scale and accessible values. For a crossover show the last cheaper visit, any exact tie and the first strictly cheaper visit.         |
| [Sheet](https://easyui.site/components/sheet)                               | Extend `ui/Sheet.tsx` with consistent focus return, keyboard-safe scrolling and a visible close action. Avoid nested sheets.                                                              |

**Custom components worth building first**

- **Charge explanation.** One reusable row for label, verified value, cadence, condition, missing information and source. It powers the offer sheet, a focused reply and a difference row.
- **Comparison change.** Show what the user edited, what changed financially and which assumptions stayed fixed. Refuse a misleading delta if the quote type or period changed.
- **Scenario switcher.** Show branch name, parent, last meaningful change, device save status and restore action. Keep scenarios within their parent comparison. A failed save must remain distinguishable from a successful device save after reload.
- **Scan review.** Put the extracted amount beside a locally rendered crop when a source location exists. Otherwise link to the page. Label uncertain digits or conflicting candidates for review and allow corrections before applying. Discard page images on close.
- **Partner decision.** Show a fixed pair of choices with “You” and “Partner” markers. During reconnect, retain the last acknowledged state, show pending changes separately and never let a remote vote count as acknowledgement of a local write.

## 5. Motion and micro-interactions

### Opportunities

Use the existing `duration.micro` of 200 ms and `ease.out` of cubic-bezier(0.16, 1, 0.3, 1), mirrored by `--duration-micro` and `--ease-strong-out`. All rows below use that duration and curve. Apply the final accessible state immediately. Keyboard activation and focus movement are instant. Reduced motion uses opacity only, from 0.85 to 1 for the same interval, with static launch and no delay if preferred. No stagger. Cancel old transitions on reversal.

| #   | Location                                      | Today                                      | Purpose                     | Frequency        | Suggested motion and functional reason                                                                                               |
| --- | --------------------------------------------- | ------------------------------------------ | --------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `intake/IntakeCard.tsx:746`                   | Type instead hides the controls            | Spatial consistency         | Occasional       | Fade the resumed field group from 0 to 1 and translate Y from 4 px to 0. Preserve the caret and dock anchor.                         |
| 2   | `ImportQuote.tsx:116`                         | Applying a candidate changes another field | Feedback                    | Occasional       | Fade in a check beside the destination, scale 0.96 to 1. Let the user see which field changed without moving the amount.             |
| 3   | `Branches.tsx:70`, `ComparisonLibrary.tsx:27` | Switching reloads the page                 | Preventing a jarring change | Occasional       | After in-place restoration works, fade the branch label from 0 to 1 and translate X from 4 px to 0. Keep unchanged turns stationary. |
| 4   | `LivePartner.tsx:300`                         | Agreement appears after the live update    | State indication            | Occasional       | Reserve a status line. Fade the agreed label from 0 to 1 with Y from 3 px to 0. No focus or list reordering.                         |
| 5   | `DecisionTools.tsx:166`                       | A kept scenario appends below the form     | Feedback                    | Occasional       | Show the new row at final layout with opacity 0 to 1 and Y from 4 px to 0. Confirm the storage outcome separately.                   |
| 6   | `app/page.tsx:1378`, `brand.tsx`              | No dedicated web startup state             | Delight                     | Rare cold launch | Fade only the Q from 0.85 to 1 and scale 0.98 to 1 while waiting. Abort on readiness, with no exit sequence blocking input.          |

Line numbers are review anchors and can move. These are design hypotheses from source inspection. Validate timing on a real device.

### Rejected candidates

- **Frequency.** No typing animation on input, keyboard navigation, repeated numeric adjustments or each streamed word.
- **Function.** No rolling through fictional prices, decorative graph drawing or automatic reshuffling during a comparison.
- **Purpose.** No fake verification progress, animated reasoning, confetti for a financial choice or ambient shimmer on settled results.
- **Speed.** No timed logo takeover or long coordinated transitions before the first question.
- **Function.** No swipe-only selection, hover-only controls or gesture-only confirmation. Retain the existing sheet gesture physics and explicit controls.

### Verdict

The existing motion system is sufficient. The highest-value change is preserving continuity between typing and structured answers. Prototype that transition first. Use `improve-animations plan <suggestion>` for an implementation handoff if a motion item needs its own engineering plan.

## 6. Production work that changes the experience

- **Continuity and privacy.** Move branch switching off full reloads only after adding a single transaction for chat ID, evidence origin, profile, draft, selected turn and focus. Test stale tabs and storage exhaustion. Avoid saving an entire tree on every rename keystroke. Show the saved scope and offer a session-only path for shared devices.
- **Bandwidth.** Keep the launch shell independent of document parsing, OCR, collaboration and charts. Show the first scan download size before starting on a metered connection. Keep text PDFs on the text path. Offer manual entry at all times. Test interrupted downloads and cancel during worker startup.
- **Collaboration.** Tie acknowledgement to a vote revision or mutation ID. Make host controls reachable after the shelf changes. Show who can use a link, expiry, a revoke action and closed state. Verify reconnect, simultaneous voting, expiry and deletion across the actual deployment topology. Schedule expired-record cleanup if a fixed deletion deadline is promised.
- **Accessibility.** Test zoom, dynamic text, high contrast, focus return, keyboard-only navigation, screen-reader order and long translated labels. Use visible labels and a live region for completed actions. Have fluent human reviewers approve financial explanations before broadening language coverage.
- **Quality signals.** Measure time to editable composer, first verified answer, correction rate by field type, failed saves, failed restores, OCR correction rate and collaboration reconnects. Use aggregate event names and durations only. Exclude financial values, chat text, files, room links and personal identifiers.

## 7. Delivery order and release gates

Each slice should be independently releasable. Scope is sequenced by dependency, with no calendar estimates until the baseline is measured.

| Slice                      | Work and files                                                                                                                                 | Demonstration required before moving on                                                                                                                       |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 · Baseline               | Record the seven-step flow above, a loan and an unsupported request. Capture cold/warm start, narrow phone, dark theme and slow connection.    | Saved fixtures, before screenshots, performance baseline and a list of actual failures.                                                                       |
| 1 · Entry and input        | Brand shell, `IntentBar`, `IntakeCard`, `IntakeField`, field metadata and money parser. Start with duration and money.                         | Cold start adds no intentional wait. Enter a non-preset supported term, switch to typing, resume, submit once. No clipped controls with mobile keyboard open. |
| 2 · Focused GenUI          | Typed resolver, stable references, charge explanation and change summary. Update catalog or grounding only where needed.                       | Replay every intent in section 3. One-fee follow-up stays focused. Missing and mismatched evidence never enables shortlist or share.                          |
| 3 · Comparison and return  | Shared picker, disclosure, anchored navigation, GP comparison and scenario switcher.                                                           | Switch branches and back with no cross-branch leakage. Restore a named scenario in a new session. Recover cleanly from failed storage.                        |
| 4 · Documents and partners | Scan review, explicit correction, acknowledged votes, room lifetime and reconnect states.                                                      | Review a mixed scan, cancel mid-read, correct a candidate, then test two browsers disagreeing, reconnecting and closing the room.                             |
| 5 · Polish and release     | Apply accepted motion only to stable interactions. Review supporting pages and copy, verify launch icons, regression fixtures and performance. | All release checks below pass or a specific exception is recorded with an owner.                                                                              |

**Release checks.** Run `pnpm check`, typecheck, lint, formatting and production build. Use the repo e2e skill for browser checks. Cover 320, 360, 390, 768 and 1440 px, 200% zoom, both themes, reduced motion, touch, keyboard, a low-end Android handset and iOS Safari. Verify no page overflow, hidden catch, layout jump during a tap, draft loss, duplicate submission or unwanted contact. Challenge stale server evidence, unavailable storage, a slow first scan, an expired invite and a missing network list.

**Suggested performance gates.** Compare against the recorded baseline. Require no additional startup request for the splash, no OCR or room code downloaded for an ordinary first question, no extra pricing call for presentation-only controls, and no regression in time to an editable composer. Record any exceptions with measurements.

**Later experiments.** A private decision journal bound to a saved option, a “What would change the ranking?” explanation limited to engine-supported comparisons, and a partner disagreement view prioritising verified differences. Test comprehension before adding more permanent controls.

**Evidence boundary.** This is a planning review of local source and published Easy UI references. The live Squint server was unavailable. The visual direction uses the recorded preference notes in [the repo design research](../docs/research/inspicado-redesign-2026-12-14.md). No live usability study or performance measurements were conducted for this plan.
