# 035 — Add the house ease to duration-only Tailwind transitions

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: LOW
- **Category**: Easing & duration (§2) + Cohesion (§7)
- **Estimated scope**: ~30 class strings across ~18 files, mechanical

## Problem

About thirty Tailwind class strings declare a duration token with no ease token, so interactions run on Tailwind's weak default `cubic-bezier(0.4, 0, 0.2, 1)` instead of the house `--ease-ui` (`cubic-bezier(0.16, 1, 0.3, 1)`). Two instances are press feedback, where the weak curve is most visible (AUDIT §2: strong custom curves, never built-ins):

- `src/components/ui/Toggle.tsx:79` — `transition-[scale,background-color] duration-micro` (thumb press stretch, :80).
- `src/components/easyui/ai-response.tsx:181` — `transition-[color,background-color,transform] duration-micro active:scale-[0.97]` (icon buttons).
- Everywhere else (representative): `VerificationStrip.tsx:132,155`, `CompareSavedSheet.tsx:83,87`, `Stepper.tsx:37`, `Slider.tsx:51`, `page.tsx:1260,1270,1300`, `Sheet.tsx:226`, `PinnedVerdict.tsx:79`, `data-usage/page.tsx:137,158,180`, `help/page.tsx:37`, `LockQuoteSheet.tsx:387`, `CompareTableCard.tsx:133,137`, `LegalPage.tsx:44,65`, `EmptyState.tsx:85`, `LiveOptionRow.tsx:62`, `IntakeSelect.tsx:210`, `IntakeCard.tsx:549,634`, `ai-response.tsx:326,427,758,822,874`.

Two infinite CSS loops also use `ease-in-out` where constant motion wants `linear` (AUDIT §2): `.audit-sweep` and `.skeleton-shimmer` in `src/app/globals.css` (both `var(--ease-inout) infinite`). And two Tailwind `animate-pulse` dots (`ai-response.tsx:537`, DOT map at :852) use the built-in pulse easing instead of the house loop voice (`ui/Dots.tsx` pattern).

## Target

Every Tailwind transition string that carries a `duration-*` token also carries `ease-ui`. Loops: `.audit-sweep` and `.skeleton-shimmer` switch to `linear`. Pulse dots become motion opacity loops mirroring `Dots.tsx` (`animate={{ opacity: [1, 0.4, 1] }}`, `repeat: Infinity`, 1.4s, `ease.inOut`, reduced-motion static) — or reuse `Dots` directly if its three-dot form fits the slot (check the :537 context first; the DOT map at :852 is a single status dot, so a local motion span is the honest shape).

## Repo conventions to follow

- `ease-ui` utility exists via the `--ease-ui` theme token (globals.css @theme) and is the established spelling at already-fixed sites (e.g. `Button.tsx`, `Segmented.tsx`).
- `Dots.tsx` is the house infinite-pulse exemplar (already reduced-motion aware).

## Steps

1. Write a short throwaway Python script (not committed) that scans `src/**/*.tsx`: inside each string literal, find a `duration-(micro|short|medium|long)` token on a class list that also contains a `transition` token and no `ease-` token; insert `ease-ui` immediately after the duration token. Print every changed file:line for review. Run it, then delete the script.
2. Eyeball the script's diff file-by-file (class strings only; no logic changes). Toggle thumb and iconBtn press transitions must be in the changed set.
3. **globals.css**: `.audit-sweep` and `.skeleton-shimmer` animations: `var(--ease-inout)` → `linear`.
4. **ai-response dots**: replace the two `animate-pulse` usages with motion spans per Target (the :537 streaming dot and the DOT-map running state at :852 — the DOT map feeds a span className; converting it means the consuming span becomes the motion element, keep the map for colours only).

## Boundaries

- Do NOT change durations, properties or hover gating — ease only.
- Do NOT edit strings inside comments or non-class strings (verify in the printed diff).
- Do NOT touch `transition-transform duration-* ease-*` sites that already name an ease.
- If the script's diff touches anything unexpected, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean; grep shows no `duration-(micro|short|medium|long)` class token without a sibling `ease-` token in `src/**/*.tsx` (excluding comments); no `animate-pulse` remains in `src`.
- **Feel check**: hover/press a few swept controls (Toggle thumb stretch, icon buttons, sheet close) — responses should feel marginally more decisive, never different in destination.
- **Done when**: grep-clean per above and the printed diff contains class-string changes only.
