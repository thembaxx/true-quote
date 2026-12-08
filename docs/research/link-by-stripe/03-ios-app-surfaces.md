# 03 — The Link app: surface anatomy (VIEWED screenshots + app CSS)

Evidence: the 5 store screenshots (§02, `assets/appstore-hires/`), the live web app login (`assets/browser/app-link-login.png`), the agents-page approval sequence (`assets/browser/agents-*.png`), and the production app stylesheet `link-statics-srv/assets/App-*.css` (1.09 MB, the `linkUi` token layer, §04.3/§05). The native iOS shell mirrors the web app's screens; support docs name the routes: `/wallet`, `/shipping_addresses`, `/settings`, `/recurring`, `/purchases`+`/activity`, `/login`.

## 1. The list-row atom (every screen)

Home/Wallet/Recurring/Activity all reuse one row grammar:

- **48px merchant/brand tile**, radius ~12 (`--linkUi-iconBorderRadiusSquared:16px` token; renders ~12). Real brand marks inside (Visa blue, MC circles, Chase octagon) or vendor glyphs (OpenAI knot, Perplexity asterisk, Cursor cube) on black/colored fields.
- **Two-line text block:** primary line ink, 17–20px; secondary line (date / last-4 / status) grey, ~14px. Last-4 rendered `···· 9876` (mid-dot bullets).
- **Trailing value:** amount right-aligned, tabular figures, ink; or date. Warning state (canceling subscription) swaps the secondary/date text to destructive red `#E61947`-family — never the whole row.
- **Hairline list separators:** inset shadow technique `--linkUi-listItemBoxShadow: 0 -1px 0 0 divider inset` — separators run edge-to-edge under rows (iOS grouped-list style), sections separated by 28px heading + spacing, no card boxes around rows on Wallet/Recurring/Activity (flat list on white). Home groups rows **inside white cards with radius ~20** — the exception, used for the at-a-glance summary.
- **Section headers:** ~20px/600 ink (`--linkUi-fontSizeHeadingMd 20/28`), 16px below the screen title block.

## 2. Screen titles & header system

- Big title top-left under status bar: Home uses a **two-tone greeting** ("Hey, Jane" ink / "Here's the latest" grey — same block, second line de-emphasised). Other screens: single word 28px/600 ("Wallet", "Recurring", "Activity").
- **Trailing header cluster:** circular action button (white fill, soft shadow, 40px) — `+` on Wallet, magnifier on Activity — then the **avatar**: circular user/fox image. In the app CSS the avatar **shrinks on scroll** (`--avatarDisplaySize:120px → --avatarDisplaySizeScrolling:80px`, emoji avatar 64→40px font) — a collapsing profile header.
- No tab bar visible in captures (frames crop at phone mid-height); navigation per support docs: Wallet / Recurring / Activity / Settings (+ shipping addresses, passkeys, connected apps).

## 3. Home (feed)

Greeting → "Recent" card (last 3 purchases with amounts) → "Upcoming" card (next 3 renewals with dates, cancellation flagged). This is the app's thesis in one screen: _what you spent + what's about to renew_, no charts, no totals hero. (§02.1)

## 4. Wallet

Cards / Banks / Financial accounts sections. `+` = add payment method (top-right circle). Tap a method → edit; "Set as Default" lives on the method detail; bank removal = select → Remove. Backup-payment eligibility is a per-card/global setting (§06.5). (§02.2)

## 5. Recurring (subscriptions)

Active/Inactive sections; each row = merchant + next date (or "Cancels Feb 17" in red) + amount. Tap → detail (payment history, business contact, charged method, status Trial/Active/Cancelled, renewal date) — ordinary subs cancel via **Contact Business**; "Sold through Link" subs are fully manageable in-app (§06.6). (§02.3)

## 6. Activity (spending hub)

Chronological Today / This week / month sections, search icon in header. Tap a purchase → detail (`Contact Business` for non-Link purchases; claim filing for protected ones, §06.7); Link-card transactions also surface on the Wallet card's History. (§02.4)

## 7. Agent spend approval (the signature screen)

From screenshot 5 + the agents-page animation (§01.3):

- Entry: iOS push banner (translucent, brand tile, "Approve spend request / Merchant · $amount / now") deep-links into the app.
- Body: agent glyph tile (`</>` rounded square, light grey) → centred headline **"<agent> wants to spend $<amount>"** (20–24px/600, centred) → expiry pill `Expires in 10 min` (hairline outline, small text) → merchant card (tile, name, mono URL, `Inspect` pill) → itemised lines (icon tile + label + mono amount) → funding row (brand tile, "Visa Credit ···· 1234" / "Chase Checking ···· 6789", chevron) → pinned bottom pair: **Decline** (white/outline) + **Approve** (ink). On the marketing render the sheet is white radius ~28; mono (`MatterMono`) is used for URL + amounts in this agent context.
- Commit: tapping Approve triggers the **biometric sheet** — marketing render shows a dark-green rounded square with glowing green person-in-circle glyph scaling over the dimmed sheet (Face ID/passkey; password not accepted). Then the record screen: merchant, timestamp, amount, `Status: Approved`, payment method, agent name.
- Denied/expired states exist in the API lifecycle (`created → pending_approval → approved/denied/expired/canceled`, §06.8).

## 8. Web login (`app.link.com/login` — the real auth surface, VIEWED)

Near-black full-bleed `#171717`; small Link logo top-left (green arrow disc + white "link"). Centred column (~400px):

- H1 "Welcome to Link" white ~24px/700-feel; sub "Log in or sign up to get started." grey.
- **Email field:** dark fill `#262626`-family, radius ~12, placeholder "Email" grey; height ≈ 55px (`--fieldHeight`).
- **Continue:** full-width **white pill** (radius 999px), grey text while disabled (email empty/invalid), ink text when enabled — enablement is the state change, no loading on this step.
- Footer centred: dark pill `Help`, below tiny grey links `Terms · Privacy · Cookies`.
- Next steps per support (not entered — would require credentials): OTP code entry (the **CodePuncher**: 6 boxes × 48px, §05.2), passkey option under Settings (`Log in using passkey`, device PIN or Face/Touch ID, cross-device QR fallback).

## 9. Checkout surfaces (merchant-side — see §06 for flows)

- **Payment Element prompt** inside the card form ("save info" enrolment), **Express Checkout** button `Pay with Link` (44px default height, 40–55px range, full width, single theme readable on light/dark), **Mobile PaymentSheet** prompt, hosted **Stripe Checkout** inclusion. One-time passcode: 6-digit, sandbox `000000`. Amounts in these flows use the app's animated-amount component (§05.2) in the web app.
