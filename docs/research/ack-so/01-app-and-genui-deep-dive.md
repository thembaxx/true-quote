# Ack (ack.so) deep dive: what a generative-UI messenger does that we can use

Researched 2026-12-15 (session date). Source: the live site and its own shipped code.
Ack is a pre-launch product by mem0 (waitlist only). Everything below was read from or
verified against the primary sources:

- `https://ack.so/` (page markup, 1280 px and 390 px viewports)
- `https://ack.so/ack.js` (page behaviour, feed, walk planner, waitlist form)
- `https://ack.so/widgets.js` (the agent-reply engine: `createAgentReplies`)
- `https://ack.so/brand/ack-tokens.css` (design tokens)
- `https://ack.so/daylight.css` (the day-cycle scene layers)
- `https://ack.so/skill.md` (agent-facing waitlist instructions)

Live interactions were driven in a real browser: agent switching, approve/hold,
undo, the guest stepper, the 12-month toggle, source drill-in, the walk planner
(route switch, coffee toggle, save), the Updates feed (book, toast, Done tab),
and the mobile layout.

---

## 1. What the product actually is

- **"One messenger for all your agents."** Text any agent the way you text a friend.
- The agent directory has ten agents: Instinct, Claude Code, Codex, Zuzu, Boardy,
  Grok Bot, Fo, Perplexity, Devin, Muse.
- **Nothing in the demo calls a real API.** `ack.js` says it outright: "All dashboard
  and chat examples are simulations. No agent or messaging APIs are called."
  Every agent card carries a **Demo** label next to the timestamp.
- Two surfaces shown side by side:
  - **Agents** (the chat itself) and
  - **Updates** (an inbox of agent posts that need you, are running, or are done).
  - The Updates phone is actually a snapshot of the _same_ state as the chat: "Chat and
    Updates share a single receipt so either surface can undo a decision."
- The audience is phone-first. Each section is one phone-height (`100svh`), with a
  single phone on mobile and a two-phone iMessage/Ack comparison on desktop.

## 2. The architectural spine (worth copying)

**Fixed vocabulary, typed engines, model arranges.**

- The LLM never emits raw HTML. It _arranges a fixed card vocabulary_, and each
  agent has one `render(state)` function in `widgets.js`. That function is typed,
  deterministic code (`instinct`, `rollout`, `codex`, `flightChoices`, `boardy`,
  `grok`, `groceryList`, `research`, `devin`, `muse`).
- Every number on screen is _computed_ from a small data object, never written in
  prose by the model:
  - dinner: `pickup 8:00`, `drive 18`, `show 9:00` → arrival 8:18, buffer 42 min;
  - cart: `guests/6` multiplier → per-line cents → total;
  - research: `rate × seats × months`;
  - release: `number/live/next/tests/limit/watch` reused by chat, feed and receipt.
- Interaction is a **patch/rerender loop**: a click dispatches `{action, value}`, a
  `handle()` reducer mutates state, the thread is re-rendered from state, and the
  scroll position plus keyboard focus are restored. Selection is `aria-pressed`,
  never raw opacity.
- One shared state store across surfaces: `results` (Map), `paused` (Set), and per
  agent `state` objects. Chat actions update the Updates feed and the "Done" tab,
  and Undo works from either surface.

For QuoteDesk this matches our own rule (model arranges a fixed card vocabulary,
engines compute every figure), but Ack shows how far the "one state, many surfaces"
idea can be pushed: the same receipt renders in the chat thread, the inbox card,
the task detail sheet and the iOS-style message list.

## 3. The card vocabulary (all verified live)

Each is a card inside the assistant turn, at the reply's surface, with no app chrome
or frame around it.

