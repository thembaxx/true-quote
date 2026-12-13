# Animation improvement plans

Written by `improve-animations` at commit `50a051f`. Each plan is self-contained: an executor
with no context from the audit can follow it. No source files were modified.

## Plans

| #   | Title                                                     | Severity       | Status | Depends on                                |
| --- | --------------------------------------------------------- | -------------- | ------ | ----------------------------------------- |
| 001 | Animate progress fills with transforms                    | HIGH           | DONE   | —                                         |
| 002 | Move the risk-balance bars with transforms                | HIGH           | DONE   | —                                         |
| 003 | Replace the streaming shimmer's background-position sweep | MEDIUM         | DONE   | —                                         |
| 004 | Reveal disclosures with opacity and transform, not height | MEDIUM         | DONE   | —                                         |
| 005 | Bring the empty-state card entrance back under budget     | MEDIUM         | DONE   | —                                         |
| 006 | Scope the reduced-motion override to movement             | MEDIUM         | DONE   | Verify after 001–005, 007, 009            |
| 007 | Make the intake step change interruptible                 | MEDIUM         | DONE   | —                                         |
| 008 | Replace four hardcoded motion values with tokens          | LOW            | DONE   | —                                         |
| 009 | Grow the toggle thumb with scale, not width               | LOW            | DONE   | —                                         |
| 010 | Animate saved quotes leaving the compare shelf            | LOW (additive) | DONE   | —                                         |
| 011 | Reveal the new-comparison confirmation, and return focus  | LOW (additive) | DONE   | Focus behaviour added in `DeskHeader.tsx` |
| 012 | Pop the compare count badge when a quote is saved         | LOW (additive) | DONE   | —                                         |

## Recommended execution order

1. **008** first: it is a pure token swap and gives later plans the final vocabulary.
2. **001 → 002 → 003**: the continuous / streaming motion, where the frame cost is highest.
3. **004 → 005 → 007**: one-off timing and interruptibility fixes.
4. **009**: small, isolated.
5. **006** last among the corrective plans, so its reduced-motion verification runs against the
   final motion code.
6. **010 → 011 → 012**: additive polish, safe to skip or defer.

## Dependencies

- Plans 001–005, 007 and 009 are independent of each other and touch different files.
- Plan 006 changes global CSS; do it after the motion fixes so reduced-motion checks reflect the
  final behaviour.
- Plan 011 extends the focus handling already present in `DeskHeader.tsx` (the confirmation region
  takes focus on open); it assumes that code is still in place.
- Plan 012 shares `DeskHeader.tsx` with plan 011. Do 011 first if both are selected, to avoid a
  merge conflict.

## Status

