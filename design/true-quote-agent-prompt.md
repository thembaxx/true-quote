# True Quote — redesign brief for an AI coding agent

You are redesigning **True Quote**, a South African quote-comparison app at `https://true-quote-ten.vercel.app/`. Work in the existing Next.js repo. Make it feel like a designed product, not an AI-generated landing page.

## North star

True Quote turns one sentence into a checked comparison across medical aid, car cover, home cover and personal loans. Every rand has a source line. Trust is the product.

Final reference renders are in `design/redesign/` — start with `landing-1440-top-final.png`, `landing-390-top-final.png`, `app-comparison-desktop-final.png`, `app-comparison-390-card-final.png`, `lock-sheet-bound-final.png` and `error-state-390-final.png`. Match their proportions, type scale and restraint before changing structure.

The interface should feel **warm, human, exact and quietly confident**: a cream-paper editorial surface, one saturated cobalt accent, a friendly blob agent called **Tru**, and receipt-like evidence. Take the structural confidence of Meta's Muse app — centered hero, one obvious composer, friendly mascot, pill controls, generous type, soft rounded surfaces — and translate it into financial comparison. Do not copy Meta assets or branding.

## Product truth — do not break

- This is a **generative comparison UI**, not a chat wrapper. The model arranges a fixed catalogue of six components; typed engines calculate every figure; `verifySpec` re-derives every number before a card may offer Lock Quote.
- Never invent a figure, provider claim, testimonial, customer count, live network name or hospital name.
- Rates are **indicative 2025 rates**, not a live rate card or a bound policy. Final underwriting and NCA affordability checks still apply. Say this in visible fine print, not only in a modal.
- Contact is opt-in. Comparison is never gated behind a phone number.
- Preserve `/quote` behaviour, the storage keys (`truequote.chat`, legacy `clearcompare.chat`, `truequote.pending`), the API routes (`/api/generate-ui`, `/api/decision`) and the verification gate.
- The landing prompt must remain a **native GET form** posting `q` to `/quote` (`action="/quote"`, `method="get"`, input `name="q"`). Do not replace it with `router.push`. The native navigation guarantees one app instance and fixes an auto-send/chat-id race.
- Keep the JSONL streaming architecture and the six-card catalogue. This is a redesign, not a product rewrite.

## Visual direction

**Palette** — use these tokens, not approximations:

| Role | Hex |
| --- | --- |
| Canvas | `#F6F3EC` |
| Canvas deep | `#EEE9DF` |
| Surface | `#FFFEFB` |
| Muted surface | `#F0ECE3` |
| Hairline | `#E5DED1` |
| Strong hairline | `#D6CDBD` |
| Ink | `#16150F` |
| Ink muted | `#5F5A4F` |
| Ink subtle (AA) | `#726C5E` |
| Cobalt | `#1C5CFF` |
| Cobalt deep | `#0C3ED6` |
| Cobalt wash | `#E9EFFF` |
| Warning / catch | `#A3501F` |
| Warning wash | `#FBEFE4` |
| Verified | `#0A6B4F` |
| Verified wash | `#E6F2EB` |
| Sun highlight | `#F3C96E` |

Keep the canvas warm. Do not use purple, teal, mint or slate as a second brand colour. Cobalt is the single saturated accent; verified green is a semantic state, not decoration.

**Typography** — Goeist Sans for display and body, Goeist Mono for figures, eyebrows and receipt text. Use tabular numerals for every rand figure.

- Display: 600 weight, tracking `-0.05em` to `-0.06em`, line-height `0.96`–`1.0`. Hero clamp around `2.1rem → 5.6rem`; section display `2rem → 4rem`.
- Body: minimum `16px`; lead `18px`; small print `12–14px` but never below 16px for reading copy.
- Figures: mono, 30–36px, tabular; keep grouped rand amounts on one line with non-breaking spaces.
- Eyebrows: 11–12px mono uppercase, `0.14em` tracking, muted. Use sparingly.
- Do not use a serif italic, gradient text, giant cursive signatures or all-caps body copy.

**Surfaces and shape** — 1px warm hairlines, white/cream cards, radius `1.35rem` for cards, `2rem`–`2.75rem` for feature blocks, fully rounded pills for controls. Shadows should be barely there: a crisp inset highlight plus a soft ambient shadow, never a heavy drop shadow.

**Space** — generous but disciplined: 8px base, 64px header, 80–120px between landing sections on desktop, 56–72px on mobile. Do not pad every card equally; let the hero and receipt breathe more than utility rows.

## Landing page — section by section

Build a real marketing page with the current copy. Keep these anchors:

