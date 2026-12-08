# 06 — User flows: checkout, wallet, protections, agents (DOCS + VIEWED)

## 1. Timeline (VERIFIED)

2014 "Remember Me" one-click in Stripe Checkout (card + phone + SMS code) → 2021 relaunch as **Link** → 2022 Elements/Xpress → 2026-04 consumer wallet relaunch (native iOS/Android, subscriptions, activity hub, protections, agent wallet). User counts in copy are dated marketing figures (200M Apr 2026 → 300M+ current link.com).

## 2. Merchant checkout — the autofill flow (VERIFIED, `docs.stripe.com/payments/link`)

1. Link detects enrolment by **email, phone, or browser cookie**.
2. New site/device → **one-time passcode** (SMS; sandbox `000000`, 6-digit). "You'll always get a chance to review your order before clicking to confirm."
3. **Autofill** of card/bank + billing + shipping. New-customer enrolment: opt-in copy **"Save my info for 1-click checkout with Link"** (merchant-configurable default — reviewers complain it's pre-checked; ClearCompare's rule is the opposite, §07). Link prefill-scans the merchant page for email/phone/name (session memory only until consent).
   Surfaces: Stripe Checkout (auto-included) · Payment Element (prompt in card form) · Express Checkout (`Pay with Link` button, 44px default, alongside Apple/Google Pay) · Mobile PaymentSheet · Contact Details Element (single email field does collection+auth) · Payment Links/Invoicing.
   **GAP:** no source describes sheet presentation/timing/haptics for the merchant-side picker; docs say only "prompt in the card form". Do not invent a bottom-sheet spec.

## 3. Payment-method switchers inside Link (VERIFIED)

Groups auto-enabled, filtered per session: Cards · Stablecoins · Pix/UPI · Instant Bank Payments · Klarna.

- **Instant Bank:** Payment details → Bank → pick bank (search) → agreement "Agree and continue" → email + "Continue with Link" → bank OAuth/hosted login → consent → success. Returning: Welcome Back → OTP → saved account → "Connect account".
- **Klarna:** "Pay later" → "Continue to payment plans" → identity confirm → plan select → review → Pay (returning: pre-filled → Pay).
- **Crypto:** three distinct flows — pay _with_ stablecoin (wallet sign + confirm popups), buy crypto _with_ Link (email + **biometric/PIN**), Pix QR (scan in banking app). Link homepage demo rows: Personal card 4242 · Bank account 4565 · Klarna BNPL · Ship to Jane Diaz, 28 Liberty St.

## 4. Authentication map (VERIFIED — the honest version)

| Gate                                                                                                                                                                                            | Mechanism                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Standard card/bank checkout                                                                                                                                                                     | Email detection → **SMS OTP** → autofill                                                              |
| Web/app login                                                                                                                                                                                   | OTP **or passkey** (Settings → Passkeys → Add; device PIN or Face/Touch ID; cross-device QR fallback) |
| Buy crypto                                                                                                                                                                                      | Email + **biometric or PIN**                                                                          |
| **Agent spend approval**                                                                                                                                                                        | **Biometric required** (passkey/Face ID) — password expressly not accepted                            |
| Identity verification                                                                                                                                                                           | Email link → name/address/SSN → passport/driver's licence, face-to-ID match                           |
| Negative finding: **Face ID does not gate ordinary merchant checkout** — only passkey login, crypto, and agent approval. Marketing "one tap" ≠ one tap: approval tap → biometric sheet (§03.7). |

## 5. Wallet management (VERIFIED, support.link.com)

Login → Wallet → **+ top-right** adds a method; tap to edit; `Set as Default` on detail. Shipping under Settings → Shipping Addresses. **Backup payment method** (enabled by default for multi-card): declined recurring charge auto-retries another saved card + email notice every time; global toggle in Settings → Backup Payment Methods, or per-card "Not eligible for backup". Bank removal: Wallet → account → Remove (subs may persist merchant-side).

