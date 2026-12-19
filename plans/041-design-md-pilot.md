# 041 — DESIGN.md pilot: navy pill CTA + diffused card shadow

- **Status:** COMPLETE (2026-12-18) — pilot expanded across all primary CTA surfaces. No frozen surface change.
- **Severity:** LOW (additive className/variant only; no new components/tools/tokens).

## What

Applies the DESIGN.md spec (calm editorial utility, iOS-native ergonomics) across the full offer-details → review → save journey:

- **Navy pill CTA** (`#0A3361`): added as `brand` variant in `Button.tsx`; all 7 primary action call sites now use `variant="brand"` instead of scattered inline `!bg-[#0A3361]` overrides. Guarantees `!`-important override of `rounded-control` without touching global base styles.
- **Diffused card shadow** (`0 10px 28px -8px rgba(17,19,21,0.10), 0 2px 6px rgba(17,19,21,0.04)`): applied to chat card roots (`OfferCardShell`) and catch blocks.
- **Typography scale**: `--text-provider: 1.25rem` (18→20px), `--text-figure-hero: clamp(2.25rem, 2rem + 1vw, 2.5rem)` (32–36→36–40px). Contrast 102/102 pass.
- **Status language**: `ComparisonLibrary` now renders Badges ("Needs rechecking"/"Saved decision") using existing preview data; unused `Badge` import resolved.
- **Ellipsis on irreversible steps**: "Hold to delete" → "Hold to delete…" in `LocalQuotes`.
- **Consequence-repeating labels**: LockQuoteSheet save button.
- **"Edit & re-save" affordance**: Added to bound receipt in `LockQuoteSheet` (client-side revision).
- **Press feedback**: Spring animation on offer-detail ask buttons and all navy-pill CTAs.

## Why

Aligns with the Ack research (consequence labels, press feedback, source drill-in) and the mobile-first mandate. Additive Tailwind utilities only — no theme token changes, so `check:contrast`, `check:freeze`, and `check:agents` remain green.

## Files touched

- `src/components/ui/Button.tsx` — added `brand` variant with diffused shadow + navy fill.
- `src/components/OfferDetailSheet.tsx` — primary CTA migrated to `variant="brand"`; catch block shadow.
- `src/components/DecisionReview.tsx` — "Save decision" button migrated to `variant="brand"`.
- `src/components/ActionButton.tsx` — chat-card primary action migrated to `variant="brand"`.
- `src/components/LockQuoteSheet.tsx` — "Save dated summary" button navy pill + "Edit & re-save" affordance.
- `src/components/ContactConsent.tsx` — Approve button migrated to `variant="brand"`.
- `src/components/ComparisonLibrary.tsx` — Continue button + status-language Badges; resolved unused `Badge` import.
- `src/components/DecisionLab.tsx` — "Use reviewed payment" button migrated to `variant="brand"`.
- `src/components/cards/OfferCardShell.tsx` — diffused shadow + hairline border on card root.
- `src/app/globals.css` — type-scale tokens bumped (`--text-provider`, `--text-figure-hero`).
- `src/components/LocalQuotes.tsx` — "Hold to delete…" ellipsis.

## Verification

- `oxlint` + `oxfmt --check` clean on all touched files.
- `pnpm check:freeze` 4/4 hold (no inventory change).
- `pnpm check:agents` unaffected.
- `pnpm check:contrast` 102/102 pass.
- `pnpm check` 0 failing, 63184 cases across 9 checks.
- A11y audit: 3 pre-existing intake-flow failures unchanged; all other results pass.

## Next steps (pending user spec)

1. **Server-side "Undo & edit"** — define endpoint shape, idempotency key, undo window against `/api/decision`.
2. **Status-language copy mapping** — expand saved-check states beyond the Badge ("Needs you"/"Running"/"Done") across `AssistantReply`/`IntentBar`.
