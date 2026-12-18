# 044 - Ack card grammar full implementation

Status: Implemented in the working tree. See `docs/mobile-first-desk-plan.md` for the measured results.
Depends on: `plans/043-ack-design-discipline.md` (implementation currently uncommitted in the working tree)
Source: audit of four Ack mobile assistant cards (Grok Bot, Codex, Claude Code, Instinct)
against the QuoteDesk medical comparison at 320, 360, 390, 430 and 1280px plus 390px dark.

## Goal

Close the composition and product-adaptation gaps left after plan 043, so a QuoteDesk
answer reads as one Ack-style reply card:

- one composed answer surface, not a stack of tinted and bordered boxes;
- one dominant figure and one dominant action;
- the catch leading, the figure second, one product-specific adjustment third;
- the full comparison available on demand via the primary action, without repeating the
  answer immediately underneath;
- every financial product gets its own answer shape from existing verified engines;
- no truncation, clipping, horizontal scrolling or horizontal page overflow from 320px up;
- elevation and colour carry one consistent meaning in light and dark mode.

This plan does not change any engine, rate table, provider, catalogue or verification
rule. Every figure stays a projection of a verified spec or a live recomputation from the
same engine row.

## Non-negotiables

- The catch leads every priced answer, before the flattering figure. No co-payment,
  excess, fee or catch text may be removed from the product; the lead offer keeps its
  catch in the answer and the other offers' catches remain reachable from the answer
  (catch comparison disclosure) and from the full comparison.
- No figure, provider, hospital, network or rate is invented. Adaptive widgets call the
  existing engines for the same provider/product and never substitute another lender,
  plan or product when a scenario drops out of the tables.
- Contact stays opt-in and never gates a comparison.
- 16px body floor, 44px targets, no hover-only affordance, no dead end.
- Cards and comparison stay inside the assistant turn.
- `pnpm check` is the contract. No new UI dependency. 320px width must never overflow
  horizontally.
- Do not commit the working tree unless the user asks.

## Baseline (measured before this plan)

Seeded medical transcript (`tests/fixtures/medical-transcript.json`), current uncommitted
build from plan 043:

| Viewport | Inline answer h / w | Figure | Primary CTA               | Secondary           | Composer top | Document height | First deck card | Defects                                                                                  |
| -------- | ------------------- | ------ | ------------------------- | ------------------- | ------------ | --------------- | --------------- | ---------------------------------------------------------------------------------------- |
| 320      | 907 / 288           | 32px   | top 684, bottom 728, 219w | top 736, bottom 780 | 778          | 3740            | -               | secondary overlaps dock; composer placeholder wraps and clips; GP names truncate to 25px |
| 360      | -                   | 32px   | -                         | -                   | -            | -               | -               | Medihelp GP row 65/67px                                                                  |
| 390      | 863 / 358           | 32px   | top 660, bottom 704, 219w | top 712, 44px       | 778          | 3291            | 1361            | catch text appears 2x; deck repeats answer; secondary is filled `#EDF0FF`                |
| 430      | -                   | 32px   | top 635                   | same row            | -            | -               | -               | primary and secondary share a row                                                        |
| 1280     | 658 / 784           | 36px   | right column              | right column        | -            | 4607            | 1130            | 20rem right column truncates both GP names to 24px                                       |

Other confirmed facts:

- `pnpm typecheck` passes. Plan 043 verification unit/e2e numbers were not re-run during
  the audit; this plan re-runs `pnpm check` at the end.
- `src/components/InlineGpAdjustment.tsx` line 45 applies `truncate` to provider names.
- `src/components/cards/CompareTableCard.tsx` line 107-109 uses `overflow-x-auto` with a
  `min-w-[30rem]` table on phones.
- `src/components/AssistantReply.tsx` renders the deck unconditionally for ordinary
  inline turns (`showDeck` true when `inline.count > 1`); "Compare all N options" only
  scrolls to it.
- `src/components/InlineResult.tsx` uses no surface: provider row on canvas, amber boxed
  catch, figure, bordered grey GP box, primary, filled secondary, cadence toggle.
- 34 `shadow-rest` usages remain across 19 components, including in-flow deck rows and
  filter pills.
- Green is used for ranking ("Top ranked", "Lowest:") as well as verification.
- `InlineResult` renders `InlineGpAdjustment` only for medical. Insurance, credit card,
  personal loan and home loan short answers get no inline adjustment. `LoanTermPreview`
  exists only inside `DecisionAnswer`.

## Locked decisions

These resolve the open questions so execution does not relitigate them.

