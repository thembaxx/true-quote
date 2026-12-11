# Trust-signal placement spec

Maps Origin's trust signals ("no ads. Ever", SOC-2, never sell data, named partners, Forbes badge, SEC disclosure) onto QuoteDesk surfaces. Origin's lesson: trust is established before the first figure is read, so signals belong near the top of the experience, not buried in legal.

Status: implemented 2026-12-11 (empty-state trust line strengthened; `/accessibility` page added).

## 1. Principle

Contact is opt-in, unchecked by default, never gates a comparison (AGENTS.md). Comparison is never gated behind a phone number (`docs/PRODUCT_GOAL.md` product truth). Every figure carries its provenance: published vs indicative, dated rate tables, verified vs unverified.

## 2. Signal inventory (what exists today)

| Signal | Where it appears today | Source |
|---|---|---|
| "No account. No phone number to compare. One callback, only if you ask." | Empty state trust row | `EmptyState.tsx` (redesign-plan §6.2) |
| `finePrintCatch` — required, 16px ink, never muted/collapsed | Every offer card | `Callout` / `OfferCardShell` |
| Indicative vs published labelling | Beside figures; `CATEGORY_SOURCE` | `OfferCardShell` §source |
| Verification pill — "Checked · N figures · M tables" | End of turn | `VerificationStrip.tsx` |
| Callback consent — off by default, recorded only with saved summary | Lock quote sheet | `LockQuoteSheet.tsx` |
| Lock sheet footer — "Underwriting and final acceptance still sit with the provider." | Lock quote sheet | `LockQuoteSheet.tsx` |
| Rate table year ("2025 rate tables") | Footer + copy | `redesign-plan.md` decision 2 |
| Privacy page | `/privacy` | `src/app/privacy/page.tsx` |
| POPIA contact email | `NEXT_PUBLIC_CONTACT_EMAIL` when set | `PRODUCT_GOAL.md` decision log |
| `lang="en-ZA"`, landmarks, one h1 per route, skip link | Both routes | `redesign-plan.md` §9 |

## 3. Placement map (where each signal must be visible)

### 3.1 Empty state (first screen)
- **Trust row**: "No account. No phone number to compare. One callback, only if you ask." — one icon per item, 15px muted. *Already present; keep.*
- **Rate-table year**: one short line under the chips — "Indicative 2025 rate tables. Final terms with the provider." *Keep visible at all times.*

### 3.2 Composer / turn
- **Fine-print line under the composer** moves into the collapsed pill's expanded state and the lock sheet; must remain visible somewhere on the page at all times — shown in the pinned verdict's expanded state and in the footer of the result column. *Already specified; keep.*

### 3.3 Each offer card
- **Catch first**: `finePrintCatch` at 16px ink, WarningCircle + "The catch", never collapsed. *Already present; keep.*
- **Indicative label**: category source line ("indicative medical aid dataset", etc.) visible on the card or in its detail sheet. *Already present via `CATEGORY_SOURCE`; keep.*
- **Rank pill**: accent for rank 1, neutral otherwise; never a "best in market" superlative (banned by `check:engines`).

### 3.4 Working card
- Honest footer: "Indicative 2025 rates. No broker is contacted." *Already present; keep.*
- Verification state: unverified pill expanded by default when it blocks a decision. *Already present; keep.*

### 3.5 Lock quote sheet (three bands)
1. **The quote**: catch `Callout` directly under the hero figure. *Already present.*
2. **Save the record**: dated summary receipt; reference issued by server, never by the page. *Already present.*
3. **Callback (optional, off by default)**: consent sentence visible before the switch; default off; recorded only when the summary is saved. *Already present.*
4. **Footer**: "Underwriting and final acceptance still sit with the provider." 13px. *Already present.*

### 3.6 Pinned verdict (expanded state)
- Note line (saving / over-budget with baseline), count, source, basis, final-terms line. *Already present; keep.*

### 3.7 Footer (both routes)
- Brand + "Indicative 2025 rate tables" + no-broker line + links + appearance toggle. *Already present; keep.*
- POPIA contact email when `NEXT_PUBLIC_CONTACT_EMAIL` is set; plain statement when not. *Already specified; keep.*

### 3.8 Privacy page (`/privacy`)
- Data handling, retention of journalled intake data, no sale of data, named connectors (Plaid/Finicity/MX equivalents for South African data if used), POPIA rights contact. *Review before public launch.*

## 4. Signals to add (gap analysis vs Origin)

| Gap | Recommendation | Owner |
|---|---|---|
| Data sources not named in-UI | Add one line in the footer or privacy page naming the South African data providers behind each category (medical schemes, insurers, lenders). Do not invent names. | Copy + legal |
| SOC-2 / security claim | Not applicable — QuoteDesk is not a data aggregator. Do not claim certifications we don't hold. | — |
| Third-party accolade badge | Do not add fake social proof (banned by anti-slop rule: no testimonials, star ratings, "trusted by"). Real press coverage, if any, may live on the marketing site only, not inside the desk. | — |
| Accessibility declaration | Declare supported features on an accessibility page; `AGENTS.md` already enforces the bar (16px body, 44px targets, reduced motion, etc.). | Docs |

## 5. Anti-slop constraints

- No fake social proof: no customer counts, star ratings, testimonials, "trusted by".
- No gradient flood, no glass, no neon.
- No decoration that pushes the catch below the fold.
- No new colour; emphasis via space, weight, or existing accent.
- Never invent a figure, provider claim, testimonial, customer count, network name, or hospital name (`AGENTS.md`).

## 6. Done-when checks

- `npm run check` passes (includes privacy check).
- Trust row visible on empty state at 320/390/768/1440, light and dark.
- Catch visible on every card, never behind a tap, never truncated (300-char catch test at 320px).
- Callback switch off by default; consent recorded only with saved summary.
- Privacy page lists data retention and POPIA contact; email set before public launch.
- Screenshots captured: empty state, results, working, lock sheet unbound/bound, error — 320/390/768/1440, light and dark, to `design/redesign-2026/`.

## 7. Files

- `src/components/EmptyState.tsx` — trust row
- `src/components/LockQuoteSheet.tsx` — callback consent + footer
- `src/components/PinnedVerdict.tsx` — expanded state source/basis lines
- `src/components/VerificationStrip.tsx` — verification pill
- `src/app/privacy/page.tsx` — data handling + POPIA contact
- `src/app/layout.tsx` / `src/app/page.tsx` — footer year + indicative line
- `docs/PRODUCT_GOAL.md` — frozen surface (do not add trust UI as new catalog components)
