# QuoteDesk — iOS & iPadOS Design System

Native design specification for iOS 26 and iPadOS 26 or later, using SwiftUI. Companion to the [web design system](../design.md) for [QuoteDesk](https://true-quote-ten.vercel.app). The native screens below are proposed behaviour. Links to the repository identify the contracts they depend on.

## 1. Product principles

The first question a comparison should answer is **“What could I have to pay besides the monthly amount?”** Give the excess, co-payment, exclusion or applicable NCA fee cap the first line. Keep it visible when the price appears.

Borrow the grouped list, open space, bottom composer and inline approval pattern from the supplied Google Antigravity Mobile references. Use the QuoteDesk mark. Reserve colour for actions and status. Keep the promotional gradients and device frames outside the product.

- The model arranges a fixed vocabulary of `json-render` cards. Typed engines supply figures. A successful server `verifySpec` check means the figures match recorded evidence. It says nothing about eligibility or whether a rate is indicative.
- Keep disputed figures visible beside **Needs check** and explain what could not be verified. Never turn missing data into zero, a saving or a recommendation.
- Start without sign-up. Never request a phone number, ID number or income chip. Any contact choice starts unchecked and stays independent of comparison and decision consent.
- Preserve the selected comparison, draft, reading position and proposal expiry across changes in width. Moving a view never submits a request.

## 2. Navigation and geometry

| Task | Compact width | Regular width |
| --- | --- | --- |
| Start or return | `NavigationStack` opens on the desk. Select a row to enter its thread. | `NavigationSplitView` shows the desk or live thread on the left and the selected detail on the right. |
| Ask or refine | Anchor the composer above the keyboard and bottom safe area. Leave the last reply fully scrollable above it. | Anchor the same composer to the thread pane. Keep both panes independently scrollable. |
| Inspect | Present attribute differences, PDF, provenance and Voice settings as full-screen sheets with a labelled Close action. | Show the compare shelf, annual cost, differences, PDF or provenance in the detail pane. Collapse the sidebar for wide tables. Voice settings remains a sheet. |
| Return | Close restores focus to the originating control. | Restore the sidebar to resume the same turn. On collapse to compact width, keep the active detail open over its thread. |

Use available width, including iPad multitasking windows. With no selection, the detail pane says “Choose a comparison to see its details” and offers **New comparison**.

| Measurement | Value |
| --- | --- |
| Spacing | 4 pt base. Use 8 pt within a group, 12 pt between related rows, 16 pt between blocks, 20 or 24 pt between sections. |
| Horizontal inset | 16 pt compact, 24 pt per regular pane |
| Corners | 16 pt for quote surfaces, decision sheets and saved tiles. 12 pt for catch and source blocks. Capsule (999 pt) for filters and pills. |
| Rules | 0.5–1 pt for decorative separators |
| Interactive area | At least 44 × 44 pt for every action, including icons, pills, Lock Quote, Bind cover and voice controls |

In a thread, align the plan name, terms, figure and footer to the assistant’s text edge. Use spacing and a subtle catch fill. Avoid stacked outlines, shadows or a second horizontal inset around the whole answer.

## 3. Colour

Follow system appearance. These are the supplied reference swatches.

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `surface.canvas` | #F7F8FA | #0D0F12 | Desk and split backdrop |
| `surface.elevated` | #FFFFFF | #161920 | Quote surface, shelf and decision sheet |
| `surface.subtle` | #EEF0F4 | #1F242E | Composer, assumptions and catch |
| `border.hairline` | #E1E4EB | #2A303C | Decorative rules and pane divider |
| `text.primary` | #111318 | #F2F4F8 | Prose, names and ZAR figures |
| `text.secondary` | #5B6270 | #9AA3B2 | Secondary accents beside source details |
| `accent.primary` | #1A73E8 | #669DF6 | Send, selection and Lock Quote |
| `status.catch` | #C26A00 | #F5B041 | Excess, co-payment or vintage warning |
| `status.checking` | #1A73E8 | #669DF6 | Streaming or replaying |
| `status.verified` | #137333 | #57BB8A | Evidence matched |
| `status.blocked` | #B3261E | #F28B82 | Failed verification or expired proposal |

### Accessible text pairings

Use primary ink or these derived colours for labels and fine print. The reference light amber on the subtle fill reaches only 3.44:1. Use it for the warning symbol and the darker ink for **The catch**. Ratios below are the lowest across the three opaque surfaces, calculated from sRGB relative luminance.

| Text role | Light | Minimum | Dark | Minimum |
| --- | --- | --- | --- | --- |
| Primary | #111318 | 16.29:1 | #F2F4F8 | 14.13:1 |
| Secondary | #414959 | 7.93:1 | #B5BECD | 8.30:1 |
| Action and checking | #10448A | 8.31:1 | #92BAFF | 7.92:1 |
| Catch | #763D00 | 7.55:1 | #F5B041 | 8.27:1 |
| Verified | #095128 | 8.29:1 | #76D5A6 | 8.77:1 |
| Blocked | #872019 | 8.18:1 | #FF9C96 | 7.74:1 |

For filled actions, use the action ink as the fill and the elevated surface colour as the label. Pair each status dot with text. Use a 3:1 or stronger outline wherever a boundary conveys state. Keep decision text at 7:1 or higher, including under Increase Contrast.

## 4. Typography

Use native system styles with Dynamic Type. Apply monospaced digits to amounts and countdowns. Align amounts on the trailing edge and keep the currency symbol with its value.

| Role | Family and weight | Reference size | Use |
| --- | --- | --- | --- |
| Screen title | SF Pro Display semibold | 24 pt | Desk and category scope |
| Section label | SF Pro Text semibold | 12 pt, +0.04 em tracking | Group headings and The catch |
| ZAR headline | SF Pro Display semibold | 20 pt | Monthly amount or risk range |
| Body | SF Pro Text regular | 15/22 pt in the reference | Use **16/22 pt minimum** for QuoteDesk prose and material terms. |
| Control | SF Pro Text medium | 13 pt | Pills, assumptions and action labels |
| Provenance | SF Mono regular | 12/17 pt | Versions, dates, UUIDs and timers |

At accessibility sizes, wrap pills, stack labels over values and switch wide comparisons to one attribute at a time with every plan named. Allow IDs to wrap and be copied. Never truncate conditions. VoiceOver reads the plan, catch, assumptions, price and source in that order.

## 5. Screens and interactions

### 5.1 Quiet Desk

Place the mark and **All categories** menu at the leading edge. Offer **Medical aid**, **Car cover** and **Personal loans**. Put grouping and settings at the trailing edge. On an empty desk, ask “What would you like to compare?” above the composer. Offer a category as a starting point and skip mandatory onboarding.

Group by **Status** or **Category**. In status order, show **Pinned**, **Verified**, **Needs check** and **Locked**. Omit empty groups. Show active runs as **Checking** above completed runs. A pinned row retains its actual status and appears once. Reserve Locked for an active proposal.

Each row has a short descriptive title, category pill, dot with status text and a monthly ZAR spread when comparable verified prices exist. A single price stands alone. A saved input with no current result offers **Run again**.

After the third priced turn with the same category and pricing slots, offer **Save this check**. **Not now** snoozes that shape for 30 days. Expire saved checks on device after 90 days. Use only the applicable household shape, cover sum, loan principal and term to form the category-specific key. Derive titles from those slots. Exclude raw prompts, JSON payloads and personal identifiers. See [saved checks](../../src/lib/saved-checks.ts).

### 5.2 Thread and composer

Keep the user request compact and the reply on the thread surface. Stream from `/api/generate-ui`. On foreground restore or reload, replay an interrupted turn through `/api/generate-ui/resume` in its original position. If replay fails, keep the partial reply marked **Incomplete** and offer **Retry**. Keep locking disabled until verification succeeds.

| Reading order | Content |
| --- | --- |
| 1. Plan and catch | Put **The catch** immediately below the name. Preserve tool wording for excesses, exclusions, out-of-network co-payments and applicable fee caps. If unavailable, say which term is missing and offer **View source** when available. |
| 2. Assumptions | Show only values the engine consumed. Editing a value starts fresh pricing. |
| 3. Cost | Show the monthly premium or repayment. Use `AnnualCostCard` for an engine-supplied 12 × monthly amount, full plan year or household total. Label the period and name the baseline for every saving. Hide the annual card for unpriced or failed turns. |
| 4. Evidence | For published 2027 medical rows show effective date, `rateCardVersion` and supplied `sourceUrl`. For indicative insurance or credit rows show December 2026 vintage and the 24-month review interval when supported by the row. Never synthesize a link. |
| 5. Next action | Offer **Compare**, **View source** where available and **Lock Quote**. On drift, explain the mismatch beside the disabled lock and offer **Re-price**. |

The bookmark picker loads a kept check for review before fresh pricing. Accept English, Afrikaans and isiZulu phrasing. **Speak** starts dictation into an editable draft. Provide a visible stop control and keep typing available when microphone access is declined.

### 5.3 Compare shelf, differences and schedule

Keep the shelf on device for 30 days with a visible **Clear** action. Group by category and sort comparable monthly prices from lowest to highest. Display the engine’s monthly spread and each option’s delta from the named cheapest option. Separate incomparable terms and unverified rows from ranked results. Reopening a quote requires a fresh proposal against its original recorded evidence before binding. If evidence is unavailable, offer **Run again**.

Lead the side-by-side view with differing conditions and exclusions. Repeat the attribute name for assistive technology. Mark absent hospital network lists, waiting periods and day-to-day limits **Not sourced**. Explain that users can check these with the provider. A blank cell must never imply coverage.

Open the generated schedule in PDFKit. Preserve material terms, source row, decision ID, live inputs and risk figure. When preview fails, retain the comparison and offer **Retry preview**.

### 5.4 Decision sheet and Voice settings

Keep the catch, chosen option and current price visible above the decision controls. Explain that final terms require underwriting and credit requires an NCA affordability assessment.

1. **Lock Quote** sends `propose` to `POST /api/decision`. The server checks journaled evidence and records `lock_quote`. Only on success show the returned decision UUID and time remaining in the 10-minute window. Derive the countdown from server expiry so returning to the app never resets it to `10:00`.
2. **Bind cover** requires explicit, initially unchecked consent. Send `confirm` with the active decision ID and consent. Disable repeat submission while pending. Show the policy reference only after server confirmation of `bind_cover`. Keep any callback choice separate.
3. **Expired** disables binding, clears consent and offers **Lock again** for a new proposal. If confirmation is uncertain, show that state and check the outcome before allowing another submission.

The [decision route](../../src/app/api/decision/route.ts) accepts a quote, chat ID, optional turn ID and live inputs. Treat those as claims to check against [server evidence](../../src/lib/decisions.ts). The native flow requires a recorded match. Client figures and IDs alone cannot establish a lock.

In **Voice settings**, list installed local voices and configured cloud options only. Options may include Azure Speech, Google Gemini 3.8 Flash-Lite TTS and ElevenLabs Eleven v3. Provide speed adjustment and a fixed preview sentence, “Here are the terms to check before you choose.” Obtain explicit consent before sending any playback text, including previews. Cap cloud requests at 4,000 characters and indicate when playback is partial.

Optional voice mode reads the reply and listens for one follow-up. Stop listening and playback and clear the cloud selection on backgrounding. Returning to the thread must never reactivate the microphone.

## 6. Alerts, privacy and motion

Offer **Maybe later** when asking for notification permission. Support only these two alerts.

| Alert | When | Destination after unlock |
| --- | --- | --- |
| Proposal expiring | Before an active proposal expires. Cancel on confirmation or expiry. | Decision sheet with remaining time checked again |
| Comparison ready | An interrupted or resumed comparison finishes verification. | Completed turn with its actual verification status |

Keep amounts, household details and decision IDs out of notification text and app-switcher previews. Reveal details only after Face ID, Touch ID or passcode unlock.

Use short, non-bouncy transitions for pane changes, sheets and verification. Give immediate press feedback. Let dismissal reverse smoothly and offer a visible alternative to every gesture. With `accessibilityReduceMotion`, cross-fade in place. Announce verification and expiry once without reading every countdown tick.

### Acceptance checks

- Interrupt a stream, resume it and resize the window. Verify one reply, one draft and the original selection.
- Force a grounding failure. Confirm the disputed amount stays visible, annual savings disappear and locking is unavailable.
- Background a locked quote during voice mode. Return after expiry. Verify silent audio, cleared cloud selection and disabled binding.
- Check both appearances, Increase Contrast, the largest Dynamic Type sizes, VoiceOver order and keyboard access. Check lock-screen previews with the device locked.

`pnpm check:contrast` and `pnpm check:type` inspect the web implementation. Run `pnpm check` for repository regressions. Native rendering, accessibility and lifecycle checks require a SwiftUI build.