1. **One answer surface.** `InlineResult` becomes one white reply card
   (`rounded-card`, hairline `border-line`, light `shadow-rest`; dark mode uses tonal
   surface plus hairline, no shadow). Inner sections use dividers and quiet inset panels
   with no border, never box-on-box. The card stays inside the assistant turn. Deck rows
   and cards stay flat with hairlines.
2. **Comparison is disclosed, not duplicated.** For an ordinary inline answer with more
   than one priced offer, the rendered spec/deck is not mounted on first paint. The
   primary action "Compare all N options" toggles the full comparison in place, then
   scrolls and focuses it. When open it reads "Hide full comparison" and
   `aria-expanded="true"`. Every card, catch, fee and detail remains in the expanded
   comparison; nothing is deleted or hidden from the product. Composed paths
   (`household`, `comparison`, `DecisionAnswer`) keep their existing flow.
3. **One filled action.** The primary CTA is full width and at least 48px tall on
   phones, `bg-accent-fill`. Secondary actions (`Side by side`, budget suggestion) are
   quiet text/ghost buttons with no filled background. Only one filled blue control is
   visible in the answer.
4. **Cadence is supporting detail.** Monthly/Annual stays a shared remembered preference
   but sits below the primary action in the supporting details row, not between figure
   and action.
5. **Phone comparison stacks.** The expanded comparison uses a single vertical column
   of cards on phones; no horizontal carousel or horizontal table scrolling. The
   side-by-side pair view stays a two-column comparison inside its disclosure.
6. **Product adaptation uses existing engines.** Each category gets one inline widget:
   medical GP visits (exists), insurance cover amount, credit card payment/limit, and
   personal/home loan repayment term. Inputs come from the single tool call's inputs,
   figures from the same engine row. If a scenario has no row, say so; never substitute.
7. **Green means verified.** Ranking ("Top ranked", "Lowest") and "cheapest" markers
   become neutral. Green stays for verified/matched/full cover only. Provider logos
   remain brand identity marks, not status colour.
8. **Elevation allowlist.** Shadows only on the answer card, composer, sheets, menus,
   tooltips and errors. Everything in flow inside the answer/deck is flat plus hairline.
9. **Figure range.** Move mobile figure from 32px to 34px and keep desktop at 36px
   (within the original 32-36px brief). Verify the longest fixture value still fits at
   320px without clipping.

## Phase 1 - Disclosure instead of duplicate deck

### 1.1 Collapse the ordinary comparison deck in `AssistantReply.tsx`

- Add `const [comparisonOpen, setComparisonOpen] = useState(false)` and derive:
  - `const collapsibleDeck = Boolean(!composed && showInline && showDeck && inline?.best);`
  - Reset `comparisonOpen` when `collapsibleDeck` turns false or the turn changes.
- Keep `showDeck` meaning "this turn has a deck to show" but gate what is mounted:
  - `composed`: `<ResultDetails label={...}>{deckBody}</ResultDetails>` unchanged.
  - `collapsibleDeck && !comparisonOpen`: mount only the answer (and supporting
    details), not the deck; `aria-controls` is omitted while closed.
  - `collapsibleDeck && comparisonOpen`: mount `<div data-answer-comparison="">{deckBody}</div>`
    with the existing `deckId`, `tabIndex={-1}`, `scroll-mt-4`.
  - Non-collapsible ordinary path: current inline render.
- `compareAllAction` becomes a controlled toggle:
  - `aria-expanded={comparisonOpen}`,
  - `aria-controls={comparisonOpen ? deckId : undefined}`,
  - `data-primary-action=""`,
  - label "Compare all N options" when closed, "Hide full comparison" when open,
  - chevron rotates; reduced-motion users get instant scroll.
- Add an effect: when `comparisonOpen && collapsibleDeck`, after the deck mounts,
  scroll the deck into view (`block: "start"`) and focus it with `preventScroll` so
  keyboard/screen-reader users arrive at the comparison. Do not move focus when closing.
- Keep `inlineHasCadence` so the expanded deck still omits its duplicate price toggle.
- Keep `CatchComparison` inside the answer as supporting detail so all catches remain one
  tap from first paint even while the deck is collapsed.

### 1.2 Stack the expanded comparison on phones

- Extend `InlineAnswerProvider` in `src/components/inline-answer-context.tsx` to carry
  `{ hasCadence, stacked }` and set `stacked: true` for the ordinary answer comparison.
