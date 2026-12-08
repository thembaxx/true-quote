# Link by Stripe — design research archive

Researched 2026-12-08 against the live product. Goal: base ClearCompare's app
design on Link by Stripe's iOS app — surfaces, motion, animations, everything.

## How this was verified (evidence classes)

| Class      | What                                                                                                                                                                                                                                      | Trust                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **CSS**    | Production stylesheets fetched from Stripe's CDN (`link-mkt-ssr-statics` marketing bundles + `link-statics-srv` app bundles). Token values are quoted verbatim.                                                                           | Highest — this is the shipped design system.        |
| **VIEWED** | Pages opened in a real browser; sections screenshotted; animated demos captured frame-by-frame at timed intervals; all 5 App Store screenshots downloaded and inspected pixel-by-pixel; colours sampled from the actual PNGs with Pillow. | Highest for layout/motion.                          |
| **API**    | iTunes Lookup API (`itunes.apple.com/lookup?id=1623228342`) JSON + reviews RSS.                                                                                                                                                           | High.                                               |
| **DOCS**   | `docs.stripe.com`, `support.link.com`, `docs.link.com`, Stripe blog/newsroom, logo kit ZIP.                                                                                                                                               | High for flows; marketing copy flagged where dated. |
| **GAP**    | Sought and not found (e.g. App Store preview video — none exists; embedded Link sheet pixel spec — inside Stripe iframes, unpublished).                                                                                                   | Recorded honestly, never guessed.                   |

## Documents

1. [01-link-com-marketing.md](01-link-com-marketing.md) — link.com, /agents, /protections: page anatomy, copy, imagery, every asset URL.
2. [02-ios-app-store.md](02-ios-app-store.md) — the iOS listing: facts, all 5 screenshots decoded row by row, privacy labels, review themes.
3. [03-ios-app-surfaces.md](03-ios-app-surfaces.md) — the app itself: Home, Wallet, Recurring, Activity, agent approval, web login. Component anatomy measured from screenshots.
4. [04-design-tokens.md](04-design-tokens.md) — the two token systems (marketing + in-app `linkUi`): colour, type, radius, shadow, spacing.
5. [05-motion.md](05-motion.md) — motion tokens (durations/easings), every keyframe decoded, marketing-page animation sequences observed frame by frame.
6. [06-checkout-flows.md](06-checkout-flows.md) — user flows: OTP autofill checkout, payment-method switchers, protections claims, agent spend lifecycle, discrepancies between sources.
7. [07-applying-to-clearcompare.md](07-applying-to-clearcompare.md) — mapping Link tokens onto this repo's current Apple-system palette, conflicts with repo rules (16px floor, 44px targets, lead-with-the-catch), implementation checklist.
8. [08-website-deep-dive.md](08-website-deep-dive.md) — beyond the app: link.com's own Lighthouse audit (89/100/83 — worse than our app), mobile breakpoints, help-centre and legal IA, merchant-page proof architecture, geo-gating, performance engineering, illustration art direction.

## Assets (`assets/`)

> Purged in the 2026-12-08 repo cleanup (the Markdown above is kept; image embeds in `02`/`03`/`07` now dangle). Recover any PNG from git history at commit `2b6a387`, e.g. `git show 2b6a387:docs/research/link-by-stripe/assets/appstore/iphone-1.png`.

- `appstore/` — 5 iPhone screenshots at 392×696 (Lookup API set) + 512px app icon.
- `appstore-hires/` — same 5 at 600×1300 (live listing set, `iPhone_1284x2778_US_*`).
- `link-com/` — 11 Stripe CDN images from link.com (4 3D feature renders, 3 card tiles, 4 protection product shots).
- `browser/` — 15 browser captures: link.com hero animation frames (logo → Uber → Perplexity Pro), scroll sections, agents-page approval sheet + biometric overlay frames, protections page, and the real `app.link.com/login` screen.

All assets are Stripe copyright; kept here as design reference only.

## Headline findings (the 60-second version)

- **Identity:** saturated green `#00D66F` on near-black green `#011E0F`, neutral ink `#171717`, panels `#F5F5F5`. No blurple in Link itself (that's Stripe corporate, now `#533AFD`).
- **Type:** Matter (400/500/600 only) + MatterMono for amounts/codes. Tight negative tracking at display sizes.
- **Surfaces:** white cards, radius 8/12/16/28/pill, hairline `#E5E5E5`, one very soft warm shadow. Inside the app: grouped lists, 48px merchant-icon tiles, "Hey, Jane" greeting header, fox avatar.
- **Motion (app):** durations 80ms–500ms on one curve family `cubic-bezier(.2,1,.25,1)`; amount digits roll in with blur+ bounce ease; OTP digits rise 8px with 3px blur; press = scale(.99); amount shake on error.
- **Motion (marketing):** looping product demos with a Replay pill; per-letter green shimmer sweep; binary-matrix canvas; merchant cards cycling in the hero checkout mock.
- **Auth truth:** ordinary checkout = email + SMS OTP (passkey optional). Face ID gates only passkey login, crypto purchase and agent-spend approval. The "one tap" agent approval still requires biometrics.
