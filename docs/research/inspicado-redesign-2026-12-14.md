# Inspicado as reference goto: redesign investigation

Researched 2026-12-14. Question: redesign QuoteDesk using
https://inspicado.com/ content as the goto reference, exhaustively, assuming
every claim is false, without bias from the results, and reach independent
conclusions.

Rule for this research (same as `onboarding-redesign-2026-12-13.md`): every
received claim was treated as false until a primary source or this codebase
proved it. Vendor statistics that could not be traced were marked unverified
and not used as design reasons.

## Evidence classes

| Class      | Meaning                                                              | Trust                                        |
| ---------- | -------------------------------------------------------------------- | -------------------------------------------- |
| OBSERVED   | Present in scraped page text/HTML or in this repo, dated 2026-12-14  | High for existence, not for truth of figures |
| PRIMARY    | Regulator/admin data, shipped CSS/code, peer-reviewed experiment     | High                                         |
| SECONDARY  | Industry survey, analyst, vendor self-report                         | Moderate/weak, caveated                      |
| UNVERIFIED | Claimed anywhere, not independently checkable from retrieved sources | Do not build on it                           |

Method limits: Inspicado typography/CSS was not extractable from SSR HTML
(no inlined `font-family`, external CSS not in SSR) — typography is
UNVERIFIED. FAQ answers are collapsed accordions and were not retrieved.
Firecrawl markdown repeats “Loading Apps…” placeholders on several pages;
treated as scraper artifact, not user-visible duplication.

---

## 1. What Inspicado actually is (OBSERVED)

A design-reference library for builders, not a finance product and not a UI
to copy into a money app.

IA (200 URLs mapped): `/` · `/apps` · `/screens` · `/flows` +
`/flows/onboarding` · `/elements` · `/ugc` · `/sites` · `/explore` ·
`/pricing` · `/mcp` · `/jobs` · `/sponsor` · `/blog` · `/public-works`
(About) · `/terms` `/privacy` `/support`.

Homepage sequence:

1. Rotating-word H1 (“Good design starts with real apps / great screens /
   smart flows / creator ads”), sub “Explore real screens, flows, and ads”,
   CTAs “Search `⌘K`”, “Browse apps”.
2. “Explore the library — **465K screens · 118K flows · 24K creator ads**”,
   tabs Apps/Screens/Flows/UGC ads/Sites, then revenue-ranked app cards:
   ChatGPT $235M ▲ 15M downloads · YouTube $182M · TikTok $143M ·
   Instagram $92M (asterisk and ▲ unexplained on the card).
3. “Follow the whole journey… Every step, in order. Compare onboarding
   flows” — Goodnotes sampled as Step 1 / 6 / 10 / 15 of 15, with
   “Est. monthly revenue $9M/mo · Monthly downloads 860K · Appfigures
   estimates · Oct 2026”.
4. “The ads behind the apps” — Deepstash UGC card, quoted hook, views,
   “See the breakdown”.
5. “A few things to know” FAQ headings only (answers collapsed).

Section/app-detail patterns (OBSERVED):

- `/apps`: “1289 Apps”, filters Rows/Grid/Top Revenue/iOS/Android,
  `⌘K` search everywhere.
- `/flows`: “117,625 Flows”, “Onboarding 1,632 apps”, “Replay flow” cards.
  ChatGPT onboarding appears twice (14 and 16 screens — editions counted
  separately).
- `/elements`: “67 Elements”, e.g. “Card 10K screens · 1,710 apps”.
- `/ugc`: video-format taxonomy with counts; per-app “playbook” medians
  (0.0s until product appears, 6 cuts/video, 161 wpm, 29% captions) from a
  “saved snapshot” of 21 videos for Goodnotes, plus a cost model
  (“$2 per 1K views”, “14× cheaper than Meta ads”).
- App detail: breadcrumb → Save → “Intelligence summary” (downloads,
  revenue, **revenue-per-download to the cent**: Goodnotes $10.47,
  ChatGPT $15.67, TikTok $28.60) → “92% positive sentiment **Based on 0 new
  ratings**” → screen/flow counts → “Similar apps” ranked by $ →
  UGC brand analysis. Internal inconsistency OBSERVED on Goodnotes:
  “Videos a month 0 since 2023-01” beside a 21-video playbook.
