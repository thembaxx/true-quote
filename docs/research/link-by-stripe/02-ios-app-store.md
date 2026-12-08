# 02 — iOS App Store listing (API + VIEWED)

`Link: A smarter way to pay` · ID `1623228342` · bundle `com.stripe.link` · seller Stripe, LLC · Free · Finance · **iPhone only** (no iPad screenshots exist) · iOS 18.0+ · 135.2 MB · Age 4+ · English + 49 more · 4.1★ from 115 ratings (5★ 76% / 1★ 22% — bimodal) · v1.26.45 (2026-12-07), "bug fixes and performance improvements". Sources: iTunes Lookup API + live HTML listing + reviews RSS (22 written reviews).

**There is no App Store preview video.** Lookup JSON has no video fields; the HTML contains zero `.mp4`/`.mov`/`<video>`. No captions/`alt` text either — headlines below were transcribed by viewing the images. Two asset sets exist with identical frames: Lookup `iPhone_1242x2208_US_*` (392×696 served, `assets/appstore/`) and live-listing `iPhone_1284x2778_US_*` (600×1300 served, `assets/appstore-hires/`).

## The 5 screenshots, decoded

All share: status bar 9:41, Dynamic Island, below it a small circular **fox avatar** top-right (user's profile picture slot), and a thick **green device frame** stroke around the phone (marketing frame, not app UI). Headlines are Matter 500, tight tracking, ink on white or green.

### 1 — Home · "Built for where money is headed" / "Built by stripe" (bg `#00D66F`)

- Greeting: **"Hey, Jane"** (ink, ~28px) / **"Here's the latest"** (grey, second line).
- Card "Recent" (white, radius ~20, padding ~16): merchant rows — coral-red rounded-square tile "A." **Article** … `$119.00`; BloomNation (flower tile) `$34.00`; pink Airbnb tile `$87.00`. Amounts right-aligned, grey-green.
- Card "Upcoming": OpenAI (black tile) `Feb 13`; BetterHelp (green tile) `Feb 14`; Perplexity `Cancels Feb 17`.

### 2 — Wallet · "Connect your payment methods" (white bg)

- Title "Wallet" + **"+" button** in a white circle with soft shadow (top-right, before avatar).
- Section "Cards": blue VISA tile **Visa ···· 9876**; Mastercard (black tile, red/yellow circles) `···· 5432`; AMEX blue tile **American Express ···· 8765**.
- Section "Banks": Chase octagon tile **Chase Checking ···· 6789**; Bank of America flag tile `···· 2345`; Citi red-arc tile **Citi Savings ···· 4321**.
- Section "Financial accounts" begins below the fold (Klarna row in hi-res set).
- Row anatomy: 48px brand tile (radius ~12) · name (ink 17px) + last-4 (grey 14px, `···· 9876`) stacked · no chevron shown (tap-to-edit per support docs).

### 3 — Recurring · "View your subscriptions" (bg `#00D66F`)

- Title "Recurring". Section "Active": black OpenAI tile **OpenAI / Feb 13** `$20.00`; green BetterHelp `Feb 14` `$100.00`; Perplexity with **red "Cancels Feb 17"** status `$100.00`; Lovable (gradient tile) `Mar 3` `$25.00`; Midjourney (sail tile) `Mar 8` `$12.00`.
- Section "Inactive": Monarch Money `Canceled` (grey) `$32.00`; MasterClass `Canceled` `$20.00`.
- Status semantics: date = next renewal (grey); cancellation warning = destructive red; canceled = grey italic-feel.

### 4 — Activity · "See your spending in one place" (white bg)

- Title "Activity" + **search icon** (magnifier, top-right before avatar).
- Section "Today": Airbnb ($87.00, Feb 7), Crumbl pink tile ($34.00), Anthropologie yellow "A" tile ($22.00).
- Section "This week": Article Feb 5 $119.00; Cursor Feb 3 $23.00; Notion Feb 3 $33.00; ElevenLabs Feb 1 $65.00. ("January" section cut off at frame bottom.)
- Row anatomy: 48px merchant tile · merchant name + date · amount right-aligned tabular.

### 5 — Agent approval · "Power your AI agents" (bg `#011E0F`, white headline)

- **iOS push banner overlays the phone top:** `#00D66F` tile with black chevron, bold "Approve spend request", sub "Triplo · $450.00", trailing grey "now". Translucent dark banner material (iOS notification vibrancy).
- Behind it, the approval screen: `</>` glyph tile; centred **"openclaw-jane wants to spend $450.00"**; pill outline `Expires in 10 min`; card: pink Triplo tile, "Triplo / triplo.com", `Inspect` pill button; line item with bag icon "Buying 1× Round-trip SFO–LAX"; funding row: Chase tile "Chase Checking ···· 6789" + chevron ›.
- Note the amount/timer tension with docs (10 min here vs 30 min in `docs.link.com`) — see §06.7.

## App icon (512px, `assets/appstore/app-icon-512.png`)

Bright green squircle (`#02D670` sampled ≈ brand200 family) with a large **black chevron-arrow ">"** — a thick curved ribbon arrow pointing right, with a subtle top-left bevel highlight (glossy edge light). The glyph is the brand mark everywhere: green disc + black arrow = Link; dark-green tile + green arrow = favicon/logo-tile contexts.

## Description (verbatim structure)

Subsections: _Check out faster_ · _Manage your payment methods_ · _View your subscriptions_ · _Pay with an AI agent_ ("approve or deny … with a single tap" — biometrics required per support, §06) · _Track your spending_ ("Connect your accounts… whether you paid using Link or not. One app, all your purchases, no digging around.") · _Protect your purchases_ ("Get **90 days** of protection on eligible purchases, including price-drop protection, damage coverage, and no-fee returns") · _Shop with confidence_ ("payment details are encrypted to meet the highest security standards").

## Privacy labels (developer-declared)

Data Linked to You, 8 types (Purchases, Financial Info, Contact Info, User Content, Search History, Identifiers, Usage Data, Diagnostics) across Analytics / Product Personalization / App Functionality. **No "Data Used to Track You", no "Data Not Linked to You"** sections. Accessibility: _"The developer has not yet indicated which accessibility features this app supports."_ "Supports: Wallet" = Apple's boilerplate for Wallet capability — not to be confused with Link's own wallet.

## Review themes (22 written reviews, 2026-04→12)

Positive: subscription discovery + easy cancel (featured review), "all my transactions in one place", upcoming-charge visibility. Negative (12× 1★): funds held/refunds refused, verification loops denied, accidental enrolment ("registered my card without asking"), crashes when linking banks, "clean onboarding but virtually no real immediate functionality" (sole 3★). Product lesson: the recurring/activity visibility is the praised core; enrolment consent + verification dead-ends are the friction. (Relevant to ClearCompare AGENTS.md: "Contact is opt-in and unchecked by default" — Link's seller-side checkbox defaults the other way in merchant checkout, §06.2.)