| Agent       | Card                                                                                                                                                                                         | Interactions                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Instinct    | Restaurant card: photo, name, ★4.4 → Google Maps, "Italian · $$$", address + Instagram links, "Mission · Tonight · Table for 4", 6:15/6:30/6:45 chips, "90 min to eat · Arrive 42 min early" | Time-slot chips change the derived "min to eat" line; primary button "Book table & 8 PM ride" |
| Claude Code | Deploy card: status dot "Live at 5%", metric 0.2%, area chart with "Stop at 1%" dashed threshold, "Holding at 5% until you approve 25%"                                                      | "Deploy to 25%" (primary), "Roll back…" (secondary, opens a confirm step)                     |
| Zuzu        | Flight card: route art SEA→SFO, two nonstop options with extra cost, "Slide to pay $48" slider                                                                                               | Slide knob ≥90% completes; confirmation screen with the total before paying                   |
| Boardy      | Three founders: portrait, role/company, "Via X", checkbox per person; profile drill-in                                                                                                       | Review intros, editable intro note, "Send 2 intros"                                           |
| Grok Bot    | 386 replies → topic counts (184/126/76), tone chips (Friendly/Direct/Technical), one draft per topic                                                                                         | Tone chips swap the drafts; "View all drafts" expander                                        |
| Fo          | Taco-night card: guest stepper, dish photos with servings, "4 items" receipt expander with line prices, "Order groceries · $54.68"                                                           | Stepper recomputes servings, line items and total                                             |
| Perplexity  | Price table: Tool / Seat/mo / Monthly, 1 mo ↔ 12 mo toggle, finding sentence, "Download CSV", per-row source drill-in with the arithmetic "× 20 seats × 12 months"                           | Row → source screen with URL and "checked Dec 15, 2026"                                       |
| Devin       | Sign-in fix: a real mini form rendered at two widths, Before/After toggle, "3 of 3 checks passed · Fits at 320, 390 and 430 px"                                                              | Merge… (disabled until checks pass), Request changes                                          |
| Muse        | Listing carousel: photos + floor plan, heart save, counter "2 / 5", rent, "Keep looking" / "Ask for a tour"                                                                                  | Swipe + arrow keys; tour form with a disabled-until-typed Send                                |
| Codex       | PR list with status pills (Approved / In review) and an expander per row                                                                                                                     | Disclosure expand                                                                             |

Patterns across every card:

- **One primary action per card.** Secondary actions are quieter (ghost/text/smaller).
- **A lead-with-the-catch line.** Costs and constraints are on the card: "+$48
  extra for two", "The change costs $48 extra for both tickets combined", "Tax and
  extra usage excluded", "42 min to spare" / "5 min before dinner" (the same
  buffer can turn tight).
- **Derived, live figures.** Changing one input updates every dependent number in
  place (slot → minutes; guests → servings/prices/total; period → all rows).
- **Reversible outcomes.** Every completed action ends in a receipt (medallion,
  title, one-paragraph outcome) with **Undo & edit**.
- **Inline confirmation, not a modal.** Zuzu's "Change both tickets?" and Devin's
  "Merge the sign-in fix?" replace the card content inside the same thread.
- **Progressive disclosure instead of a wall of text.** Checks, receipts, drafts,
  PR details and sources are all expanders.

## 4. Language and copy

- Question-shaped prompts in the user's own voice ("Dinner for four, then a ride to
  our 9 PM show?"), rendered as a plain bubble.