- `/pricing`: no tiers in scrape (880 chars), prose-only: “the public
  library is free… there’s always another subscription”. Then “Complete
  the security check” (mechanism UNVERIFIED). Monetisation visible at
  `/sponsor`: “Three spots. Your bid decides.” — paid sidebar/discovery
  placements, bid-ranked.
- `/mcp`: “Give your agent better references… Free with an Inspicado
  account. No API key needed.” Library exposed to Claude/ChatGPT/Codex/
  Cursor.
- Legal: Terms — browse without account; “inclusion does not imply
  partnership/endorsement”. About — “not affiliated… references, labels,
  and estimates can be incomplete.” No named person/company found.

Density (SSR HTML counts, OBSERVED): `/flows/onboarding` = 262KB HTML,
353 `<img>`, 686 `.webp` refs, 333 lazy, **0 srcset**. Homepage carries
scroll-linked animated-logo CSS variables. Typography UNVERIFIED (above).

### Independent evidence about Inspicado's claims

- Maker identity: UNVERIFIED. No founder/company/Product Hunt/Trustpilot
  record surfaced; Mobbin's own alternatives page lists Refero/PageFlows
  and does not mention Inspicado. https://mobbin.com/compare/best-mobbin-alternatives
- Size/pricing conflict: dezi.gallery (14 Jun 2026) listed “80,000+
  screens from 500+ apps”, tagged **[Paid]**, vs current claims
  465K screens / 1,289 apps / free. Growth, edition-recounting, or
  inflation: UNVERIFIED. Counting method is nowhere defined.
- Appfigures (the cited source) states PRIMARY: MAPE error “5% (best
  case) and 25% (worst case)”, and “estimates don't cover all countries…
  can't provide an accurate estimate… in a specific country”.
  https://help.appfigures.com/en/article/how-to-compare-your-downloads-and-revenue-with-estimates-in-competitor-intelligence-ey4pid/
  Consequence: every revenue card carries up to ~±25% source error before
  Inspicado rounds it and divides it to the cent.
- Competitor pricing (their own pages, OBSERVED): Mobbin Pro $10/mo yearly;
  Refero $10/mo, free tier “~3% of the full collection”; PageFlows
  $8.25/mo yearly. Inspicado's free-library claim is therefore the
  outlier and should be treated as current-but-unproven, not as a model.

## 2. SA + generative-UI evidence (condensed; full citations in thread)

Strength: Strong = primary regulator/admin or peer-reviewed; Moderate =
primary industry survey/small study; Weak = vendor/secondary/transfer.

