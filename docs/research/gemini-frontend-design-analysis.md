# Gemini Frontend Design skill: fit for True Quote

Source: https://github.com/google-gemini/demolab/tree/main/skills/gemini-frontend-design
(single file, `SKILL.md`, Apache-2.0, author Google Gemini, version 1.0.0,
fetched 2026-12-09 from raw.githubusercontent.com). Method: read the skill in
full, then checked every rule against this codebase (grep evidence cited).
Verdicts: **Adopt** (concrete upgrade), **Aligned** (already embodied),
**Adapt** (partial, with a True Quote specific twist), **Reject** (conflicts
with product rules in `AGENTS.md` or `docs/PRODUCT_GOAL.md`).

## What the skill actually says

Five sections: (1) commit to a tailored visual direction derived from the
subject, define tokens, typography discipline (at most 2 families, no mono
for prices, at most 3 body sizes, sentence case, no text under 13px above
the fold, display tracking -0.02em to -0.05em); (2) match the opening screen
to the format, utility tools open straight into live content, hero-led pages
go monumental full-width with at most 25 words of support copy and one
action; (3) art-directed imagery (generated images where a tool exists,
bespoke SVG/CSS otherwise) and calibrated motion (140-240ms interactions,
ease-out, transform/opacity/clip-path only, no idle loops, reduced motion);
(4) avoid eyebrow kickers, decorative chips and badges, nested card cages,
button walls, decorative numbering, fake telemetry, and em-dashes in copy;
(5) a pre-delivery checklist plus a full-page visual critique at desktop and
390x844 mobile before finishing.

## Rule by rule verdict

### Visual direction and colour: Aligned, one Adopt

The skill's core demand, derive palette and rhythm from the subject's real
materials instead of category reflexes, is already our documented method:
the Link-derived token system (`docs/research/link-by-stripe/`), contrast
checked pairs, one accent (green fill reserved for commit actions), status
colours only for semantic state (catch wear, verify green). The receipt,
dotted leaders, grain and halftone work is exactly "subject's real materials"
(paper ledger) rather than a template skin.

One real gap: **nav brand presence**. The skill wants the wordmark noticeably
stronger than menu links. Ours is `font-medium` at body size
(`src/components/brand.tsx:28`, used at `src/components/DeskHeader.tsx:66`)
against footnote-medium buttons beside it. **Adopt:** wordmark to semibold
callout in the header. Cheap, and the header is the first identity surface.

Verdict on palette exploration ("beyond beige"): **Reject as a change
driver.** Our palette is a researched trust palette with WCAG pairs enforced
by `check:contrast`, not a beige reflex. Novelty colour would be churn.

### Typography: mixed, three concrete Adopts

- Families: **Aligned.** Geist Sans globally, Geist Mono scoped to the
  receipt only (`src/app/layout.tsx:5`). That is the skill's 2-family cap,
  with mono reserved for a genuine code surface (reference codes).
- Mono for prices and counts: **Adapt, partly revert.** 017 item 5 put the
  system mono stack on prose (empty-state dataset lines) and counts
  (collapsed audit pill, `src/components/UnderwritingAuditFeed.tsx:63`).
  The skill says tabular numerals on the sans instead. Our figures already
  use tabular sans (`Figure`, `.figure`). Recommendation: revert mono on
  prose sentences and counts, keep it only for reference codes and true
  ledger labels. This reverses part of 017 deliberately; identity gain was
  small, readability and rule compliance gain is real.
- At most 3 body sizes: **Reject as stated, documented exception.** Our
  ramp is role based (body 17, callout 16, footnote 15, caption 13, micro 12) and mechanically enforced by `check:type`. The skill itself allows a
  4th step for dense data products; a comparison desk with financial tables
  is that case. Collapsing 17/16/15 would be churn with no visible gain.
  Display tracking (-0.035em) and 65ch prose caps already comply.
- Sentence case labels: **Adopt.** Exactly two uppercase spots exist:
  `src/components/CompareSavedSheet.tsx:282` and
  `src/components/LegalPage.tsx:55`, both `uppercase tracking-[0.08em]`.
  Drop the uppercase, keep size and tracking.
- No text under 13px above the fold: **Adopt.** The micro token (12px)
  appears above the fold in the header saved-count badge
  (`src/components/DeskHeader.tsx:88`), the shared `Pill`
  (`src/components/ui/Pill.tsx:27`) and the `MetricCard` delta pill
  (`src/components/cards/MetricCard.tsx:72`). Bump those three to caption
  (13px). The audit row mono micro (`AuditStepRow.tsx:75`) sits in expanded
  detail below the fold; bump it too for consistency, it costs nothing.

### Opening screen: Aligned, one Adopt

True Quote is a utility workspace and opens straight into it (question plus
composer, no marketing hero), which is the skill's prescribed format. The
hero-led patterns (monumental type, full-bleed stages) are **Reject** for
this product: no hero banner may push the composer down, and no imagery may
carry a figure claim (`docs/PRODUCT_GOAL.md` non-goals).

One Adopt inside that constraint: the empty-state headline stops at
title-1 (32-52px). The skill's display freedom above the fold, which does
not count against body discipline, supports going larger on desktop only:
`text-title-1 sm:text-large-title` on the "What are we comparing?" headline,
mobile unchanged so the composer stays above the fold. Verify no overflow
at 390px and no push-down at desktop.

### Imagery: Aligned on SVG/CSS, Reject generation

Skill: skip decorative photos in dense workspaces; where imagery earns its
place, generate one unique visual per item, or craft bespoke SVG/CSS.
True Quote already works the second way (collage tiles, grain, halftone,
provider marks drawn not fetched). **Reject `generate_image`** for product
surfaces: generated or decorative imagery carrying any implication about a
provider or a figure violates the product non-goals, and provider identity
must stay sourced tiles beside real names.

