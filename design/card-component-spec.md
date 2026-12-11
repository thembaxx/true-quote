# Card component spec — catch-first comparison card

Applies Origin's "lead with the catch, one next action" pattern to QuoteDesk's existing `OfferCardShell` / card anatomy. Lives alongside `src/components/cards/OfferCardShell.tsx` and the frozen catalog components (`docs/PRODUCT_GOAL.md` frozen surface).

Status: implemented 2026-12-11 (see `plans/origin-implementation-plan.md`).

## 1. Anatomy (top to bottom, every width)

| Layer | Element | Source / notes |
|---|---|---|
| 1 | Provider row | `ProviderTile` (provider) + plan name + rank pill | existing shell |
| 2 | **Catch block** | `Callout tone="catch"` — `WarningCircle` + "The catch" + full-ink catch text at `--text-callout` (16px) | existing `CatchBlock`/`CatchText` |
| 3 | Hero figure | `Figure` size="figure" mono tabular + cadence ("/ month") | existing `MoneyPair`/`Figure` |
| 4 | Budget verdict | one line read *with* the figure it judges | existing `WithinBudgetPill` |
| 5 | Category widget (earned by data) | cover bars / excess spotlight / instalment breakdown / limit range / cost to settle | existing `CardWidgets` |
| 6 | Structured costs (attribute rows) | excess, co-pays, fees, rates — visible always, never behind phone sheet | existing `AttributeRows` |
| 7 | Cover shares + provenance + highlight | phone-hidden behind `data-card-more`, all in detail sheet | existing `CoverLine`/`ProvenanceLine` |
| 8 | One action | detail/shortlist button, 44–48px, unique accessible name | existing shell button |

**Order rule.** Catch → figure → verdict → charges → CTA. The catch never appears after the figure, never behind a tap, never collapsed. Rand amounts inside catch prose are bolder (`CatchText`) and kept whole (`keepMoneyTogether`).

## 2. New optional props (additive, non-breaking)

Extend `OfferCardProps` (or a thin wrapper) with these optional fields, all copied from tool rows — never computed by the model:

| Prop | Type | Meaning | Origin analogue |
|---|---|---|---|
| `impactZar` | `number` (optional) | Quantified impact of the catch / next action | "free up $360 a month" |
| `impactLabel` | `string` max 80 (optional) | Plain-language label for the impact | "on the truck refinance" |
| `nextActionLabel` | `string` max 40 (optional) | Override for the card's one action | "See Advice", "Pay now" |
| `categoryChip` | `"cash-flow" \| "spending" \| "reserves" \| "savings" \| "credit"` (optional) | Category eyebrow badge | SAVINGS / CREDIT / RESERVES |

All four are optional. A card without them renders exactly as today. When present, they do not displace `finePrintCatch` or the hero figure.

## 3. Behaviour

- **Entrance.** Cards stagger into a SectionGrid by visible slot: 40ms per item, max six items, remaining arrive together (`spring.gentle`, `duration.medium` 320ms). Phone deck swaps instantly; reduced motion keeps only exit fade.
- **Rank.** Rank-1 gets accent border + "Best match" pill; unranked cards get neutral pill. Rank pill never truncates the plan name — badge wraps below on narrow headers.
- **Whole-card pointer.** The card is a pointer hit target; the button keeps the keyboard action, unique accessible name, and stops the event from opening twice. Catch and figures remain selectable on desktop.
- **Blocked state.** Button disabled, replaced by catch-toned line with `WarningCircle` + reason — never colour alone.
- **Table view.** Row becomes a button opening the Lock sheet for that product; arrow keys move between rows; real `<table>` with `<th scope="col">`.
- **Figures.** `Figure` tweens only when a value actually changes (350ms, ease-out, tabular). Intermediate values the rate table never priced are never painted.

## 4. Accessibility

- Catch text ≥16px ink, `role="note"`, icon + label never colour alone.
- Every interactive target ≥44×44px; primary actions 48px.
- Focus ring 2px accent + 3px offset, never clipped by rounded control.
- Screen reader: card announces plan name, price with cadence, the catch, then the action.
- `lang="en-ZA`; 200% zoom and 320px width: no clipped text, no horizontal scroll outside deck/table.

## 5. Anti-slop (from redesign-plan §8)

- No gradient text, no glass cards, no blurred blobs, no neon.
- No emoji; Phosphor icons only; no `Sparkle`/robot icons.
- No three identical icon-in-a-circle cards as a section.
- No hover-only affordance; every hover has focus + pressed equivalent.
- No motion without a state change behind it.
- No new colour; emphasis via space, weight, or existing accent.

## 6. Done-when checks

- `npm run typecheck && npm run lint && npm run build && npm run check` pass.
- Catch-first order verified on 320/390/768/1440 in light and dark.
- `npm run check:contrast` passes for all new text pairs.
- Keyboard-only run reaches a card action and opens the Lock sheet.
- Screen-reader inspection: each card announces catch before action.
- No new frozen-surface component added without editing `docs/PRODUCT_GOAL.md` and a decision-log entry (freeze gate).

## 7. Files

- `src/components/cards/OfferCardShell.tsx` — extend props + render new layers (if additive)
- `src/components/cards/CardWidgets.tsx` — optional new quantified-impact widget
- `src/lib/catalog.ts` — schema extension if a new catalog component is justified (otherwise keep within OfferCardShell)
- `design/redesign-2026/` — screenshots of card states per phase 8