| Claim                                                                                                                                              | Source                                   | Strength                     | Caveat                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| ~9.04m medical beneficiaries (2024), ~16% of population; 70 schemes (was 131 in 2005)                                                              | CMS Industry Report 2024 via Moonstone   | Strong                       | Medical comparison addresses a minority subset, not “SA” generally                                                                             |
| DHMS 33.1% open-market share; GEMS (restricted, govt employees) + DHMS >half of principal members                                                  | CMS-derived                              | Strong                       | Restricted schemes are not open choices — a universal panel would be factually wrong                                                           |
| Open enrolment, community rating, PMBs; but 1,124 PMB complaints 2014–18, education/definitions needed                                             | SAMJ/CMS study; HSF Reg 8 brief          | Strong                       | “PMB” entitlement ≠ experienced “no catch”; DSP/non-DSP is a real catch mechanism                                                              |
| Members perceive good knowledge; satisfaction with contributions 25%, PMB package 46%, DSP accessibility 9% (n=336)                                | PMC9454120                               | Moderate-low                 | Perceived ≠ tested knowledge; no tested-comprehension measure found                                                                            |
| No representative broker-vs-direct-vs-employer channel share for new medical sales                                                                 | —                                        | Unsupported                  | “Brokers dominate” is currently unquantified folklore                                                                                          |
| ~65–70% of vehicles uninsured                                                                                                                      | AA/SAIA estimates                        | Moderate                     | Denominator unclear; not a registry census                                                                                                     |
| Life: ~43.8m in-force policies 2023; death-claim payout 94.1% in 2025 (life 96.0%, funeral 93.2%, credit-life 93.1%), conditional on terms/honesty | ASISA 2025 release                       | Strong (self-reported admin) | Conditional rate ≠ probability any applicant is paid; funeral ≠ life ≠ credit-life                                                             |
| Credit Q4 2024: 18.53m applications, **65.30% rejection**; affordability assessment legally required; price caps move with repo                    | NCR CCMR Q4 2024; NCA regs               | Strong                       | Applications ≠ applicants; comparison ≠ eligibility; never quote a timeless cap %                                                              |
| Hippo: free to consumer, charges brands, **ranked by price**, **does not have all big brands**; avg saving R1,208pm is self-reported/selected      | Hippo own blog                           | Strong for model             | Own admission falsifies “whole of market / cheapest overall” framing                                                                           |
| Advertising must be factual/balanced/not misleading; FSCA fined African Bank R700k (May 2025) for implying credit is an “investment”               | FSCA via Masthead                        | Strong example               | Parallel FAIS s14 duty transfers; bank standard ≠ insurance standard verbatim                                                                  |
| No AI-specific advice law; POPIA + FAIS govern automated advice; POPIA s71 safeguards for decisions with legal/significant effect                  | FSCA/PA study via Moonstone; SARB PA PDF | Strong (regulator study)     | Open load-bearing unknown: whether card ranking = “advice”/automated decision in a given journey is unsettled                                  |
| POPIA s69: unsolicited electronic marketing generally needs consent                                                                                | Act/regulator guidance                   | Strong                       | Opt-in-unchecked is stricter than the full legal picture in existing-customer cases                                                            |
| Internet 74.7% penetration; household access 78.6% any-means (2023), fixed home access highly unequal by province                                  | DataReportal 2024; Stats SA GHS 2024     | Strong/moderate              | Connections ≠ people; mobile-only access dominates — fixed-broadband framing misdescribes SA                                                   |
| Effective prepaid data ~R16.55/GB (2023/24 estimate)                                                                                               | MyBroadband calc; CompCom DSMI           | Moderate                     | No SA dose-response KB→abandonment found                                                                                                       |
| WhatsApp most-used social network                                                                                                                  | Statista topic                           | Weak-moderate                | No evidence SA consumers prefer _figure comparison_ inside chat, or consent to follow-up marketing. Prevalence → preference is a folklore leap |

Generative UI / onboarding / mobile:

- LLMs fail confidently and rarely signal uncertainty (NN/g 2025;
  CJR: 76% of 200 quotes falsely attributed, 7/153 errors signalled).
  Typed engines remove arithmetic hallucination; the evidenced failure
  mode transfers to selection, labelling, dates, ranking and panel
  completeness. https://www.nngroup.com/articles/ai-hallucinations/
- Personable chatbots raise trust _even in false claims_; verification
  tools help but <half of users verified when offered (Penn State/JCMC).
  Implication: friendlier ≠ safer; verification must be legible, not assumed.
- Blank-slate capability uncertainty is real (NN/g); suggested prompts
  helping _correct_ completion is unquantified in retrieved sources.
- “Cards/charts in chat improve decisions”: **Unsupported** — no retrieved
  RCT vs table/form for financial choice quality.
- One-question-at-a-time reducing drop-off: **Unsupported as a universal
  law.** Baymard: per-step task/fields matter more than step count;
  GOV.UK one-thing-per-page is practice guidance for unfamiliar journeys;
  CXL: removing 3 fields once _dropped_ conversion 14%; questionnaire
  experiments: slow early progress harms completion. No progress-bar
  folklore (“+10–15%”) survives.
- Progressive disclosure helps only if frequent needs stay upfront and
  progression is obvious (NN/g). Burying a frequent, decision-changing
  catch contradicts the very model cited for disclosure.
- Disclosures must be prominent/proximate/unavoidable (FTC guidance;
  SA analogue = FAIS s14 + FSCA enforcement).
