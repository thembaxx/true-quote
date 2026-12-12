# 036 — Presence polish: pinned change line, review stagger, calendar origin, save beat

- **Status**: DONE (2026-12-12, a414914)
- **Commit**: ee720dc
- **Severity**: LOW
- **Category**: Missed opportunities (§8) + Physicality (§3)
- **Estimated scope**: 5 files, small

## Problem

Four small presence/origin gaps remain after the teleport fixes:

1. `src/components/PinnedVerdict.tsx:94-110` — the basis line's text swaps instantly when the summary changes, and the change line (`{change && …}` at :95) pops into the dock with no presence animation (the page-level `AnimatePresence` covers only the whole pill). AUDIT §8: state changes that teleport.
2. `src/components/intake/IntakeCard.tsx:531,562` — review-phase detail/context rows (`<li>`) enter everything-at-once inside the parent spring; AUDIT §7 stagger target is 40ms/item capped at 6 (`staggerDelay`).
3. `src/components/intake/IntakeDate.tsx:510` — the calendar popover scales from `origin-top`/`origin-bottom` (panel centre) while its trigger button sits at the field's right edge (:483 `absolute right-1`); the motion doesn't explain its x-origin (AUDIT §3 trigger-anchored origins, §8 bullet 2).
4. `src/app/page.tsx:1240` — the shelf-save toast arrives with the generic gentle slide and no confirmation beat; the house check-pop pattern exists at `Receipt.tsx` (check layer, `spring.snappy`). AUDIT §8 bullet 3: affordable delight at a success moment.
5. `src/components/easyui/ai-response.tsx:808,822` — source-row links are button-styled rows with colour-only transitions and no press feedback (AUDIT §3 press target `scale(0.97)`).

## Target

Change line presence-animated (fade/slide, height absorbed by the dock's existing measurement); basis text crossfades on summary change; review rows stagger at 40ms capped; calendar scales from its trigger edge (`origin-top-right`/`origin-bottom-right`); save toast gains a check-pop beat; source rows depress at 0.97 on press.

## Repo conventions to follow

- Presence patterns: `AnimatePresence mode="popLayout"` + `initial={false}` (IntakeCard submit after plan 032, InlineResult unit).
- Stagger: `staggerDelay(index)` from `@/lib/motion` (40ms, capped 6) — exemplar `AuditStepRow.tsx:66`.
- Check-pop exemplar: `Receipt.tsx` copy-check layer (post-plan-032 values: scale 0.9→1, `spring.snappy`).
- Reduced motion: derive blur/transform branches from each file's existing `useReducedMotion` value; where a file has none (PinnedVerdict), add the hook.

## Steps

1. **PinnedVerdict**: wrap the change `<p>` (:95-110) in `<AnimatePresence initial={false}>` with a keyed `motion.p` (fade + `y: 4`, exit fade; `spring.snappy`). Wrap the basis `<p>` (:94) content in a keyed (`summary.basis`) `motion.span` inside `AnimatePresence mode="popLayout" initial={false}` with opacity/y (and the plan-032 blur values if already introduced there — coordinate order: do 032 first).
2. **IntakeCard review rows**: convert both maps' `<li>` (:532, :563) to `motion.li` with `initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}`, `animate={{ opacity: 1, y: 0 }}`, `transition={{ duration: duration.short, ease: ease.out, delay: staggerDelay(index) }}` (add `staggerDelay` to the `@/lib/motion` import; `reduce` already exists in the file).
3. **IntakeDate**: calendar class `origin-bottom` → `origin-bottom-right`, `origin-top` → `origin-top-right` (the `dropUp` ternary at :510). No other change.
4. **Save toast** (`page.tsx` toast at ~:1240): insert a check glyph span before the text — `motion.span` initial `{ scale: 0.85, opacity: 0 }`, animate `{ scale: 1, opacity: 1 }`, `spring.snappy`, delay 0.05 — mirroring the Receipt check layer; keep the toast container's existing entrance.
5. **ai-response source rows**: row class becomes `transition-[color,background-color,transform] duration-micro ease-ui active:scale-[0.97]` (the `row` const at :808 and its use at :822).

## Boundaries

- Do NOT change dock height measurement, toast timing (6s Undo), or popover positioning maths.
- Do NOT add presence animation to the settled deliberate swaps (StepTransition slides, LockQuoteSheet block swap, DetailCard instant content — documented in-code).
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `pnpm typecheck && pnpm lint && pnpm check` clean; e2e desk suite green.
- **Feel check**: save a second quote — the dock's change line arrives without a jump and the basis melts between turns; review phase rows cascade lightly; calendar scales from the calendar button's edge; first save shows the check beat; source rows depress on tap.
- **Done when**: all five sites animate presence/origin as described; settled swaps untouched.
