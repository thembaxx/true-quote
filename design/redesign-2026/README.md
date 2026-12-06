# Redesign 2026 — visual evidence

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
```

## Caveats

- Output is nondeterministic. Figures, plan order and the number of cards can change between runs even when every check passes. The screenshots show one accepted generation; the verifier, not the image, decides whether a lock is allowed.
- On phones the fixed pinned verdict and composer are part of the design. Viewport screenshots cannot show the whole result beneath them, so the 320 evidence is deliberately paired.
- A callback request is stored as a decision attribute. The current profile and decision schema do not collect a phone number or email, so the sheet's “one provider may call you once” copy describes the recorded intent, not a completed contact handoff. Collecting contact details would be a separate schema and consent change.
- Screenshot files are untracked. The source, build and checks above are the reviewable change set.