# 024 — Tooltip: scale from trigger, instant after first, gate hover motion

- **Status**: DONE (2026-12-11, aa40940) — scale-from-trigger at 0.97 on the positioned element itself (motion `x`/`y` carry the centring transform; no inner span), 120ms micro entry, instant succession via a 600ms window from the last close. Hover gating was applied app-wide including colour hovers, beyond this plan's boundary.
- **Commit**: 460d6ff
- **Severity**: MEDIUM
- **Category**: Physicality & origin (§3) + Purpose/easing (§§1–2) + Accessibility (§6)
- **Estimated scope**: 4 files, small

## Problem

Three defects share `src/components/ui/Tooltip.tsx`:

1. **Pure-fade entrance, no origin.** `Tooltip.tsx:142-144` animates opacity only; the tooltip appears from nowhere instead of growing out of its trigger (AUDIT §3 target: `scale(0.95)` + opacity 0, origin at the trigger edge). The positioning transform lives in `style` at `:149`, so scaling must happen on an inner element.
2. **400ms delay on every tooltip.** `Tooltip.tsx:40` `const HOVER_DELAY_MS = 400;` applied per tooltip at `:113-116`. AUDIT §2: after the first tooltip in a sequence, subsequent ones should be instant — a 400ms wait on every hover is pure latency.
3. **Ungated hover translation elsewhere.** AUDIT §6 requires `@media (hover: hover) and (pointer: fine)` on hover motion (touch fires false hovers). The gated exemplar already exists at `EmptyState.tsx:111`. Ungated instances: `VerificationStrip.tsx:167`, `PinnedVerdict.tsx:66`, `data-usage/page.tsx:136,157,179`.

Current code (`Tooltip.tsx:109-116, 139-150`):

```tsx
hoverTimer.current = setTimeout(
  () => show(event.currentTarget as HTMLElement),
  HOVER_DELAY_MS,
);
...
<motion.span
  id={tooltipId}
  role="tooltip"
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  transition={{ duration: duration.short, ease: ease.out }}
  className="pointer-events-none fixed z-[70] max-w-[16rem] rounded-control bg-ink px-2.5 py-1.5 text-caption font-medium text-canvas shadow-link-widget"
  style={{
    left: anchor.left,
    top: anchor.top,
    transform: anchor.below ? "translate(-50%, 0)" : "translate(-50%, -100%)",
  }}
>
```

## Target

- Module-level `let lastTooltipShownAt = 0;` + `const INSTANT_WINDOW_MS = 800;` beside `HOVER_DELAY_MS`.
- In `show()`: `lastTooltipShownAt = Date.now();` before `setOpen(true)`.
- In the mouse-enter handler: `const delay = Date.now() - lastTooltipShownAt < INSTANT_WINDOW_MS ? 0 : HOVER_DELAY_MS;` and pass `delay` to the existing `setTimeout`.
- Structure: outer plain `<span>` keeps `id`, `role="tooltip"`, positioning `style`, and `pointer-events-none fixed …` positioning classes **except** the visual classes move to an inner `motion.span`:
  - Outer: `id`, `role`, `style={{ left, top, transform }}`, className `pointer-events-none fixed z-[70]`.
  - Inner (motion.span): `initial={{ opacity: 0, scale: 0.95 }}`, `animate={{ opacity: 1, scale: 1 }}`, same `transition={{ duration: duration.short, ease: ease.out }}`, `style={{ transformOrigin: anchor.below ? "top center" : "bottom center" }}`, className `block max-w-[16rem] rounded-control bg-ink px-2.5 py-1.5 text-caption font-medium text-canvas shadow-link-widget`.
- Hover gates: in `VerificationStrip.tsx:167` replace `group-hover:translate-x-0.5` with `[@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5` (keep `group-hover:text-ink`). Same replacement at `data-usage/page.tsx:136,157,179`. In `PinnedVerdict.tsx:66`: replace `group-hover:-translate-y-0.5 group-hover:translate-x-0.5` with `[@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5`; leave the `group-focus-visible:` variants untouched (keyboard focus is not a touch-hover false positive).

## Repo conventions to follow

- Gated-hover exemplar: `src/components/EmptyState.tsx:111` and `src/components/cards/OfferCardShell.tsx:495` — copy that exact arbitrary-variant spelling.
- Motion values: `duration.short` (0.2) + `ease.out` are already imported in Tooltip.tsx (`:16`) — keep them; no new tokens.
- `anchor.below` already encodes tooltip-under-trigger (`Tooltip.tsx:71-72`); origin "top center" when below, "bottom center" when above grows the tip out of the trigger edge.

## Steps

1. `src/components/ui/Tooltip.tsx`: add `INSTANT_WINDOW_MS` + module-level `lastTooltipShownAt` near line 40; set it in `show()`; compute `delay` in the mouse-enter handler.
2. Restructure the portal content into outer positioning span + inner motion.span per Target. Preserve `id`/`role` on the outer element so `aria-describedby` wiring (`:102-104`) is unchanged.
3. `src/components/VerificationStrip.tsx:167`: gate the translate class as above.
4. `src/components/PinnedVerdict.tsx:66`: gate both `group-hover:` translate classes as above.
5. `src/app/data-usage/page.tsx:136,157,179`: gate `group-hover:translate-x-0.5` in all three.
6. Grep `group-hover:translate` under `src/`; remaining ungated hits must be only `group-focus-visible:` variants.

## Boundaries

- Do NOT change focus behaviour (focus shows immediately, `:122-125`), the 400ms first-hover delay value, positioning maths, or copy.
- Do NOT touch colour-only hovers (`group-hover:text-ink` stays ungated — AUDIT §6 gates motion, not colour).
- Do NOT change `easyui/ai-response.tsx` hover classes in this plan (separate LOW runner-up; those paths are shipped vocabulary, not live desk seams).
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint` clean; `pnpm check` 0 failing.
- **Feel check**: hover an icon-only control (e.g. a card icon button with a Tooltip) — it waits ~400ms, then scales up from the edge touching the trigger. Move directly to a second tooltip within a second — it appears instantly. Emulate a touch device (DevTools device toolbar): tap-hold — no tooltip translate jump on the gated icons. Keyboard-tab to a trigger: tooltip still shows immediately.
- **Done when**: grep shows no ungated `group-hover:translate` in src; second-tooltip-in-sequence is instant; tooltip visibly grows from its trigger edge in slow-motion playback (Animations panel 10%).