- 44px/16px are standards/guidance floors (WCAG 2.2 AA target 24px, AAA
  44px; Apple 44pt/Material 48dp; critical-print-size science is about
  visual angle, not a universal 16px RCT threshold). Treat as obligations,
  not proven SA completion levers. Median mobile page is 2.6MB (HTTP
  Archive 2025); no evidence-based KB budget was retrieved; JS
  parse/execution on low-end devices may dominate image weight (inference).

Evidence gaps (no retrieved SA-specific quantitative evidence): channel
shares by line; tested benefit comprehension; card-in-chat vs form choice
quality; low-end-device performance budgets; trust by channel.

## 3. Current QuoteDesk (from code audit, 2026-12-14)

- **Modal-first entry.** `src/app/page.tsx:409-415` opens onboarding before
  the hero is read; `OnboardingFlow.tsx:971-995` is a fixed blurred Dialog.
  Medical aid is preselected (`src/lib/onboarding.ts:127-140`), so Continue
  is live immediately. “Skip to free-text prompt” is always visible.
- **Hero underneath is prompt-first:** “A smarter way to compare.” →
  composer “What are you comparing?” (`IntentBar.tsx:491-497`, placeholder
  “e.g. medical aid for a family of four”, 16px) → example comparisons that
  **fill but never send** (“Tap one and it fills the box above. Nothing
  sends until you do”, `EmptyState.tsx:107-138`).
- **Send-semantics inconsistency:** onboarding completion _dispatches_
  immediately (`page.tsx:459-471`); examples only fill. Same-looking entry
  actions do different things.
- **Catch-first is mechanically fenced:** `finePrintCatch` is a required
  `z.string()` on every priced card (`scripts/agent-text-check.mjs:271-290`);
  `OfferCardShell.tsx:332` renders the catch before the figure at every
  width. Order: provider → catch → figure → verdict → widgets → charges →
  (phone: cover/provenance/highlight behind detail sheet, catch prose
  clamped with in-place expansion, `globals.css:951-982`) → one action.
- **Turn anatomy:** status/assumptions → audit feed → prose/inline result →
  deck (in-flow, `AssistantReply.tsx:213-341`) → verification pill
  (“Matched N figures · M sources”, or “Unmatched · do not shortlist”) →
  caveats → live what-if. Failed/streaming turns block locking.
- **Three overlapping calibration surfaces:** onboarding prompt generation
  (`onboarding.ts:346-399`), intake card (15 fields, one-per-step + decline,
  `intake.ts:387-669`), live panels (8 lazy panels, session drafts).
- **Tokens:** Tailwind 4 CSS-first, electric blue `#0000ee` (9.40:1 on
  white), AAA fence 7:1/4.5:1/3:1 (`contrast-check.mjs`), Geist Sans+Mono
  self-hosted, 16px body floor / 14px caption floor, 20px card radius,
  no resting shadows. A parallel token layer also ships via `app-kit.css`.
- **Freeze/launch gate (binding):** tools/components frozen in
  `docs/PRODUCT_GOAL.md`; changes need a decision-log entry + freeze-check
  update; unproven bets ship only behind `NEXT_PUBLIC_BET_*` flags
  (plan 037). Prior redesigns already absorbed Squint (plans 016/017),
  Origin catch-first (`design/card-component-spec.md`) and Link patterns.
  Your taste packs (`PJT-B9Z4`, `BDF-D4N8`) read Bold/high-contrast/
  near-monochrome — preference hints only, never overriding trust rules.

## 4. Pattern verdicts: Inspicado → QuoteDesk

Verdict key: REJECT = violates trust rules or unsupported; TRANSFORM =
principle survives only inverted/constrained; INTERNAL = tooling only.