- **Header**: cobalt speech-bubble mark + “True Quote” wordmark, four text links, one pill “Open the app” CTA. 64px tall, solid warm canvas, hairline bottom border. Sticky at the top; no translucent grey bar over dark sections.
- **Hero**: centered. Tru mascot (cream blob/speech bubble, dot eyes, blush, cobalt check seal), small eyebrow “YOUR QUOTE AGENT FOR SOUTH AFRICA”, then **“Quotes that come with receipts.”** with “receipts.” in cobalt. Subhead: “Tell True Quote what you need in one sentence. It compares medical aid, car cover and personal loans, then shows the rate-table line behind every rand.”
- **Composer**: one large rounded field, inline cobalt arrow, suggestion chips (“Medical aid for two kids”, “A R380 000 car”, “R50 000 over 36 months”). Under it, a quiet trust row: “A source line on every figure” and “Checked twice before a quote can be locked”. Chips are horizontally scrollable on mobile with a real edge fade; every target is at least 44px.
- **App preview**: editorial split layout. Eyebrow “HOW IT WORKS”; headline “It answers like a person. It cites like an auditor.”; short explanation; numbered lines for intent, citation and changing a number; CTA “Start a real comparison”. Beside it, a **real, working preview of the app** — not a fake browser screenshot. Tabs for Medical aid / Car or home / Personal credit. Show a receipt-style comparison card and a lock state.
- **Receipt proof**: muted/grey section, centered headline “A price is only useful if you can see where it came from.” Explain that True Quote shows the rate-table line, the catch and what a person still has to check. Show a realistic receipt artifact: provider, plan, monthly amount, the rate-table source line, a fine-print catch and a verified stamp. Label it “Demo · indicative 2025 rates”. Do not invent real network or hospital names.
- **Categories**: “One conversation. Three money questions.” Three white cards — Medical aid, Car and home, Personal credit — each with one cobalt icon, a short summary, and a “What we compare” line. Under them, a dark full-width household strip: “Put the whole month on one page.” with a compact household total and a mascot tucked into the corner.
- **Provider ledger**: a quiet paper-like list of the 13 providers, with the line “13 providers. No paid placement.” No logo carousel, no fake “trusted by” counts.
- **Principles**: a near-black editorial section, “Built for the way cover is sold here.” Three short statements: no lead auctions, checked then passed, 2025 rates labelled. Include one small “the catch” block so honesty is part of the aesthetic.
- **FAQ**: “Straight answers.” with an intro that says Tru will say when it does not know. Use a native `<details>`-quality accordion (accessible buttons, `aria-expanded`, animated height) with the current questions. First question open by default. Whole row is the target, not only the plus icon.
- **Final CTA**: full-bleed cobalt rounded block. “Ask the question you’ve been putting off.” One white composer, same native GET behaviour, two chips, trust line, and small mono “NO ACCOUNT · NO CALL CENTRE”. Tru peeks from the bottom-right on large screens. Do not put a second unrelated form style here.
- **Footer**: warm paper, brand/description on the left, three link columns, legal copy and “Back to top”. All links 44px targets. No newsletter form.

Use the current copy in the repo where it is already strong. Keep the voice dry, specific and South African. Curly apostrophes. No exclamation marks. No “revolutionary”, “seamless”, “supercharge” or “AI-powered”.

## App page — `/quote`

- **Header**: brand, a small “2025 rate tables” status dot, “New comparison” pill, “Back to site”. Keep it compact; no dashboard chrome.
- **Details bar**: collapsible “Your details” row. It should look like a useful object, not a settings form. Preserve validation and the existing profile semantics.
- **Empty state**: Tru at 80–96px, “Hi, I'm Tru — your quote agent.” One line of explanation. Three starter cards (family of three, a R380 000 car, R50 000 over 36 months) as a responsive carousel, not three cramped columns. Each card is a 44px target; short titles; no metadata below 380px width.
- **Conversation**: user turns in cobalt rounded blocks, assistant prose in a readable 16px column. No chat bubbles for every card. Cards are the answer.
- **Composer**: sticky at the bottom, max-width around 760px, white surface, one border, one cobalt send button. 16px input text to avoid iOS zoom. Hint “Enter to compare · Shift + Enter for a new line” on desktop. On mobile, safe-area padding and no sticky overlap with the last card.
- **Streaming**: skeletons that match final card dimensions. No empty state flash before the first card. Reserve space; do not bounce the composer.
- **Cards**: consistent radius and padding. Product comparison card leads with provider, product, monthly figure and the catch. Fine print is visible, not hidden behind a link. Annual cost and scenario simulator carry real numbers. Verification strip sits with the answer, not in a toast.
- **Verification**: clean state in green; unverified state in amber with specific findings. The lock control must be visibly disabled when verification fails, with the label “Unverified, cannot lock”. Never fake a green check.
- **Lock sheet**: a bottom sheet on mobile, centered dialog on desktop. Show product, monthly amount, “indicative”, a summary download, opt-in consent, and a separate “Bind cover” action. After binding, show the server-issued reference with Copy and a clear “Cover bound” status. No phone number required to compare.
- **Error state**: warm amber card, “Run interrupted”, “That comparison stopped midway”, a short human explanation and a 44px “Try again”. Keep the user's prompt visible. Retry must issue a new request.