All animation plans above are `DONE`. Update this table (and the plan's own Status line) to `DOING` / `DONE` as
they are executed.

## Phase 1 roadmap plans (from the 2026-12-08 feature review)

| #   | Title                                    | Status                                                                                                                                                                                             | Depends on                                           |
| --- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 013 | Rate-card refresh pipeline               | DONE (pipeline + 2027 refresh, revalidation, benefit re-verification) — next: 2028 refresh from Sep 2027                                                                                           | —                                                    |
| 014 | Deployable store beyond one file         | DONE — Option A (persistent volume, Dockerfile + compose) shipped 2026-12-08; Option B documented as future work                                                                                   | —                                                    |
| 016 | Squint design upgrade                    | DONE — phase 1 and 2 shipped 2026-12-09, verified live; phase 3 (shortlist duel) needs a freeze decision                                                                                           | Research: `docs/research/squint-content-research.md` |
| 017 | Squint upgrade, tier two                 | DONE — tiers S, A and B shipped 2026-12-09 and verified live; see `017-squint-upgrade-two.md`                                                                                                      | 016                                                  |
| 018 | Gemini skill adoption + QuoteDesk rename | DONE — shipped 2026-12-09, visual audit 30/30; see `018-gemini-skill-and-rename.md`; research in `docs/research/gemini-frontend-design-analysis.md`                                                | 017                                                  |
| 019 | mdxcn figures for agent-written docs     | DONE (phases 0 to 2: docs, MDX pilot on /help, shareable quote text) shipped 2026-12-10; see `019-mdxcn-figures.md`                                                                                | —                                                    |
| 020 | Premium minimal refinement               | DONE (purple-led palette, hero entrance, motion consolidation, type rhythm, hairline examples, offer-card glance order, designed dark) shipped 2026-12-10; see `020-premium-minimal-refinement.md` | 016, 017, 018, 019                                   |
| 021 | Premium-minimal polish                   | DONE — catch clamp at a sentence, attribute rows, brand presence, footer, hyphen-safe catch, results audit route; see `021-premium-minimal-polish.md`                                              | 020                                                  |
| 022 | Ops audit: scheduled watcher + auditor   | DONE (2026-12-11) — `pnpm ops:audit` weekly in CI for rates, on the operator host for the journal; see `022-ops-audit-scheduled-watcher.md`                                                        | 013                                                  |

## Next-quarter roadmap (operator-set ÷30 premise, 2026-12-12)

| #   | Title                                                       | Status                                                                                                                                                                                                           | Depends on |
| --- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 037 | Roadmap Q1 2027: launch gate first, bets killed on evidence | DOING on `feat/roadmap-q1-2027-unlock` (2026-12-13) — Streams B/C/shipping-safety implemented behind flags; Stream A still BLOCKED on humans; see `037-roadmap-q1-2027.md` and `docs/roadmap-q1-2027-tracker.md` | —          |

## Animation audit II (improve-animations, 2026-12-11, commit `460d6ff`)

Second audit pass over the post-001–012 surface (onboarding carousel/popup, sheets, deck, live panels). Auditors' raw findings were re-read and vetted; settled 001–012 items were not re-reported. The onboarding code is uncommitted working-tree state at the stamp commit — plan excerpts are authoritative over line numbers.

| #   | Title                                                                        | Severity | Status                                   | Depends on                    |
| --- | ---------------------------------------------------------------------------- | -------- | ---------------------------------------- | ----------------------------- |
| 023 | Bring the onboarding popup's stacked backdrop blur under budget              | HIGH     | DONE                                     | —                             |
| 024 | Tooltip: scale from trigger, instant after first, gate hover motion          | MEDIUM   | DONE (2026-12-11, aa40940)               | —                             |
| 025 | Deck glide: instant for keyboard, strong ease-in-out under 300ms for pointer | HIGH     | DONE (2026-12-11)                        | —                             |
| 026 | Add :active press feedback to plain buttons that lack it                     | MEDIUM   | DONE (2026-12-11)                        | —                             |
| 027 | Embla: honour reduced motion with jump scrolls, tune programmatic duration   | MEDIUM   | DONE (moot — Carousel removed as unused) | 023 (same file; do 023 first) |

Recommended execution order: 023 → 027 (same file, avoid conflict), then 024, 025, 026 in any order.

Vetted but **not planned** (runners-up, plan on request): Segmented keyboard thumb glide (MEDIUM; iOS precedent animates it, fix needs input-modality tracking), graph-motion token fork + FAQ 60ms stagger (MEDIUM, cheap), CountUp third easing voice (MEDIUM), card hover springs vs ease (MEDIUM), DeckSlot/AuditFeed/CardExtras height animations (deliberate tradeoffs, architectural fixes), SectionGrid popLayout on busy page (MEDIUM), deck CSS-var scroll effect (MEDIUM), receipt cluster — seal/check scales, bouncy on copy check, sheen under reduce, `mode="wait"` swaps in Receipt/LockQuoteSheet (LOW–MEDIUM), CompareSavedSheet swipe velocity handoff (MEDIUM), Sheet dragElastic top stop (LOW), field-error-shake retrigger (LOW), token cleanup cluster — app-kit dead fork, shimmer keyword easing, hardcoded durations in Sheet/AuditFeed/ErrorState/IntentBar/IntakeCard, built-in `ease-out` in DeckSlot/AuditFeed (LOW), onboarding gated-swipe bounce-back velocity (MEDIUM, fix complexity high).

Missed opportunities (additive, unplanned): onboarding credit-card intent swap teleport, custom-ZAR reveal teleport, InlineResult yearly-hint height teleport, BudgetControl layout swap teleport in live panels.

## Animation audit III (improve-animations, 2026-12-12, commit ee720dc)

Fresh survey after plans 024–027 and the Emil pass landed. Runners-up from audit II were implemented in `a62c54c` (teleports, token forks, receipt cluster, velocity handoffs); the shimmer/DeckSlot/AuditFeed easing items were already fixed there too. New findings below are what remains.

| #   | Title                                                                           | Severity | Status            | Depends on        |
| --- | ------------------------------------------------------------------------------- | -------- | ----------------- | ----------------- |
| 028 | Make keyboard-initiated changes instant                                         | MEDIUM   | DONE (2026-12-12) | —                 |
| 029 | Stop reading layout every scroll frame on the deck                              | HIGH     | DONE (2026-12-12) | —                 |
| 030 | Bring ordinary-UI durations under 300ms                                         | MEDIUM   | DONE (2026-12-12) | —                 |
| 031 | Retarget the error shake from its current position and tokenize it              | MEDIUM   | DONE (2026-12-12) | 030 (shake var)   |
| 032 | Blur-mask the remaining state swaps                                             | MEDIUM   | DONE (2026-12-12) | —                 |
| 033 | Reduced-motion and hover-gate leftovers                                         | MEDIUM   | DONE (2026-12-12) | —                 |
| 034 | Explicit ease on duration-only transitions, tokenize the last literals          | LOW      | DONE (2026-12-12) | 028 (IntakeCard)  |
| 035 | Add the house ease to duration-only Tailwind transitions                        | LOW      | DONE (2026-12-12) | —                 |
| 036 | Presence polish: pinned change line, review stagger, calendar origin, save beat | LOW      | DONE (2026-12-12) | 032 (blur values) |

Recommended execution order: 028 → 029 → 030 → 031 → 032 → 033 → 034 → 035 → 036. 031 after 030 (shared shake lines); 034 after 028 (IntakeCard :368 condition); 036 after 032 (shared blur derivation).

Vetted and rejected at audit (documented decisions, not findings): IntakeSelect trigger / listbox rows / calendar day cells / chart bars / progress segments / text links press scales (platform conventions; plan 026 boundary for the trigger); celebration check scale 0.7 (rare stamp delight); `stepperPress` 0.92 (documented token rationale); range thumb grows to 1.14 (system slider convention); CountUp restart-from-completed (documented StrictMode rationale); DetailCard instant content swap (documented in-code); StaggerDeck uncapped stagger (≤4 items at every call site, inert in SectionGrid); onboarding custom-ZAR height reveals (settled anti-jump family); ai-response orb/caret/shimmer loop voices (generation state indication, reduced-motion gated); deck `popLayout` glides themselves (only their per-frame layout reads are planned, in 029).
