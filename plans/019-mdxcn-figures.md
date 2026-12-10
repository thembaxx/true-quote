# 019 — mdxcn figures for agent-written docs

Status: DONE, phases 0 to 2 (2026-12-10). Verified: `pnpm check`
green (34,803 cases; 451 tests including `check:share-text`),
typecheck clean, `check:agents` 320/320, `check:emdash` 118/118,
production build exit 0, help e2e green in both harnesses, desktop
and phone screenshots inspected (entries reveal on scroll, as
upstream intends; reduced motion shows them at once). Lint on
touched files clean; the two pre-existing errors in untouched
`DeskMenu.tsx`/`CompareSavedSheet.tsx` are baseline. Phase 0 scope
was docs only; phases 1 and 2 below changed the help page and the
share flow, not any priced card. Source: https://mdxcn.dev (skill at `/skill.md`,
fences at `/llms.txt`, MIT, shadcn-labs/mdxcn).

## What landed

- Phase 1 (MDX pilot, `/help` only): `@next/mdx` wired in
  `next.config.ts` (`pageExtensions`, `createMDX()`; `.mdx` only, no
  remark/rehype plugins), `src/mdx-components.tsx` registers `Faq`
  alone, and `src/app/help/faq.mdx` carries the seven answers in
  place of the deleted `FaqAccordion` items. The `faq` registry item
  was added with the shadcn CLI (`src/components/faq.tsx`,
  `src/components/ui/graph-frame.tsx`, `src/lib/graph-markdown.ts`,
  `src/lib/graph-motion.ts`), then adapted to house tokens: graph
  vars in `globals.css` point at `--color-*` tokens (no `.dark`
  block; dark follows `[data-theme="dark"]`), frame text is
  `text-body` not `text-sm`, prose leading comes from the size
  token, and questions render as `h3` headings. Geist Mono stays
  scoped to the frame wrapper, as in the Receipt.
- Phase 2 (shareable text): `src/lib/quote-text.ts` builds the
  fence from a locked quote (`buildShareText`), catch first, PDF
  parity figures, no decision id, no intake inputs beyond the
  principal behind total repayable. `LockQuoteSheet.share()` sends
  it through the existing share-sheet/clipboard flow; button and
  states unchanged. Covered by `tests/unit/quote-text.test.js`
  (`pnpm check:share-text`).
- Skill installed at `.agents/skills/mdxcn/` (`SKILL.md`, `recipes.md`,
  verbatim from upstream) so agents pick a figure instead of inventing
  SVG, Mermaid or homemade ASCII. Identical mirrors sit gitignored in
  `.claude/skills/mdxcn/`, `.cursor/skills/mdxcn/`, `.agent/skills/mdxcn/`
  and `.github/skills/mdxcn/`, matching the `ai-sdk`/`e2e` pattern in
  those folders.
- README gained two official fences: the deploy env vars (`.ENV`) and
  the rate-card refresh year (`REFRESH`).
- This plan carries the remaining examples below. Live values stay in
  command output (`pnpm signals`, `pnpm rate-cards`); fences here hold
  definitions, which do not go stale.

The deploy decision the README already ships, as a `Decision` fence:

```
+------------------------ [ DECISION ] ------------------------+
|                                                              |
| accepted  2026-12-08                                         |
|                                                              |
| ● one instance, DATA_DIR volume — Dockerfile runs the        |
|   standalone build; compose mounts the volume.               |
| × serverless temp fallback — per instance, locks refused     |
|   as unknown when they land on another instance.             |
| ○ database-backed store — future work (plans/014)            |
|                                                              |
| Do not scale out behind a load balancer until it lands.      |
|                                                              |
+--------------------------------------------------------------+
```

The three signals from `scripts/signals.mjs`, as a `GraphSpec` fence:

```
+------------------------ [ SIGNALS ] -------------------------+
|                                                              |
| revert rate       share of finished turns failing            |
|                   the rate-table check: slop meter           |
| time to decision  median ms from turn end to lock            |
|                   is the answer actionable yet               |
| kill rate         failed turns that never locked             |
|                   is the check actually gating               |
|                                                              |
+--------------------------------------------------------------+
```

What `pnpm rate-cards` groups, as a `GraphSheet` fence:

```
+----------------------- [ RATE CARDS ] -----------------------+
|                                                              |
| STALE                                                        |
|   refresh or retire before pricing again (exit 1)            |
|                                                              |
| DUE SOON                                                     |
|   lapses within 90 days: start the refresh now               |
|                                                              |
| CURRENT                                                      |
|   effective and inside its window                            |
|                                                              |
| pnpm rate-cards --now=YYYY-MM-DD previews a future date      |
|                                                              |
+--------------------------------------------------------------+
```

## What deliberately did not change

- Priced cards: `ChartCard` (44px tap targets, thinned series, sr-only
  full list), `CompareTableCard` (cells built from rate rows by id),
  the breakdown and cover bars in `AnnualCostCard`/`CardWidgets`, and
  `AttributeRows` already are the interactive, grounded versions of
  these shapes. Model-authored mdxcn children would bypass
  `src/lib/catalog.ts`, `verifySpec` in `src/lib/verify/grounding.ts`
  and the freeze/coverage checks, so they stay out.
- MDX scope stays one page: `.mdx` only, `Faq` only (no `Steps`
  until a procedure page needs it, no `withMdxcn`, no legal-page
  conversion), and no `r/all.json` (a second component system;
  per-slug adds only, recorded in the allowlist in
  `scripts/agent-text-check.mjs`).
- No Comark or Knap: streaming here is a journalled json-render spec
  with resume, not plain-Markdown blocks or templates.
- No global Geist Mono: `src/app/layout.tsx` keeps its deliberate
  non-load; the Receipt's scoped mono stays the exception. Doc fences
  render in the reader's own monospace (GitHub, editors).

## Adoption record

```
+------------------------ [ ADOPTION ] ------------------------+
|                                                              |
| ● 0  skill installed, fences in the docs                     |
| │                                                            |
| ● 1  MDX pilot: help FAQ frame live                          |
| │                                                            |
| ● 2  shareable text quote live                               |
|                                                              |
| Priced cards unchanged: model-authored figures stay          |
| outside the catalog and the grounding check.                 |
|                                                              |
+--------------------------------------------------------------+
```

Both deferred phases shipped as described above. Register further
mdxcn parents (for example `Steps` on a procedure page) only when a
page needs them, each through the same allowlist record and token
remap. The share text stays locked-quote-only and catch-first;
extend its rows only alongside the PDF schedule and its check.

## Gates

- `pnpm check:agents`: new tracked docs name pnpm, no second component
  system, catalog and registry parity untouched.
- `pnpm check:emdash`: fences live in `README.md` and `plans/`, outside
  the user-facing surfaces it scans (`src/app`, `src/components`,
  `src/lib/data`, PDF schedule). The `—` inside a fence is grammar.
- `pnpm format:check`: compared against the pre-change baseline.
