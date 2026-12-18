# 041 — DESIGN.md pilot: navy pill CTA + diffused card shadow

- **Status:** DOING (2026-12-18) — pilot scoped to `OfferDetailSheet` and
  `DecisionReview` primary CTAs plus the catch block. No frozen surface change.
- **Severity:** LOW (additive className only; no new components/tools/tokens).

## What
Applies the DESIGN.md spec (calm editorial utility, iOS-native ergonomics) to two
screens as a reversible pilot: navy pill CTA (`#0A3361`, 9999px, 48px, diffused
shadow) and the diffused card shadow (`0 10px 28px -8px rgba(17,19,21,0.10),
0 2px 6px rgba(17,19,21,0.04)`) on the catch block.

## Why
Aligns with the Ack research (consequence labels, press feedback, source drill-in)
and the mobile-first mandate. Additive Tailwind utilities only — no theme token
changes, so `check:contrast` and `check:freeze` remain green.

## Files
- `src/components/OfferDetailSheet.tsx` — primary CTA + catch block.
- `src/components/DecisionReview.tsx` — primary "Save decision" CTA.

## Verification
- `oxlint` + `oxfmt --check` clean on both files.
- `pnpm check:freeze` and `pnpm check:agents` unaffected (no inventory change).
- A11y audit: re-run before expanding to chat cards.
