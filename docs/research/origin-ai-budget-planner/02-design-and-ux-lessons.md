# Origin AI Budget Planner — Design & UX lessons for QuoteDesk

All observations trace to `01-app-store-and-website-deep-dive.md`. Each lesson states what Origin does, why it works, and how QuoteDesk can apply it without breaking AGENTS.md or the frozen surface (`docs/PRODUCT_GOAL.md`).

## Lesson 1 — Lead with the catch, quantify it to the rand

**What Origin does.** Every advice card names the problem, the fix, and the dollar value before anything flattering: "$23,400 earning almost nothing (~0.01%) → ~$975/year", "Free up $360 a month on the truck", "dining and travel $2,300 over plan".

**Why it works.** In finance, the fine print _is_ the product. A user decides from the cost/risk, not the headline premium. Putting the material figure first builds trust and speeds decisions.

**QuoteDesk application.** Already codified: `finePrintCatch` is required on every offer card, rendered at `--text-callout` (16px) in full ink, never muted, never collapsed, never behind a tap. The catch block leads the card before the hero figure. Extend this by making the catch _quantified_ where the data supports it — e.g. an expected co-payment or excess shown as a figure inside the catch (`CatchText` already bolds rand amounts). Do not invent figures; only copy tool-returned amounts.

## Lesson 2 — One ranked next action per card

**What Origin does.** Each advice card carries exactly one primary action: "See Advice", "Pay now", "Rebalance 15%". The card is answered by name ("John, the highest-impact this month is…").

**Why it works.** A comparison with five equal CTAs paralyses. A single next action turns reading into doing.

**QuoteDesk application.** Every offer card already has one detail/shortlist action (`View details` / lock). Do not add a second equal-weight CTA on the card. If a what-if or refine is offered, it lives outside the SectionGrid (RefineButton) or in the what-if sheet — never as a competing card-level button. Keep rank-1 accent, rank-N secondary, per the existing shell.

## Lesson 3 — Cards inside the conversation, not a detached deck

**What Origin does.** Advice cards sit in a scrollable narrative inside the product, with timestamps ("1m ago") that make the feed feel live, not a static report.

**Why it works.** The comparison reads as the message continuing, matching AGENTS.md: "Cards are part of the conversation, not inserts in it."

**QuoteDesk application.** Already the architecture: assistant turns stream cards into the thread, each card carries its own action (Lock Quote), status lives in the thread (verification pill), not in overlays. Preserve this. Do not turn the page into chat bubbles, do not float action overlays over the thread, do not nest the page inside fake phone chrome.

## Lesson 4 — Proactive "what to do next and why"

**What Origin does.** Daily Market Briefing, Weekly Market Recap, Instant Insights ("what changed and why"), real-time alerts. The product tells you what to do next _when it counts_.

**Why it works.** Reduces the user's burden of knowing what matters. Trust increases when the app surfaces the decision-relevant fact unprompted.

**QuoteDesk application.** The verification pill ("Checked · N figures · M tables") and the working audit feed already show the work while pricing. Add a one-line "what changed" note only when a re-run differs from a saved turn (budget gap widened, catch changed). Keep it factual, sourced, never speculative. Do not invent analyst commentary.

## Lesson 5 — Natural language over filter forms

**What Origin does.** AI Advisor chat answers "ask anything about your money"; testimonial praises natural-language queries over "a bunch of filters".

**Why it works.** Forms force users to translate their need into the app's taxonomy. Chat accepts the user's words.

**QuoteDesk application.** Already the model: one composer, plain-language intent in, deterministic comparison out. Do not add filter chips or a facet sidebar above the cards. If the data cannot price the ask, refuse with a next step (`IMPOSSIBLE.md`), never force the closest engine.

## Lesson 6 — Zero cold-start work; pre-fill from real data

**What Origin does.** Budget built from real spending; accounts connect in seconds via Plaid/Finicity/MX; no manual category setup visible in marketing copy.

**Why it works.** Blank forms are abandonment machines. The fastest time-to-value is showing the user their own situation.

**QuoteDesk application.** The intake card already collects only engine-priced details, one question per step, persisted in sessionStorage, and the assistant never guesses a detail the card can collect. Do not add decorative fields (no "income as premium", no marketing preferences). Keep `composeDetailsMessage` labelling income as budget ceiling, never premium.

## Lesson 7 — Light and dark mode, calmer interface

**What Origin does.** v4.19.0: fresh look in both light and dark mode, smoother navigation, calmer interface.

**Why it works.** Finance apps are opened in varied lighting; dark mode reduces glare and signals premium calm. "Calmer" means less decorative noise.

**QuoteDesk application.** Already implemented: real dark theme ("ink paper"), `prefers-contrast: more`, forced-colors support, no glass, no gradient flood, one accent. Preserve the anti-slop rules: no gradient text, no glass cards, no blurred blobs, no neon, no `Sparkle`/robot icons.

## Lesson 8 — Trust signals must be visible, not buried

**What Origin does.** "No ads. Ever", SOC-2, never sell data, named partners (Plaid/Finicity/MX), Forbes badge, SEC disclosure — all near the top of the experience.

**Why it works.** Financial trust is established before the first figure is read.

**QuoteDesk application.** See `design/trust-signal-placement.md`. Keep: no account/no phone trust row in the empty state, indicative-vs-live labelling beside figures, callback consent off by default, lock-sheet footer disclaimer, rate-table year visible, privacy page, POPIA contact email.

## Lesson 9 — Measurable gaps QuoteDesk must not repeat

Origin does not declare accessibility features, is English-only, and requires iOS 16.4+. QuoteDesk must declare and meet its own bar: body ≥17px, fine print ≥13px, all targets ≥44×44px, focus visible, keyboard-operable, reduced-motion respected, `lang="en-ZA"`, landmarks, one h1 per route, skip link. The contrast script and AGENTS.md enforce this; Origin's silence is the anti-example.

## Lesson 10 — "Look forward to opening it"

**What Origin does.** Testimonials say users look forward to opening the app; it is the first budgeting app they kept using.

**Why it works.** Retention in finance comes from pleasant, low-anxiety interaction, not features.

**QuoteDesk application.** Calm typography, one question at a time, catch first, no surprise costs, contact opt-in, no ads. The receipt stamp (one moment of delight, per `grug` reference) is the allowed delight — nothing else decorative.
