# Redesign 2026 - visual evidence

> Screenshots purged in the 2026-12-08 repo cleanup; the file tables below are a historical index only. Recover any PNG from git history at commit `2b6a387` (e.g. `git show 2b6a387:design/redesign-2026/<file>`). The prose — direction, decisions, checks — is unchanged.

Final visual QA for the 2026 redesign of `/` and `/quote`. Screenshots are evidence, not fixtures: generated comparisons differ between runs, so a captured card set is one verified arrangement, not a golden output.

## Build and capture

- Production build: `npm run build`, served with `npm run start -- -p 3002`.
- Browser: `agent-browser`, one session per viewport. Light and dark use the app's real theme toggle or `prefers-color-scheme`, not a CSS override.
- Viewports: 1440×1000, 768×1024, 390×844 and 320×568. Phone heights are real device viewports, not device frames.
- `*-light` / `*-dark` name the theme. Landing shots are full-page. Results and table shots are viewport frames because the fixed pinned verdict and composer cover the lower page.
- The 320 results and table evidence is split into `top` and `lower` frames instead of one misleading full-page image.

## Landing

| File | Viewport | State |
| --- | --- | --- |
| `landing-1440-light.png` | 1440 | Full landing, light |
| `landing-1440-dark.png` | 1440 | Full landing, dark |
| `landing-768-light.png` | 768 | Stacked hero and comparison |
| `landing-390-light.png` | 390 | Phone hero, preview, receipt, FAQ and footer |
| `landing-320-light.png` | 320 | Narrowest layout; no horizontal overflow |
| `landing-faq-390-light.png` | 390 | FAQ accordion open |

The comparison preview uses the real card component and real engine output. The left column stays sticky at `top: 6rem` on desktop while the cards scroll.

## Quote desk — start and working

| File | Viewport | State |
| --- | --- | --- |
| `quote-empty-1440-light.png` | 1440 | Empty desk, light |
| `quote-empty-1440-dark.png` | 1440 | Empty desk, dark |
| `quote-empty-390-light.png` | 390 | Empty desk, light |
| `quote-empty-390-dark.png` | 390 | Empty desk, dark |
| `quote-empty-320-light.png` | 320 | Empty desk, narrowest |
| `quote-empty-cards-390-light.png` | 390 | Three starter questions |
| `quote-empty-cards-320-light.png` | 320 | Starter deck at 320; arrow-only actions |
| `quote-working-1440-dark.png` | 1440 | Verified generation in progress, dark |

## Quote desk — results

| File | Viewport | State |
| --- | --- | --- |
| `quote-results-1440-light.png` | 1440 | Three-column card grid, light |
| `quote-results-1440-dark.png` | 1440 | Three-column card grid, dark |
| `quote-results-768-light.png` | 768 | Two-column fallback |
| `quote-results-390-light.png` | 390 | Card deck, first card |
| `quote-results-390-dark.png` | 390 | Card deck, dark |
| `quote-results-deck-390-light.png` | 390 | Second card, pagination dots and live “Option 2 of 5” |
| `quote-results-320-light.png` | 320 | Card top and catch; no horizontal overflow |
| `quote-results-320-lower-light.png` | 320 | Lower card, deck dots and dock |

Cards switch to three columns at 896px when there are at least three tiles. Below 640px every multi-card result becomes a scroll-snapped deck at 86% width, with dots and a live option count; a repeated one-column list uses the same deck. When a badge and a long product name cannot share a narrow card header, the badge wraps to its own line instead of truncating the name.

## Quote desk — table

| File | Viewport | State |
| --- | --- | --- |
| `quote-table-1440-light.png` | 1440 | Table scan view, light |
| `quote-table-1440-dark.png` | 1440 | Table scan view, dark |
| `quote-table-390-light.png` | 390 | Stacked rows, no horizontal scroll |
| `quote-table-320-light.png` | 320 | Stacked rows, top |
| `quote-table-320-lower-light.png` | 320 | Stacked rows, lower comparison |

The table is a different scan of the same verified data. At phone widths it deliberately stacks each row instead of shrinking columns into unreadable text.

## Quote desk — annual and scenario

| File | Viewport | State |
| --- | --- | --- |
| `quote-annual-cards-1440-light.png` | 1440 | Annual summary as cards |
| `quote-annual-table-1440-light.png` | 1440 | Annual summary as a table, light |
| `quote-annual-table-1440-dark.png` | 1440 | Annual summary as a table, dark |
| `quote-whatif-390-light.png` | 390 | Scenario sheet over a verified summary |

## Assistant answer — EasyUI and verified inline results

The answer surface now uses the EasyUI **AI Response** shell, **Animated Number** and **Animated Tabs**, re-themed to the ledger tokens rather than imported as a second visual system. The shell contributes the response rhythm, copy/regenerate affordances and live status; the app keeps its own hairline rules, type scale and 44px targets.

Above the full workings, a compact verified result answers the turn:

