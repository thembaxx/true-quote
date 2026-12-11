# Onboarding flow spec — "one question, then your comparison"

Builds on the existing intake card (`src/lib/intake.ts`, `IntakeCard`, `src/components/intake/*`) and the empty state (`src/components/EmptyState.tsx`). Origin's onboarding lesson: connect real accounts in seconds, build the budget from real spending, zero manual setup. QuoteDesk's equivalent: one plain-language question, collect only engine-priced details when missing, then show verified cards.

Status: implemented 2026-12-11 (existing intake verified; trust line added to the intake header).

## 1. Goals

- Time to first verified comparison: as few taps as possible.
- No blank form: never ask a detail that changes no figure, caveat, or tool input.
- No account, no phone number to compare — trust visible before any input.
- Draft survives a reload; nothing is written to the transcript as machine text.
- 16px inputs minimum so iOS Safari does not zoom on focus; 44px targets.

## 2. States

```
Empty state
  └─ user types a question
       └─ details sufficient?
            ├─ yes → working card → verified cards (no intake shown)
            └─ no  → IntakeCard (one question per step) → review → submit → working card → verified cards
```

## 3. State A — Empty state (first visit / no turn)

Location: `src/components/EmptyState.tsx`, rendered at `/` and after "New comparison".

- Tru (bobbing, 64px) above the question: `--text-large-title` "What are we comparing?"
- One line beneath: "One sentence is enough. I'll bring the rate tables, the catch and the receipt."
- **Composer inline, directly under the question** (Muse move). On first send, the composer docks to the bottom for the session.
- Three scenario chips built from the real engines: category eyebrow, title ("Family of three"), the real figure in mono, one-line catch. Tap fills the composer and sends. At ≥768px they become a three-column grid.
- **Trust row under the chips**: "No account. No phone number to compare. One callback, only if you ask." One icon per item, 15px, `--color-ink-muted`.

No marketing section. No numbered steps. One column at every width.

## 4. State B — User asks, details sufficient

The assistant emits priced cards directly (builder-primacy, `docs/PRODUCT_GOAL.md` decision 2026-12-09). No intake card in the same turn. The working card shows the real tool calls as they arrive with real figures, then collapses to one line when finished ("Checked 3 rate tables in 2.4s").

## 5. State C — User asks, details missing (intake card onboarding)

The model emits exactly one `IntakeCard` with only the fields this question still needs (catalog: `IntakeCard`, fields 1–8 from `FIELD_IDS`). No product card in the same turn. The card is an input, not a quote; no figures in it.

### 5.1 Step structure (already implemented in intake)

- One question per screen: question, one-line helper, control, "Step n of m".
- Back chevron + primary continue button, disabled until valid.
- Dependent follow-ups derived locally (`deriveSteps`): children → childAges; loanAmount → loanTerm.
- Review screen with editable rows, then submit.
- Submit through `IntakeProvider` (`QuoteProvider` pattern). Answers in local React state, not spec state (income not written into transcript via `$bindState`).
- Draft persisted in `sessionStorage` keyed by chat id + message id; cleared on submit.

### 5.2 Fields actually asked (from `src/lib/intake.ts`)

| Field | Control | Required? | Why it's asked |
|---|---|---|---|
| dateOfBirth | date picker | yes (when needed) | age for insurance / late-joiner estimate |
| children | stepper | yes | medical/ household pricing |
| childAges | ages | follow-up only | child dependant pricing |
| adults | stepper | yes | adult-dependant rate |
| creditableCoverYears | stepper | no | late-joiner penalty estimate only |
| monthlyIncome | money | no | budget ceiling, never a premium |
| chronicSpend | money | no | annual shortfall, not premium |
| province | select | no | network note only, no rate change |
| selfEmployed | toggle | no | credit affordability caveat |
| sumInsured / loanAmount / loanTerm | money / stepper | no | insurance & credit amounts |
| cardBalance / cardPayment / cardLimit | money | yes | credit card tools |

Do not add: email, phone, marketing consent, employment title, ID number, or any field whose only purpose is lead capture.

### 5.3 Review screen

- Editable rows, one line per answer in human words (`userFacingText` / `detailPhrase`).
- Income labelled "budget ceiling only, never a premium".
- Submit button 48px, disabled until review complete.
- After submission, the intake card collapses to one line above the answer it produced ("Details shared: age 34 · 2 children · income R25 000 a month").

## 6. State D — Working → verified cards

Same as State B. The turn after submission is verified normally (`verifySpec` re-derives every figure). Lock quote available per the frozen surface.

## 7. Mobile & bandwidth constraints

- 320px minimum supported viewport; nothing horizontally scrolls except the card deck and table (visible affordance).
- Composer input 16px minimum (no iOS zoom on focus).
- All targets ≥44×44px; primary actions 48px.
- No hover-only affordance.
- No ambient animation during onboarding; Tru bob stops once the user has typed or scrolled.
- Draft persisted only for the session; closing the tab clears it (matches privacy copy). Cross-session storage needs explicit opt-in + updated privacy copy first.

## 8. Done-when checks

- `pnpm check` (includes intake checks: 33 cases in `scripts/intake-check.mjs`).
- Medical-aid intake runs end to end with keyboard, screen reader, reduced motion, 16px inputs; submitting produces verified cards.
- Draft restored exactly on mid-intake reload.
- 320/390/768/1440 screenshots in light and dark captured to `design/redesign-2026/`.
- No new field added without a `FIELD_IDS` entry, validator, and tool mapping.

## 9. Files

- `src/lib/intake.ts` — field registry (no change expected; reference only)
- `src/lib/catalog.ts` — `IntakeCard` schema (reference)
- `src/components/intake/*` — step UI, review, submit (reference; adapt EasyUI Date Picker / Form / LockInput / Stepper / SpringSelect / StretchSwitch / Morphing Button per `quote-desk-rebuild-plan.md` §6)
- `src/components/EmptyState.tsx` — empty state + trust row + inline composer
- `src/components/IntentBar.tsx` — composer dock/collapse
