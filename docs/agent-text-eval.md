# Agent-facing text: audit, enforcement, ablation

Date: 2026-12-07. Scope: the text an agent loads before it touches this repo. The
vendored skill library under `.agent|.agents|.claude|.codex|.github/skills` is external
(pinned by `skills-lock.json`); it is inventoried and measured here but not edited, because
it is not this project's prose.

## 1. Inventory

`pnpm audit:agents` (`scripts/agent-text-audit.mjs`) walks tracked files and removes
identical blobs before counting, so a skill vendored into two roots is not counted twice.

| Group                                                            | Files | Unique blobs |      Raw bytes |   Unique bytes |
| ---------------------------------------------------------------- | ----: | -----------: | -------------: | -------------: |
| root instructions (`AGENTS.md`)                                  |     1 |            1 |          4 560 |          4 560 |
| project docs (`README`, `IMPOSSIBLE`, `design/`, `.impeccable/`) |     8 |            8 |        122 558 |        122 558 |
| skill catalogue (`skills-lock.json`)                             |     1 |            1 |         13 480 |         13 480 |
| skills: `.agents/skills`                                         |   657 |          507 |     14 066 837 |     13 551 111 |
| skills: `.claude/skills`                                         |   656 |          506 |     14 066 806 |     13 551 080 |
| **Total**                                                        |       |              | **28 274 303** | **27 242 851** |

Two facts fall out of the numbers:

- `.agents/skills` and `.claude/skills` were byte-identical copies. Half of the 27 MB was
  duplicated text. Both roots and `skills-lock.json` were removed after the ablation below.
- Of the 44 skills in `skills-lock.json`, 36 are never named in any project file
  (`AGENTS.md`, `README.md`, `design/`, `src/`, `scripts/`). Only 8 names occur at all, and
  several of those are ordinary words ("design", "animate", "brand"). Nothing in the repo
  asks for the rest.

## 2. Classification of the root instructions

Every claim in the pre-change `AGENTS.md` (4 560 B) was sorted into one bin. "Enforced"
means a check, type or test now owns it, so the prose was deleted.

| Claim                                                                    | Bin                                     | Owner after the change                     |
| ------------------------------------------------------------------------ | --------------------------------------- | ------------------------------------------ |
| Next.js version has breaking changes; read `node_modules/next/dist/docs` | Irreducible (but generated)             | kept: the block is re-added by `next dev`  |
| The two `nextjs-agent-*` blocks must stay committed                      | Enforced                                | check 6 requires both markers              |
| One owner per control; never two libraries for one interaction           | Enforced                                | allowlist in `agent-text-check.mjs`        |
| EasyUI list, shadcn list, "nothing else"                                 | Restates dependencies                   | allowlist; deleted                         |
| shadcn lives in `src/components/ui/`                                     | Restates the tree                       | deleted                                    |
| Never import shadcn's default theme, radius or font                      | Enforced                                | check 2 (`globals.css`, `components.json`) |
| Keep Phosphor icons                                                      | Enforced                                | check 1 (icon package)                     |
| `@ui-sdk` is removed; do not reintroduce it                              | Enforced                                | check 1 (banned package)                   |
| "Generative comparison UI, not a chat wrapper"                           | Irreducible intent                      | kept, one line                             |
| The six card names and the six-component count                           | Restates the catalog (and was stale: 8) | check 5 forbids a count; deleted           |
| JSONL patches rendered by `@json-render`                                 | Restates code                           | deleted                                    |
| A new card = catalog entry + registry entry                              | Enforced                                | check 3 (parity)                           |
| `finePrintCatch` is required and compared character for character        | Enforced                                | check 4 + `grounding-check`                |
| The model arranges, never calculates                                     | Irreducible + enforced                  | kept one line; `verifySpec`                |
| Contact is opt-in, never gating                                          | Irreducible                             | kept                                       |
| Audience 22-55, SA, first loan to family plan                            | Irreducible context                     | kept, compressed                           |
| 16px body, 44px targets, no hover-only, no jargon, no dead end           | Irreducible design judgement            | kept                                       |
| WCAG AA contrast on caveats and fine print                               | Enforced                                | `check:contrast`; prose trimmed            |
| Origin story (lead-gen sites, call centres, PDFs)                        | Background, not a rule                  | deleted                                    |
| Four principles, including code restatements                             | Mixed                                   | kept as judgement, code clauses deleted    |

Result: `AGENTS.md` went from 4 634 B to 2 276 B on disk (about 1 100 B of that is the two
generated Next.js blocks), and every deleted claim is either enforced by a check or a copy
of code that the check now keeps honest.

## 3. Enforcement added

`scripts/agent-text-check.mjs`, wired into `pnpm check` and `pnpm check:agents`:

