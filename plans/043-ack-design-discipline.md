# 043 - Ack design discipline for QuoteDesk

Status: DONE
Source: design review of ack.so agent demos and QuoteDesk at 320, 390 and desktop widths.

## Goal

Make QuoteDesk feel like one trusted financial messenger. Every answer keeps the
same surface, type, colour and rhythm, but the content decides the layout. Borrow
Ack's restraint and immediate feedback. Keep QuoteDesk's brand, AAA contrast
tokens, verified engines and catch-first rule.

## What Ack does well

- One messenger shell, many answer shapes. The answer adapts to the decision.
- Tight, deliberate type hierarchy. One dominant figure, quiet metadata.
- Restrained colour. Blue for action, green for confirmation, amber for a
  condition, red for an error, neutral for everything else.
- Soft layered elevation on the composer and sheets, flat conversation surfaces.
- One interaction at a time. The next useful control sits near the figure it
  changes.

## Non-negotiables

- The catch leads every priced answer, before the flattering figure.
- No figure, provider, hospital, network or rate is invented.
- Contact stays opt-in and never gates a comparison.
- 16px body floor, 44px targets, no hover-only affordance, no dead end.
- Cards stay inside the assistant turn, not in a detached deck.
- `pnpm check` stays the contract. No new UI dependency.

## 1. Typography

| Role                  | Before       | After        | Token                                 |
| --------------------- | ------------ | ------------ | ------------------------------------- |
| Main financial figure | 26px to 50px | 32px to 36px | `--text-figure`, `--text-figure-hero` |
| Reply heading         | 20px         | 22px         | `--text-title-3`                      |
| Provider name         | 16px to 20px | 18px         | `--text-provider`                     |
| Conversation text     | 17px         | 17px         | `--text-body`                         |
| Financial conditions  | 16px         | 16px         | `--text-callout`, `--text-footnote`   |
| Button labels         | 16px to 17px | 16px         | `--text-callout`, `--text-footnote`   |
| Supporting metadata   | 14px         | 14px         | `--text-caption`                      |

- `.figure` carries weight 600 and tabular lining numerals.
- Headings use -0.025em tracking by default; the title tokens keep -0.035em.
- Body line height stays 1.5.
- Provider names move from `text-title-3` or `text-callout` to `text-provider`
  on cards, the short answer, the decision answer and the detail sheet.
- The decision answer's principal figure moves from `text-title-3` to
  `text-figure`, so it reads as the headline, not as another heading.

## 2. Colour

Keep the existing tokens. Change how often colour is used.

- Blue: primary action, selected option, focus.
- Green: verified, matched, full cover.
- Amber (`catch`): co-payments, excess, care gap, total cost of credit, watch
  states. Red (`warn`) stays for errors and blocked states.
- Neutral: data bars, breakdowns, labels, supporting text.
- Cover bars use neutral fill for partial cover and green for 100%.
- Instalment breakdown uses neutral steps, not a second accent.
- Annual cost split uses neutral for premiums and amber for the care gap.
- Chart comparison series uses amber, not red.

## 3. Shadows, borders and elevation

- `--shadow-rest`: two soft layers, no heavy drop shadow.
- `--shadow-composer`: soft shallow elevation for the composer shell.
- `--shadow-overlay`: layered separation for sheets and menus.
- Dark mode: tonal surfaces and hairlines; rest and composer shadows are none.
- Card surfaces (offer, annual, metric, chart, scenario, compare table, empty
  states) lose `shadow-rest`. They sit on the canvas with a hairline or tonal
  fill, so the conversation does not look like a dashboard.
- `.card-specular` is flat in light mode and keeps only a dark inset hairline.
- Selected options use a subtle blue tint plus the radio indicator and an accent
  border where the option is a bordered tile.

## 4. Spacing and radii

- Spacing tokens: 4px label/value, 8px tight, 12px controls, 16px sections,
  24px groups, 28px turns, 16px mobile gutter.
- Conversation turns move from 24px to 28px.
- Radii: 12px small controls, 16px inputs and selected rows, 24px bubbles and
  cards, 26px follow-up composer, 32px sheets.
- Card headers and attribute rows tighten by 2px to 4px without reducing text.

## 5. Responsive behaviour

- 320px to 359px: the two-option selector stacks vertically and labels wrap at
  word boundaries.
- 360px to 430px: single-column answer. The catch, figure, one adjustment and
  one primary action come before metrics, highlight and provenance.
- Tablet: two-column comparison when the container is at least 640px.
- Desktop: the conversation stays centred at 52rem with 1.5rem gutters, about
  784px of usable width.
- Touch targets stay at least 44px. Text never shrinks on phones.

## 6. Answer reading order

Every ordinary financial answer reads in this order:

1. The answer: provider and product.
2. The catch: fees, exclusions and restrictions.
3. The principal figure: clearly labelled monthly or annual cost.
4. One relevant adjustment: expected usage, term or household size.
5. One primary action: compare all options or review the selected offer.
6. Supporting details: metrics, highlight, provenance, sources, assumptions and
   additional tools.

Implementation:

- `InlineResult` accepts `primaryAction` and `secondaryAction` slots and renders
  them after the figure and adjustment, before metrics, highlight and provenance.
- Medical answers with more than one plan get `InlineGpAdjustment`: a GP visits
  stepper that updates the annual cost of the top two plans from the rate table.
  This replaces the separate "Explore GP costs" button and gives immediate
  feedback.
- The "Compare all N options" action becomes the one primary action. The budget
  suggestion and "Side by side" stay secondary.
- `SectionGrid` hides its own price-period toggle when the short answer above
  already carries the same control, so the deck does not repeat it.
- The complete comparison stays below the answer. No catch, excess, co-payment
  or fee is hidden to shorten the screen.

## 7. Verification

- `node scripts/check-all.mjs`: 9 checks, 61517 cases, 0 failing.
- `pnpm typecheck`: passed.
- Focused unit tests: 11 files, 88 tests passed (catch-first, decision-reply,
  controls, section-cadence, next-moves-ui, inline, medical-panel,
  offer-detail-morph, card-widgets, compare-table-card, chart-card).
- Browser check on the seeded medical transcript at 390 x 844:
  - Primary action "Compare all 5 options" top: 660px (was ~926px for the old
    "Explore GP costs" action).
  - Follow-up composer top: 778px, so the primary action is visible above it.
  - Short answer height: 863px (was ~1034px before the density pass).
  - Horizontal overflow: 0px.
  - Figure: 32px. Provider name: 18px.
  - GP visits stepper updates both annual costs and the difference live.
  - Annual toggle updates the figure to R75 318 / year and shows the R906
    expected-care line.
  - The deck's duplicate price-period toggle is hidden; the inline toggle
    remains below the primary action.

## 8. Result

The medical comparison now reads provider, catch, figure, one GP-visits
adjustment, one primary action, then supporting details. The full deck,
catch comparison, cadence toggle, metrics, highlight, provenance and tools
remain available below. No catch, co-payment or fee was removed.