| Inspicado pattern                                                    | Verdict                              | Reason                                                                                                                                                                                            |
| -------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Revenue-first cards ($235M huge, ▲, unexplained *)                   | REJECT                               | Flattering number before caveat; ±25% source error invisible. Exact inverse of catch-first ordering                                                                                               |
| Derived-to-the-cent figures; 92% sentiment “based on 0 ratings”      | REJECT                               | False precision from rounded estimates; zero-sample figure presented straight. Would breach never-invent                                                                                          |
| Flow preview sampling Steps 1·6·10·15 (hides the middle)             | TRANSFORM                            | Whole-journey-in-order transfers; sampling-out disclosures does not. Show the catch step _in sequence_                                                                                            |
| “Compare onboarding flows” across 1,632 apps                         | TRANSFORM                            | Same-journey cross-provider comparison transfers only on typed, dated data — with panel completeness and restricted-scheme exclusion stated                                                       |
| Taxonomy + counts + `⌘K`                                             | TRANSFORM (taxonomy) / REJECT (`⌘K`) | Defined counts teach vocabulary; undefined counts violate trust. Keyboard-first chrome excludes your mobile audience                                                                              |
| UGC playbook (product at 0.0s, cuts, $2/1K, “14× cheaper”)           | REJECT, except captions-%            | Hook-first optimisation is the opposite ordering. Accessibility-coverage as a metric is the one transferable idea (→ provenance coverage)                                                         |
| Free library, browse without account                                 | TRANSFORM                            | Aligns with contact-never-gates; any security-check/save gate before comparison would violate it. Sustainability model unproven — do not copy the economics                                       |
| Sponsorship auction in discovery chrome                              | REJECT                               | Paid placement adjacent to comparison is a trust red line. Separable jobs board ≠ sponsored results                                                                                               |
| MCP “give your agent references”                                     | INTERNAL                             | Useful as a designer/agent reference goto. Risk: estimates/labels propagate into generated output stripped of caveats — provenance must travel with any borrowed pattern; never import a _figure_ |
| Dense image grids (353 imgs/page, 0 srcset), detached library chrome | REJECT                               | Bandwidth + detached-chrome violations for SA mobile; cards must stay inside the turn                                                                                                             |
| Rotating hero, animated logo collage, homepage video                 | REJECT                               | Decoration before substance; motion/bandwidth cost; no retrieved evidence it improves money decisions                                                                                             |
| Provenance behind FAQ accordion / on About page                      | INVERT                               | Source+date+uncertainty belongs _on the card, adjacent to the figure_, never behind a tap the user must discover                                                                                  |
| “Similar apps” ranked by revenue; Save                               | REJECT ranking / TRANSFORM save      | Rank by total cost including the catch, never popularity. Save-with-account is fine only while comparing stays account-free                                                                       |

## 5. Own conclusions (not Inspicado's)

1. **Category error to avoid:** Inspicado is a desktop-first reference
   library for designers. Copying its homepage into a SA money-comparison
   chat would import desktop chrome, estimate-first ranking, sponsorship
   and image-grid weight into the one surface where trust rules forbid all
   four. Its value to QuoteDesk is as an _internal reference goto_
   (what `/mcp` itself sells), not as a visual template.
2. **The library's numbers are a warning, not a benchmark.** When your own
   cited source admits 5–25% error, deriving $10.47/download and 92%
   sentiment from zero ratings is the exact anti-pattern QuoteDesk exists
   to refuse. The transferable lesson is negative: precision displayed is
   not precision possessed. Every QuoteDesk figure already re-derives from
   a dated rate table — keep the display exactly as precise as the source,
   and put panel/date/indicative-label adjacent to the figure.
3. **Hippo is the cautionary comparator, not Inspicado.** Evidenced:
   price-ranked, admittedly incomplete panel, brand-paid. QuoteDesk's
   defensible difference is total-cost-including-catch ranking with
   stated panel completeness (including: restricted schemes excluded,
   medical panel is the open schemes in dated tables, credit ≠ eligibility).
   That is a copy/ordering change, not a new component.
4. **Entry friction is modal-first calibration, with inconsistent send
   semantics.** Evidence does not support tours, progress bars, or
   one-question-at-a-time as laws; it supports relevance, low comprehension
   load, obvious progression, and error recovery. The cheapest evidenced
   fix is sequencing: hero/composer/examples first (all fill-only), intake
   only when an engine needs a priced field, live tuning only after
   verification. Onboarding becomes optional prefill, clearly labelled —
   and the medical preselection (a false default choice) goes.