### Motion: Aligned, two hygiene Adopts

Compliant already: no `transition: all` anywhere (grep zero), no ease-in
entrances, transform/opacity/clip-path only in our own code, reduced motion
globally handled, native scrolling (the skill prescribes exactly that for
utility tools). Our house ease `.2,1,.25,1` is the same family as the
skill's suggested `cubic-bezier(0.22,1,0.36,1)`. The 140-240ms guidance
covers interactive transitions; our 620ms deals and 900ms unblur from 016
are entrances, not interaction feedback, and plan 015 already budgets them.

Adopts, both in the adapted easyui code:

1. Hardcoded durations and string easings in `src/components/easyui/ai-response.tsx`
   (0.28s block entrance at line 638, `"easeInOut"` loops at 415/510/582)
   should move onto the motion tokens, the same consolidation plan 008 did
   for app code.
2. Idle loops audit: the infinite loops that remain are state-bound
   (streaming caret, skeleton shimmer, audit dots) and defensible. The
   rotating `Orb` (line 494) and pulsing header dot (line 545) belong to
   `AIResponseHeader`, which our `AssistantReply` never renders. Prune or
   leave; if left, note them as library surface, not product motion.

### Clutter rules: Aligned, with named exceptions

- Eyebrows: none above headings. The "The catch" caption inside cards is a
  semantic label attached to its content, not a kicker over a heading.
- Decorative chips: our pills are semantic (cheapest here, within budget,
  matched) or interactive (collapsed audit pill is a button). Compliant in
  spirit.
- Decorative numbering: card rank numerals (`01`, `01 / 04`) are genuine
  sequence data (rank order), which the skill explicitly allows.
- Button walls: lock sheet has three secondary actions plus one primary,
  genuinely distinct workflow steps. Cards have exactly one action. Compliant.
- Nested cards: the shell and inset grammar from the Link research is one
  deliberate level (shell card, inset rows), documented in
  `src/components/ui/Card.tsx`. Not the cage pattern the skill targets.
- Fake telemetry: our dots and "Comparing live" status reflect real tool
  calls in flight. Genuine, not synthetic.

### Copy: one Adopt with real scope

The skill bans em-dashes in generated copy. Most of our 92 em-dash matches
are code comments. The user-facing subset is concrete and worth sweeping:
the indicative disclaimer (`src/components/cards/CardExtras.tsx:30`,
`src/components/RateCardNote.tsx:102`), the lock sheet footer
(`LockQuoteSheet.tsx:617`), the default caveat in
`src/lib/deterministic-spec.ts:454`, error and legal prose
(`src/app/error.tsx:40`, `src/app/help/page.tsx`, `src/app/privacy/page.tsx`,
`src/app/data-usage/page.tsx`), catch strings in `src/lib/data/`, PDF
headings in `src/lib/quote-pdf.ts:353`, and metadata titles
(`src/app/layout.tsx:15`, `src/app/manifest.ts:9`).

**Adopt:** sweep user-facing strings to periods or colons, case by case
(never a blind replace inside data sentences). Optional mechanical gate: a
small script in the check suite that flags the em-dash character on
non-comment lines of component and page files. Comments and the intake
parser regex at `src/lib/intake.ts:839` (which matches user text containing
dashes) stay exempt by construction.

### Section 5, visual critique: Adopt as process, the biggest net gain

We already verify live in a browser per plan (016, 017), but ad hoc. The
skill's checklist is stricter and automatable:

1. Desktop (opening viewport and below-the-fold at true height) plus
   390x844 mobile screenshots, inspected directly, every finish.
2. Assertions worth scripting: no horizontal overflow at either width,
   every headline settles at opacity 1 (the skill's "never stuck at
   opacity 0" failure mode), no computed font size under 13px on
   above-the-fold text, single-line header, no text collisions.

**Adopt:** a `scripts/visual-audit.mjs` using the existing Playwright
dev dependency, run manually or pre-release (`pnpm visual:audit`), not
inside `pnpm check` (the check suite is deliberately browser-free per
`scripts/check-all.mjs`). Routes: `/`, `/help`, `/privacy`. Screenshots to
a scratch folder, assertions printed. This converts section 5 from advice
into a repeatable gate, the same way `check:contrast` converted tokens.

## Recommended plan 018 scope (if adopted)

P0, cosmetic and copy only, no surface change:

1. Sentence-case the two uppercase headings.
2. Bump above-fold micro text (header badge, Pill, MetricCard pill, audit
   row label) to caption.
3. Wordmark presence in the header (semibold callout).
4. Empty-state headline `sm:text-large-title`.
5. Revert mono on prose and counts to sans (keep receipt codes), per the
   typography verdict above.
6. User-facing em-dash sweep in the files listed, plus the optional gate.

P1: 7. `scripts/visual-audit.mjs` per section 5, wired as `pnpm visual:audit`. 8. easyui duration/easing token pass (ai-response entrances and loops).

Explicitly out: palette changes, hero patterns, generated imagery, ramp
collapse, scroll animations, and anything touching figures or ranking.

## Bottom line

Roughly 70 percent of this skill is already embodied in True Quote through
the Link research archive and plans 016 and 017: token discipline with
contrast checks, tabular figures, one accent, reduced motion, direct copy,
workspace-first opening, bespoke SVG surfaces. The net new value is small
but real: sentence case and 13px floor cleanup, a user-facing em-dash sweep
with an optional mechanical gate, wordmark presence, one mono correction,
and turning the visual critique into a script. None of it requires new
dependencies, new components, or any change to figures, ranking or the
frozen surface.
