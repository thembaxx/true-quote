# Implementation plan — Origin lessons applied to QuoteDesk

Source research: `docs/research/origin-ai-budget-planner/01-app-store-and-website-deep-dive.md`, `02-design-and-ux-lessons.md`.
Specs: `design/card-component-spec.md`, `design/onboarding-flow.md`, `design/trust-signal-placement.md`.
Product constraints: `AGENTS.md`, `docs/PRODUCT_GOAL.md` (frozen surface), `design/quote-desk-rebuild-plan.md`, `design/redesign-plan.md`.

Goal: apply Origin's design edge — real data pre-filled, specific figures first, one ranked next action per card, cards inside the conversation flow, trust visible before the first figure — without adding features, catalog components, or breaking the freeze gate.

Status: implemented 2026-12-11. Phases 0–5 shipped as additive changes; Phase 6 evidence (contrast check + visual audit) verified in the same pass.

## Phase 0 — Trust-signal audit & placement (no UI change)

Verify every Origin-inspired trust signal has a visible home in the current build, and document gaps.

Files: `design/trust-signal-placement.md` (spec), `src/components/EmptyState.tsx`, `src/components/LockQuoteSheet.tsx`, `src/components/PinnedVerdict.tsx`, `src/components/VerificationStrip.tsx`, `src/app/privacy/page.tsx`, `src/app/layout.tsx`, `src/app/page.tsx`.

1. Confirm empty-state trust row ("No account. No phone number to compare. One callback, only if you ask.") renders at 320/390/768/1440, light and dark.
2. Confirm catch-first order holds on every card: catch block → hero figure → verdict → charges → CTA; catch never truncated, never behind a tap.
3. Confirm callback switch defaults off and is recorded only with the saved summary.
4. Confirm rate-table year + no-broker line in footer; POPIA contact email handling on `/privacy`.
5. Log gaps (data-source naming, accessibility declaration page) as copy/legal tasks, not code.

Done when: placement map verified against the running build; gaps listed in `design/trust-signal-placement.md` §4.

Checks: `pnpm typecheck && pnpm lint && pnpm build && pnpm check`.

## Phase 1 — Card anatomy: catch-first order & quantified impact (Origin lessons 1, 2, 3)

Make the catch the material term it already claims to be, and add an optional quantified-impact layer.

Files: `design/card-component-spec.md` (spec), `src/components/cards/OfferCardShell.tsx`, `src/components/cards/CardWidgets.tsx`, `src/lib/catalog.ts` (only if a new catalog component is justified — prefer extending OfferCardShell).

1. Re-assert card layer order: provider row → catch (16px ink, `WarningCircle` + "The catch") → hero figure → budget verdict → category widget → attribute rows → cover/provenance/highlight → one action.
2. Add optional props to `OfferCardProps`: `impactZar`, `impactLabel`, `nextActionLabel`, `categoryChip` — all optional, copied from tool rows, never model-computed. Cards without them render unchanged.
3. Add one quantified-impact widget to `CardWidgets` (Origin analogue: "free up $360 a month"), rendered only when `impactZar` present, never displacing the catch.
4. Keep one next action per card: rank-1 accent, rank-N secondary; no competing CTAs; RefineButton stays outside SectionGrid.
5. Verify table view row opens the Lock sheet, arrow-key operable, real `<th scope="col">`.

Done when: catch-first order verified on all four viewports in both themes; `pnpm check:contrast` passes; keyboard-only run reaches a card action.

Checks: `pnpm typecheck && pnpm lint && pnpm build && pnpm check && pnpm check:contrast`.

## Phase 2 — Onboarding flow refinement (Origin lessons 4, 5, 6)

Sharpen the intake-card onboarding so time to first verified comparison is minimal and no blank form exists.

Files: `design/onboarding-flow.md` (spec), `src/lib/intake.ts`, `src/components/intake/*`, `src/components/EmptyState.tsx`, `src/components/IntentBar.tsx`.

1. Confirm one question per screen, stepper "Step n of m", back chevron, continue disabled until valid.
2. Confirm dependent follow-ups derive locally (`children` → `childAges`; `loanAmount` → `loanTerm`).
3. Confirm review screen labels income as "budget ceiling only, never a premium"; submit collapses intake to one human-readable line above the answer.
4. Confirm draft persists in `sessionStorage` (chat id + message id) and clears on submit; reload restores draft exactly.
5. Confirm empty state trust row + scenario chips + inline composer; composer docks on first send.
6. Confirm no decorative fields added (no email/phone/marketing consent); `FIELD_IDS` is the only source of asked fields.

Done when: medical-aid intake runs end to end with keyboard, screen reader, reduced motion, 16px inputs; submitting produces verified cards; `scripts/intake-check.mjs` (33 cases) passes.