- Agent name + short status ("Needs you", "On the phone with the airline", "Last 24
  hours", "Ready for review") + **Demo** label.
- Cards state facts, then constraints, then an action. The button label repeats the
  consequence: "Book table & 8 PM ride", "Deploy to 25%", "Pay $48 total",
  "Order groceries · $54.68".
- Numbers carry units and are never bare: `$48.68`, `1 hr 25 min`,
  `0.2% error rate`, `28 of 28 tests passed`.
- Privacy is stated where relevant: "Your deck stays private", "Drafts only.
  Nothing published", "No deck attached", "Sent separately".

## 5. Visual and motion details

- Tokens (`ack-tokens.css`): mint `#BEFEEA`, dark mint `#08765D`, navy `#0B3562`,
  ink `#071E3D`, mist `#F2FAF9`; pill radius `999px`; Inter with body weight 450,
  heading 570, body leading 1.48 / tracking `-0.016em`, heading leading 1.08 /
  tracking `-0.046em`.
- **Italic emphasis inside headings** for the second clause ("ready to _text_",
  "Just tap what _needs you_", "Answer _with a tap_").
- **The phone bezel is the only frame**; content inside is flat cards separated by
  hairline rules, not nested boxes.
- The reply host is a Shadow DOM with a `ResizeObserver`-driven `--chat-scale`, so
  the same card markup scales from a 274 px phone to desktop without re-layout.
- **Scale-aware interactions**: gestures divide by the CSS scale factor
  (`getBoundingClientRect().width / offsetWidth`) so drag distance is correct at
  any scale.
- Motion is small and purposeful: a path-draw on the walking route
  (`strokeDashoffset`, 500 ms, disabled under `prefers-reduced-motion`), a
  scroll animation for the agent picker, and the footer's IntersectionObserver
  strike-through of "typing" (the only decorative motion, and it carries meaning).
- The whole page is one illustrated San Francisco scene whose sky cycles
  morning → noon → afternoon → sunset → night as you scroll (`daylight.css` layers,
  `will-change: opacity`, fixed background).

## 6. Accessibility and trust details

- Live regions announce results: `#chat-announcement`, `aria-live` notes, and
  `role="status"` on the feed receipt.
- Every chart/drawing has a text alternative (`role="img"` + `aria-label`
  describing the meaning, not just the data).
- `aria-pressed` on every chip/toggle; `aria-expanded` on every disclosure;
  `aria-label` on icon buttons and external links ("opens in a new tab").
- External links are `target="_blank" rel="noopener noreferrer"`.
- The receipt is always reachable from both surfaces, and Undo is present on the
  receipt, so no decision is a dead end.
- Waitlist form: inline validation ("Enter a valid email address."), pending state
  with `aria-busy`, disabled inputs while submitting, a 12 s abort timeout,
  a confirmation that replaces the form ("You're on the waitlist."), and only the
  submitted form announces (the duplicate footer form sets `aria-live="off"`).
- Reduced motion is respected everywhere it matters.

## 7. What to implement in QuoteDesk (prioritised)

**High value, low risk**

1. **One shared decision receipt across chat and any inbox/summary surface.**
   A single result store (Map keyed by card id) that both the conversation and a
   "Needs you / Running / Done" list read from, with Undo available in both.
2. **Inline confirmation steps instead of modals.** For any quote action with a cost
   (contact provider, request a call-back, save a plan), replace the card's body
   with "Confirm: <consequence>? [Back] [Pay/Proceed $X]" inside the same turn.
3. **Consequence-repeating button labels.** "Get 3 quotes · free", "Ask Standard
   Bank about the R450 excess" rather than "Submit"/"Continue".
4. **A per-card "catch" line above the flattering number.** Excess, co-payment,
   waiting period and admin fees visibly precede the premium, matching our rule.
5. **Derived-figure discipline with a live patch loop.** Change a chip (cover
   level, hospital network, term) → recompute every dependent number from the
   engine, re-render the card, restore scroll + focus. No model-authored figures.
6. **Receipt state on completion.** Medallion + outcome title + one paragraph with
   the exact figures + Undo & edit.

**Medium value**

7. **Source drill-in on every rate.** Tap a provider row → source screen with the
   provider document, the arithmetic (e.g. "R1,240 × 12 months"), the check date
   and an external link. We already require this level of provenance, so make it a
   card pattern rather than prose.
8. **Expanders for the fine print** (checks, line items, waiting periods) with
   `aria-expanded`, opening scrolled into view.
9. **A comparison strip that mirrors our cards side by side** (iMessage vs Ack
   style), useful for marketing pages: same scenario, plain text vs generative
   card, always paired with the source of each figure.
10. **A "slide to confirm" affordance** only for genuinely consequential actions
    (e.g. sharing contact details); typed forms stay typed forms.
11. **A CSV download** of any comparison table with an explicit header row
    (Tool, Plan, Seats, rate, month total, 12-month total, Source, Checked,
    Assumptions) and a BOM for Excel.
12. **State-aware status language** in the thread header ("Needs you", "Running",
    "Ready for review", "On the phone"), derived from card state, not written copy.

**Later / design-system**

12. **Scale-aware gesture math** and a Shadow-DOM-isolated reply host with a
    `--chat-scale` variable, so one card component renders correctly from 274 px to
    desktop.
13. **Section rhythm of one viewport per idea** on marketing pages, with a single
    phone view that switches app perspective via one native switch (with
    swipe + arrow-key support) instead of duplicating markup.
14. **Tokens**: adopt Ack's weight-based type scale idea (450 body / 570 headings,
    tight heading tracking) only where it survives our AAA contrast checks.

## 8. What not to copy

- **Slide-to-pay / payment completion UI.** Out of scope for QuoteDesk and against
  the "contact is never the price of admission" posture.
- **Fake iMessage chrome inside a web page.** Ack can do it because it _is_ a
  messenger; for us it would read as decoration. Our cards belong in the
  assistant turn, not inside a mock phone.
- **Heavy illustrated scenery for its own sake.** It is beautiful but costs
  bandwidth; on a 3G South African connection the layered 4K sky art would hurt.
  Keep at most one lightweight scene.
- **Hidden cost assumptions in demos.** Their prices are "US monthly list rates,
  tax and usage excluded" and are clearly labelled; any figure we adopt must be
  traced to a real provider document before it appears in a card.
- The waitlist's "agent signup" flow is marketing-only; nothing there is a
  product mechanic for us.

## 9. Open questions

- Ack's actual agent protocol is not public (the demo is entirely simulated; only
  the waitlist API and `skill.md` are real).
- Whether the real product keeps the same card vocabulary per agent or generates
  new card types at runtime: the code suggests a hand-authored vocabulary per
  agent, arranged by the model.