5. **Personable chat is a trust cost, verification is under-used.**
   Do not warm the tone to compensate for dense figures. Make the existing
   verification pill more legible in plain words (“Checked against
   3 rate tables · 12 Jan 2026 · figures matched”) rather than more
   friendly. Test comprehension, don't assume verification clicks.
6. **Phone density currently trades provenance/catch against space.**
   Moving provenance and clamping catch prose on phones conflicts with
   prominent/proximate disclosure evidence. Preference (to be tested, not
   asserted): one-line provenance adjacent to the figure, catch unclamped,
   cover-share/highlight staying in the detail sheet. This is a bet under
   plan 037 measurement, not a proven win.
7. **No rebrand is justified by this research.** Inspicado's bold
   high-contrast library coincidentally matches your shipped blue/
   monochrome AAA system and both taste packs. Rotating heroes, logo
   collages, video and image grids are rejected on bandwidth/motion/trust
   grounds regardless of fashion. Merging the duplicate `app-kit.css`
   token layer is housekeeping, not redesign.
8. **WhatsApp-first comparison is folklore on retrieved evidence.**
   Prevalence (weak-moderate) + support-led retailer use + POPIA s69 are
   three different facts. Share/export of a verified quote (existing
   PDF/share-text surfaces) is evidenced-adjacent; in-chat comparison
   inside WhatsApp is not. Keep it a flagged bet, consent-first.
9. **Legal classification is the load-bearing unknown.** Whether ranking +
   catch-surfacing is FAIS “advice”/automated decision needs sign-off
   before ranking/provenance copy changes ship publicly. FSCA's African
   Bank penalty shows balanced/factual presentation is enforced, not aspirational.

## 6. Proposed redesign (phased, freeze-safe first)

No new tool/component and no new dependency in Phases 0–2. Anything beyond
that follows plan 037: decision-log entry + freeze-check update, flagged
cohort first.

**Phase 0 — reference workflow (internal, no user UI).**
Adopt Inspicado via its MCP/links as the design-reference goto, recorded
in `design/` alongside the Squint packs, with evidence-class tags as in
this doc. House rule: borrow _patterns_ only, never figures; every borrowed
pattern passes the §4 verdict table and the AGENTS.md judgment rules before
use. Prefer finance-app flows/elements there; treat all counts/revenue as
UNVERIFIED.

**Phase 1 — entry sequencing (copy/IA only, freeze-safe).**

- First visit: hero → composer → examples, no modal overlay. Onboarding
  becomes an optional “Set defaults first” path from the hero; skipping/
  declining remains one tap and is the default path.
- Unify send semantics: examples, onboarding completion and last-comparison
  all **fill** the composer; only Send dispatches. Remove medical preselection.
- Label the three calibration surfaces by job and timing: onboarding =
  “optional defaults”, intake = “needed to price this”, live panel =
  “adjust after matching”. Keep intake's decline path.
- Examples state panel/date in their labels (e.g. “Medical aid · family of
  four · Gauteng — fills the box, nothing sends”), reinforcing editable-
  example-not-quote.

**Phase 2 — card proximity (existing components, flagged bet).**

- One-line provenance adjacent to the hero figure on every width:
  provider scheme/plan, rate-table date, panel size, “open/restricted” and
  indicative label where applicable. Detail stays in the sheet.
- Phone: unclamp the catch (keep structured charges always visible);
  keep cover shares/highlight in the sheet. Ship behind a bet flag and
  measure (below) — do not assert the win in advance.
- Verification pill copy: plain checked-against wording with date and
  table count; failure state unchanged (“do not shortlist”).
- Ranking copy states the basis everywhere a sorted deck appears:
  “Ranked by total monthly cost including excess/fees in dated tables —
  panel of N, not the whole market.”

**Phase 3 — only if Phase 2 measures well.**
Token-layer consolidation (`app-kit.css` merge), saved-comparison
legibility, and any new card vocabulary — each as its own plan-037 bet
with kill criteria, freeze decision-log entry, and legal sign-off on
advice classification.