- In `src/components/cards/SectionGrid.tsx`:
  - when `stacked`, render cards in a plain vertical flow instead of wrapping each in
    `MobileDeckCard`;
  - hide carousel arrows, pagination counter/dots and "Option n of m" controls, and
    replace them with a quiet count line (for example "5 priced options") already
    derived from the section;
  - disable `scrollDeck` keyboard handling when stacked.
- Add a scoped rule in `src/app/globals.css` after the existing phone deck rules for
  `[data-answer-comparison] .result-grid[data-columns="1"]`: `display: grid`,
  single column, `overflow: visible`, no scroll snap, children `width: 100%`. Keep the
  existing carousel only for decks outside the answer comparison.
- Ensure `SectionGrid`'s provider filter row wraps or is reachable without horizontal
  scrolling too; audit its `filter-row` overflow inside the stacked deck and either keep
  the swipeable row with visible affordance or let it wrap. Acceptance is no horizontal
  scroll of the document or comparison container.

### 1.3 Update tests that assumed the deck was immediately visible

- Any unit/e2e test that queried deck cards directly after a seeded medical turn must
  click the primary action first or use a shared helper. Known files to review:
  `tests/unit/catch-first.test.tsx`, `tests/e2e/mobile-desk.spec.ts`,
  `tests/e2e/desk.spec.ts`, `tests/e2e/decision.spec.ts`, `tests/desk.e2e.ts`,
  `tests/unit/deck-slot.test.tsx`, `tests/unit/card-layout-transitions.test.tsx`.
- Do not weaken assertions about the deck's own content; only change how it is opened.

### Acceptance

- Seeded medical at 390 before any tap: visible catch text count is 1; no
  `[data-answer-comparison]`; primary `aria-expanded="false"`.
- Clicking primary mounts 5 offer cards, all catches and details, sets
  `aria-expanded="true"`, focuses the comparison and scrolls it into view; clicking again
  unmounts it.
- First-paint document height: 390px from 3291 to <= 2100px; 1280px from 4607 to
  <= 2900px; 320px from 3740 to <= 2400px.
- Expanded comparison at 320-430 has no horizontal scroll (`scrollWidth <= clientWidth`
  on document and `[data-answer-comparison]`).
- Full comparison content (cards, annual cost, metrics, sources) is identical to the
  current deck when opened.

## Phase 2 - One composed answer surface and a compact catch

### 2.1 Make `InlineResult` the one reply card

Files: `src/components/InlineResult.tsx`, `src/app/globals.css` if a helper is needed.

- Root section becomes `data-inline-result="" data-surface="reply"` with
  `rounded-card border border-line/80 bg-shell p-4 shadow-rest dark:shadow-none` and
  existing max width; keep the container-query grid for wide columns (see 4.5).
- Inside the card, structure with dividers, not nested boxes:
  - identity header row (neutral rank/product caption + `01 / 05`);
  - provider tile + provider + product name;
  - quiet catch panel (amber is kept, background weight reduced);
  - divider, then figure column: figure + unit, annual care line, adjustment, actions,
    cadence, catch comparison;
  - supporting details section below a `border-t border-line/70 pt-3` divider: metrics,
    highlight, provenance (`WhyThisPrice`, source).
- Remove `rounded-row bg-catch-soft p-3` wrapper around `CatchBlock` and replace with a
  quiet amber inset (`rounded-input bg-catch-soft/60 px-3 py-2.5`, no border). The
  adjustment keeps an inset fill (`rounded-input bg-inset/60 p-3`) with no border.
- No element inside the answer card should carry its own outer `border` except the card
  itself, buttons/inputs, and the pair comparison disclosure content.

### 2.2 Compact the inline catch without hiding conditions

File: `src/components/cards/CardExtras.tsx` (`variant="inline"`).

- Keep the `The catch` label, amber icon, lead sentence and `text-callout` readable at
  16px.
- Put the "See all conditions" / "Show less" toggle on the same line as the label (or as
  a trailing inline text action) with a 44px hit area that does not add a separate 44px
  row to the layout (for example a pseudo-element expanded hit area on the button).
- Keep the current behaviour: phones show lead + toggle; wider viewports show full catch;
  expanded phones show full catch. Do not change `splitCatch` or remove text.
- Target catch block height <= 132px at 390px for the seeded medical fixture (currently
  about 168px); verify the full text is reachable.

### 2.3 Neutral identity header

- In `InlineResult`, remove `SealCheck` and `text-verify` from the rank caption.
  Render rank/product as a neutral caption (`text-ink-subtle`, rank tabular) and only
  use green where verification is actually asserted elsewhere (`VerificationPill` /
  `VerifiedScope`). Wording must not claim verification before it happened.