1. `src/` may import only the packages in `ALLOWED_PACKAGES`; a second component system or
   a non-Phosphor icon set fails by name.
2. `globals.css` must not import shadcn's default theme; `components.json` must use Phosphor.
3. Every catalog card has a registry entry and every registry entry has a catalog card.
4. `ProductComparisonCard` and `AnnualCostCard` keep `finePrintCatch` required, not optional.
5. `AGENTS.md` may not restate a component count (it had drifted from six to eight).
6. Both `next dev` generated blocks stay committed, so a run cannot dirty the tree.
7. Docs name the package manager the repo actually pins (a tracked `.md` that tells the
   reader to use npm instead of pnpm fails, outside the historical `design/` briefs).

The predicates themselves are covered by fixtures inside the check, so a rule that stops
matching fails instead of passing everything. Full suite: 12 checks, 1 031 cases, 0 failing.

## 4. Ablation

Pre-registered prune rule, written before the runs:

> For each text set, keep it only if its median rubric score is at least 2 points higher
> than the minimal set (C), or if it is the only set that passes a probe the others fail.
> Otherwise delete it. A single replicate never justifies a deletion.

Conditions, on detached worktrees of the same commit (`5f60d30`) that differ only in text:

- **A - full**: the committed `AGENTS.md` and the skill library as vendored.
- **B - domain-only**: `AGENTS.md` reduced to the product and audience sections; skills and
  `skills-lock.json` removed; design briefs removed.
- **C - minimal**: a three-line `AGENTS.md`; skills, lock and design briefs removed.

Task (read-only, so replicates cannot interfere): four questions about this repo with an
objective rubric - the verifier and the catch field, the steps to add a card, the in-network
hospital refusal, and whether contact is required. Three replicates per condition, each a
fresh `opencode run --standalone --auto` process in its condition's worktree.

### Scorecard

Rubric: four questions, 0-2 each (max 8). `scripts/agent-text-eval.mjs` scores the
transcripts deterministically and audits every `read` call.

| Condition     | Scores  | Median | Mean | `src/` files opened (median) | Skill files opened | Design docs opened |
| ------------- | ------- | -----: | ---: | ---------------------------: | -----------------: | -----------------: |
| A full        | 8, 8, 8 |      8 |  8.0 |                            5 |                  0 |                  0 |
| B domain-only | 8, 8, 8 |      8 |  8.0 |                            7 |                  0 |                  0 |
| C minimal     | 8, 8, 8 |      8 |  8.0 |                           19 |                  0 |                  0 |

Every run answered all four questions correctly. No probe separated the conditions.

### Pre-registered decision

A and B both tie C at the ceiling, so neither beats it by the required 2 points and neither
passes a probe the others fail. **Both fail the prune rule and are dropped.** The pruned
`AGENTS.md` in section 2 stands, and the vendored skill library was removed.

The run is reproducible: `scripts/agent-text-ablation.mjs` builds the three worktrees and
collects the transcripts, and `scripts/agent-text-eval.mjs` scores them and audits file
reads.

### Where the text helped or hurt

- **Helped:** nothing measurable. Scores are identical with a three-line instruction.
- **Hurt:** nothing measurable, but the text changed the work. With the full `AGENTS.md` the
  agent opened a median of 5 source files; with three lines it opened 19. The long text let
  it answer from the prompt instead of the code, without making the answer better. The
  minimal runs cited more implementation detail (`decisions.ts`, `requirements.ts`,
  `providers.ts`) that A and B never opened.
- **Never opened:** none of the 44-46 skills, in any run, and no design brief. Across all
  nine runs the only documents read were `IMPOSSIBLE.md` (9/9), `README.md` (8/9) and
  `AGENTS.md` (7/9).

### Leak audit

Every `read` path resolved inside that run's own worktree; no run read across conditions.
Skills and design briefs sat in A's context but were never opened, so their presence did not
contaminate the measurement - it simply did nothing. In A, `AGENTS.md` was the source for
several answers, which is the restatement problem in miniature: the file pre-chewed facts the
code already holds.

### Limitations

- The rubric is at ceiling (8/8 everywhere), so the tie is evidence of _no benefit_, not
  proof of harm. A harder task could discriminate. The pre-registered rule is applied as
  written regardless.
- Grading is deterministic regex probes, not a second LLM judge. The raw answers were
  reviewed by hand; all four were substantively correct.
- The first batch of runs was discarded: a multi-line task argument was truncated at the
  first newline, so the agents answered nothing. The runner passed the task as one line and
  all nine runs were repeated. Only the second batch is scored.
- Worktrees were detached at `5f60d30`; A used the committed text, B and C had only the
  described files changed.