### How we will know (from `docs/PRODUCT_GOAL.md`, unchanged)

- Comprehension: user can state the catch and true/annual cost back.
- Task success on a real mobile/low-bandwidth session (correct shortlist).
- Refusal correctness; panel-completeness comprehension.
- Grounding revert rate / time-to-decision as engineering signals.
  Kill: a Phase 2 variant that worsens comprehension or task success reverts,
  however it looks. Screenshots are not evidence of comprehension.

## 7. Unresolved

Inspicado maker/counting method/monetisation beyond sponsorship; FAQ
answers; typography. SA: channel shares, tested comprehension, card-vs-form
choice quality, low-end performance budgets. Legal: advice/automated-
decision classification. None of these block Phase 0–1; Phase 2+ copy
needs the legal read.

Key sources: inspicado.com (+/apps /flows /elements /ugc /pricing /mcp
/sponsor /terms /public-works) · appfigures.com help (error rates) ·
dezi.gallery/inspicado · mobbin.com/refero.design/pageflows.com pricing ·
CMS Industry Report 2024 · ASISA 2025 claims release · NCR CCMR Q4 2024 ·
FSCA/PA AI study (via Moonstone) · hippo.co.za “who owns Hippo” · NN/g
hallucinations / progressive disclosure · Baymard one-page research ·
GOV.UK form structure · FTC .com disclosures · W3C WCAG 2.2 target size ·
HTTP Archive Web Almanac 2025 · Stats SA GHS 2024 · DataReportal 2024.

## Addendum: implemented 2026-12-14 (operator directed template upgrade)

Templates used, transformed per §4 (patterns only, no figures/images copied):

- **Flows / onboarding journey** (`/flows/onboarding`, “follow the whole
  journey in order”, replayable) → entry is hero-first: the auto-open
  first-visit dialog is gone (`src/app/page.tsx`); the journey is one text
  line under the hero (“1 Describe it · 2 See the catch first · 3 Check
  every figure”, `EmptyState.tsx`), and the 3-step setup opens only from
  the explicit “Set defaults first” pill or Settings replay. Fresh opens
  no longer preselect medical aid (`OnboardingFlow.tsx`): Continue gates
  on a tapped tile; stored/link calibrations still pre-fill.
- **Apps cards + Elements Card / Stacked List** (`/apps`, `/elements`) →
  example comparisons are self-contained cards (icon tile, label, detail,
  arrow), stacked on phones, two-up ≥560px, still fill-only and never
  auto-sent (`EmptyState.tsx`).
- **Card meta row, provenance inverted** (against Inspicado's buried
  asterisk/FAQ) → provenance is its own named part (`data-card-provenance`)
  outside the phone-hidden `[data-card-more]` group, so source/date stays
  on phone cards next to the figure (`OfferCardShell.tsx`, `CardExtras.tsx`,
  `globals.css` featured record rows updated).

Rejected from the templates, as in §4: revenue-first ranking, derived-to-
the-cent figures, sampled flow previews, sponsorship, image grids,
rotating hero/video, `⌘K` desktop chrome.

Verification: `pnpm check` green (8 fences, 648 unit tests);
Playwright `desk.spec.ts` entry tests green in all engines (opt-in tap
retries past the WebKit pre-hydration swallow); `e2e` runner tests for the
same paths run against the reused dev server. Comprehension/task-success
measurement per §6 remains the open product test — this upgrade is
sequencing/proximity, not a proven comprehension win.

Second pass (same day, operator directed full visual redesign): the token
system itself changed — electric blue `#0000EE` on near-white replaced by
signal violet `#3E21C6` on warm paper `#F7F4EE` (dark: warm black
`#131110`, violet text lifted to `#BCA9FF`), sand wells, warm ink, a soft
warm `shadow-rest`, violet primary pills with lift, rank-1 card violet
wash/border, strengthened catch band. All 102 contrast pairs still clear
AAA in both themes (`pnpm check:contrast`); frozen catalog and allowlist
unchanged. Palette precomputed pair-by-pair before editing; screenshots
(entry/onboarding/turn, phone + desktop) verified the result live.
