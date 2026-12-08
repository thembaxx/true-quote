# 08 — Website deep dive: learnings beyond the app (2026-12-08)

Scope: link.com's supporting web estate — support centre, legal pages, the
Stripe merchant page, mobile/responsive behaviour, performance engineering,
geo/i18n, and an accessibility audit of link.com itself. Companion to
01 (marketing pages) and 05 (motion). Items marked ⚠ are negative lessons:
things the website does that we should _not_ copy.

## 1. Accessibility & SEO audit of link.com (Lighthouse, live)

Scores: **Accessibility 89 · Best Practices 100 · SEO 83** (our app audited
100/100/100 on the same tool). Failures on link.com:

- `color-contrast` — low-contrast text (the brand-green accent words and
  muted greys are the likely culprits; §04 already bans green text on white
  for our UI).
- `aria-hidden-focus` — focusable elements inside `aria-hidden="true"`
  subtrees (animated demo stages are the obvious source: our marquee and
  word-reveal work explicitly avoids this — decorative copies are
  focus-free `role="img"`/spans).
- `label-content-name-mismatch`, `landmark-one-main` (no `<main>`),
  `link-text` (icon-only social links).

Lesson: the marketing site trades a11y rigour for motion density. Our
implementation being stricter here is correct; keep it that way.

## 2. Mobile behaviour (CSS breakpoints, not yet screenshot-verified)

- ≤1024px: page margin 64→24, gutter 16→10; display sizes step down.
- ≤900px: 12 columns; hero grid **stacks** (graphic below copy, aspect
  366/436); dark-section headline 64→40px.
- ≤600px: 8 columns, margin 12; **header becomes `position: relative`**
  (no longer sticky — the floating bar is a desktop affordance);
  nav swaps to the dark `Sign in` variant (`.shownOnMobile`), `For
  businesses` tertiary drops out. Footer CTA cards shrink 240→200px.
- ⚠ Stacking must never hide the primary CTA: their hero keeps the
  agents card-button under the copy at every width.

## 3. Help centre IA (support.link.com)

- Answer-first FAQ accordion: topic summary paragraph, then question rows
  with **truncated one-line teasers** ("…we don't share…") that expand.
- "Popular topics" chip grid (9 topics: Verifying your identity, Data
  privacy, Purchase protections, Link agent wallet…).
- Routing honesty as content structure: "Where can I get help with a
  purchase?" answers _contact the business first_ — the help page itself
  encodes the support-routing table (§06.8).
- Lesson for a future True Quote help surface: teaser-truncation with
  expand-in-place beats sending users to a separate article page for
  one-paragraph answers; chips must use the rate table's own words.

## 4. Legal pages IA (link.com/privacy, /terms, /privacy-center)

- **Numbered table of contents with anchors** (11 sections), a **Defined
  Terms** glossary before the body, "Last updated" date up top, and a
  plain-language invitation sentence ("we encourage you to read it
  carefully").
- Deep-link granularity: the policy delegates detail to a Privacy Center
  with per-topic anchors (`#legal-bases`, `#collecting-data`,
  `#data-sharing`) instead of one endless page.
- Granular consent surfaces exist as real pages: `/cookie-settings`,
  `/your-privacy-choices`, and in-app `app.link.com/settings/data-sharing`
  (per-purpose toggles for insights/ads sharing).
- Lesson for /privacy + /data-usage: TOC anchors + defined terms +
  last-updated are cheap trust signals our legal pages currently lack.

## 5. Merchant page proof architecture (stripe.com/payments/link)

Structure: hero → **stat row** (4 stats, figure-led: 14% conversion, 3×
speed, 300M consumers, bank-cost savings) → **logo grid** (8 inline-SVG
wordmarks) → 3-step how-it-works carousel → agents highlight → payment
methods carousel → integration paths → **case studies with named
attribution** (person, role, company, metric) → **pricing table** (per-method
rates with `*`/`**` footnote matching rules) → dual CTA (docs/sales).
Motion: canvas twilight gradient, DOM phone animation, carousel progress
bars (`scaleY` .6s). Lesson: proof order is stats → faces → mechanism →
price → named cases. Any ClearCompare equivalents must use sourced SA
figures and named sources — never imported marketing numbers.

## 6. Geo-gating & i18n

- Locale-segmented routing (`/{-$locale}/`); a country/language popover in
  the nav (flag sprite 21×15, radius-16 popover, soft shadow).
- Features gate by country _in the UI copy itself_: protections are
  US-only and say so in the fine print; the agents CLI snippet swaps
  `link-cli onboard` (US) for `link-cli --help` (elsewhere); non-US
  agents copy reads "Currently available in the US, coming soon globally."
- App: 50 languages, language follows device. Lesson: say what's missing
  and what still works — exactly our AGENTS.md rule, implemented as copy.

## 7. Performance engineering (and its warning)

- **Zero video**: no `<video>`, mp4, webm, or Lottie anywhere on link.com;
  every "video" is DOM/CSS/Motion or WebGL — frame-perfect at any size and
  freezable for reduced motion.
- Images: WebP q85 from Stripe's CDN, transparent PNG renders at fixed
  720×640 / 512² sources; fonts are variable woff2 with `font-display:
  swap` (Matter) / `block` (Söhne on stripe.com).
- ⚠ The entry client bundle is **2.65 MB** (Motion runtime + routes) and
  the agents chunk another 521KB (three.js inlined). The marketing site
  is _not_ a bandwidth exemplar — the transferable lesson is the
  no-video rule, not their JS weight. Our SA mobile budget should stay
  far leaner (CSS-only marquee/shake, no WebGL).

## 8. Illustration art direction (sampled palettes)

- Home feature renders: transparent-background 3D on pale stages; sampled
  dominant tones — frosted slabs pale teal `#ddedec/#d6eaea`, wallet green
  `#5bbe6f`, protection cube `#e9f0f0`, orbit accents `#07dc7e`.
- Agents option thumbnails are the opposite: fully opaque warm beige
  `#e9e5dd` flat product shots. Two illustration modes (floating 3D vs
  flat catalogue) chosen per context.
- Props are always _purchase objects_ (car, beach umbrella, concert
  ticket, wallet, coins, glass cube with bag) — objects over abstractions.
- Lesson: if ClearCompare ever commissions illustration, transparent
  renders on neutral panels + real-object props; catalogue shots for
  product tiles (as in the protections demo).

## 9. Structural patterns

- **One landing page per feature** (`/agents`, `/protections`) instead of
  one page with anchors — each gets its own title/meta/social card.
- **Dark sections, not dark mode**: marketing pages are light with fixed
  dark bands (rhythm, not a theme toggle) — the toggle exists only in the
  app. Our app/web split mirrors this.
- Audience-split closing trio (consumer/business/agents) as the final CTA
  pattern.
- Social cards differ per host/page (link.com, agents, stripe.com each
  have their own 1200×630).

## Still unexplored after this pass

- Authenticated app screens (wallet/recurring detail) — behind login.
- Native iOS motion/haptics — needs a device recording (see 07).
- Link receipt/notification emails — not public.
- The embedded checkout sheet's pixel spec — inside Stripe iframes.
- link.com at true phone width via device emulation (CSS evidence only;
  cross-origin framing blocked screenshot capture).
