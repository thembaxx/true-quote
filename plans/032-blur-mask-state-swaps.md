# 032 — Blur-mask the remaining state swaps

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: MEDIUM
- **Category**: Cohesion & tokens (§7)
- **Estimated scope**: 6 files, small

## Problem

Several state swaps crossfade with no mask, so two glyphs/labels visibly double-expose mid-transition (AUDIT §7 target: subtle `filter: blur(2px)` during the swap — the pattern already shipped on Button's loading slot, the CodeBlock copy confirmation, and the Receipt copy slot):

- `src/components/AssistantReply.tsx:216-223` — status swap (spinner/check/warning glyph + label) crossfades `y: 3` with no blur.
- `src/components/intake/IntakeCard.tsx:594-609` — submit label morph: keyed `motion.span` with NO `AnimatePresence` around it, so the old label unmounts instantly while the new one fades in; no blur.
- `src/components/InlineResult.tsx:208-219` — month/year unit word crossfades beside the rolling `Figure`, no blur.
- `src/components/ui/Segmented.tsx:89-97` — regular→fill icon glyph swaps instantly on selection.
- `src/components/ui/Toggle.tsx:57` — trailing "On"/"Off" text teleports while the thumb glides.
- `src/components/LockQuoteSheet.tsx:340,348,357` — "Quote kept/Keep quote", "Copied/Share", "Download again/schedule" label swaps are instant (the Button presence slot keys only its loading state).
- `src/components/receipt/Receipt.tsx:141,143` — copy check enters/exits from `scale: 0.85`, below the AUDIT entrance target `scale(0.9–0.97)`.

## Target

Every listed swap crossfades under `blur(2px)` → `blur(0px)` (opacity-only when reduced motion is preferred, via each file's existing `useReducedMotion` value), with `AnimatePresence mode="popLayout"` where a presence wrapper is missing. Receipt check scale settles at 0.9.

## Repo conventions to follow

- Exemplar recipe (Button.tsx, CodeBlock in `easyui/ai-response.tsx`): `initial={{ opacity: 0, filter: blur }}`, `animate={{ opacity: 1, filter: "blur(0px)" }}`, `exit={{ opacity: 0, filter: blur }}`, `transition` 120ms, where `const blur = reduceMotion ? "blur(0px)" : "blur(2px)"`.
- `motion.ts` records filter blur as the one sanctioned non-transform/opacity exception, for exactly these icon crossfades.

## Steps

1. **AssistantReply** (:216-223): add `filter` values to initial/animate/exit using the file's existing `reduceMotion` (used at :232) to derive `blur`.
2. **IntakeCard submit** (:594): wrap the keyed span in `<AnimatePresence initial={false} mode="popLayout">` and add filter values (+ matching `exit`); reuse its `reduce` variable for the blur derivation.
3. **InlineResult unit** (:208-219): add filter values to the existing popLayout span; add `useReducedMotion` if the file lacks it (grep first).
4. **Segmented**: wrap the icon node in `AnimatePresence mode="popLayout" initial={false}` keyed by `checked && option.activeIcon ? "active" : "regular"`, rendering `option.activeIcon ?? option.icon` in the active branch and `option.icon` otherwise, with filter values (`reduce` exists at :35).
5. **Toggle trailing** (:57): wrap in `AnimatePresence mode="popLayout" initial={false}` keyed by the trailing ReactNode's string form when it is a string (callers pass strings; guard: only animate when `typeof trailing === "string"`, else render as today). Add `useReducedMotion` derivation.
6. **LockQuoteSheet** (:340, :348, :357): wrap each Button's label children in a keyed `motion.span` inside `AnimatePresence mode="popLayout" initial={false}` with filter values (derive blur from the file's reduced-motion value; add the hook if absent). Keep `aria-label`s and handlers unchanged.
7. **Receipt** (:141,143): `scale: 0.85` → `scale: 0.9` in the check layer's initial/exit.

## Boundaries

- Do NOT change springs, durations or copy at these sites beyond the mask/presence additions.
- Do NOT blur-mask the settled intentional swaps: `StepTransition` directional slides, LockQuoteSheet bound-form↔receipt block swap (large heterogeneous blocks).
- Do NOT add dependencies.
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean.
- **Feel check**: watch each swap at 10% playback — glyphs/labels melt through the blur instead of double-exposing; submit morph no longer flashes a missing label; reduced motion shows opacity-only swaps.
- **Done when**: every listed swap carries the mask (or the opacity-only reduced variant) and no swap double-exposes at 10% playback.