## 6. Subscriptions (VERIFIED, two regimes)

Ordinary Link subs: **Recurring → tap → history/contact/method/status/renewal**; cancel = **Contact Business** (no in-app cancel). "Sold through Link" (statement `link.com*[Business]`, merchant-of-record): fully manageable in-app (change options/method/cancel); claim via the `@link.com` receipt inbox if bought elsewhere. App Store reviewer claims in-app bulk cancel — reconciliation: sold-through/connected subs (§02). Homepage demo detail: MasterClass $120.00/year, Renews Nov 16, Payment: Capital One Venture X.

## 7. Protections & claims (VERIFIED)

Coverage (US, via XCover/Cover Genius, free, no deductible): damage/loss/theft **$500** · price protection **$500** · no-fee returns **$250** · refund guarantee (agent/Muse purchases) **$1,000**. App Store says "90 days" — the term appears in **no** fetched support article (**GAP/discrepancy**; legal terms name AIG/CNA insurers with XCover administering). Claim flow: Activity → purchase → `File a claim` → reason → evidence (itemised receipt always; damaged → photo/video, stolen → police report, return fees → shipping receipt, lower price → screenshot, refund guarantee → refusal proof) → submit (~5 min) → status back in Activity. Repairs/replacements excluded; vehicles/consumables/tickets/gift cards excluded.

## 8. Agent wallet lifecycle (VERIFIED `docs.link.com` + support FAQ)

Connect from the agent's UI: prompt → sign in/create Link → ID + payment details → **set up passkey** → authorise (OAuth; CLI shows verification URL + phrase, client named e.g. "Claude Code on my-macbook"). Spend request states: `created → pending_approval → approved → credential issued (one-time virtual card / Shared Payment Token / Link Pay Token) → submitted/succeeded/failed`, plus `requires_action` (3DS/SSN), `denied`, `expired`, `canceled`. Approval screen copy (§03.7): agent name, merchant + URL + Inspect, itemised lines, funding last-4, expiry pill, Decline/Approve → biometric → credential to agent → record in Activity (descriptor `LINK*[MERCHANT]`). Limits (CLI context): max $500/request, $500/day, $20k/30d, 30 concurrent. Later evolution: **Link Balance** (USDC) with per-purchase skip-approval limits and embedded in-agent approval; incremental amount-raising on the same request.
**Discrepancies recorded:** approval window **30 min** (FAQ step 3, docs, CLI) vs `Expires in 10 min` (screenshot 5 + FAQ missed-notification answer) — unreconciled in sources. Disconnect path differs by article (Connected Apps → Disconnect vs Settings → Apps and agents → Revoke Access). Agent-country eligibility differs by surface (support: US/CA/MX/JP/SG by account-creation country; docs.stripe: US+CA payments, US insights).

## 9. Video evidence inventory (what exists, what doesn't)

- **App Store: no preview video** (verified §02). **link.com / agents / protections: no `<video>`/mp4/webm/Lottie at all** — every "video" is a DOM/CSS/Motion or WebGL sequence (§05), which is precisely why they're reconstructible.
- YouTube: Stripe Developers 2022 "Getting started with Link" (46m, CJ Avilla) + "How to add Link" quick-start; Jotform partner demos ("enable one-click checkout with link" toggle → publish → checkout, "under 10 seconds"); **Sessions 2026 keynote** (`watch?v=lIsHZfRl2zw`) — live demo: Codex agent buys a $2 review, phone switches to Link app, "let me approve that. Give it my thumb print" → "Autonomous payment accepted" (approval at 13:43, success 14:25).
- X launch films (2026-04-29, @stripe/@link, 0:28, ~3.4M views): content not text-described anywhere accessible — treat any description as inferred.
- Third-party screen catalogs (Nicelydone 12-screen 2023 web flow; Uiland 434 screens) predate the 2026 native app — do not merge eras.