## Motion

Use Motion for React, one motion language.

- Primary easing: cubic-bezier `(0.32, 0.72, 0, 1)`. Durations: 140–200ms for controls, 260–420ms for entrances, 500–650ms for hero. No 1s decorative fades.
- Hero: opacity + 12–16px rise, staggered by 60–80ms. The mascot bobs 6.4s, blink is occasional; it should feel alive, not perform.
- Cards: 6–8px rise + opacity, 40ms stagger within a grid. Keep layout stable; never animate `height` for page sections. Accordion height is the exception.
- Buttons: `scale(0.96)` on press, 150ms; a 1px lift on hover for secondary actions. No magnetic cursors, cursor trails or scroll-jacking.
- Bottom sheet: spring, stiffness ~420, damping ~34; backdrop fades in. Respect the user's scroll position when it closes.
- Respect `prefers-reduced-motion: reduce`: remove the bob, stagger, parallax and non-essential transforms; keep instant state changes and focus.
- The landing prompt is a real form and its navigation must not depend on a client router. Core copy and links should be present in the server-rendered HTML.

## Accessibility and responsive rules

- Body text 16px minimum; caveats and fine print meet WCAG AA on their actual background. `#726C5E` is the minimum muted token on canvas/surface; do not lighten it.
- Every interactive target is at least 44×44px, including footer links, chips, icon buttons and accordion rows. Check at 1440, 390 and 320.
- Visible `:focus-visible` ring on every control. A composer shell may own the ring; do not draw a square field outline inside a rounded composer.
- Semantic landmarks, one H1, labelled inputs, `aria-expanded` on accordions, `role=status` for streaming and copies, `role=alert` for errors.
- Skip link to `#main`. No hover-only affordances. No colour-only meaning.
- At 320px: no horizontal page overflow; hero and CTA headlines may wrap to 3 lines; composer chips scroll; cards never clip under the sticky composer.
- At 390px: comfortable single column, 20–24px gutters. At 1440px: max-width 1220px, centered, with the hero still feeling like one composition.

## Engineering constraints

- Next.js App Router, React, Tailwind CSS v4 tokens in `src/app/globals.css`, Motion, Phosphor icons, Goeist fonts.
- Keep the ui-sdk import order: `@ui-sdk/core/layer.css` → `tailwindcss` → `@ui-sdk/core/web.css` in `layer(components)`. Global anchor reset must come after the ui-sdk import in `@layer components`.
- Custom display classes are unlayered; Tailwind arbitrary text-size utilities will not override them. If a variant needs a different size, add a later unlayered modifier (for example `.display-cta`).
- Use the existing colour/type tokens; do not scatter raw hex values through components.
- Avoid new dependencies unless they replace something and reduce code. No animation library beyond Motion.
- Do not commit generated screenshots or temporary Playwright scripts unless they are part of the requested deliverable.

## Acceptance

Run and pass:

    npm.cmd run typecheck
    npm.cmd run lint
    npm.cmd run check
    npm.cmd run build

Then verify in a browser at 1440×1000, 390×844 and 320×900:

- no horizontal scroll;
- no text below 16px in reading copy;
- all targets ≥44px;
- hero prompt submits to `/quote?q=...` and produces exactly one user turn and one POST;
- unverified comparisons cannot lock; verified comparisons can open the sheet, accept consent and bind to a server reference;
- error and retry state works;
- FAQ opens and closes with the keyboard;
- reduced-motion mode removes the mascot bob and entrance transforms.

## What to avoid

No purple/blue gradient SaaS look. No glassmorphism everywhere. No fake dashboards, testimonials, logos or stats. No generic serif-italic “editorial” styling. No emoji as icons. No stock photos of smiling families. No carousel that auto-advances. No giant hero with no product proof. No rounded rectangle with a gradient blob behind it. No copy that promises advice, approval or a live quote. No “AI magic” language. No excessive dividers, badges or pill-shaped labels.

## Deliverable

Ship the redesign in the repo, with the landing page and `/quote` both complete. Provide final screenshots at desktop and mobile widths, plus a short note on the type, colour, motion and verification decisions. The result should look like a small, opinionated South African financial product — warm, exact, a little human — not a template.
