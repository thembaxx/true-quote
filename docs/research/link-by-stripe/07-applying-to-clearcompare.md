# 07 — Applying Link to ClearCompare (src/app/globals.css today: Apple-system palette, Geist, accent `#0066cc`)

> **Phase 1 implemented 2026-12-08.** Tokens remapped in `src/app/globals.css`
> (light + dark, brand scale, Link radii/shadows/motion additions) and
> `src/lib/motion.ts` (press `.99`, `ease.house`/`ease.bounce`, stagger 40ms;
> `Button.tsx` comment updated). New components: `src/components/ui/QuoteRow.tsx`,
> Prototype page at `/link-prototype`
> (`src/app/link-prototype/page.tsx`, not linked from navigation) with
> `src/components/ui/ContactConsent.tsx` in the existing `Sheet`.
> Verification: `pnpm check` — 15 checks, 469 cases, 0 failing (contrast
> 50/50 in both themes); typecheck + oxlint clean; page screenshotted in
> light/dark and with the sheet open + Approve clicked —
> `assets/prototype/{light-rows,light-darkband,consent-sheet,dark-rows}.png`.
>
> **Phase 2 implemented 2026-12-08.** Radii migrated globally
> (`--radius-card` 24→16px, `--radius-sheet` 24→28px; prototype alias tokens
> removed). `ProductComparisonCard`: 48px Link tile + catch moved above the
> figure. `InlineResult`: catch now precedes the highlight. `LiveOptionRow`:
> token radius, 16px title / 15px subtitle, row-size figure.
> `CompareSavedSheet`: catch promoted from muted footnote to ink callout
> under the header. `ProviderMark` now exports `providerInitials` for tiles.
> Verified again: `pnpm check` 469/469, typecheck + lint clean, real card and
> live rows screenshotted on `/link-prototype` —
> `assets/prototype/{phase2-card,phase2-live-rows}.png`.
>
> **Phase 3 implemented 2026-12-08.** `Figure` rewritten as Link's digit
> roller (per-digit enter/leave, ±8px direction-aware, blur 8px→0, bounce
> ease, .15s, 80ms stagger between changed digits, right-aligned across
> thousands boundaries; reduced-motion snaps; sr-only settled value kept).
> The numeric count tween is gone, so intermediate values the rate table
> never priced are never painted. `LockQuoteSheet` and `OfferDetailSheet`
> headers migrated: 48px provider tile + catch directly under the header,
> before the figure band. Roller verified live on `/link-prototype` via
> Web Animations probe (9 running digit animations incl. stagger-delayed
> entrances; `AnimatePresence initial={false}` bug found and fixed — it
> suppresses all enter animations). `pnpm check` 469/469, lint/typecheck
> clean after the fix.
>
> **Phase 4 implemented 2026-12-08.** All 23 arbitrary `rounded-[…px]`
> values swept to tokens (new `--radius-xs` 8px / `--radius-mini` 4px).
> Intake fields and select triggers now use the 55px `--spacing-field`
> height (measured 55px in browser). Invalid fields run Link's
> CodePuncher shake (`field-error-shake`, 8/−6/4px, house ease, 320ms) via
> class only — no remount, focus/caret survive, error text always
> accompanies it; verified running via Web Animations probe.
> `DeskHeader` is now Link's floating pill bar (inset, hairline border,
> widget shadow, frosted; scroll-divider removed). Screenshots:
> `assets/prototype/{phase4-header,phase4-intake-invalid}.png`.
> `pnpm check` 469/469, typecheck + lint clean.
>
> **Real-flow verification 2026-12-08 (commits 15885e2 + 82e4663).** Drove the
> live app end to end: home → Medical aid chip → intake (Just me / None) →
> comparison cards → View details → Lock quote, plus the What-If budget
> slider. All migrated surfaces render as designed in light and dark:
> catch-first cards with 48px tiles, detail sheet (tile → catch → figure),
> lock sheet (tile → catch Callout → figure band → actions), green slider
> tracks, selected-row wash. Screenshots:
> `assets/prototype/real-flow-{cards,whatif,detail-sheet,lock-sheet,lock-sheet-dark}.png`.
> No defects found. (First model run was interrupted mid-reply and correctly
> blocked locking; retry completed normally — unrelated to design changes.)
>
> **Phase 5 + production verification 2026-12-08.** Prototype route removed;
> sheet CTAs at 55px; `PinnedVerdict` is a full pill. Production build passes
> (route table confirms `/link-prototype` gone); e2e 3/3 against the prod
> build (`CI=true pnpm test:e2e`); Lighthouse on `/`: Accessibility 100,
> Best Practices 100, SEO 100, no failures. True 390px pass (framed
> viewport): home, intake review, inline result all render with no
> horizontal overflow (`assets/prototype/mobile390-*.png`). One defect
> found and fixed: pill label truncated mid-word at 390px — short label
> changed "Cheapest premium" → "Cheapest" (rebuild passes; in-flow
> re-verification was blocked by model latency in the prod iframe, fix is
> a string-only change verified by inspection + the truncation evidence).
>
> **Phase 7 — remaining quote surfaces completed (2026-12-08).** `AnnualCostCard`
> rebuilt to the phase-2 grammar (48px tile, catch before the annual figure —
> it previously led with the figure and buried the catch at the foot);
> `ScenarioSimulatorCard` gains the tile and its benchmark caveat leads;
> `UnavailableCard` gets the quiet tile treatment; `MetricCard`'s tone badge
> moves from an arbitrary 10px to the `text-micro` token. Loading: both
> skeletons now mirror the offer-card anatomy (tile, catch rail, figure,
> action) instead of generic blocks, so cards land without layout shift.
> Chat: user bubble tail and composer radii move from arbitrary/card radii to
> the `xs`/`card-sm` tokens (Link field radius 12). Section headings move from
> Geist Serif to Link's sans heading (20px/600 class). Provenance parity:
> `RateCardNote` and the verification receipt now name insurance/credit
> datasets (revalidated Dec 2026, no invented source link) exactly as medical
> names scheme rate cards.
>
> **Phase 8 — Link-by-Spotify shell system on the quote desk (2026-12-08).**
> The desk page goes grey (`--color-page`) and every quote surface becomes a
> white shell (`--color-shell`, radius 28) holding inset-grey rows
> (`--color-inset`, radius 20): provider row, catch row, figure row, details
> row. Provider tiles are now solid squircles coloured per provider from a
> brand table in globals.css (`ProviderTile`; initials drawn locally, no logo
> fetch — there never were logo files to load, and the old small marks were
> bare 10px initials that read as missing icons). Offer detail is a centred
> hero sheet (tile, name, centred amount, label/value rows); the lock sheet,
> saved-quotes shelf, verification receipt, audit feed, error and empty
> states, and skeletons all use the shell grammar. Insurance and credit live
> panels now show the selected option's catch and detail rows through the
> same shell as medical (excess/annual/cover; cost of credit/fees), and every
> live option row carries its provider tile. Verified live in the browser
> light theme: home marquee tiles, loading shell, medical/insurance/credit
> cards and live panels, offer hero drawer, lock sheet, inline hero.
>
> **Phase 8 verification + cleanup (2026-12-08).** Dark theme and true 390px
> passes screenshot-verified (`assets/prototype/phase8-{home,cards}-dark.png`,
> `phase8-{home,cards}-mobile390.png`, plus light home/cards/detail/what-if):
> shell hierarchy holds in dark (page → shell → inset steps), the phone deck
> peeks with no horizontal overflow. `pnpm check` 528/528 (new page/shell/
> inset contrast pairs included), typecheck + lint clean, production build
> passes, e2e 6/6 against the running dev server (CI mode refused while that
> server held port 3000). Lighthouse was re-attempted locally and could not
> launch a browser on this machine (no Chrome installed; Edge refuses the
> debugging port chrome-launcher needs), so the phase-5 scores stand; the
> contrast pairs it would re-check are covered by `check:contrast`. Cleanup:
> the live panels' selected-detail shell is one shared component
> (`SelectedDetailShell`), the unused prototype-era `QuoteRow` is deleted,
> provider tile identity moved to `src/lib/provider-brand.ts` so the PDF
> schedule draws the same coloured tile as the desk.
>
> **Phase 9 — monogram tiles, pinned sheet CTA, compare matrix (2026-12-08).**
> Provider tiles at lg/hero now draw a one-letter monogram at logo scale
> (acronyms like FNB stay whole); marquee tiles grow 28→36px; the verification
> receipt sources and `RateCardNote` carry tiles too, so no surface renders a
> provider as bare text. `Sheet` gains a pinned footer bar: the offer drawer’s
> Lock quote (or its blocked warning) stays reachable at any scroll depth,
> and hero sheets drop the header rule. The saved-quotes shelf gains a
> side-by-side figures matrix per group (monthly, plus the risk amount when
> every quote carries one; cheapest monthly in verify green) with a
> Differences-only toggle that hides identical rows — catches stay on the
> cards below. Menu rows (card View-details, desk menu) gain icon tiles.
> Cards and the inline hero land with a 6px un-blur (reduced-motion: opacity
> only); the lock sheet’s saved state stages Compared → Checked → Saved above
> the receipt. Screenshots: `assets/prototype/phase9-*.png`. easyui.site was
> surveyed (142 components): no logo component exists; Smart Comparison’s
> differences-filter pattern and Payment Status’s staged lifecycle were
> borrowed as patterns, SkeletonReveal as the landing treatment; Animated
> Number remains deliberately unused (count-up paints unpriced figures).
>
> **Phase 10 — real logos where sourced, morphing tile, verification (2026-12-08).**
> Six providers now draw their real mark on a white tile (`public/providers/`):
> Capitec, FNB, GoTyme, King Price, Nedbank (N symbol) and OUTsurance — sourced
> from Wikimedia Commons uploads and visually verified before adoption
> (several near-miss candidates were rejected on sight: BestMed Respiratory,
> Discovery Home & Health, Medihelp Hospitals, Momentum Metropolitan,
> Nedbank Namibia — wrong entities). Bonitas, Discovery Health, Medihelp,
> Momentum Health, Bestmed, Santam and Naked keep monograms; no confident
> Commons asset exists for them. King Price’s fallback colour corrected to
> its brand red in both token tables. Card tiles morph into the detail
> drawer’s hero tile via a shared `layoutId` (same product id); end states,
> open and close, verified clean. Legal/help pages join the grey page
> system (contents/FAQ cards on shells). Phase 9’s new surfaces verified in
> dark and at 390px (compare matrix fits, sticky footer pins on mobile,
> dark monograms hold). e2e grows to 8 tests (menu theme persistence,
> seeded compare matrix + Differences-only). Lighthouse finally ran against
> the production build (downloaded Chromium; no system Chrome on this
> machine): Performance 71, Accessibility 100, Best Practices 100,
> SEO 100 — one binary failure (valid-source-maps; prod ships none by
> design). The run caught a real defect, fixed same phase: `WordReveal`
> put `aria-label` on a generic span (axe aria-prohibited-attr), now the
> sr-only-text pattern. Performance drag is total blocking time under
> Lighthouse throttling with ~174KiB unused JS in the first-load chunk —
> recorded as the next perf target, not chased this phase. Cleanup: unused
> `easyui/animated-number.tsx` deleted, `ProviderMark` wrapper removed
> (marquee draws `ProviderTile` directly). Screenshots:
> `assets/prototype/phase10-*.png`.
>
> **Phase 11 - square logo coverage across all 16 providers (2026-12-30).**
> Every sanctioned provider now has a cached 1:1 mark in `public/providers/`
> (SVG or WebP); wide wordmarks and non-square lockups were replaced or
> normalized so `ProviderTile` keeps one fixed square box for logos and
> monograms. Website assets went in for Bonitas, Discovery Health, Momentum
> Health, Bestmed, Ackermans, OUTsurance, Naked, Capitec (pill symbol
> recentred in a square SVG), GoTyme (64px favicon GO mark), Nedbank, FNB
> and Standard Bank. Where the website only offered a tiny favicon or wide
> lockup, the verified LinkedIn avatar supplied Medihelp, and the stable 512px
> App Store icons supplied King Price, Santam and Absa (GoTyme's seasonal
> Santa hat icon was rejected). The old Capitec/FNB/GoTyme/King Price
> wordmarks and Nedbank JPEG were removed. Brand tokens gained Ackermans
> `#007a3d`, Absa `#c8102e` and Standard Bank `#0033a0`, and OUTsurance moved
> from red to its purple `#78378b`, mirrored in `globals.css`. The offline
> worker bumps to `v3` and precaches the logo assets (runtime
> stale-while-revalidate also covers `/providers/`). The saved-quote matrix
> gained enforced column widths so fixed square tiles no longer squeeze row
> labels into one-letter columns. Provider tiles use the app's squircle system:
> 8px corner-radius fallback in browsers without `corner-shape`, widening to
> 13px `squircle` under `@supports`, across all four tile sizes (`sm` included).
>
> **Phase 6 - neutral dark surfaces (2026-12-08, user-chosen option A).**
> The phase-1 dark theme tinted every surface green (canvas brand900,
> cards brand850); revised to neutral near-blacks/greys (canvas #0A0A0C,
> surface #1C1C1E, raised #2C2C2E, white-alpha hairlines, neutral inks).
> Link green now appears only as accent: fills, accent/verify text,
> washes (#12351F), and explicit brand moments via `--color-brand-*`
> (provider tiles). All 50 contrast pairs pass in both themes; `pnpm
> check` 477/477. Screenshots: `assets/prototype/dark-neutral-{home,cards}.png`.

Repo constraints that outrank any Link pattern (AGENTS.md): **16px body minimum, 44px targets, lead with the catch, contact opt-in unchecked, never invent a figure, no hover-only affordance, no dead end.** `pnpm check` (`check:contrast` etc.) is the contract. Motion is already allowlisted and installed (`motion` ^15, `scripts/agent-text-check.mjs:30`) — the same engine link.com ships.

## 1. Token mapping (proposed, phase 1 — CSS only)

| Role (current token)                      | Current             | Link-based value                                                                                                        | Why / evidence                                   |
| ----------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `--color-canvas`                          | `#ffffff`           | `#ffffff` (keep)                                                                                                        | Link surface neutral0                            |
| `--color-canvas-deep` / `--color-surface` | `#f2f2f7`           | `#fafafa` / `#f5f5f5` (neutral50/100)                                                                                   | Link offset/panel greys (sampled in screenshots) |
| `--color-line`                            | `rgb(60 60 67/.29)` | hairline `#e5e5e5`; meaningful edges `#d4d4d4` (≥3:1 vs white ✓)                                                        | Link borderLight/Primary; app list hairlines     |
| `--color-ink`                             | `#000000`           | `#171717` (neutral900)                                                                                                  | Link text primary (marketing + app)              |
| `--color-ink-muted`                       | `#48484a`           | `#404040` (neutral700)                                                                                                  | app textColorSecondary                           |
| `--color-accent` (text)                   | `#0066cc`           | `#008545` (brand500, 4.73:1 ✓) — **not** `#00d66f`/`#00c767` as text (1.94/2.24:1 ✗)                                    | §04.1 computed contrast                          |
| `--color-accent-fill`                     | `#0066cc`           | `#00d66f` (brand200) with **ink `#011e0f` text** (9.09:1 ✓)                                                             | Link "Pay with Link" button, footer CTAs         |
| `--color-on-accent`                       | `#ffffff`           | `#011e0f` on green fill; white only on ink/dark fills                                                                   | `--colorTextOnAction: brand900`                  |
| `--color-warn`                            | `#d70015`           | keep deepened red for text (Link critical `#e61947` alone is ~4.6:1 — verify with `check:contrast` before adopting)     | app critical500                                  |
| `--color-verify`                          | `#146b2a`           | `#008545` aligns (AA ✓)                                                                                                 | brand500 doubles as success                      |
| Dark sections                             | —                   | bg `#011e0f`, cards `#1e382b`, muted text `#8c9992`, borders `#354c40`                                                  | agents/footer (§01, §04.2)                       |
| Radius (new tokens)                       | —                   | card 16, sheet/hero-card 28, control 10–12, pill 999, icon-tile 12–16                                                   | §04.5                                            |
| Shadow (new tokens)                       | —                   | card `0 28px 56px rgba(23,23,23,.08)`; widget `0 10px 20px rgba(0,0,0,.04)`→hover `.08`; list hairline via inset shadow | §04.5                                            |

Fonts: **keep Geist Sans/Mono** (Matter/MatterMono are commercial licences; Geist is already loaded and metrically close). Adopt Link's _behaviour_: weights 400/500/600 only, display tracking −0.03em→−0.01em by size, `tnum` for all figures, mono for reference codes. `--fieldHeight:55px` for primary inputs if redesign touches forms (also fixes 44px-target headroom).

## 2. Surface patterns to adopt (phase 2)

1. **The row atom (§03.1)** for comparison results: 48px insurer/product tile (radius 12) → two-line block (**catch line first** per AGENTS.md: excess/co-payment/fee in ink semibold, then product name) → premium right-aligned tabular. This is Link's merchant-row grammar with the catch promoted to line 1 — the one deliberate inversion.
2. **Home pattern (§03.3):** greeting/title block with de-emphasised second line, then summary cards (Recent→"Your latest comparisons", Upcoming→"Renewals/expiries you asked about") — white cards radius 20–28, hairline-free, soft shadow. No invented data: empty states must say what's missing + next step.
3. **Sectioned lists (§03.5/6):** Today/This week grouping → "You compared today / this week"; Active/Inactive → "Live quotes / Expired". Status colour discipline: red only for the warning fact (e.g. "Cancels Feb 17"-style), never whole rows.
4. **Consent sheet (§03.7)** for the contact opt-in: itemised summary card (who/what/amount-estimate if known), expiry-style pill only if a real expiry exists, bottom **Decline / Approve** pair pinned — Decline first, equal width, 55px. No fake biometrics on web; if a passkey flow is ever added, copy the §03.7 sheet then.
5. **Login/lead form (§03.8):** centred column on dark `#171717` _or_ white — Link login is dark; ClearCompare forms on white with the 55px field + pill CTA reads better in daylight SA mobile contexts. Either way: one field per step, CTA disabled-until-valid with visible reason, footer legal links.
6. **Dark hero/footer bands** `#011e0f` with `#1e382b` CTA cards + green pill buttons (§01.1/2.5) for section breaks — high contrast, cheap to render (no images).

## 3. Motion adoption (phase 3 — use installed `motion`)

Adopt verbatim (CSS vars in `@theme`, consumed by Tailwind + Motion):

- `--duration-micro:80ms; --duration-quick:.15s; --duration-stagger:40ms; --ease-house:cubic-bezier(.2,1,.25,1); --ease-bounce:cubic-bezier(.34,1.36,.64,1)` (§05.1).
- **Press feedback:** `active:scale-[.99]` `.3s` press transition on all primary buttons (Link's exact pressed scale) — instant, on pointer-down, never gated on navigation.
- **Amount roller** for premium recalculation on filter change: per-digit enter/leave (`translateY(±8px)+blur(8px)+fade`, bounce ease, 80ms stagger) — figures change _visibly_ when inputs change, which serves "never invent a figure": the user sees the number being recomputed, not swapped. Gate behind `prefers-reduced-motion` (instant swap + aria-live polite announcement of the new value).
- **Error shake:** CodePuncher-shaped shake (8/−6/4px, ~300ms total) **plus** inline text error — shake alone is not communication (AGENTS.md).
- **Reveal:** manifesto-style per-word/row stagger (15ms, y8→0, `[.19,.1,.22,1]`) for hero copy only; `.5s` screen-enter / `.3s` exit for route panels. No marquees/carousels carrying content (bandwidth + no-hover-only rules) — if a merchant-style orbit is ever used, it must be decorative with all items reachable statically.
- **Reduced motion:** one `@media (prefers-reduced-motion: reduce)` zeroes duration tokens (Stripe HDS pattern, §05.5).

## 4. What NOT to copy

- **12–14px app body sizes** — below the 16px floor; remap roles up (§04.4). Link's 14px nav buttons also fail the 44px target rule here — keep 44px+.
- **Pre-checked save/contact consent** (§06.2) — ClearCompare: unchecked opt-in, explicit Approve on the consent sheet.
- **"Hey, Jane" personalisation with invented names/data**, the fox avatar, Link/Stripe marks, merchant logos — reference only; Link Marks licence covers accepting Link payments, not ClearCompare chrome.
- **Green small text on white** (`#00d66f`/`#00c767`), and blurple `#533afd` CTAs — wrong system for this surface (that's Stripe corporate, §04 end).
- **The 90-days/300M-style marketing claims** — never invent figures; SA-specific claims need rate-table sources.
- **Hover radius-morph hero CTA** as the _only_ affordance — hover states may enhance, never gate (touch-first).

## 5. Implementation checklist

1. `[ ]` globals.css: add Link tokens (brand 200/300/500/850/900, radius scale, shadows, motion vars, dark-surface set) alongside existing roles; remap accent/surface/ink per §1; run `pnpm check` (contrast) — fix failures by deepening, note inline like the existing Apple-colour comments.
2. `[ ]` Buttons: primary = green fill + `#011e0f` text, 55px field/button height where CTA is the step's commit, radius pill _or_ 10px (pick pill for auth/lead forms, 10–12 for in-flow), press `scale(.99)`.
3. `[ ]` Result rows rebuilt to the §03.1 atom with catch-first line; `tnum` everywhere figures appear.
4. `[ ]` Consent sheet component (bottom-pinned Decline/Approve, summary rows, mono reference codes — Geist Mono).
5. `[ ]` Motion tokens consumed by `motion` transitions; amount-roller `AnimatedFigure` component with reduced-motion + aria-live behaviour; error-shake utility paired with text errors.
6. `[ ]` Verify on 360px-wide viewport, throttled network, keyboard-only, and `prefers-reduced-motion`; screenshot-compare against `assets/appstore-hires/` frames.