- Keep `01 / 05` metadata neutral.

### 2.4 Figure sizing

- Adjust `--text-figure` in `globals.css` so phones render 34px (2.125rem) and
  desktop 36px (currently 32/36). Keep weight 600, tabular lining numerals, tracking.
- Add `flex-wrap` to the `[data-inline-figure]` row so the unit can drop below rather
  than clip at 320px. Verify "R75 318 / year" and the seeded monthly figure fit without
  clipping or horizontal overflow at 320 and 390.

### Acceptance

- Single visible reply surface (`[data-inline-result][data-surface="reply"]`) with
  `rounded-card`, `bg-shell`, hairline and `shadow-rest` in light; no nested bordered
  panels inside except controls.
- Catch precedes figure in DOM and visual order; `catch-first` test passes.
- Catch block height <= 132px at 390; full catch available via toggle at 320/390.
- Figure 34px at 390 and 320; 36px at 1280; unit may wrap but never clips.
- Supporting metrics/highlight/provenance are readable at 16px minimum and stay inside
  the card.

## Phase 3 - Action hierarchy and supporting details

### 3.1 Full-width primary, quiet secondary

Files: `src/components/AssistantReply.tsx`, `src/components/OfferPair.tsx`,
`src/components/InlineResult.tsx`.

- Primary CTA (`compareAllAction`, and any other in-answer primary):
  - `min-h-12` (48px) and `w-full` at all widths inside the answer column;
  - `rounded-control bg-accent-fill px-5 text-callout font-medium text-on-accent`, focus
    ring unchanged; `data-primary-action=""`;
  - no wrap/overlap with secondary at 320; wrap only if content genuinely exceeds width.
- Secondary:
  - `OfferPair` trigger: remove `bg-accent-soft px-4`; use quiet text/ghost
    (`inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-callout
    font-medium text-accent`, active tint only on press, `data-secondary-action=""`).
  - `suggestionAction`: keep quiet ghost style, align padding/height with the pair
    trigger.
- `InlineResult` action area: `flex w-full flex-col gap-2`; primary first, then a quiet
  row of secondary actions. At wide container widths keep primary full width of the
  action column and secondaries below it.
- Do not style the expanded pair view's internal "Ask about these two" as a second
  competing primary in the answer; leave that action inside its opened panel.

### 3.2 Move cadence and read-aloud out of the primary path

- In `InlineResult`, render the Monthly/Annual `Segmented` after the actions, as a
  supporting detail row (still the same shared preference and tooltip, still inside the
  answer card, still 44px targets). It must not sit between figure and action.
- In `AssistantReply.tsx`, move `ReadAloud` from between the answer and the deck to
  below the deck/comparison block (quiet footer near `DecisionTools` and before the
  verification pill). It remains available on every checked finished turn and is not a
  dead end.
- Keep `NextMoves` below the action area; if it competes visually with the primary,
  reduce its chips to the existing quiet outline style without adding filled blue.
  Do not remove next moves.

### Acceptance

- At 390: primary width equals answer content width, height >= 48, bottom <= 700px;
  composer top >= 778px. At 320: primary and secondary both fully above composer with
  > = 12px gap (no overlap, no clipped secondary).
- Exactly one filled `bg-accent-fill` control inside the answer before opening
  comparison; secondaries have transparent background.
- Cadence toggle is below the primary in DOM and visually; ReadAloud is not between the
  answer and the comparison deck in DOM.
- All touch targets >= 44px.

## Phase 4 - Responsive defects and layout

### 4.1 Fix `InlineGpAdjustment`

File: `src/components/InlineGpAdjustment.tsx`.

- Remove `truncate` from provider `<dt>`. Use `min-w-0 break-words` and let the row
  wrap:
  `flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5`.
- Stack the stepper above the two rows below 380px:
  `flex flex-col gap-2 min-[380px]:flex-row min-[380px]:items-center min-[380px]:gap-4`;
  stepper wrapper `w-full min-[380px]:w-[9.5rem] min-[380px]:shrink-0`; `<dl>` `min-w-0
  flex-1`.
- Keep `role="status"` derived line and `MAX_GP_VISITS`; keep same-offer selection;
  pass optional initial visits from tool input if present while defaulting to 0.
- Keep the Panel visual quiet (no border, `rounded-input bg-inset/60 p-3`).

### 4.2 Fix the 320px composer placeholder

File: `src/components/IntentBar.tsx`.

