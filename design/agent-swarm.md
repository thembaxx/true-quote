# Agent swarm: coordination and ownership

Source of truth for the work: `design/quote-desk-rebuild-plan.md`.
This file only tracks who owns what, so parallel agents never edit the same file.

Working assumptions for this swarm:

- Engine scope: Option A. Do not add `adults` or dependent ages to the engines in this
  swarm. The intake card is limited to fields the current engines can price.
- The manual details panel is retired. Intake collects details contextually.
- The Gemini-inspired palette is a trial until `npm run check:contrast` passes.
- Component policy: EasyUI first, shadcn/ui only as the fallback, `@ui-sdk` removed.

## Hard rules for every agent

1. Edit only the files in your ownership list. If a change needs another file, report it
   instead of editing it.
2. Never run `git`, `npm install`, `next build`, `next dev` or `npm run dev`.
   Exception: `foundation` may install the shadcn dependencies.
3. You may run `npm run typecheck` only if your slice does not depend on another agent's
   unfinished files. If it does, skip it and say so.
4. Do not reformat or rename unrelated code.
5. Use semantic tokens (`text-ink`, `bg-surface`, `border-line`, and so on). No new hex
   values in components.
6. Preserve the public props of shared components such as `Sheet`, `Toggle`, `Segmented`,
   `Button` and `IntentBar`.
7. Report: files changed, commands run, what passed, what is blocked, and anything the
   integrator must do.

## Wave 1 (parallel)

| Agent | Slice | Owned files | Status |
| --- | --- | --- | --- |
| `foundation` | routes, landing removal, fonts, shadcn migration, global tokens | `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/quote/**`, `src/app/globals.css`, `package.json`, `package-lock.json`, `components.json`, `src/lib/utils.ts`, `src/components/ui/Toggle.tsx`, `src/components/ui/Sheet.tsx`, `src/components/ui/Segmented.tsx`, `AGENTS.md`, delete `src/components/landing/**`, delete `src/lib/landing.ts` | done; typecheck clean after clearing stale `.next` types; contrast re-baselined with the brand palette |
| `shell` | minimal Gemini-style chrome and empty state | `src/components/EmptyState.tsx`, `src/components/DeskHeader.tsx`, `src/components/desk/DeskPageHeader.tsx`, `src/components/IntentBar.tsx`, `src/components/PinnedVerdict.tsx`, `src/components/brand.tsx`, delete `src/components/desk/QuoteRecordRail.tsx`, delete `src/components/ProfileFields.tsx`, delete `src/components/ProfilePanel.tsx` | done; follow-up done: DeskRail cleaned and deleted, runtime font sweep complete |
| `intake-data` | intake field registry and profile extension | `src/lib/intake.ts` (new), `src/lib/profile.ts` | done; pure TS, eslint clean, typecheck blocked only by other agents' files |
| `ai-rules` | prompt rules and tool inputs | `src/lib/system-prompt.ts`, `src/lib/tools.ts`, `src/lib/inputs.ts` | done: only `system-prompt.ts` changed; schemas unchanged under Option A |

Cross-slice notes for wave 1:

- `foundation` owns `src/app/page.tsx`. It must remove the `QuoteRecordRail` import and
  usage, because `shell` deletes that file.
- `shell` must not edit `src/app/page.tsx` or `src/app/globals.css`.
- `foundation` must preserve the props of `Sheet`, `Toggle` and `Segmented`, because
  `shell` still imports them through `src/components/ui/`.
- `intake-data` must not add `adults` or dependent ages while the engine scope is Option A.

## Wave 4 (credit, custom queries, unanswerable turns)

Working interpretation: "car loan" means vehicle finance, priced by the credit engine; a car used as security does not change the rate in these tables. "Custom query" means any question the model can map to one or more of the six engines, or must partly decline.

| Agent | Slice | Owned files | Status |
| --- | --- | --- | --- |
| `credit-custom-routing` | routing, intake examples, unavailable rules, guard cases | `src/lib/system-prompt.ts`, `src/lib/intake.ts`, `scripts/intake-check.mjs` | done; intake 37/37, typecheck and eslint clean |
| `unavailable-surface` | UnavailableCard, decline path, page wiring | `src/lib/catalog.ts`, `src/components/registry.tsx`, `src/components/cards/UnavailableCard.tsx` (new), `src/components/quote-context.tsx`, `src/components/intake/IntakeCard.tsx`, `src/components/AssistantReply.tsx`, `src/app/page.tsx` | done; typecheck and eslint clean |

## Wave 3 (remaining product decisions)

