# 023 — Bring the onboarding popup's stacked backdrop blur under budget

- **Status**: DONE (2026-12-11) — scrim at `backdrop-blur-[6px]`, card at `backdrop-blur-md` with `data-material="surface"`, footer flat. Grep confirms exactly two backdrop blurs in `OnboardingFlow.tsx`, none above 12px.
- **Commit**: 460d6ff (note: the onboarding code is uncommitted working-tree state at this commit; the excerpts below are authoritative, line numbers may drift)
- **Severity**: HIGH
- **Category**: Performance (§5)
- **Estimated scope**: 1 file, 3 class changes

## Problem

The onboarding popup stacks three backdrop filters: a 24px blur on the fullscreen scrim, a 40px blur + saturation on the card, and a 12px blur on the footer. AUDIT §5: "Keep transition-time `filter: blur()` under 20px — heavy blur is expensive, especially in Safari." Every carousel drag and slide scroll repaints content through two full-card backdrop filters at 24px/40px.

`src/components/OnboardingFlow.tsx:773` — current:

```tsx
className =
  "fixed inset-0 z-50 flex items-center justify-center bg-scrim/30 p-4 text-ink outline-none backdrop-blur-xl backdrop-saturate-150 sm:p-6";
```

`src/components/OnboardingFlow.tsx:780` — current:

```tsx
className =
  "squircle flex h-full max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-line bg-shell/85 shadow-overlay backdrop-blur-2xl backdrop-saturate-150";
```

`src/components/OnboardingFlow.tsx:910` — current (footer):

```tsx
<footer className="shrink-0 border-t border-line/70 bg-shell/55 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur-md sm:px-8">
```

## Target

One meaningful blur layer under 20px total stack: scrim at the Sheet house value (6px), card at 12px, footer flat (it sits inside the card; its own blur samples nothing the card doesn't already blur).

```tsx
// Dialog.Content
className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/30 p-4 text-ink outline-none backdrop-blur-[6px] backdrop-saturate-150 sm:p-6"

// card motion.div (add data-material so the reduced-transparency rule applies)
data-material="surface"
className="squircle flex h-full max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-line bg-shell/85 shadow-overlay backdrop-blur-md backdrop-saturate-150"

// footer
<footer className="shrink-0 border-t border-line/70 bg-shell/55 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:px-8">
```

Saturation stays — it is not the expensive term and gives the frosted material its vibrancy.

## Repo conventions to follow

- `src/components/ui/Sheet.tsx:142` is the exemplar scrim: `bg-scrim backdrop-blur-[6px]` with `data-material="scrim"`, and its header carries `data-material="surface"` (`Sheet.tsx:206`) so the `prefers-reduced-transparency` block in `src/app/globals.css` frosts it solid. Imitate both.
- House blur elsewhere is `backdrop-blur-md` (12px): `DeskHeader.tsx:59`, page dock `page.tsx:1185`.

## Steps

1. `src/components/OnboardingFlow.tsx` Dialog.Content className: replace `backdrop-blur-xl` with `backdrop-blur-[6px]`. Nothing else on that element changes.
2. Card `motion.div`: replace `backdrop-blur-2xl` with `backdrop-blur-md`, and add `data-material="surface"` attribute.
3. Footer: remove `backdrop-blur-md` from the class list. Keep `bg-shell/55`.
4. Grep the file for `backdrop-blur` and confirm exactly two remain (scrim 6px, card 12px), none on the footer.

## Boundaries

- Do NOT change card opacity (`bg-shell/85`), radius, shadow, layout, or any motion values.
- Do NOT touch `src/components/ui/Sheet.tsx` or the sticky header/dock blurs (12px, deliberately under budget; tracked separately as a LOW runner-up).
- Do NOT add new dependencies.
- If a step doesn't match the code you find (drift since the commit stamp), STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint` — clean. `pnpm exec e2e run tests/desk.e2e.ts` — onboarding completion/replay tests pass. `pnpm check` — 0 failing.
- **Feel check**: open the onboarding popup on desktop and phone widths and confirm the frosted look survives (desk behind is dimmed and soft, card edges still read as glass). Swipe/scroll the carousel: no visible repaint stutter vs. before. In DevTools Rendering, emulate `prefers-reduced-transparency: reduce` and confirm the card goes solid (the `data-material` frost rule), text fully legible.
- **Done when**: no backdrop blur above 12px in OnboardingFlow, screenshot still reads as frosted glass, e2e green.