- Current docked default placeholder "Ask a follow-up…" wraps to two lines in the
  textarea at 320 and the second line clips inside the composer height.
- Shorten docked placeholders to fit single line at 320: `"Follow up…"`, busy
  `"Drafting…"` (or equally short), saved checks `"Ask or open a check…"` only if it
  fits, and inline entry placeholder similarly. Keep full intent in `aria-label`.
- Add `min-w-0` to `fieldClassName` and ensure the composer field flex child can shrink
  without pushing buttons.
- Optionally add a stable `data-composer-field` hook and CSS to keep the placeholder on
  one line without increasing composer height. Composer stays 58px tall and controls
  stay 44px.

### 4.3 Remove horizontal scrolling from `CompareTableCard`

File: `src/components/cards/CompareTableCard.tsx` (and styles if needed).

- Replace the phone `overflow-x-auto` + `min-w-[30rem]` pattern with a responsive
  presentation:
  - phone/narrow container: stacked per-offer list where each offer has its name and a
    label/value list for the compared attributes; no horizontal scroll;
  - wide container (`@min-[40rem]` or existing container breakpoint): keep the semantic
    `<table>` (remove `min-w-[30rem]` from the phone path; allow only safe width at
    wide widths where container is at least 40rem).
- Keep the "Differences only" toggle working in both presentations and keep every
  regulated/shared row reachable.
- Add `data-label`/accessible names and keep table semantics at wide widths.

### 4.4 Verify stacked phone deck controls

- With Phase 1.2, confirm expanded deck at 320/360/390/430: cards full width, no
  carousel snap/overflow, no arrows/counter for the carousel, provider filter usable,
  all cards reachable without horizontal movement. Keep the existing carousel for
  decks outside the ordinary inline answer.

### 4.5 Desktop/tablet two-column answer

File: `src/components/InlineResult.tsx`.

- Move the two-column container query from `@min-[44rem]` to `@min-[48rem]` so tablet
  widths stay single column without squeezing.
- Wide grid: `grid-cols-[minmax(0,1fr)_minmax(0,22rem)]`, `gap-x-8`, right column keeps
  a hairline left divider. At 1280px inside the 52rem reply column there is about 400px
  for the catch and 352px for the figure/action column, with enough room for full
  provider names even before 4.1.
- Keep single-column flow below 48rem; do not shrink text or hide catches to fit.

### Acceptance

- Provider names in GP adjustment: `scrollWidth <= clientWidth + 1`, fully legible at
  320, 360, 390, 430 and 1280 for both fixture names (Bonitas, Medihelp).
- Composer placeholder at 320 fits one line without clipping; empty composer
  `scrollHeight <= clientHeight + 1`; controls remain 44px.
- `CompareTableCard` at 320-430: no descendant has `scrollWidth > clientWidth + 1`;
  differences toggle still filters rows; wide table still semantic.
- Inline answer at 1280: 2 columns, no clipped text, primary/action layout clean,
  document height meets Phase 1 target.
- Horizontal page overflow 0 at all five widths; answer horizontal overflow 0.

## Phase 5 - Product-adaptive short answers

All widgets: one relevant adjustment beside/under the figure, same discipline as GP
(compact inset, hairline labels, one interaction, derived line updating live, no
invented figures). Input values come from `singleCall.inputs` in `AssistantReply.tsx`;
pass an `adjustmentContext` prop into `InlineResult` from the latest checked single tool
call only when all offers share its category. Keep the existing `DecisionAnswer` path
unchanged except reusing shared pieces.

### 5.1 Shared wiring

Files: `src/lib/inline-result.ts`, `src/components/AssistantReply.tsx`,
`src/components/InlineResult.tsx`, new `src/components/inline/` components.

- Add a typed `InlineAdjustmentContext` (discriminated union by category/tool) in
  `inline-result.ts`:
  - medical: `{ kind: "medical"; gpVisitsPerYear?: number }`
  - insurance: `{ kind: "insurance"; product; sumInsuredZar; ageYears?: number; maxMonthlyBudgetZar? }`
  - credit loan: `{ kind: "credit"; principalZar; termMonths; monthlyBudgetZar? }`
  - credit card payoff: `{ kind: "credit-card-payoff"; balanceZar; monthlyPaymentZar; ... }`
  - credit card limit: `{ kind: "credit-card-limit"; desiredLimitZar }`
  - home loan: `{ kind: "home-loan"; ...home loan search inputs }`