Checks: `pnpm typecheck && pnpm lint && pnpm build && pnpm check`.

## Phase 3 — Proactive "what changed and why" (Origin lesson 4)

Surface decision-relevant change only when it is factual and sourced.

Files: `src/components/PinnedVerdict.tsx`, `src/components/VerificationStrip.tsx`, `src/components/UnderwritingAuditFeed.tsx`.

1. Add a one-line "what changed" note on re-runs only when a saved turn differs (budget gap widened, catch changed) — copied figures only, never analyst commentary.
2. Keep verification pill expanded by default when it blocks a decision ("Unverified · N figures do not match").
3. Keep working-card honest footer ("Indicative 2025 rates. No broker is contacted.").

Done when: no invented figures; every change line traces to a tool result; `pnpm check` passes.

## Phase 4 — Visual & motion calm (Origin lessons 7, 8, 10)

Confirm the design system already meets the "calmer interface" bar; fix any slop.

Files: `design/redesign-plan.md` §4 & §8 (anti-slop), `src/app/globals.css`, `src/lib/motion.ts`.

1. Confirm no gradient text, no glass cards, no blurred blobs, no neon, no `Sparkle`/robot icons.
2. Confirm one accent only; emphasis via space, weight, or accent.
3. Confirm `spring.bouncy` reserved for receipt stamp; no ambient looping in results; `prefers-reduced-motion` respected.
4. Confirm light + dark + increased-contrast + forced-colors render without flash.

Done when: `pnpm check:contrast` passes; 320/390/768/1440 screenshots in light and dark captured to `design/redesign-2026/`.

Checks: `pnpm typecheck && pnpm lint && pnpm build && pnpm check && pnpm check:contrast`.

## Phase 5 — Accessibility declaration & documentation (Origin lesson 9 gap)

Origin's measurable gap: accessibility not declared. QuoteDesk must not repeat it.

Files: new accessibility page (docs), `src/app/layout.tsx` (lang/landmarks/skip link already enforced).

1. Publish an accessibility page listing supported features (16px body minimum, 44px targets, reduced motion, forced colours, keyboard operability, screen-reader behaviour).
2. Confirm `lang="en-ZA"`, landmarks, one h1 per route, skip link on both routes.
3. Screen-rear inspection pass: VoiceOver/TalkBack for one full run (question → working → cards → table → lock → receipt) — noted in redesign-plan §8 item 4 as pending.

Done when: accessibility page exists; `pnpm check` passes; screen-reader inspection logged.

## Phase 6 — Evidence & sign-off

1. Capture screenshots: empty state, results (cards + table), working, what-if sheet, lock sheet unbound/bound, error, FAQ open — 320/390/768/1440, light and dark, plus reduced motion and increased contrast, to `design/redesign-2026/`.
2. Worst-case data pass (`break-ui` skill): long plan names, 10-digit figures, 300-char catches, 3 columns at 320px — no truncation of a catch.
3. Update `design/quote-desk-rebuild-plan.md` done-when boxes where Origin lessons tightened a criterion.
4. Add one decision-log entry to `docs/PRODUCT_GOAL.md` only if a frozen-surface change is justified (expected: none — all work is additive within existing components).

Done when: `pnpm check` passes; screenshots match the "calm instrument" design thesis; no new catalog component added without a `PRODUCT_GOAL.md` edit + decision-log entry.

## Delivery order (tied to existing plan)

| Order | Phase                             | Shippable?               | Depends on |
| ----- | --------------------------------- | ------------------------ | ---------- |
| 1     | Phase 0 trust audit               | Yes (doc + verification) | —          |
| 2     | Phase 1 card anatomy              | Yes (additive props)     | Phase 0    |
| 3     | Phase 2 onboarding refinement     | Yes (existing intake)    | Phase 0    |
| 4     | Phase 3 proactive change notes    | Yes                      | Phase 2    |
| 5     | Phase 4 visual/motion calm        | Yes (verification)       | Phase 1    |
| 6     | Phase 5 accessibility declaration | Yes (doc)                | Phase 4    |
| 7     | Phase 6 evidence & sign-off       | Yes                      | all phases |

Each phase runs `pnpm typecheck && pnpm lint && pnpm build && pnpm check` at its end. No phase adds a catalog component or tool without editing `docs/PRODUCT_GOAL.md` and adding a decision-log entry (freeze gate).

## Risks

- Geist/layout changes reflow card anatomy; budget a visual pass per viewport, not a class swap.
- Adding optional card props must not let the model invent figures: schema + registry must reject unknown ids, and values must copy tool rows.
- Trust signals must not become decoration pushing the catch below the fold; enforce in review.
- Accessibility declaration must be honest: declare only what the build actually meets (no SOC-2 claim, no accreditation we don't hold).
