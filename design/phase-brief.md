# Phase brief — shared contract for all implementation agents

You are implementing one phase of the True Quote redesign. Your worktree is on its own
branch off `redesign/2026`, which already contains Phase 0 (tokens, dark theme, motion
tokens, contrast check) and Phase 1 (ui primitives). The full plan is
`design/redesign-plan.md` — read it fully before writing code, especially: §2 product
truths, §4 design system (incl. §4.4 icon rules and §4.5 motion), your phase's §6.x
section, §8 anti-slop rules, §9 accessibility acceptance criteria. Also read `AGENTS.md`.
This is Next.js 16.5: read the relevant guide in `node_modules/next/dist/docs/` before
writing code. For ui-sdk components, read `node_modules/@ui-sdk/react/docs/llms.txt` and
the component's page.

## Foundations already on your branch — use them, do not rebuild

- `src/components/ui/Button.tsx`: `<Button variant="primary|secondary|ghost|danger" size="sm|md" fullWidth loading icon>` — press spring built in.
- `src/components/ui/Sheet.tsx`: `<Sheet open onClose title snap="auto|tall">` — focus trap, Escape, drag-to-dismiss, scrim built in.
- `src/components/ui/Segmented.tsx`: `<Segmented value onValueChange options label>` — sliding indicator built in.
- `src/components/ui/Callout.tsx`: `<Callout tone="catch|verified|info" label?>` — use `catch` for every `finePrintCatch`.
- `src/components/ui/Figure.tsx`: `<Figure value size="hero|figure|row" tone post>` — mono tabular rand with tween.
- `src/components/ui/Dots.tsx`, `ui/Pill.tsx` (tone, dot), `ui/Card.tsx` (as, className).
- `src/components/ui/Toggle.tsx`: `<Toggle checked onChange label description trailing>`.
- `src/components/ui/Slider.tsx` (API unchanged), `src/components/receipt/Receipt.tsx`: `<Receipt reference issuedAt stamped note>`.
- `src/lib/motion.ts`: `spring.snappy|gentle|bouncy`, `duration`, `ease`, `press`, `STAGGER_MS`, `DISMISS_*`.
- `src/lib/theme.ts`: `useTheme()` → `{ mode, resolved, setMode }` (auto/light/dark).

Legacy components still on the branch (`PressButton`, `BottomSheet`, `FinePrintCallout`,
old `Switch`) are deprecated: do not import them in new or rewritten code; leave the files
alone (the integrator deletes them).

## Token migration — apply in every file you own

Replace all legacy type tokens with the new ramp:

- `text-control` → `text-callout` (or `text-footnote` for dense rows)
- `text-meta` → `text-footnote` (labels may become `text-caption`)
- `text-title` → `text-title-3`
- `text-heading` → `text-title-2`
- `eyebrow` class / `text-eyebrow` → `font-mono text-micro uppercase` (max one per card)
- `text-caption` stays; `text-body` stays
- figure sizes: `text-figure` stays; hero figures get `text-figure-hero`; row/table
  figures get `text-figure-row`

Colour and shape:

- Meaningful boundaries (input borders, selected indicators, table rules, active chips)
  use `border-edge`; purely decorative hairlines stay `border-line` / `border-line-strong`.
- Composer, pinned bar, sheet surfaces sit on `bg-surface-raised` in dark (it equals
  surface in light): use `bg-surface-raised` for those, `bg-surface` for cards.
- Accent **fill** is `bg-accent-fill text-on-accent`; accent **text/icon** is
  `text-accent` (they differ in dark). Never `text-white` on accent.
- Shadows: `shadow-rest` (cards), `shadow-lift` (composer, pinned bar), `shadow-overlay`
  (sheet). Do not invent box-shadows.
- Radii: `rounded-input` (16), `rounded-card` (20/24), `rounded-sheet` (28), pills 999.

## Hard rules (violating any of these is the wrong change)

- Do NOT edit `src/app/globals.css`, `src/lib/catalog.ts`, `src/lib/verify/**`,
  `src/lib/tools.ts`, `src/lib/system-prompt.ts`, anything under `src/app/api/**`, or any
  file outside your ownership list. If you believe you need one, stop and report instead.
- Keep export names and prop signatures of components other phases import exactly as they
  are today (your phase sheet lists yours).
- Every interactive target ≥ 44×44px. `focus-visible` ring always visible. Icons are
  `aria-hidden` with visible text or a labelled control. Phosphor weights per plan §4.4
  (regular nav/rows, bold compact, fill status, duotone empty states, ≤3 per screen).
- Animate transform/opacity only. Springs/durations from `src/lib/motion.ts`, never
  inline. One spring per element. Stagger 40ms, max 6. Reduced motion must hold.
- No new colours, no gradients, no glass, no emoji, no Sparkle/Robot icons, no marquee.
- Nothing hover-only. Both themes must render correctly (tokens handle it — verify you
  did not hardcode a colour).
- The catch (`finePrintCatch`) is never truncated, never collapsed, never below 13px,
  never muted ink.
- No fabricated content: no customer counts, ratings, testimonials, provider claims.

## Verify

`npm install` first if `node_modules` is missing in your worktree. Then:

```
npm run typecheck
npm run lint
npm run check
```

All three must pass before you commit. Commit your work on your own branch with clear
messages. Do not push, do not merge into `redesign/2026`, do not touch `main`.

## Report back

Files changed, any deviation from the plan and why, any API gap you hit, and any check
output that is still red.