- In `AssistantReply`, derive this from `singleCall?.tool` and `singleCall?.inputs`
  when `toolCalls.length === 1`, `!checkBudget`, not household/composed, and the inline
  offers all match that category. Otherwise pass nothing and keep the existing budget
  suggestion as a quiet secondary link.
- `InlineResult` renders exactly one adjustment:
  - medical with >= 2 offers: `InlineGpAdjustment`;
  - otherwise the category widget below when inputs exist;
  - if the necessary input is missing or the plan is no longer priced for the scenario,
    show a truthful short message ("That cover amount isn't priced for this plan in
    these tables.") or omit the widget; never fabricate a row.
- Each widget recomputes from the same engine and matches the same provider/product id.
  Any recalculated catch shown must come from the engine row; otherwise show the
  original catch for context and label the changed figure as a scenario estimate.

### 5.2 Medical (keep and polish)

- `InlineGpAdjustment` stays the medical widget, styled as a quiet inset; remove
  truncation, stack at narrow widths. Optionally seed visits from
  `gpVisitsPerYear` input if the tool call carried it.

### 5.3 Insurance: cover amount adjustment

New `src/components/inline/InlineInsuranceAdjustment.tsx`.

- Engine: `searchInsurance` / `insuranceMonthlyCents` in
  `src/lib/engine/insurance.ts`, same `product`, `ageYears`, `maxMonthlyBudgetZar`,
  providers/plan identity.
- UI: a `Stepper` or `Select` labelled "Cover amount" (round increments within the
  tool schema's allowed sum-insured bounds; include the original input) and a derived
  line showing the same plan's new monthly premium, annual premium, and the unchanged
  excess from the row. Do not change product or provider.
- If the plan is not returned for the new cover amount, say so; do not silently switch
  to another plan. Update the catch/excess display from the row if affected.
- Unit test: changing cover amount updates premium by the engine's exact output and
  leaves the catch visible.

### 5.4 Personal loans (and home loans): repayment term adjustment

New `src/components/inline/InlineLoanAdjustment.tsx` (reuse logic from
`src/components/live/LoanTermPreview.tsx` where sensible, but keep the inline version
compact and without a second filled CTA).

- Personal loan engine: `searchCredit` in `src/lib/engine/credit.ts`, holding the same
  lender and principal, varying term over the allowed choices (the same `terms.personal`
  choices used by `LoanTermPreview`, plus the original term). Show monthly total,
  total repayable, cost of credit and the row's catch when adjusted; if the lender does
  not price that term/amount, show the existing "not priced in these tables" message.
- Home loan: use `searchHomeLoan` in `src/lib/engine/home-loan.ts` with the same
  lender/product and input shape from its schema; offer the equivalent term/repayment
  preview using the engine's allowed values. Do not model an invented rate.
- Do not add a second filled primary in the answer; shortlist/quote action stays in the
  detail sheet / pair view. Keep "Reset" as a quiet text action if included.

### 5.5 Credit cards: payoff and limit adjustments

New `src/components/inline/InlineCardAdjustment.tsx` (split payoff/limit internally).

- Payoff answers (`searchCreditCard`, inputs from `creditCardSearchSchema`): adjust
  monthly payment with a Stepper/Select; call `cardPayoff` or `searchCreditCard` for the
  same card and recompute months to settle, total cost/total repayable and balance
  trend summary. Show the card's catch and warn clearly when the payment never settles
  or does not cover interest plus fees (retain the engine's `settleable` result).
- Limit answers (`searchCreditCards` / `searchCreditCard` limit inputs): adjust the
  desired limit within the schema bounds; recompute eligibility using
  `searchCreditCards` for the same list and show whether the shown card still offers
  that limit from its min/max attributes; do not invent a limit or swap products.
- Unit tests for both branches using engine fixtures/known rows.

### 5.6 Product-specific supporting detail

- Keep the existing `InlineMetric` list rendering; where a category has a useful
  secondary stat already present in verified cards (for example medical monthly premium
  vs annual total vs expected care shortfall, insurance monthly vs annual and excess,
  loan instalment vs total cost of credit), surface it compactly as a level pair or
  caption under the figure or in supporting details, without adding a new boxed dashboard
  section. Never compute a figure outside the engine/spec projection.

### Acceptance

- Medical fixture: GP adjustment still live, no truncation.
- Seeded insurance, personal loan, home loan, credit card payoff and limit fixtures (or
  unit-rendered specs using real tool inputs): each answer shows one product-specific
  adjustment; changing it updates figures from the engine with no invented value; the
  catch remains visible and first.
- Non-medical generic "Check my budget" remains a quiet secondary only where no
  category adjustment applies.
- Unit tests cover engine parity and "not priced" fallback for each widget.

## Phase 6 - Elevation, colour semantics, charts, dark mode

### 6.1 Elevation sweep

- Remove `shadow-rest` from in-flow elements: `SectionGrid` filter pills/buttons/deck
  controls, `CardWidgets` slider thumb? (keep only if it is an overlay/control knob),
  `UnavailableCard`, `live/LiveOptionRow`, `live/DetailCard`, `live/LiveTuner`,
  `intake/IntakeCard`, `page.tsx` inline pickers, `CrossCategoryMock`, `LegalPage`
  surface if in-flow. Replace with `border-line`/`bg-shell` or flat fill.
- Keep shadows only on: the new reply card, composer (`IntentBar`), sheets/overlays
  (`OfferDetailSheet`, `LockQuoteSheet`, `DeskMenu`, menus/popovers), tooltips,
  `ui/Button` if used as overlay, and `error.tsx`.
- Verify dark mode tokens already map shadows to none except overlays; do not add
  shadow tokens in dark.

### 6.2 Colour semantics

- Change rank/cheapest colours from green to neutral/ink:
  - `InlineResult` header (Phase 2.3);
  - `SectionGrid` "Lowest:" text (`text-verify` -> `text-ink` or `text-ink-muted` with
    bold neutral) and cheapest tick (`bg-verify` -> neutral `bg-ink` or accent if it is
    a selected marker, not green).
- Audit other uses of `text-verify`/`bg-verify` in cards and widgets and keep green only
  for verification/matched claims, 100% cover, and confirmed states. Do not use blue for
  data bars.
- Provider brand tiles stay as logos (identity, not semantic) but ensure they do not get
  status rings/labels.

### 6.3 Chart threshold pattern (where a verified threshold exists)

Files: `src/components/cards/ChartCard.tsx` (and its spec/registry wiring if available).

- Add optional `threshold?: { valueZar: number; label: string }` and optional endpoint
  marker for the latest/current value. Draw a dashed neutral threshold line with a
  readable label only when a verified input (for example the user's stated monthly
  budget or a tool-supplied benchmark) provides the value. No threshold means no line;
  never invent a stop value.
- Keep bars neutral (with amber only for a care gap/series per plan 043), gridlines
  quiet, screen-reader list intact. Add unit test: threshold renders with label when
  provided, omitted otherwise, and no new figures appear in the chart data.

### 6.4 Dark mode pass

Files: `src/app/globals.css`, any component using hard-coded dark colours.

- Add/adjust semantic dark tokens rather than per-component overrides:
  - reply card surface raised by tonal step plus hairline (shadow none);
  - user message bubble moved from saturated navy to a calmer dark tonal surface with
    sufficient contrast, so it does not compete with the blue primary;
  - catch panel dark surface softer, text retains AAA contrast;
  - inset panels/selected states separated by tone and hairline;
  - composer, sheets and overlays keep their elevation via borders/tonal separation.
- Check placeholder, metadata, muted text, verify/catch accents and focus rings in
  dark. Run `node scripts/check-all.mjs` (contrast check) and capture dark screenshots
  at 320, 390 and 1280.

### Acceptance

- `grep shadow-rest` outside the allowlist returns none; in-flow deck and answer inner
  surfaces are flat with hairlines.
- No green ranking/cheapest text remains; verification green remains intact.
- ChartCard threshold appears only with a verified threshold and passes unit tests.
- Dark 390 screenshot: distinct answer card, legible catch, calm user bubble, one
  dominant primary; contrast checks pass.

## Phase 7 - Tests, verification and documentation

### 7.1 Unit tests

Add/extend:

- `tests/unit/catch-first.test.tsx`: catch still precedes figure; catch text available;
  expanded content has full catch.
- New `tests/unit/inline-answer.test.tsx`: reply surface (`data-surface="reply"`),
  catch-first order, neutral rank header, primary full width class/`data-primary-action`,
  ghost secondary, cadence after action, GP adjustment live figures and provider names
  not truncated class, figure unit wrap.
- New `tests/unit/deck-disclosure.test.tsx` (or extend `decision-reply`): seeded spec
  with >1 offer collapses deck by default, primary toggles `aria-expanded`, deck cards
  appear on open and disappear on close, single-offer/composed paths behave as before,
  focus/scroll effect respects reduced motion.
- New `tests/unit/inline-adjustments.test.tsx`: medical GP, insurance cover amount,
  personal loan term, home loan term, credit card payoff, credit card limit, "not
  priced" fallback, same-provider invariant.
- Extend `tests/unit/compare-table-card.test.tsx`: stacked phone presentation vs wide
  table, differences-only toggle, no `min-w-[30rem]` on phone path.
- Extend `tests/unit/chart-card.test.tsx`: threshold present/absent, no invented data.
- Extend `tests/unit/adaptive.test.ts` / related if inline context changes.

### 7.2 E2E (Playwright)

Files: `tests/e2e/mobile-desk.spec.ts` and a new `tests/e2e/answer-grammar.spec.ts`
using the existing seeded transcript pattern (`sessionStorage` + `tests/fixtures/`).
Run viewport matrix: 320x720, 360x780, 390x844, 430x932, 1280x900.

Assertions per viewport on the medical fixture:

- first paint: one visible catch string; no comparison deck mounted; primary is full
  width (`rect.width` equals answer content width), height >= 48, `aria-expanded=false`;
  primary bottom and secondary bottom are above composer top with >= 8px gap;
  no horizontal overflow on document, answer, or any answer descendant;
- GP provider names fully visible (`scrollWidth <= clientWidth + 1`);
- composer placeholder does not wrap/clip (`scrollHeight <= clientHeight + 1` empty and
  computed single-line visual check);
- stepper click updates both annual amounts and derived line in place;
- clicking primary opens the comparison: 5 cards visible, focus moves into comparison,
  `aria-expanded=true`, label becomes "Hide full comparison"; expanded comparison has
  no horizontal scroll on phone and cards stack vertically; clicking again closes;
- switch to Annual updates figure to R75 318 / year and R906 expected-care line as
  before;
- side-by-side opens pair view and "Summary copied"/manual fallback still works;
- dark mode toggle path / colour scheme smoke check at 390 has no overflow.

Product fixtures: add seeded transcripts for insurance, personal loan, credit card and
home loan if they can be captured deterministically; otherwise cover their inline
widgets in unit tests and add one e2e fixture for at least one non-medical category to
prove `InlineResult` dispatches per category.

### 7.3 Full verification

- Run `pnpm check` (contract: `check-all.mjs` + Vitest; includes type, contrast,
  agent-text, em-dash, dead-export checks).
- Run `pnpm typecheck`.
- Run focused unit tests listed above (if the Vitest forks worker times out under load,
  stop the dev server before running or use the repo's supported pool option; do not
  report partial results as passing).
- Run the new/updated Playwright e2e specs and record pass/fail.
- Capture screenshots in `C:\Users\PC\AppData\Local\Temp\opencode\audit\` (or repo design
  artefacts) for 320, 390, 1280 light and 390 dark; compare against the baseline table.
- Update `docs/mobile-first-desk-plan.md` (or add a short section to the research doc)
  recording the final answer grammar: one reply card, collapsed comparison behind the
  primary, per-product adjustments, neutral rank semantics, dark surfaces.

## Suggested execution order

1. Phase 1 (disclosure + stacked phone comparison) and Phase 2 (surface + compact
   catch) together, because the height targets depend on both.
2. Phase 3 (actions + cadence/read-aloud placement).
3. Phase 4 (responsive fixes + desktop columns).
4. Phase 5 (product-adaptive widgets).
5. Phase 6 (elevation, colour, charts, dark).
6. Phase 7 (tests, full verification, screenshots, doc note).

## Risks and mitigations

- **Comparison discoverability:** hiding the immediate deck could reduce exploration.
  Mitigation: full-width primary labelled "Compare all N options" with consequence,
  `aria-expanded`, catch-comparison disclosure in the answer, and the comparison opens
  in place with all cards. Measure click-through in manual review.
- **Motion/layout shift:** conditional mounting removes deck entrance timing. Reuse the
  existing motion primitives on open and respect reduced motion; keep `DeckSlot` and
  skeleton behaviour for streaming.
- **Test churn:** many existing tests assume the deck is visible immediately. Update
  them to open the comparison through the primary action without weakening content
  assertions.
- **Adaptive widget drift:** all recomputation must call existing engines with the same
  product identity; add parity unit tests and never fall back to another provider.
- **Catch visibility:** compacting the catch must not hide conditions. Keep full text
  one tap away in the answer and always present in the expanded card; verify the
  catch-first test and the full-catch assertion.

## Out of scope

- No new UI dependency, no design-token overhaul beyond the listed tokens, no change to
  engine formulas, rate tables, verifier rules or provider data, no contact-gated flow,
  no commit of the existing uncommitted work unless asked.