- **Projection, not a second source of truth.** `readInlineSummary` reads the same spec cards that `verifySpec` has already checked. It expands repeated `SectionGrid` rows from the spec state, resolves `$item` and `$state`, and copies only verified fields. The model never supplies an inline number.
- **Choice is explicit.** Rank 1 is shown when the model ranked the grid; otherwise the cheapest comparable monthly price (or annual total when every row has one). The copy says which basis was used.
- **The catch travels with the figure.** Provider, name, price, catch, source and Lock Quote are the same fields as the full card. A blocked row cannot be locked from the compact answer either.
- **The deck is still the record.** A product answer keeps the full card deck below for comparison and the workings. A prose or scenario answer is complete in the compact answer, so its single card is not repeated.
- **Typography rules apply to data.** A sentence used as a metric is set as prose, not as a 44px display figure. A long answer never becomes a giant number.
- **Motion is restrained.** The number morphs when it changes, the tab indicator moves, and the deck scrolls into view. All of it is disabled or shortened under `prefers-reduced-motion`.

Sources: `src/components/easyui/`, `src/components/AssistantReply.tsx`, `src/components/InlineResult.tsx`, `src/lib/inline-result.ts`.

## Quote desk — lock and callback

| File | Viewport | State |
| --- | --- | --- |
| `quote-lock-1440-light.png` | 1440 | Unbound lock sheet, light |
| `quote-lock-1440-dark.png` | 1440 | Unbound lock sheet, dark |
| `quote-lock-390-light.png` | 390 | Unbound sheet, phone |
| `quote-lock-saved-390-light.png` | 390 | Saved receipt and callback copy |
| `quote-lock-callback-390-light.png` | 390 | Stored callback choice as a static receipt |

The callback is off by default. Turning it on records the choice with the decision; saving is what binds it. After binding the toggle is replaced by a static receipt of the stored choice so the saved state cannot be edited in place.

## Failure state

| File | Viewport | State |
| --- | --- | --- |
| `quote-error-1440-light.png` | 1440 | Interrupted run: plain explanation, Try again and Start over; no partial cards, no lock |

Generation is allowed to fail visibly. A malformed or unverified response never becomes a lockable quote.

## Checks

Run against the same source:

```text
typecheck  pass
lint       pass
build      pass
contrast   52/52 token pairs, light and dark
grounding  17/17 cases
engines     9/9 invariants
summary     8/8 rules
pdf         3/3 rules
properties  7/7 over 250 cases each
impossible  5/5 entries
decisions  19/19 rules
inline     13/13 rules

9 checks, 133 cases, 0 failing
```

## Final pass — decisions that define the look

**Direction.** A quiet ledger, not a dashboard: warm chalk paper, near-black ink, one deep forest accent, one rust catch. Almost no shadow; hairline rules do the work. Fraunces for display, Goeist for body and UI, Goeist Mono for labels and figures. Radii stay in the 6–8px range; the receipt is the one 16px sheet.

**Landing.** The hero is a two-column specimen: the sentence and input on the left, a live rate-table receipt on the right. The receipt is the proof — provider, premium, the catch, the source slug, the checked seal — not an illustration. Below it, three trust lines and a hairline; then the real comparison cards, the ledger and receipt, five questions, and a single deep-green close. No orb, gradient, mint flood, spotlight, or decorative motion.

**Quote desk.** No sidebar. The user's sentence is a left-ruled turn; the answer is a grid of real cards. The receipt rail appears only at xl; below that, the same figures live in the cards and the pinned verdict. Cards lead with the premium and then the catch; the catch is 16px and every figure carries a source. On phones, product cards become a scroll-snapped deck with dots and an `Option n of m` count, and the footer actions are full-width. The desk's composer starts as a 48px docked bar showing the cheapest verified figure, `What if` and the follow-up field; it expands on focus or an upward scroll and stays full while a turn streams. At xl it occupies the results column, never the receipt rail.

**Touch and type.** Every interactive target measures at least 44px on both pages: theme switch, appearance and Cards/Table segments, hero chips, footer links, card actions, and the dock. The 390 hero stacks its Compare button below the field instead of clipping the placeholder; the eyebrow keeps phrase groups unbroken with nowrap. Body and display copy are 16–40px; labels are 10–11px mono; fine print is 13px and passes AA. All 52 token pairs clear the contrast check in both themes.

**Responsive checks.** 1440, 768, 390 and 320 were reviewed. At 320 the deck, table and receipt keep their reading order without horizontal scroll; the phone header drops the theme switch below 380 and keeps the desk CTA. The 1440 landing stays a single first screen through the trust strip; the quote rail remains fully visible above the dock.

**What this is not.** It is not a marketplace with photography, a chat transcript, or a dashboard of widgets. The product is the receipt: a sentence in, a checked arrangement out, with the catch on the first card. The visual system is deliberately quieter than the average Mobbin SaaS page; the proof is the data, not the decoration.

## Caveats

- Output is nondeterministic. Figures, plan order and the number of cards can change between runs even when every check passes. The screenshots show one accepted generation; the verifier, not the image, decides whether a lock is allowed.
- On phones the fixed pinned verdict and composer are part of the design. Viewport screenshots cannot show the whole result beneath them, so the 320 evidence is deliberately paired.
- A callback request is stored as a decision attribute. The current profile and decision schema do not collect a phone number or email, so the sheet's “one provider may call you once” copy describes the recorded intent, not a completed contact handoff. Collecting contact details would be a separate schema and consent change.
- Screenshot files were purged from the repo in the 2026-12-08 cleanup and are recoverable from git history at `2b6a387`. The source, build and checks above are the reviewable change set.