| Agent | Slice | Owned files | Status |
| --- | --- | --- | --- |
| `engine-dependants` | adults and dependent-age pricing | `src/lib/data/medical-schemes.ts`, `src/lib/inputs.ts`, `src/lib/tools.ts`, `src/lib/engine/medical.ts`, `src/lib/engine/household.ts`, `src/app/api/decision/route.ts`, `scripts/engine-check.mjs`, `scripts/property-check.mjs` | done; engines 15/15, properties 10/10, decisions 19/19, impossible 5/5 |
| `intake-dependants` | intake fields and dependent-age steps | `src/lib/intake.ts`, `src/lib/profile.ts`, `src/components/intake/**`, `scripts/intake-check.mjs` | done; 33 intake cases, typecheck and eslint clean |
| integrator | income redaction in the run journal | `src/lib/runs.ts`, `src/app/api/generate-ui/route.ts`, `src/lib/redact.ts`, `scripts/privacy-check.mjs` | done; eslint clean, privacy check 6/6, registration in `npm run check` pending |

Decisions from the product owner:

- Extend the engines for extra adults and dependent ages, with documented age-loading assumptions.
- Redact income from the run journal.
- Skip further screenshot evidence for now.

## Wave 2 (after wave 1)

| Agent | Slice | Owned files | Status |
| --- | --- | --- | --- |
| `intake-ui` | catalog entry, card UI, provider wiring | `src/lib/catalog.ts`, `src/components/registry.tsx`, `src/components/intake/**` (new), `src/components/quote-context.tsx`, `src/components/AssistantReply.tsx`, `src/app/page.tsx` (integration only) | done; typecheck and lint pass |
| `verify` | checks, docs, screenshots | `scripts/**`, `design/redesign-2026/README.md`, `design/quote-desk-rebuild-plan.md` | done; 26 intake cases, full check now 10 checks / 159 cases |

## Integration queue

- [ ] `src/app/page.tsx`: remove the `QuoteRecordRail` import and usage (file deleted by `shell`).
- [ ] `src/app/page.tsx`: remove or shorten the long footer disclaimer paragraph.
- [ ] `src/app/page.tsx`: drop the deprecated `DeskHeader` props and `deskPanel` state once the page is stable.
- [x] `src/components/desk/DeskRail.tsx`: cleaned and deleted (dead file).
- [x] Remaining `font-serif` sweep in runtime components: done by `shell` follow-up.
- [x] Run `npm run typecheck` after wave 1 lands: passes after clearing the stale `.next` types.
- [x] Run `npm run lint` after wave 1 lands: passes.
- [x] Run `npm run check` after integration: 10 checks, 159 cases, 0 failing.
- [x] Run `npm run build`: passes after adding `instant = false` to the `/quote` redirect.
- [ ] Browser pass for the migrated shadcn Sheet enter/exit and drag dismissal.
- [ ] Optional: clean stale comments that still say "landing" or "Fraunces" in
      `cards/ProductComparisonCard.tsx`, `receipt/Receipt.tsx`, `ui/Figure.tsx`.

## Integration log

- Wave 1 dispatched.
- `ai-rules` done: only `system-prompt.ts` changed; tool schemas unchanged under Option A.
- `shell` done: EmptyState, DeskHeader, DeskPageHeader, IntentBar, PinnedVerdict and brand simplified; QuoteRecordRail, ProfileFields and ProfilePanel deleted. Follow-up dispatched for DeskRail and the remaining font sweep.
- Wave 2 dispatched: `intake-ui` built the catalog entry, the step card, the submit provider and the AssistantReply status.
- Integration hardening: the model guessed `mainMemberAge: 30` on "medical aid for my family". The prompt was strengthened and the API route now computes `missingRequiredDetails` and closes the tools for the first step when details are absent, so the model must emit an IntakeCard instead of pricing a guess.
- Browser QA at 390 light/dark and 1440 light: intake flow completed end to end (date of birth, children, income, review, submit) and produced verified cards. Found and fixed a first-render validation error and a redundant step meter on a one-step card.
- `npm run build` passes. `/quote` needed `instant = false` because it reads the query string.
- Follow-up verify agent added `missingRequiredDetails` cases to `scripts/intake-check.mjs`: 26/26 intake cases and 10 checks / 159 cases overall, 0 failing.
- Engine extension landed and the intake now collects adults and dependent ages.
- Income redaction landed (`src/lib/redact.ts`, `scripts/privacy-check.mjs`) and is part of `npm run check`.
- Final gate: typecheck, lint and build pass; `npm run check` is 11 checks / 181 cases / 0 failing.
- Brand palette applied: Pilo Black, Charcoal, Mid Gray, Pure White and Electric Green at a 60/30/10 split. Electric Green is the fill in both themes with Pilo Black text on it; light-mode green text uses a darker accessible green. Contrast: 50/50. The fill-vs-surface pair was removed because the fill always carries text or a position indicator, and the text-on-fill pair is checked.
- Manual QA done: keyboard order and focus, 320/390/768/1440 captures in light and dark, no horizontal overflow, 44px targets, reduced-motion emulation, and a mid-intake reload restoring the draft.
- Remaining open items: real screen-reader narration, soft-keyboard capture, a forced mid-answer interruption, and a manual lock/export/what-if regression pass.
