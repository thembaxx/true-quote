# 01 — link.com marketing site (VIEWED + CSS)

Pages: [`/` `https://link.com/`](https://link.com/) · [`/agents`](https://link.com/agents) · [`/protections`](https://link.com/protections) · live app at [`app.link.com`](https://app.link.com/login) (see §03.6). Fonts/bundles: `b.stripecdn.com/link-mkt-ssr-statics/assets/` (`entry-*.css`, `HeroSection-*.css`, `HeaderNav-*.css`, `index-*.css`). CSS hashes rotate; re-fetch the HTML `<link>` hrefs to re-verify.

## 1. Global chrome (all pages)

- **Floating nav pill bar:** white (`#FFFFFF`) rounded-rect bar with hairline border, inset ~24px from viewport edges, sticky. Left: Link logo — green circle with black chevron-arrow + lowercase "link" wordmark in ink. Right: `For businesses` (ghost `#F5F5F5` bg, 1px `#E5E5E5` border, radius 10px, 14px/500, padding 6px 24px), divider, `Sign in` (same ghost style, hidden on mobile → replaced by dark `Sign in`), `Create an account` (solid `#011E0F` bg, white text, radius 10px). On dark pages (/agents) the bar turns translucent dark-green: Sign in = dark translucent, Create an account = white bg / ink text (inverted).
- **Logo mechanics (CSS):** wordmark hover — border turns brand green, `transition:border-color .15s linear`; focus-visible `2px solid #00D66F` outline + 2px offset + `0 0 0 4px #011E0F` outer ring.
- **Buttons (nav scale):** 14px/500/14px, letter-spacing −0.18px, radius 10px (`--borderRadiusSm`), `transition: color .2s linear, background-color .2s linear, border-radius .2s ease-in-out`.
- **Footer:** giant dark section `#011E0F`, three CTA cards (`#1E382B` fill, radius ~16) — "Get started with Link" / "Use Link for your business" / "Give your agent a wallet" — each with a bright-green pill button (`#00D66F`, ink text). Below: Help center, Privacy, Cookies, Terms, Your privacy choices; country/language picker (`United States (English)`); X/Instagram icons.
- **Badge:** hero pill `Built by stripe` — white, 1px `#E5E5E5`, radius 999px, padding 4px 7px 4px 8px ("stripe" in bold weight).

## 2. Homepage (`/`) — section by section

Page bg white, text `#171717`, body font **18px** (`--fontSectionBody 18/26`), root letter-spacing −0.01em. Scroll height ≈ 5,395px at 1000px-wide viewport.

### 2.1 Hero

- Left column: badge `Built by stripe`; H1 **"A _smarter_ way to pay"** — "smarter" in brand green `#00C767`-family (renders as bright green), everything else ink. Measured: 60px/54px at ≤1024px viewport (token `--fontHeroTitle` 80/78, utility 2Xl: 88px/.9/−2.4px → 80px ≤1440 → 60px/−1.8px ≤1024 → 48px ≤600), weight 500.
- Subcopy 18px: "Join more than 300 million consumers who use Link to check out online."
- CTA card-button `#F5F5F5`, 1px border, radius 8px, padding 16px, 18px/26px text "Give your agents a way to pay" + ↗ icon in white mini-tile. Hover: radius morphs 8→90px (`--borderRadiusXl`) over `.3s ease-in-out`, bg deepens — the signature Link hover.
- Right column: interactive demo stage — `#F5F5F5` panel, radius ~16 (hero mock outer card token 28px `card-radius-lg`, inner 16/10), hairline border. **Animation loop (VIEWED frame-by-frame, §05.3):** green "➤ link" pill logo → white checkout card (merchant tile + name/amount row, next card peeking beneath) + full-width green `Pay with ➤link` button → merchant cycles (Uber "Ride to airport $20.00" → Perplexity Pro $20.00 → …). A white pill **Replay** button (radius 999px, 14px/500, icon+label) sits on the stage; loader uses a 0.5s linear infinite spin.

### 2.2 Dark orbit section

Full-bleed `#011E0F` panel, radius ~28 inset. Left: H2 (54px/48.6/−1.92px, white) **"Pay with _Link_ at more than a million businesses"** ("Link" green). Right: **vertical pill carousel** orbiting a big green disc with the black chevron — pills (dark translucent, hairline border, merchant icon tile + label): "Chat with Claude", "Learn from the best", "Write code with AI" (focused pill = lighter fill, larger), "Bring a project to life", "Work faster as a team", "Create, discover, and do more". The focused pill sits at the disc's equator; others fade with distance — a cover-flow style vertical loop.

### 2.3 Feature grid 2×2 (white cards, radius ~16, hairline border, 3D render above text)

| Card                 | Headline (28px/500)                                                                                                     | Body                                                                                                                                                                                                                                | Render (assets/link-com/) |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Check out faster     | Check out in seconds when you use Link to autofill your payment details.                                                | `check-out-faster.png` — 3 ascending frosted-glass slabs with green arrow discs; silver hatchback, beach island (green-striped umbrella/towel), concert ticket "SECTION 151 ROW 12 SEAT 07 · ENTRY INFO East" with contactless mark |
| Pay your way         | Easily switch between your cards, banks, crypto wallets, and buy now, pay later across devices, browsers, or AI agents. | `pay-your-way.png` — green leather zip wallet with debossed pale chevron, iridescent blue/pink cards, two ridged coins (glass-blue + silver)                                                                                        |
| Shop with confidence | Link protects your account and offers purchase protection from checkout to returns on eligible purchases.               | `shop-with-confidence.png` — clear glass cube containing kraft bag (Link-pattern handles), green shield+check badge, ticket, blue umbrella tile                                                                                     |
| Stay in control      | Choose how you pay, approve agent spending, and see every transaction in one place.                                     | `stay-in-control.png` — translucent icy orbit ring, central green disc, purple swap-tile, 4 pastel notification cards, bank building on stacked cards + coin                                                                        |

### 2.4 Animated product demos (left text column / right stage, repeating)

Each demo ends in a **Replay** pill. Exact on-screen copy extracted from the live DOM:

1. **Give your agent a way to pay** — "Let your agents spend on your behalf. Your payment credentials are never exposed. You approve the amount before every purchase." Stage: approval card — `</>` tile, **"openclaw-jane wants to spend $180"** (24px), merchant row `Triplo / triplo.com` + `Inspect` pill button. (Shimmer sweep: the heading letters animate `shimmerText`, §05.)
2. **Upgrade your wallet** — "Store your payment methods, billing addresses, and shipping details for easy access anywhere Link is available." Stage: stacked rows — `Personal card ···· 4242` (card thumbnail, chevron), `Ship to / Jane Diaz / 28 Liberty St, New York, NY` (home icon tile, chevron).
3. **Manage your subscriptions** — "View your subscriptions, update your payment method, and add a backup payment method." Stage: `Perplexity / Renews Feb 2 / $20.00` (teal glyph tile, chevron). Full demo list (DOCS): Perplexity Renews Feb 2 $20.00 · MasterClass Renews Nov 16 $120.00 · Notion Renews Feb 9 $10.00; detail view: MasterClass, Status Active, $120.00/year, Renews Nov 16, Payment: Capital One Venture X, buttons `Payment history` / `Contact business`.
4. **Protect your purchases** — "Get protection on eligible purchases, including:" + icon rows: "Money back if you find a better price" (price-drop arrow icon), "Reimbursement for return shipping and restocking fees" (return arrow), "Coverage in the event of loss, theft, or damage" (shield). Stage: 4 white product tiles with soft shadows — `headphones.png`, `shoe.png`, `smartwatch.png`, `tv.png` (assets/link-com/). Purchase row: "Headphones Black $250.00" + chips `Price drop protection` / `No-fee returns` / `Coverage for loss, theft, or damage`. Funding row: `Bank account 4565`, `Ship to Jane Diaz…`.

### 2.5 Manifesto + footer CTA

Scroll-reveal statement on `#011E0F`: "The way we buy is evolving: new payment methods, new purchase modalities, and new kinds of money." → "At Stripe, we've spent the last 15 years building financial infrastructure for the internet… Link is convenient, secure, and global." → dimmed closing line **"Link is the wallet for what's next."** (per-word opacity reveal — later words darker in captures). Then the 3 footer CTA cards (§1).

## 3. /agents page (VIEWED)

All-dark page on `#011E0F`. Nav inverted (§1). H1 72px/64.8/−1.8px weight500 white: **"Give your agent a wallet _you control._"** ("you control." in green). Right column: "Let the agents you're building buy on your behalf and get insights into your spending." + buttons `Get started` (white pill) / `View on GitHub` (dark translucent pill).

Hero stage below: bordered panel filled with a **binary-matrix canvas** (0/1 glyphs in green-grey, edges fading, animated — §05.4) over which a chat→approval animation plays:

1. Mono chat bubbles: "How much have I spent on my road trip so far in the last week?" → "$300 on your Visa Debit ••••4242"; "Adjust my road trip itinerary to stay in New Orleans an extra night." → "Your current hotel has availability at the same rate—$180 per night."
2. iOS-style notification drops in: green tile + **"Approve spend request / Triplo · $180.00 / now"**.
3. Approval sheet (white, radius ~28): header row — black `Triplo` tile, "Triplo / triplo.com" (mono, grey), `Inspect` pill outline button; line item row (light grey) — hotel icon tile, "Queen room / New Orleans", right-aligned mono "$180.00"; funding row — blue VISA tile, "Visa Credit ···· 1234", chevron ›; pinned bottom CTA pair: **Decline** (white, outline, radius ~12) / **Approve** (solid ink-black) — equal halves.
4. **Biometric overlay:** sheet dims/blurs; centred dark-green rounded square (radius ~28) scales in bearing a glowing green circle + person glyph (Face ID/passkey moment) — captured in `assets/browser/agents-biometric-overlay.png`.
5. Approved record: "Triplo · Mar 3, 2026, 12:02 PM · $180 · Status: Approved · Payment: Visa Credit 1234 · Agent: openclaw-jane".

Below: "How it works" (48px white) + green-outline tag pill `Agent payments`; two cards on `#1E382B` (radius ~16) — "Flexible spending controls" (overlapping `</>` white tile + green arrow tile, halftone dot-fade at card foot) and "Spend safely with agents" ("the Link app creates a virtual card number for every purchase"); then insights/recommendations cards (account picker: Wells Fargo Checking 1006, Chase Sapphire Reserve 4242, `+ Add account`, "Share all accounts with agent" toggle), a dress-shopping chat demo (options A–D from Daisy's Dresses / Cammie's Clothing), and "How to get started" — Link-CLI (`npm install -g @stripe/link-cli`, `link-cli onboard`), "Read link.com/skill.md and get me set up with Link".

`/agents` demo imagery: `device-frame.png` + 4 `better-recommendations-graphic-option-*.png` (Stripe CDN, `fzn2n1nzq965`/`45lcs49p4zxt` buckets).

## 4. /protections page (VIEWED)

- H1 "Protect your purchases" in dark green ink on white. Left column list with hairline dividers, 32px light-grey icon tiles (radius 8) + bold title + grey body:
  - Damage, theft, or loss — "Get up to $500 in coverage."
  - Price protection — "Get up to $500 back if the price drops after you buy."
  - No-fee returns — "Get up to $250 back for return shipping and restocking fees."
  - Refund guarantee — "Get up to $1,000 back if the business won't accept your return."
- Right: `#F5F5F5` stage panel with the glass-cube render (§2.3). Footnote: "Available to eligible U.S. residents on qualifying purchases. Time limits, coverage amounts, and exclusions apply. See full coverage details" (underlined link).
- "How it works" demo = the protections demo from §2.4 (Bank account 4565 → Ship to Jane Diaz → 3 protection chips → Headphones Black $250.00 → Replay). Same dark footer CTA.

## 5. Asset inventory (link.com) — all on `images.stripeassets.com/45lcs49p4zxt/…?fm=webp&q=85`

| File (local)                                                | Size    | Depicts                                        |
| ----------------------------------------------------------- | ------- | ---------------------------------------------- |
| `check-out-faster.png`                                      | 720×640 | frosted slabs + car/island/ticket (§2.3)       |
| `pay-your-way.png`                                          | 720×640 | green wallet + coins/cards                     |
| `shop-with-confidence.png`                                  | 720×640 | glass cube, bag, shield, ticket, umbrella tile |
| `stay-in-control.png`                                       | 720×640 | orbit ring, swap tile, notification stack      |
| `card-chase.png` / `card-amex-gold.png` / `creditcard.png`  | 112×70  | card thumbnails used in wallet demo rows       |
| `headphones.png` / `shoe.png` / `smartwatch.png` / `tv.png` | 512²    | protection product tiles                       |

Hero demo merchant list (DOCS/DOM): Notion Plus $12.00 monthly · Ride to airport $20.00 · ChatGPT Plus $20.00 monthly · Perplexity Pro $20.00 · Handmade rug $130.00. Email field shows `jane.diaz@example.com`; saved methods `AMEX Gold Card — Personal card ****4242`, `Chase Card — Debit card ****1234`, `Bank account ****4565`; CTA row `Pay with [link]` / `Confirm`.

## 5b. Website-only learnings (second pass, 2026-12-08 — measured + HeaderNav CSS)

Corrections to estimates above from raw CSS: footer CTA cards are
`border-radius: Xs (8px)`, height 240px (200px small), bg brand850, padding
16, gap 24 — not ~16px radius. Demo stages are radius **8px** panels;
the radius-28 element is the product card _inside_ them. Nav bar measured
937×79px at 1000px viewport: 1px `#e5e5e5`, radius 8px, padding 16px,
top 10px, **no shadow**.

**Button system (HeaderNav CSS, verbatim).** Root padding 6px×16px,
radius Sm 10px. Variants: primary = brand900 text on **brand300**,
hover **brightens to brand200**; secondary = white on brand900, hover
brand850; darkSecondary hover `#354c40`; tertiary = neutral100 bg +
neutral200 border, hover neutral200. **Every button morphs radius
10px → Lg 28px on hover** (`.2s ease-in-out`); the footer "Built by
Stripe" pill reverse-morphs 90px → 8px. Inline links: underline,
offset 2px, colour `.15s linear`. This hover-brighten + radius-morph is
marketing-only — the app's buttons keep a fixed radius (app CSS).

**Section rhythm (measured heights at 1000×700).** Hero 700 (≈100dvh−96),
merchants dark band 720, feature grid 916, sticky accordion 2082 (the
scroll length _is_ the storytelling), manifesto 372 + footer CTA 430.
Alternating light/dark beats: white hero → dark orbit → white features →
light demo stages → dark manifesto/footer.

**Layout.** 24-col grid, max-width 1800, margin 64/gutter 16 (≤1024:
24/10; ≤900: 12 cols; ≤600: 8 cols, margin 12), header offset 96px.
Feature cards invert the usual order: text max-width 400px, image
max-width 340px _below_ text inside the same card.

**Motion (website engine = Motion.js declarative sequences, no CSS
keyframes except shimmer/spinner).** Hero loop (`loopDelay 1000`):
logo-pill morph .5s → card scale 0→1 .75s → merchant scroll 5×80px/2.4s →
pay press .95 .4s → grow 222→284 .6s → typed email (colour sweep
`#171717→#5eee97→#171717`, .2s/char, 24ms stagger) → methods slide
−184px/1.2s → Confirm→spinner crossfade .1s → collapse 140px → paid-tick
fade .6s. Merchants band: velocity marquee (`idleVelocity .4`,
`initialVelocity 3`) + scroll-linked clip reveal (radius 112→8px,
scale .6→1, y −250→0). Accordion: sticky text at top 96px, `whileInView`
fade .3s, border `scaleX` .6s delay .2, viewport margin −192px.
Manifesto: per-word fade/y8, **15ms stagger**, .7s, ease `[.19,.1,.22,1]`.
Agents: WebGL point-sprite canvas masked by the Link logo (simplex
noise .56/100/.6, mouse-fluid brush), chat typing **20ms/char**, chat
column exit `blur(4px)` 1s, Face-ID clip reveal .3s + stroke-draw 1s +
check .75s. Protections: tile fan-in .4s stagger −.3, shield pops
delay .2+.2i, benefit list rotates y 0/−70/−140. Draggable badge:
elastic .2, spring `bounceStiffness 500 / bounceDamping 20`. Copy chips:
spring `{bounce .1, visualDuration .2}`, reset after 4s. Reduced motion
hard-sets every sequence to its final state and stops loops.

**UX patterns unique to the website.** (1) Every claim gets an animated
product proof ending in a **Replay** pill. (2) Scrollytelling accordion:
text sticks, stage swaps. (3) Cover-flow orbit: one merchant pill lit at
the disc's equator, neighbours dim. (4) Audience-split footer trio
(consumer / business / agents). (5) Two-panel terminal with click-to-copy
command chips. (6) Mono type = machine/agent voice, sans = human.
(7) Country/language popover in the nav (flag sprite, radius-16 popover).
Stripe.com's Link page is a _different_ system (Twilight gradient,
Söhne light weights, 1080px dashed-guide layout, DOM phone animation) —
consumer vs corporate palettes are deliberately separate.

**Still unapplied candidates for ClearCompare:** button hover radius-morph

- brighten; sticky accordion for explainer/legal pages; word-stagger
  empty-state heading; scroll-linked clip reveal on results; provider
  marquee from the real rate tables (static under reduced motion);
  halftone dot-fade + tilted-tile graphics (CSS-only); copy-chip spring
  feedback on the Share action. Not candidates: WebGL binary canvas
  (bandwidth), draggable badge (gimmick at our scale), Twilight gradients
  (wrong palette family).

## 6. Layout tokens (marketing CSS)

`--layoutColumnCount:24; --layoutMargin:64px; --layoutGutter:16px; --layoutMaxWidth:1800px; --headerNavOffset:96px`. Breakpoints: ≤1024px margin 24/gutter 10; ≤900px 12 cols; ≤600px 8 cols/margin 12. Hero-mock measures: `--fieldHeight:55px; --paymentMethodHeight:92px; --merchantItemHeight:100px; --merchantItemInnerHeight:60px`; hero card spacing xs8/sm16/md20/lg24.
